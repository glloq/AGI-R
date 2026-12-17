import type { FaceId } from '../../content/console-faces';
import { facePoses } from '../../content/face-poses';
import type { FaceFrame } from '../../runtime/face-motion';
import type { drawMark } from './face-painter';

/**
 * ZIA's digital eyes (lot IA-4, docs/96, greg's answer 903): her eyes become glyphs of the bench
 * « ZIA Lab V18 » — a smile, a check, a question mark, scan bars, a progress bar, an error cross —
 * that morph into one another (every glyph is resampled to the same 32 points) and play short
 * sequences per emotion (thinking scans then loads then computes…). The mouth is her line, angular
 * for alarms. Same `FaceFrame`, same units and same screens as her round eyes; loaded on demand by
 * a screen set to « Yeux numériques ». The sequence advances in whole stages: the screen repaints
 * only when the glyph changes, never per frame.
 */

type G = CanvasRenderingContext2D;
type Point = readonly [number, number];
type Poly = readonly Point[];
interface Glyph { readonly outer: Poly; readonly hole: Poly; readonly detail: Poly }

const N = 32;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(x, b));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const empty: Poly = [[0, 0], [0, 0], [0, 0]];
const glyph = (outer: Poly, hole?: Poly | null, detail?: Poly | null): Glyph => ({ outer, hole: hole ?? empty, detail: detail ?? empty });
const ellipse = (rx: number, ry: number): Poly => Array.from({ length: 32 }, (_, i) => [rx * Math.cos(i * Math.PI / 16), ry * Math.sin(i * Math.PI / 16)] as const);
const rect = (x: number, y: number): Poly => [[x, -y], [x, y], [-x, y], [-x, -y]];
const mirror = (points: Poly): Poly => points.map(([x, y]) => [-x, y] as const);
const pair = (a: Glyph, b: Glyph = a) => [a, b] as const;

const dot: Poly = [[-3.8, 9], [3.8, 9], [3.8, 16], [-3.8, 16]];
const question = glyph([[-11, -10], [-6, -15], [5, -15], [10, -12], [12, -7], [10, -2], [4, 3], [3, 6], [-4, 6], [-4, 1], [0, -4], [5, -7], [4, -9], [-4, -9], [-5, -5], [-11, -5]], null, dot);
const exclamation = glyph([[-5.5, -15], [5.5, -15], [3.2, 6], [-3.2, 6]], null, dot);
const smile = glyph([[-11, 5], [0, -9], [11, 5], [6, 9], [0, 0], [-6, 9]]);
const check = glyph([[-12, 0], [-7, -5], [-2, 1], [8, -10], [13, -6], [-2, 12]]);
const laugh = glyph([[-10, -10], [11, -2], [11, 2], [-10, 10], [-12, 5], [1, 0], [-12, -5]]);
const sad = glyph([[-12, 3], [8, -8], [11, -2], [-10, 9]]);
const angry = glyph([[-12, -8], [12, 0], [10, 8], [-12, 0]]);
const cross = glyph([[-12, -8], [-8, -12], [0, -4], [8, -12], [12, -8], [4, 0], [12, 8], [8, 12], [0, 4], [-8, 12], [-12, 8], [-4, 0]]);
const box = glyph(rect(11, 12), rect(6, 7));
const star = glyph([[0, -12], [4, -4], [12, 0], [4, 4], [0, 12], [-4, 4], [-12, 0], [-4, -4]]);
const squint = glyph(rect(10, 2.4));
const focus = (y: number) => glyph(rect(11, 10), rect(7, 6), [[-6, y - 1.6], [6, y - 1.6], [6, y + 1.6], [-6, y + 1.6]]);
const progress = (f: number) => { const x = -9 + 18 * f; return glyph(rect(13, 8), f < 0.995 ? [[x, -4], [9, -4], [9, 4], [x, 4]] : null); };
const bars = (a: number, b: number, c: number) => glyph([[-13, 8], [-13, 8 - a], [-7, 8 - a], [-7, 5], [-3, 5], [-3, 8 - b], [3, 8 - b], [3, 5], [7, 5], [7, 8 - c], [13, 8 - c], [13, 8]]);
const shortBang = glyph([[-4.8, -11], [4.8, -11], [3.1, 4], [-3.1, 4]], null, [[-3.4, 8], [3.4, 8], [3.4, 14], [-3.4, 14]]);
const errorGlyph = glyph([[-12, -11], [1, -11], [-3, -4], [8, -4], [2, 4], [-11, 4]], null, [[1, 8], [12, 8], [12, 12], [1, 12]]);
const lowered = glyph([[-11, 1], [9, -5], [11, 1], [-10, 7]]);
const angryFlat = glyph([[-13, -5], [13, -1], [12, 5], [-13, 2]]);

