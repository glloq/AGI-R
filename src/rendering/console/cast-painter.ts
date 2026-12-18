import type { AiCastId } from '../../content/ai-cast';
import type { FaceId } from '../../content/console-faces';
import type { FaceFrame } from '../../runtime/face-motion';
import type { drawMark } from './face-painter';

/**
 * Faces of the other AIs of the cast (lot IA-1, docs/96): Chef (noir), Maintenance (bleu), Chat
 * gris, Chat roux. Ported from greg's bench « ZIA Lab V18 »: round or feline eyes whose pupil
 * follows the gaze inside its contour, and a moustache of the V6 geometry instead of a mouth. They
 * read the same `FaceFrame` as ZIA's painter (same units: a 256 × 192 screen scaled by `size / 76`),
 * so the screen, its motion and its cadence stay the ones of ZIA. Loaded on demand, only by a
 * screen that shows one of them.
 *
 * The pose has 16 numbers; the moustache has its own (width, mass, tips, lift…). Lot IA-5: they come
 * from the bench's poses per emotion (V18 `hairPoses`, with each character's delivery and
 * signature): the expression shown picks them, and they fade from one to the next as the eyes do.
 * A frame that does not name its expression draws them from the pose (the smile lifts the tips, a
 * frown tightens it). The open mouth always makes her talk.
 */

type G = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Shape = { readonly start: Point; readonly segments: readonly (readonly [Point, Point, Point])[] };
type Look = { readonly gap: number; readonly width: number; readonly hair: string; readonly height: number; readonly shape: keyof typeof shapes; readonly eyes: 'round' | 'cat' };

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** V6 half-moustaches, x from the centre (0) to the tip (1), y in heights. */
const shapes = {
  aristocrat: { start: [0, -0.72], segments: [[[0.2, -1.02], [0.49, -1.08], [0.64, -0.64]], [[0.77, -0.16], [0.73, 0.63], [0.91, 0.9]], [[0.97, 0.99], [1, 1.04], [1, 1.13]], [[0.99, 1.23], [0.76, 1.17], [0.53, 0.99]], [[0.3, 0.99], [0.13, 0.53], [0, 0.24]]] },
  wide: { start: [0, -1], segments: [[[0.36, -1.18], [0.46, -0.08], [0.75, 0.29]], [[0.85, 0.4], [0.94, 0.16], [0.97, 0.15]], [[0.99, 0.14], [1, 0.23], [1, 0.4]], [[1, 0.78], [0.83, 1.02], [0.67, 1.02]], [[0.38, 1.11], [0.07, 0.77], [0, 0.06]]] },
  slim: { start: [0, -0.86], segments: [[[0.3, -1.02], [0.47, -0.12], [0.77, 0.31]], [[0.85, 0.38], [0.94, 0.25], [0.97, 0.26]], [[0.99, 0.27], [1, 0.33], [1, 0.46]], [[1, 0.73], [0.84, 0.92], [0.66, 0.92]], [[0.35, 0.96], [0.09, 0.58], [0, 0.02]]] },
  curved: { start: [0, -0.7], segments: [[[0.16, -1.33], [0.34, -0.67], [0.63, 0.18]], [[0.78, 0.48], [0.92, 0.31], [0.96, -0.02]], [[0.99, -0.18], [1, 0.08], [1, 0.32]], [[1, 0.66], [0.86, 0.89], [0.72, 0.91]], [[0.43, 1.01], [0.15, 0.54], [0, -0.06]]] },
} satisfies Record<string, Shape>;

const looks: Readonly<Record<Exclude<AiCastId, 'zia'>, Look>> = {
  noir: { gap: 29, width: 40, hair: '#101214', height: 18, shape: 'aristocrat', eyes: 'round' },
  bleu: { gap: 35, width: 55, hair: '#2865ae', height: 23, shape: 'wide', eyes: 'round' },
  gris: { gap: 30, width: 45, hair: '#a5b4bb', height: 15, shape: 'slim', eyes: 'cat' },
  roux: { gap: 30, width: 49, hair: '#d78135', height: 10, shape: 'curved', eyes: 'cat' },
};

