import type { AiCastId } from '../../content/ai-cast';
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
 * The pose has 16 numbers; the bench's own moustache numbers (width, mass, tips, lift…) are drawn
 * from them here: the smile lifts the tips, the open mouth makes her talk, a frown tightens it.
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

/** The moustache's numbers drawn from the pose: width, mass, tip drop, asymmetry, centre lift, lobes, voice. */
interface Hair { readonly width: number; readonly mass: number; readonly tip: number; readonly side: number; readonly centre: number; readonly lobe: number; readonly voice: number }
function hairOf(look: Look, p: readonly number[]): Hair {
  const smile = p[5] ?? 0, open = clamp(p[6] ?? 0, 0, 1.5), brow = (p[3] ?? 0) * (p[4] ?? 0);
  // The chef's ends always descend; the others lift with the smile.
  const tip = look.shape === 'aristocrat' ? Math.max(0, -smile) * 0.6 : -smile * 0.6;
  return { width: 0.15 * smile - 0.05 * Math.max(0, -smile), mass: brow < 0 ? 0.25 * -brow : 0, tip, side: (p[2] ?? 0) * 0.4, centre: -0.25 * smile, lobe: clamp(0.15 * smile, -0.24, 0.24), voice: open };
}

const hairHeight = (look: Look, hair: Hair) => look.height * clamp(1 + hair.mass + 0.36 * hair.voice, 0.52, 1.65);
const hairY = (look: Look, hair: Hair, q: readonly number[], side: number, h: number) =>
  q[1]! * h * (1 + side * hair.lobe * q[4]!) + look.height * (hair.tip * q[2]! + side * hair.side * q[0]! + hair.centre * q[3]! + 0.2 * hair.voice * q[5]!);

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
  const curve = (a: readonly number[], b: readonly number[], d: readonly number[], side: number) =>
    g.bezierCurveTo(side * a[0]! * w, y(a, side), side * b[0]! * w, y(b, side), side * d[0]! * w, y(d, side));
  g.moveTo(shape.start[0]! * w, y(shape.start, 1));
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
    const hair = hairOf(look, p);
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