const glyphs = {
  neutral: pair(glyph(ellipse(6, 7))),
  happy: pair(smile),
  proud: pair(check),
  amused: pair(laugh, glyph(mirror(laugh.outer))),
  curious: pair(question),
  thinking: pair(glyph(rect(13, 8), rect(9, 3)), glyph(rect(10, 8), rect(6, 3))),
  skeptical: pair(glyph(rect(12, 4)), question),
  sad: pair(sad, glyph(mirror(sad.outer))),
  tired: pair(glyph(rect(12, 2.2))),
  angry: pair(angry, glyph(mirror(angry.outer))),
  surprised: pair(glyph(rect(13, 15), rect(8, 10))),
  alert: pair(exclamation),
  panic: pair(cross),
  joySpark: pair(star), joyWide: pair(glyph([[-13, 4], [0, -9], [13, 4], [7, 9], [0, -1], [-7, 9]])),
  checkPending: pair(box), checkLeft: pair(check, box),
  laughLeft: pair(squint, glyph(mirror(laugh.outer))), laughRight: pair(laugh, squint),
  questionLeft: pair(question, box), questionRight: pair(box, question),
  scanA: pair(focus(-3), focus(3)), scanB: pair(focus(3), focus(-3)),
  loadA: pair(progress(0.28), progress(0.68)), loadB: pair(progress(0.82), progress(0.36)),
  loadDone: pair(progress(1)), computeA: pair(bars(7, 15, 10), bars(15, 8, 12)), computeB: pair(bars(12, 7, 15), bars(8, 15, 7)),
  doubtRight: pair(question, glyph(rect(12, 4))),
  droop: pair(lowered, glyph(mirror(lowered.outer))),
  sleepShort: pair(glyph(rect(5, 1.9))), sleepLow: pair(glyph([[-10, 3], [10, 3], [10, 6], [-10, 6]])),
  rejectNarrow: pair(angryFlat, glyph(mirror(angryFlat.outer))),
  surpriseOpen: pair(glyph(rect(14, 15), rect(9, 11)), glyph(rect(10, 13), rect(6, 9))),
  alertLeft: pair(exclamation, shortBang), alertRight: pair(shortBang, exclamation),
  errorLeft: pair(errorGlyph, cross), errorRight: pair(cross, glyph(mirror(errorGlyph.outer))),
} as const;
type GlyphId = keyof typeof glyphs;
export type DigitalEmotion = 'neutral' | 'happy' | 'proud' | 'amused' | 'curious' | 'thinking' | 'skeptical' | 'sad' | 'tired' | 'angry' | 'surprised' | 'alert' | 'panic';

/** Resamples a closed outline to N points, clockwise, starting on its right crossing of y = 0: any two glyphs morph point to point. */
function resample(vertices: Poly): Float32Array {
  const v = vertices.map(q => [q[0], q[1]] as [number, number]);
  let area = 0;
  for (let i = 0; i < v.length; i++) { const a = v[i]!, b = v[(i + 1) % v.length]!; area += a[0] * b[1] - b[0] * a[1]; }
  if (area < 0) v.reverse();
  let best = -Infinity, at = -1, insert: [number, number] | undefined;
  for (let i = 0; i < v.length; i++) {
    const a = v[i]!, b = v[(i + 1) % v.length]!;
    if ((a[1] <= 0 && b[1] >= 0) || (a[1] >= 0 && b[1] <= 0)) {
      const u = a[1] === b[1] ? 0 : -a[1] / (b[1] - a[1]), x = mix(a[0], b[0], u);
      if (x > best) { best = x; at = i; insert = [x, 0]; }
    }
  }
  if (at >= 0 && insert) { v.splice(at + 1, 0, insert); const first = v.splice(0, at + 1); v.push(...first); }
  else { let k = 0; for (let i = 1; i < v.length; i++) if (v[i]![0] > v[k]![0]) k = i; v.push(...v.splice(0, k)); }
  const lengths = v.map((a, i) => Math.hypot(a[0] - v[(i + 1) % v.length]![0], a[1] - v[(i + 1) % v.length]![1]));
  const total = lengths.reduce((a, b) => a + b, 0), out = new Float32Array(N * 2);
  if (total < 0.001) return out;
  let j = 0, start = 0;
  for (let i = 0; i < N; i++) {
    const u = total * i / N;
    while (j < v.length - 1 && start + lengths[j]! <= u) start += lengths[j++]!;
    const a = v[j]!, b = v[(j + 1) % v.length]!, f = (u - start) / Math.max(0.00001, lengths[j]!);
    out[2 * i] = mix(a[0], b[0], f);
    out[2 * i + 1] = mix(a[1], b[1], f);
  }
  return out;
}