/** Weights of a point of a half-moustache: x, y, tips, centre, lobes, ruffle. */
type Compiled = { readonly start: readonly number[]; readonly segments: readonly (readonly (readonly number[])[])[] };
const compile = ([x, y]: Point) => [x, y, x * x, (1 - x) * (1 - x), 4 * x * (1 - x), Math.sin(x * 3 * Math.PI) * Math.sin(Math.PI * x) * 0.24];
const compiled = Object.fromEntries(Object.entries(shapes).map(([name, shape]) => [name, { start: compile(shape.start), segments: shape.segments.map(segment => segment.map(compile)) }])) as unknown as Record<keyof typeof shapes, Compiled>;

/**
 * Moustache numbers per emotion of greg's bench « ZIA Lab V18 » (hundredths; delivery gains,
 * character deltas and signature already applied, the Chef's ends clamped so that they always
 * descend): width, mass, tip drop, asymmetry, centre lift, tension, curl, pinch, end, lobe, ruffle.
 */
const HAIR_EMOTIONS = ['happy', 'proud', 'amused', 'relieved', 'curious', 'thinking', 'skeptical', 'confused', 'bored', 'sad', 'tired', 'angry', 'furious', 'worried', 'surprised', 'alert', 'panic'] as const;
const HAIR: Readonly<Record<Exclude<AiCastId, 'zia'>, readonly (readonly number[])[]>> = {
  noir: [
    [16, 4, -9, 0, 5, -27, 9, 10, 2, 0, 0], // happy
    [25, 47, 41, 0, -48, -54, 5, 22, 0, 0, 0], // proud
    [11, -10, -17, 14, 10, -41, 9, 15, 10, 8, 0], // amused
    [4, -12, -22, 0, 30, 31, 0, 0, 0, 0, 0], // relieved
    [-16, 6, 33, 32, -13, 2, 9, 18, 14, 8, 0], // curious
    [-26, -19, 27, 0, 8, 16, 9, 30, -10, -6, 0], // thinking
    [-9, 0, 39, 48, 7, -46, 9, 16, 20, 12, 0], // skeptical
    [-14, 8, 24, -36, -16, 28, 0, 0, 0, 0, 0], // confused
    [2, -34, 25, 3, 24, 15, 0, 0, 0, 0, 0], // bored
    [-22, -10, 52, 0, 27, 10, 8, 23, 0, 0, 0], // sad
    [-24, -37, 47, 0, 41, 8, 9, 14, 0, 0, 0], // tired
    [36, 19, 52, 0, -41, -54, 9, 26, 0, 0, 22], // angry
    [20, 20, 45, 0, -33, -54, 0, 0, 0, 0, 22], // furious
    [-16, 12, 46, -5, -31, 18, 0, 0, 0, 0, 0], // worried
    [-33, 59, 25, 0, -28, 19, 9, 24, 0, 0, 0], // surprised
    [-7, 43, 31, 0, -30, 26, 9, 29, 2, 0, 0], // alert
    [-31, 44, 46, 4, -40, -54, 9, 18, 12, 10, 85], // panic
  ],
  bleu: [
    [30, 3, -103, 0, 12, 8, -12, -13, -10, 10, 0], // happy
    [31, 68, -25, 0, -26, -16, -5, -18, 0, 0, 0], // proud
    [33, -15, -77, 46, 27, 10, -13, -18, 16, 14, 0], // amused
    [10, -27, -32, 0, 26, 21, 0, 0, 0, 0, 0], // relieved
    [7, 20, 8, 35, -17, 13, 3, -12, 12, 15, 0], // curious
    [-35, -30, 15, 13, 36, 38, 6, -2, -16, -16, 0], // thinking
    [-1, -4, 25, 48, 6, -5, -5, -7, 19, 13, 0], // skeptical
    [-18, 11, 38, -50, -13, 19, 0, 0, 0, 0, 0], // confused
    [5, -48, 47, 10, 25, 10, 0, 0, 0, 0, 0], // bored
    [-9, 15, 116, 0, 25, 33, 8, -6, 0, -4, 0], // sad
    [-16, -57, 67, 0, 46, 37, 12, -12, 2, 6, 0], // tired
    [39, 42, 47, 0, -27, -45, 8, -10, 3, 0, 22], // angry
    [18, 45, 39, 7, -20, -41, 0, 0, 0, 0, 22], // furious
    [-22, 26, 90, -10, -17, 17, 0, 0, 0, 0, 0], // worried
    [-31, 84, -10, 0, -36, 26, -9, -8, -10, 10, 0], // surprised
    [23, 52, -41, 0, -16, 44, -10, -18, 0, 0, 0], // alert
    [-36, 73, 38, 35, -31, -18, 5, -13, 16, 15, 85], // panic
  ],
  gris: [
    [1, -23, -47, 5, 10, -14, -8, 12, 5, 5, 0], // happy
    [6, 37, -15, 19, -21, -34, -8, 10, -6, 8, 0], // proud
    [10, -25, -47, 55, 14, -28, -13, 14, 19, 12, 0], // amused
    [4, -14, -32, 0, 24, 25, 0, 0, 0, 0, 0], // relieved
    [-15, -3, -21, 65, -12, 12, -17, 18, 22, 13, 0], // curious
    [-35, -39, 11, -34, 20, 27, 7, 21, -24, -14, 0], // thinking
    [-17, -18, 10, 109, 10, -23, -10, 18, 28, 16, 0], // skeptical
    [-16, 3, 29, -60, -11, 25, 0, 0, 0, 0, 0], // confused
    [4, -37, 43, 13, 26, 12, 0, 0, 0, 0, 0], // bored
    [-18, -5, 82, -5, 25, 18, 5, 14, 2, 3, 0], // sad
    [-22, -42, 43, -8, 46, 18, 4, 8, -5, -4, 0], // tired
    [11, 9, 33, -12, -31, -69, 8, 20, 4, 6, 22], // angry
    [20, 18, 52, 6, -34, -52, 0, 0, 0, 0, 22], // furious
    [-15, 10, 60, -26, -11, 22, 0, 0, 0, 0, 0], // worried
    [-21, 52, -5, -7, -29, 27, -9, 10, -6, -4, 0], // surprised
    [1, 19, -27, 24, -28, 43, -13, 19, 18, 12, 0], // alert
    [-26, 27, 25, 36, -31, -29, 3, 15, 18, 14, 85], // panic
  ],
  roux: [
    [35, -22, -102, 16, 9, -18, -35, -10, -17, 4, 0], // happy
    [24, 39, -50, -2, -25, -27, -25, -11, -14, 9, 0], // proud
    [38, -39, -106, 90, 21, -3, -40, -12, 24, 14, 0], // amused
    [11, -24, -71, 18, 24, 25, 0, 0, 0, 0, 0], // relieved
    [3, 7, -24, 72, -18, 16, -30, -10, 25, 12, 0], // curious
    [-35, -45, 17, 20, 24, 30, -2, 15, -21, -12, 0], // thinking
    [-7, -19, 5, 107, 10, -19, -22, 12, 27, 13, 0], // skeptical
    [-14, 13, 37, -80, -9, 39, 0, 0, 0, 0, 0], // confused
    [5, -42, 57, 13, 27, 13, 0, 0, 0, 0, 0], // bored
    [-16, -17, 124, 9, 27, 23, 19, 10, -6, 7, 0], // sad
    [-36, -60, 77, 11, 45, 30, 17, 8, 5, 3, 0], // tired
    [38, 11, 54, 22, -32, -73, 13, -8, 8, 4, 40], // angry
    [24, 13, 52, 42, -22, -72, 0, 0, 0, 0, 40], // furious
    [-22, 15, 90, -9, -26, 15, 0, 0, 0, 0, 0], // worried
    [-29, 65, -34, 19, -35, 27, -33, -10, -25, 12, 0], // surprised
    [23, 30, -39, 4, -21, 44, -29, -10, -14, 5, 0], // alert
    [-35, 59, 48, 53, -33, -52, 16, -8, 27, 17, 85], // panic
  ],
};

