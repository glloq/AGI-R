/**
 * ZIA on the screens of the room (lot Z-2, docs/72; greg 2026-12-10, answers 104, 105, 111):
 * any screen of the kit may show the face of ZIA, centred and fitted to its format, in one of
 * three tints. Pure geometry and colours: shared by the schema, the runtime and the view.
 */

import { aiCast, type AiCastId } from './ai-cast';

type Vec3 = readonly [number, number, number];

export const ziaTints = ['green', 'amber', 'blue'] as const;
export type ZiaTint = (typeof ziaTints)[number];
export const ziaTintWords: Readonly<Record<ZiaTint, string>> = { green: 'Vert phosphore', amber: 'Ambre', blue: 'Bleu' };
/** Ink and background of each tint (green: the terminal's own). */
export const ziaColours: Readonly<Record<ZiaTint, { readonly ink: string; readonly background: string }>> = {
  green: { ink: '#a6ff3a', background: '#041a0b' },
  amber: { ink: '#ffb43a', background: '#1a0f04' },
  blue: { ink: '#5ad2ff', background: '#04121a' },
};

/** Lot IA-1: ink and background of a screen: her tint for ZIA, the own colours of another cast member. */
export function screenColours(zia: { readonly tint?: ZiaTint | undefined; readonly who?: AiCastId | undefined } | undefined) {
  const who = zia?.who;
  return who && who !== 'zia' ? { ink: aiCast[who].ink, background: aiCast[who].background } : ziaColours[zia?.tint ?? 'green'];
}

/** The lit glass of a screen in its entity box (local axes, front +Z, centred on the box). */
export interface ZiaScreenRect { readonly center: Vec3; readonly width: number; readonly height: number }

/** Where each screen of the kit draws its glass (the `light` face of its builder), as a function of its size. */
const RECTS = {
  monitor: ([w, h, d]: Vec3) => {
    const bar = 0.05 * Math.min(w, h);
    return { center: [0, 0.16 * h, 0.05 * d], width: w - 2 * bar, height: 0.68 * h - 2 * bar };
  },
  'tv-stand': ([w, h, d]: Vec3) => ({ center: [0, 0.22 * h, -0.04 * d], width: 0.86 * w, height: 0.46 * h }),
  'patient-monitor': ([w, h, d]: Vec3) => ({ center: [-0.12 * w, 0.03 * h, 0.4 * d], width: 0.64 * w, height: 0.58 * h }),
  'video-conference-screen': ([w, h, d]: Vec3) => ({ center: [0, 0, 0.2 * d], width: 0.96 * w, height: 0.76 * h }),
  'room-booking-panel': ([w, h, d]: Vec3) => ({ center: [0, 0, 0.3 * d], width: 0.8 * w, height: 0.82 * h }),
  // ZIA-NOEUDS-9 (greg 2026-12-18): a bare plane of any size, its glass almost to the edge.
  'screen-plane': ([w, h, d]: Vec3) => ({ center: [0, 0, 0.5 * d], width: 0.98 * w, height: 0.98 * h }),
  // The middle screen of the wall of nine.
  'monitor-wall': ([w, h, d]: Vec3) => ({ center: [0, 0.1 * h, 0.1 * d], width: 0.94 * w / 3, height: 0.92 * 0.78 * h / 3 }),
} satisfies Record<string, (size: Vec3) => ZiaScreenRect>;

export type ZiaScreenModel = keyof typeof RECTS;
/** The kit's screens that ZIA can show on, in the order the Lab offers them. */
export const ziaScreenModels = Object.keys(RECTS) as ZiaScreenModel[];
export const isZiaScreenModel = (model: string | undefined): model is ZiaScreenModel => model !== undefined && Object.hasOwn(RECTS, model);

/** The glass of a ZIA screen, a little in front of the drawn one so that it covers it. */
export function ziaScreenRect(model: ZiaScreenModel, size: Vec3): ZiaScreenRect {
  const rect = RECTS[model](size);
  return { center: [rect.center[0], rect.center[1], rect.center[2] + 0.004], width: rect.width, height: rect.height };
}

/** Canvas of a ZIA screen: 96 pixels high, as wide as its format asks (64 to 256); `scale` 2 for a score board (Z-13). */
export function ziaCanvasSize(rect: Pick<ZiaScreenRect, 'width' | 'height'>, scale = 1): [number, number] {
  const height = 96 * scale;
  return [Math.max(64 * scale, Math.min(256 * scale, Math.round(height * rect.width / Math.max(0.01, rect.height) / 2) * 2)), height];
}