type Compiled = readonly [readonly [Float32Array, Float32Array, Float32Array], readonly [Float32Array, Float32Array, Float32Array]];
const compiled = new Map<GlyphId, Compiled>();
const shape = (id: GlyphId): Compiled => {
  let made = compiled.get(id);
  if (!made) {
    made = glyphs[id].map(item => [resample(item.outer), resample(item.hole), resample(item.detail)] as const) as unknown as Compiled;
    compiled.set(id, made);
  }
  return made;
};

/** The stages of each emotion (seconds from its start, glyph), from the bench V18. */
const sequences: Partial<Record<DigitalEmotion, { readonly period: number; readonly repeat?: false; readonly frames: readonly (readonly [number, GlyphId])[] }>> = {
  happy: { period: 5.7, frames: [[0, 'happy'], [0.38, 'joyWide'], [0.72, 'joySpark'], [1.05, 'joySpark'], [1.42, 'happy']] },
  proud: { period: 7.8, repeat: false, frames: [[0, 'checkPending'], [0.38, 'checkPending'], [0.78, 'checkLeft'], [1.1, 'checkLeft'], [1.48, 'proud'], [1.9, 'proud']] },
  amused: { period: 4.7, frames: [[0, 'amused'], [0.38, 'laughLeft'], [0.72, 'amused'], [1.08, 'laughRight'], [1.42, 'amused']] },
  curious: { period: 4.9, frames: [[0, 'curious'], [0.5, 'curious'], [0.92, 'questionLeft'], [1.3, 'questionLeft'], [1.78, 'questionRight'], [2.15, 'questionRight'], [2.55, 'curious']] },
  thinking: { period: 3.85, frames: [[0, 'thinking'], [0.38, 'scanA'], [0.7, 'scanA'], [1.06, 'scanB'], [1.38, 'scanB'], [1.75, 'loadA'], [2.09, 'loadA'], [2.45, 'loadB'], [2.78, 'loadB'], [3.08, 'computeA'], [3.38, 'computeB'], [3.85, 'thinking']] },
  skeptical: { period: 5.5, frames: [[0, 'skeptical'], [0.55, 'skeptical'], [1.05, 'doubtRight'], [1.55, 'doubtRight'], [2.02, 'skeptical']] },
  sad: { period: 7.6, frames: [[0, 'sad'], [0.65, 'droop'], [1.4, 'droop'], [2, 'sad']] },
  tired: { period: 6.4, frames: [[0, 'tired'], [0.55, 'sleepLow'], [1.05, 'sleepShort'], [1.55, 'sleepShort'], [2.15, 'tired']] },
  angry: { period: 5.4, frames: [[0, 'angry'], [0.42, 'rejectNarrow'], [0.9, 'rejectNarrow'], [1.35, 'angry']] },
  surprised: { period: 6.2, frames: [[0, 'surprised'], [0.38, 'surpriseOpen'], [0.85, 'surpriseOpen'], [1.35, 'surprised']] },
  alert: { period: 3.9, frames: [[0, 'alert'], [0.42, 'alertLeft'], [0.8, 'alertLeft'], [1.16, 'alertRight'], [1.54, 'alertRight'], [1.95, 'alert']] },
  panic: { period: 3.5, frames: [[0, 'panic'], [0.38, 'errorLeft'], [0.75, 'errorLeft'], [1.12, 'panic'], [1.48, 'errorRight'], [1.85, 'errorRight'], [2.22, 'panic']] },
};