/** Which bench emotion an expression of the console takes (others keep the neutral moustache). */
const EMOTION_OF: Partial<Record<FaceId, (typeof HAIR_EMOTIONS)[number]>> = {
  happy: 'happy', friendly: 'happy', content: 'relieved', relieved: 'relieved', laugh: 'amused', mischief: 'amused', wink: 'amused',
  proud: 'proud', determined: 'proud', curious: 'curious', thinking: 'thinking', scanning: 'thinking', analyzing: 'thinking',
  confused: 'confused', dizzy: 'confused', suspicious: 'skeptical', disgusted: 'skeptical', bored: 'bored', sad: 'sad',
  concerned: 'worried', embarrassed: 'worried', sleepy: 'tired', yawn: 'tired', angry: 'angry', furious: 'furious',
  surprised: 'surprised', shocked: 'surprised', alert: 'alert', panic: 'panic', glitch: 'panic',
};

/** The moustache's numbers of an emotion for `who` (zeros: the neutral V6 contour). */
export function hairPose(who: Exclude<AiCastId, 'zia'>, face: FaceId): readonly number[] {
  const emotion = EMOTION_OF[face];
  const at = emotion ? HAIR_EMOTIONS.indexOf(emotion) : -1;
  return at < 0 ? NO_HAIR : HAIR[who][at]!.map(value => value / 100);
}
const NO_HAIR: readonly number[] = new Array<number>(11).fill(0);

