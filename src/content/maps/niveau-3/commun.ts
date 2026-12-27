// Level 3, « Relève de nuit » (docs/204, ADR 0276): its plan and what its rooms share. The helpers
// of levels 1 and 2 (signs, boxes, reactions) are used as they are.
import type { Entity, FloorPlanInput } from '../../room';
import { flat, room, WALL, zia, zone, type Rect, type Way } from '../niveau-1/commun';
import type { Step } from '../../reactions';
export { box, INK, NAVY, PAPER, YELLOW } from '../niveau-2/commun';

/** Each room as a box [x, z, width, depth], for its decor, its zone and the tests. */
export const ROOMS = {
  capsules: [-5, 8, 10, 6], hangar: [-10, -8, 20, 16], disjoncteurs: [-16, -8, 6, 8], serveurs: [-16, 0, 6, 8],
  reception: [10, 0, 6, 8], repos: [10, -8, 6, 8],
} as const satisfies Record<string, Rect>;
export type Room3 = keyof typeof ROOMS;

/** The three ducts: C1 to the breakers, C2 over the hangar (the one with the windows), C3 out. */
export const DUCTS = { breakers: 't', view: 'vue', out: 'fin' } as const;
export const HATCH = { breakers: 'plan-duct-t-hatch-1', view: 'plan-duct-vue-hatch-1', out: 'plan-duct-fin-hatch-1' } as const;
/** Where the word of the level reads: R-01 folded, in front of the middle window of C2 (`fragments.ts`). */
export const VIEWPOINT = { x: 0, z: 3, floor: 2 } as const;
/** The procedure photographed before C1 and shown to the reader of the breakers. */
export const PROCEDURE = 'pr-h03';

/** The colour of each step, on the floor and on its signs. */
export const STEP = { power: '#4aa8ff', clerk: '#ffa23d', breakers: '#ffe15a', servers: '#4fe09a', duct: '#ff7a78', out: '#f2f6f8' } as const;

/**
 * The plan, north up (x east, z south):
 *
 *     z -8 ┌─────────────┬───────────────────────────┬──────────┐
 *          │Disjoncteurs │  Hangar     01 transfo    │  Repos   │
 *          │        ←C1──┼──┐                        │(facult.) │
 *     z 0  ├────↓────────┤  │  CLERK                 ├────↑─────┤
 *          │ Serveurs    │                           →Réception │
 *          │  └──C2, 2 m up, three windows ──────────┼──┐       │
 *     z 8  └─────────────┴──────┬────↑──────┬─C3 →───┴──────────┘
 *                               │ Capsules  │
 *     z 14                      └───────────┘
 */
export function niveau3Plan(): FloorPlanInput {
  const none = { fixtures: { kind: 'none' as const } };
  const concrete = (tint: string) => ({ material: 'concrete' as const, tint });
  const sliding = (id: string, x: number, z: number) => ({ id, x, z, kind: 'sliding' as const, width: 0.9, height: 2.1, auto: false });
  return {
    version: 1, height: 4, wall: WALL,
    // Six rooms: the level draws only those in sight (docs/162).
    rooms: [
      room('piece-1', 'Hangar', ROOMS.hangar, 'technical', { ...none, floor: concrete('#7d8589'), walls: { material: 'plaster', tint: '#465866' }, ceiling: { material: 'panels', tint: '#3c4a55' } }),
      room('serveurs', 'Serveurs', ROOMS.serveurs, 'lab', { ...none, floor: { material: 'linoleum', tint: '#6d8494' }, walls: { material: 'plaster', tint: '#a9c0cc' }, ceiling: { material: 'panels', tint: '#5b6c78' } }),
      room('disjoncteurs', 'Disjoncteurs', ROOMS.disjoncteurs, 'technical', { ...none, floor: concrete('#8a8574'), walls: { material: 'plaster', tint: '#cdbf96' }, ceiling: { material: 'panels', tint: '#6f6a5c' } }),
      room('reception', 'Réception de nuit', ROOMS.reception, 'office', { ...none, floor: { material: 'checker', tint: '#b7ab97' }, walls: { material: 'wallpaper', tint: '#8f7c86' }, ceiling: { material: 'ceiling-tiles' } }),
      room('capsules', 'Capsules de relève', ROOMS.capsules, 'storage', { ...none, height: 3, floor: concrete('#8b9091'), walls: { material: 'plaster', tint: '#b9b7a8' }, ceiling: { material: 'panels', tint: '#7b8184' } }),
      room('repos', 'Repos de l’équipe de nuit', ROOMS.repos, 'lounge', { ...none, height: 3, floor: { material: 'carpet-tiles', tint: '#6b6f96' }, walls: { material: 'plaster', tint: '#575c86' }, ceiling: { material: 'panels', tint: '#3d4163' } }),
    ],
    ducts: [
      { id: DUCTS.breakers, points: [[-7, 1], [-7, -4], [-12, -4]], hatch: [true, false], levels: [0, 0, 0], leds: true },
      { id: DUCTS.view, points: [[-14, 6], [-14, 3], [-9, 3], [-5, 3], [5, 3], [9, 3], [14, 3], [14, 6]], hatch: [true, false], levels: [0, 1, 1, 2, 2, 1, 1, 0], incline: true },
      { id: DUCTS.out, points: [[2, 6], [9, 6]], hatch: [true, false], belt: 1.5 },
    ],
    doors: [
      { id: 'capsules', x: 0, z: 8, kind: 'door', width: 1.1, auto: true, look: 'industrial', motion: 'slide2', frame: 'metal' },
      sliding('baie', -13, 0), sliding('hall', 10, 1),
      { id: 'repos', x: 11.6, z: 0, kind: 'door', width: 1.1, auto: true, look: 'office', motion: 'slide', frame: 'metal' },
    ],
  };
}

/** The zone of a whole room. */
export const room3Zone = (place: Room3) => {
  const [x, z, width, depth] = ROOMS[place];
  return zone(`zone-${place}`, `Zone · ${place}`, [x + width / 2, 0.5, z + depth / 2], [width - 0.2, 1, depth - 0.2]);
};

/** Words that glow by themselves: they read in the dark, whatever the lamp of R-01 does. */
export const lit = (id: string, text: string, at: readonly [number, number, number], way: Way, size: readonly [number, number], color = '#a4e7ff', background?: string): Entity =>
  flat(id, `Panneau lumineux · ${text.replaceAll('\n', ' ')}`.slice(0, 80), at, way, size,
    { content: 'text', text, ...(background ? { textStyle: { font: 'condensed', bold: true, align: 'center', background } } : {}) },
    { color, surface: { material: 'concrete', tint: color, emission: 1 } });

/** A lamp of the level, dark until a wire feeds it; no shadow of its own. */
export const lamp = (id: string, label: string, at: readonly [number, number, number], [intensity, range]: readonly [number, number], color = '#ffe5ad'): Entity => ({
  id, label, position: [...at], size: [0.36, 0.06, 0.12], color, solid: false,
  mechanism: { type: 'light', kind: 'point', style: 'strip', intensity, range, on: false, shadows: false },
} as unknown as Entity);

/** Bleu, who keeps the hangar at night: short, tired, precise. */
export const bleu = (text: string, mood?: Parameters<typeof zia>[1]): Step => zia(text, mood, { who: 'bleu' });