/** The emotion of the bench each console face shows with digital eyes. */
const EMOTION: Readonly<Partial<Record<FaceId, DigitalEmotion>>> = {
  happy: 'happy', content: 'happy', relieved: 'happy', complete: 'proud', proud: 'proud', determined: 'proud',
  wink: 'amused', mischief: 'amused', laugh: 'amused', curious: 'curious', listening: 'curious',
  thinking: 'thinking', scanning: 'thinking', loading: 'thinking', analyzing: 'thinking', connecting: 'thinking',
  confused: 'skeptical', suspicious: 'skeptical', disgusted: 'skeptical', concerned: 'sad', sad: 'sad', embarrassed: 'sad',
  sleepy: 'tired', yawn: 'tired', bored: 'tired', offline: 'tired', angry: 'angry', furious: 'angry',
  surprised: 'surprised', shocked: 'surprised', alert: 'alert', panic: 'panic', dizzy: 'panic', glitch: 'panic', error: 'panic',
};
export const digitalEmotion = (face: FaceId | undefined): DigitalEmotion => (face && EMOTION[face]) || 'neutral';

/** Stage of an emotion's sequence at `elapsed` s: the glyphs on each side of it and how far between (0 at rest on a stage). */
export function digitalStage(emotion: DigitalEmotion, elapsed: number): { a: GlyphId; b: GlyphId; f: number } {
  const sequence = sequences[emotion];
  if (!sequence) return { a: emotion, b: emotion, f: 0 };
  let t = Math.max(0, elapsed);
  if (sequence.repeat !== false) t %= sequence.period;
  const frames = sequence.frames;
  if (t >= frames.at(-1)![0]) return { a: frames.at(-1)![1], b: frames.at(-1)![1], f: 0 };
  let j = 0;
  while (j < frames.length - 2 && t >= frames[j + 1]![0]) j++;
  const [ta, a] = frames[j]!, [tb, b] = frames[j + 1]!;
  return { a, b, f: smooth((t - ta) / Math.max(0.001, tb - ta)) };
}

/** Morphs between glyph stages are drawn in this many steps: the repaint follows the screen's cadence. */
const STEPS = 3;
/** Seconds of a blink of the digital eyes (as long as the round ones'). */
const BLINK = 0.48;

/**
 * The digital eyes of one screen: remembers the expression shown and since when, so that its
 * sequence starts with it. `key` is part of the screen's frame signature.
 */
export class DigitalEyes {
  private face: FaceId | undefined;
  private since = 0;
  private blinkAt = -Infinity;

  /** Follows the face of the view; blinks and lip-sync mouths keep the expression under them. */
  show(face: FaceId | undefined, seconds: number) {
    if (face === 'blink') {
      // The glyphs flatten and come back: their own blink (an expression's opening is in its glyph).
      if (seconds - this.blinkAt >= BLINK) this.blinkAt = seconds;
      return;
    }
    if (!face || facePoses[face]?.mouthOnly || face === this.face) return;
    this.face = face;
    this.since = seconds;
  }

  private stage(seconds: number) {
    const stage = digitalStage(digitalEmotion(this.face), seconds - this.since);
    return { ...stage, f: Math.round(stage.f * STEPS) / STEPS };
  }

  /** How shut the eyes are at `seconds` (0 open, 1 a line), by whole steps of the screen's cadence. */
  private shut(seconds: number) {
    const since = seconds - this.blinkAt;
    if (since < 0 || since >= BLINK) return 0;
    return Math.sin(Math.PI * Math.min(1, (Math.floor(since * 5) + 0.5) / 5 / BLINK));
  }

  key(seconds: number) {
    const { a, b, f } = this.stage(seconds);
    const shut = this.shut(seconds);
    return (f === 0 ? a : `${a}>${b}:${f}`) + (shut ? `|${shut.toFixed(2)}` : '');
  }