/** The moustache's numbers: width, mass, tip drop, asymmetry, centre lift, tension, curl, pinch, end, lobe, ruffle, voice. */
interface Hair { readonly width: number; readonly mass: number; readonly tip: number; readonly side: number; readonly centre: number; readonly tension: number; readonly curl: number; readonly pinch: number; readonly end: number; readonly lobe: number; readonly ruffle: number; readonly voice: number }
function hairOf(look: Look, who: Exclude<AiCastId, 'zia'>, frame: FaceFrame, p: readonly number[]): Hair {
  const voice = clamp(p[6] ?? 0, 0, 1.5);
  if (frame.faces?.length) {
    const sum = new Array<number>(11).fill(0);
    for (const { face, alpha } of frame.faces) hairPose(who, face).forEach((value, at) => { sum[at] = sum[at]! + value * alpha; });
    const [width, mass, tip, side, centre, tension, curl, pinch, end, lobe, ruffle] = sum as [number, number, number, number, number, number, number, number, number, number, number];
    return { width, mass, tip, side, centre, tension, curl: clamp(curl, -0.8, 0.8), pinch: clamp(pinch, -0.5, 0.5), end: clamp(end, -0.48, 0.48), lobe: clamp(lobe, -0.24, 0.24), ruffle, voice };
  }
  const smile = p[5] ?? 0, brow = (p[3] ?? 0) * (p[4] ?? 0);
  // The chef's ends always descend; the others lift with the smile.
  const tip = look.shape === 'aristocrat' ? Math.max(0, -smile) * 0.6 : -smile * 0.6;
  return { width: 0.15 * smile - 0.05 * Math.max(0, -smile), mass: brow < 0 ? 0.25 * -brow : 0, tip, side: (p[2] ?? 0) * 0.4, centre: -0.25 * smile, tension: 0, curl: 0, pinch: 0, end: 0, lobe: clamp(0.15 * smile, -0.24, 0.24), ruffle: 0, voice };
}

const hairHeight = (look: Look, hair: Hair) => look.height * clamp(1 + hair.mass + 0.36 * hair.voice, 0.52, 1.65);
const hairY = (look: Look, hair: Hair, q: readonly number[], side: number, h: number) =>
  q[1]! * h * (1 + side * hair.lobe * q[4]!) + look.height * (hair.tip * q[2]! + side * hair.side * q[0]! + hair.centre * q[3]! + hair.tension * q[4]!
    + (hair.ruffle + 0.2 * hair.voice) * q[5]! + (hair.curl + side * hair.end) * smooth((q[0]! - 0.57) / 0.43));