  paint(g: G, frame: FaceFrame, seconds: number, cx: number, cy: number, size: number, ink: string, background: string, marks: typeof drawMark) {
    const p = frame.pose as readonly number[];
    const { a, b, f } = this.stage(seconds);
    const visible = clamp(p[13] ?? 1, 0, 1);
    g.save();
    g.translate(cx, cy);
    g.strokeStyle = g.fillStyle = ink;
    g.lineCap = g.lineJoin = 'round';
    if (visible > 0.01) {
      g.save();
      g.globalAlpha = visible;
      g.scale(size / 76, size / 76);
      g.save();
      g.translate(0, -23);
      g.rotate(p[11] ?? 0);
      eyes(g, p, shape(a), shape(b), f, 76 / size, ink, background, this.shut(seconds));
      g.restore();
      g.translate(0, 31);
      mouth(g, p, a === 'panic' || a.startsWith('error') || b.startsWith('error') ? 1 : 0);
      g.restore();
    }
    g.scale(size, size);
    g.lineWidth = 0.09;
    for (const mark of frame.marks) {
      g.globalAlpha = mark.alpha;
      marks(g, mark.mark, visible > 0.5);
    }
    g.restore();
  }
}

const GAZE = 7.5;
function eyes(g: G, p: readonly number[], from: Compiled, to: Compiled, f: number, minLine: number, ink: string, background: string, shut: number) {
  // A blink flattens the glyphs into a line.
  const live = 1 - shut;
  const x0 = clamp(p[14] ?? 0, -1, 1), y0 = clamp(p[15] ?? 0, -1, 1), n = Math.max(1, Math.hypot(x0, y0));
  const lookX = x0 / n * GAZE * live, lookY = y0 / n * GAZE * live;
  for (let side = 0; side < 2; side++) {
    const sign = 2 * side - 1, x = sign * 32 * (p[10] ?? 1), y = sign * 3 * (p[2] ?? 0);
    const parts = [0, 1, 2].map(k => {
      const out = new Float32Array(N * 2), a = from[side]![k]!, b = to[side]![k]!;
      for (let i = 0; i < out.length; i++) out[i] = mix(a[i]!, b[i]!, f);
      return out;
    });
    const trace = (pts: Float32Array, part: boolean) => {
      g.beginPath();
      for (let j = 0; j < N; j++) {
        const angle = j * Math.PI * 2 / N;
        const xx = x + lookX + mix(part ? 0 : 10 * Math.cos(angle), pts[j * 2]!, live);
        const yy = y + lookY + mix(part ? 0 : Math.max(1.5, minLine * 0.5) * Math.sin(angle), pts[j * 2 + 1]!, live);
        if (j === 0) g.moveTo(xx, yy);
        else g.lineTo(xx, yy);
      }
      g.closePath();
    };
    g.save();
    g.fillStyle = ink;
    trace(parts[0]!, false);
    g.fill();
    g.clip();
    g.fillStyle = background;
    trace(parts[1]!, true);
    g.fill();
    g.restore();
    if (live > 0.005) {
      g.fillStyle = ink;
      trace(parts[2]!, true);
      g.fill();
    }
    const brow = p[3] ?? 0;
    if (brow > 0.035) {
      const strength = clamp(brow, 0, 1), h = y - 21, offset = sign * (p[4] ?? 0) * 6;
      g.lineWidth = Math.max(minLine, 3.8 * Math.sqrt(strength));
      g.beginPath();
      g.moveTo(x - 10 * strength, h - offset * strength);
      g.lineTo(x + 10 * strength, h + offset * strength);
      g.stroke();
    }
  }
}

/** Her line: the smile bends it, talking opens it; an alarm makes it angular. */
function mouth(g: G, p: readonly number[], alarm: number) {
  const smileAmount = p[5] ?? 0, w = 13 * (p[7] ?? 1), h = clamp(p[6] ?? 0, 0, 1.5) * 15, yy = smileAmount * 15, zig = alarm * 4;
  g.lineWidth = 5.5;
  g.beginPath();
  g.moveTo(-w, 0);
  g.quadraticCurveTo(-w * (0.25 + 0.35 * (1 - alarm)), yy * 0.65 - h * 0.3, -w * 0.46, yy * 0.75 - h * 0.3 + zig);
  g.lineTo(w * 0.46, yy * 0.75 - h * 0.3 - zig);
  g.quadraticCurveTo(w * (0.25 + 0.35 * (1 - alarm)), yy * 0.65 - h * 0.3, w, 0);
  g.quadraticCurveTo(w * 0.68, yy + h * 1.15, w * 0.46, yy + h * 1.18 + zig);
  g.lineTo(-w * 0.46, yy + h * 1.18 - zig);
  g.quadraticCurveTo(-w * 0.68, yy + h * 1.15, -w, 0);
  g.stroke();
}