/** How far below the eyes the moustache sits, so that they never touch. */
function clearance(look: Look, hair: Hair, p: readonly number[], socket: boolean) {
  const shape = compiled[look.shape];
  const h = hairHeight(look, hair);
  let top = hairY(look, hair, shape.start, 1, h);
  for (const segment of shape.segments) for (const q of segment) for (const side of [-1, 1]) top = Math.min(top, hairY(look, hair, q, side, h));
  const cat = look.eyes === 'cat';
  const ry = socket ? (cat ? 15 : 16) : 7;
  const open = clamp((p[0] ?? 1) * Math.max(p[8] ?? 1, p[9] ?? 1), 0, 1.35);
  const lid = Math.max(smooth((0.36 - open) / 0.27), smooth((Math.abs(p[1] ?? 0) - 0.3) / 0.26));
  const eyeBottom = -23 + mix(ry * open, 2, lid) + Math.abs(3 * (p[2] ?? 0)) + Math.abs(p[11] ?? 0) * (look.gap + 15) + 4 + (socket ? 0 : GAZE_TRAVEL * (1 - lid));
  return Math.max(29 - (p[6] ?? 0) * 5, eyeBottom + 4 - top + Math.abs(p[11] ?? 0) * 0.6 * look.width);
}

function moustache(g: G, look: Look, hair: Hair, ink: string, negative: boolean, minLine: number) {
  g.beginPath();
  g.lineWidth = Math.max(2.2, minLine);
  g.fillStyle = negative ? ink : look.hair;
  g.strokeStyle = negative ? look.hair : ink;
  const w = look.width * clamp(1 + hair.width - 0.13 * hair.voice, 0.68, 1.32);
  const shape = compiled[look.shape];
  const h = hairHeight(look, hair);
  const y = (q: readonly number[], side: number) => hairY(look, hair, q, side, h);
  const x = (q: readonly number[]) => (q[0]! + hair.pinch * q[4]! * 0.16) * w;
  const curve = (a: readonly number[], b: readonly number[], d: readonly number[], side: number) =>
    g.bezierCurveTo(side * x(a), y(a, side), side * x(b), y(b, side), side * x(d), y(d, side));
  g.moveTo(x(shape.start), y(shape.start, 1));
  for (const segment of shape.segments) curve(segment[0]!, segment[1]!, segment[2]!, 1);
  for (let i = shape.segments.length - 1; i >= 0; i--) {
    const segment = shape.segments[i]!;
    curve(segment[1]!, segment[0]!, i ? shape.segments[i - 1]![2]! : shape.start, -1);
  }
  g.closePath();
  g.fill();
  g.stroke();
}

const GAZE_TRAVEL = 7.5;
function gazeVector(p: readonly number[], maxX: number, maxY: number): Point {
  const x = clamp(p[14] ?? 0, -1, 1), y = clamp(p[15] ?? 0, -1, 1), n = Math.max(1, Math.hypot(x, y));
  return [x / n * Math.max(0, maxX), y / n * Math.max(0, maxY)];
}
/** A pupil that never crosses the inner rim of its eye. */
function pupilOffset(p: readonly number[], rx: number, ry: number, px: number, py: number, live: number): Point {
  const ix = Math.max(0, rx - 0.9), iy = Math.max(0, ry - 0.9);
  if (ix < 0.1 || iy < 0.1) return [0, 0];
  const free = clamp(1 - Math.max(px / ix, py / iy), 0, 1);
  return gazeVector(p, Math.min(GAZE_TRAVEL, ix * free * 0.94) * live, Math.min(GAZE_TRAVEL, iy * free * 0.94) * live);
}
function contour(g: G, x: number, y: number, rx: number, ry: number, bend = 0) {
  const k = 0.56, h = ry * 1.333;
  g.beginPath();
  g.moveTo(x - rx, y);
  g.bezierCurveTo(x - rx * k, y - h + bend, x + rx * k, y - h + bend, x + rx, y);
  g.bezierCurveTo(x + rx * k, y + h + bend, x - rx * k, y + h + bend, x - rx, y);
  g.closePath();
}

/** Eyes: `dot` (the dot is the pupil), or a socket (round or feline) holding a pupil, in negative. */
function eyes(g: G, look: Look, p: readonly number[], minLine: number, mode: CastEyes, ink: string, background: string) {
  const cat = look.eyes === 'cat', socket = mode !== 'dot';
  const minT = Math.max(2, minLine * 0.5);
  for (let i = 0; i < 2; i++) {
    const side = 2 * i - 1, cx = side * look.gap * (p[10] ?? 1), cy = side * 3 * (p[2] ?? 0);
    const open = clamp((p[0] ?? 1) * (p[8 + i] ?? 1), 0, 1.35), arc = p[1] ?? 0;
    const lid = Math.max(smooth((0.36 - open) / 0.27), smooth((Math.abs(arc) - 0.3) / 0.26));
    const live = 1 - lid;
    const rx = mix(10, socket ? (cat ? 9.5 : 15) : 6, live);
    const rawRy = socket ? (cat ? 15 : 16) * open : 7 * open;
    const ry = Math.max(minT, mix(minT, rawRy, live)), bend = -arc * 12 * lid;
    const [dx, dy] = socket ? [0, 0] : gazeVector(p, GAZE_TRAVEL * live, GAZE_TRAVEL * live);
    const x = cx + dx, y = cy + dy;
    g.save();
    g.fillStyle = ink;
    contour(g, x, y, rx, ry, bend);
    g.fill();
    const hole = smooth((live - 0.24) / 0.76);
    if (hole > 0.005 && socket) {
      g.clip();
      g.fillStyle = background;
      // Feline slits shorten a little off axis, so that a sideways look shows.
      const lateral = Math.abs(clamp(p[14] ?? 0, -1, 1)), shorten = cat ? 1 - 0.25 * lateral : 1;
      const px = Math.min(rx * 0.62, (cat ? 2.8 : 3.5) * hole);
      const py = Math.min(ry * 0.81, (cat ? 12 * shorten : 4) * open * hole);
      if (px > 0.12 && py > 0.12) {
        const [ox, oy] = pupilOffset(p, rx, ry, px, py, hole);
        g.beginPath();
        g.ellipse(x + ox, y + bend + oy, px, py, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
    const brow = p[3] ?? 0;
    if (brow > 0.035) {
      const strength = clamp(brow, 0, 1), offset = side * (p[4] ?? 0) * 6, h = cy - 18 - (socket ? 4 * live : 0);
      g.lineWidth = Math.max(minLine, 3.8 * Math.sqrt(strength));
      g.beginPath();
      g.moveTo(cx - 11 * strength, h - offset * strength);
      g.lineTo(cx + 11 * strength, h + offset * strength);
      g.stroke();
    }
  }
}

/** Eye family of a face: `dot` (points), or `socket` (round or feline, in negative: greg's default). */
export type CastEyes = 'dot' | 'socket';

/**
 * Draws one frame of a cast member's face on (cx, cy), `size` being the unit of ZIA's painter. ZIA
 * herself is never drawn here (her painter stays `motion-painter.ts`).
 */
export function paintCastFrame(g: G, who: Exclude<AiCastId, 'zia'>, frame: FaceFrame, cx: number, cy: number, size: number, ink: string, background: string, marks: typeof drawMark, mode: CastEyes = 'socket') {
  const look = looks[who];
  const p = frame.pose as readonly number[];
  const visible = clamp(p[13] ?? 1, 0, 1);
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = g.fillStyle = ink;
  g.lineCap = g.lineJoin = 'round';
  if (visible > 0.01) {
    const hair = hairOf(look, who, frame, p);
    g.save();
    g.globalAlpha = visible;
    g.scale(size / 76, size / 76);
    g.save();
    g.translate(0, -23);
    g.rotate(p[11] ?? 0);
    eyes(g, look, p, 76 / size, mode, ink, background);
    g.restore();
    g.translate(0, clearance(look, hair, p, mode !== 'dot'));
    if (who !== 'noir') g.rotate((p[11] ?? 0) * 0.6);
    moustache(g, look, hair, ink, mode !== 'dot', 76 / size);
    g.restore();
  }
  g.scale(size, size);
  g.lineWidth = 0.09;
  g.strokeStyle = g.fillStyle = ink;
  for (const mark of frame.marks) {
    g.globalAlpha = mark.alpha;
    marks(g, mark.mark, visible > 0.5);
  }
  g.restore();
}
