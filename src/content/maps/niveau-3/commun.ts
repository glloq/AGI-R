// Level 3, « Relève de nuit » (docs/204, ADR 0276): its plan and what its rooms share. The helpers
// of levels 1 and 2 (signs, boxes, reactions) are used as they are.
import type { Entity, FloorPlanInput } from '../../room';
import { flat, room, WALL, zia, zone, type Rect, type Way } from '../niveau-1/commun';
import type { Step } from '../../reactions';
import type { Prefab } from '../../prefabs';
import { rotateEntity } from '../../room-edit';
export { box, INK, NAVY, PAPER, YELLOW } from '../niveau-2/commun';

/** Each room as a box [x, z, width, depth], for its decor, its zone and the tests. */
export const ROOMS = {
  capsules: [-5, 8, 10, 6], hangar: [-10, -8, 20, 16], transfo: [-4, -14, 8, 6], guichet: [-9.2, -12.4, 4.8, 4.4], aeration: [-16, -8, 6, 8], serveurs: [-16, 0, 6, 8],
  reception: [10, 0, 6, 8], repos: [10, -8, 6, 8],
} as const satisfies Record<string, Rect>;
export type Room3 = keyof typeof ROOMS;

/** The three ducts: C1 from CLERK to the aeration, C2 over the hangar (the one with the windows), C3 out. */
export const DUCTS = { air: 'air', view: 'vue', out: 'fin' } as const;
export const HATCH = { air: 'plan-duct-air-hatch-1', view: 'plan-duct-vue-hatch-1', out: 'plan-duct-fin-hatch-1' } as const;
/** Where the word of the level reads: R-01 folded, in front of the middle window of C2 (`rayonnages.ts`). */
export const VIEWPOINT = { x: 0, z: 3, floor: 2 } as const;

/** The colour of each step, on the floor and on its signs. */
export const STEP = { power: '#4aa8ff', clerk: '#ffa23d', air: '#ffe15a', servers: '#4fe09a', duct: '#ff7a78', out: '#f2f6f8' } as const;

/**
 * The plan, north up (x east, z south):
 *
 *     z -14                 ┌CLERK┐ ┌Transformateur┐
 *     z -8 ┌─────────────┬──┴──↑──┴─┴──────↑───────┴──┬──────────┐
 *          │ Aération ←C1│  Hangar : allée du nord    ↑gate      │
 *          │  └──C2, up──┼─┐ ═══ rows of racks ═══    │  Repos   │
 *     z 0  ├────↓────────┤ │ ═══   (the maze)  ═══    ├────↑─────┤
 *          │ Serveurs    │ │                          → Réception│
 *          │             │ └──C2, 2 m up, three windows ┼──┐     │
 *     z 8  └─────────────┴──────┬────↑──────┬───────────┴──────────┘
 *     z 14                      └ Capsules ─┘
 */
export function niveau3Plan(): FloorPlanInput {
  const none = { fixtures: { kind: 'none' as const } };
  const concrete = (tint: string) => ({ material: 'concrete' as const, tint });
  const slide = (id: string, x: number, z: number, auto = true) => ({ id, x, z, kind: 'door' as const, width: 1.1, auto, look: 'industrial' as const, motion: 'slide2' as const, frame: 'metal' as const });
  return {
    version: 1, height: 4, wall: WALL,
    // Eight rooms: the level draws only those in sight (docs/162). `dark` where a lamp on from the
    // start would otherwise give the room the full ambience of the level.
    rooms: [
      room('piece-1', 'Hangar', ROOMS.hangar, 'technical', { ...none, light: 'dark', floor: concrete('#7d8589'), walls: { material: 'plaster', tint: '#465866' }, ceiling: { material: 'panels', tint: '#3c4a55' } }),
      room('transfo', 'Local transformateur', ROOMS.transfo, 'technical', { ...none, light: 'dark', height: 3.4, floor: concrete('#8a8574'), walls: { material: 'plaster', tint: '#c9b98c' }, ceiling: { material: 'panels', tint: '#6f6a5c' } }),
      room('guichet', 'Guichet de nuit', ROOMS.guichet, 'office', { ...none, light: 'dark', height: 2.8, floor: { material: 'linoleum', tint: '#8f7f6a' }, walls: { material: 'plaster', tint: '#b98f5e' }, ceiling: { material: 'ceiling-tiles' } }),
      room('aeration', 'Aération', ROOMS.aeration, 'technical', { ...none, floor: { material: 'tread-plate', tint: '#7b868c' }, walls: { material: 'panels', tint: '#93a3a8' }, ceiling: { material: 'panels', tint: '#4d5a60' } }),
      room('serveurs', 'Serveurs', ROOMS.serveurs, 'lab', { ...none, floor: { material: 'linoleum', tint: '#6d8494' }, walls: { material: 'plaster', tint: '#a9c0cc' }, ceiling: { material: 'panels', tint: '#5b6c78' } }),
      room('reception', 'Réception de nuit', ROOMS.reception, 'office', { ...none, floor: { material: 'checker', tint: '#b7ab97' }, walls: { material: 'wallpaper', tint: '#8f7c86' }, ceiling: { material: 'ceiling-tiles' } }),
      room('capsules', 'Capsules de relève', ROOMS.capsules, 'storage', { ...none, height: 3, floor: concrete('#8b9091'), walls: { material: 'plaster', tint: '#b9b7a8' }, ceiling: { material: 'panels', tint: '#7b8184' } }),
      room('repos', 'Repos de l’équipe de nuit', ROOMS.repos, 'lounge', { ...none, height: 3, floor: { material: 'carpet-tiles', tint: '#6b6f96' }, walls: { material: 'plaster', tint: '#575c86' }, ceiling: { material: 'panels', tint: '#3d4163' } }),
    ],
    ducts: [
      { id: DUCTS.air, points: [[-8.5, -9.8], [-12, -9.8], [-12, -6]], hatch: [true, false], levels: [0, 0, 0], leds: true },
      { id: DUCTS.view, points: [[-15, -6], [-15, -3], [-11.5, -3], [-9, -3], [-9, 3], [-5, 3], [5, 3], [9, 3], [14, 3], [14, 6]], hatch: [true, false], levels: [0, 1, 2, 2, 2, 2, 2, 1, 1, 0], incline: true },
      // It seems to go on for good: the level ends on the way.
      { id: DUCTS.out, points: [[-4.9, -10.5], [-4.9, -21.5]], hatch: [true, false], capped: [false, true] },
    ],
    doors: [
      slide('capsules', 0, 8), slide('transfo', 0, -8), slide('guichet', -6.8, -8), slide('serveurs', -13, 0, false),
      { id: 'hall', x: 10, z: 1, kind: 'sliding', width: 0.9, height: 2.1, auto: false },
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

/** A logic block of the level, out of sight behind the capsules. */
export const gate = (id: string, label: string, mechanism: object): Entity => ({ id, label, position: [4, 2.8, 13.8], size: [0.15, 0.15, 0.15], color: '#adceff', solid: false, backstage: true, mechanism } as unknown as Entity);

/** An assembly of the Lab set in the level: `<name>-<id>`, its wall end at (x, z), turned by quarter turns. */
export function assembly(prefab: Prefab, name: string, [x, z]: readonly [number, number], turns: 0 | 2 = 0) {
  const scoped = (id: string) => `${name}-${id}`, way = turns ? -1 : 1;
  return {
    entities: prefab.entities.map(entity => {
      const made = rotateEntity(entity, turns), [dx, y, dz] = entity.position;
      return { ...made, id: scoped(entity.id), assembly: name, position: [x + way * dx, y, z + way * dz],
        ...(made.particles ? { particles: made.particles.map(jet => (jet.on ? { ...jet, on: scoped(jet.on) } : jet)) } : {}) } as Entity;
    }),
    links: (prefab.links ?? []).map(link => ({ ...link, from: scoped(link.from), to: scoped(link.to), input: (link.input ?? 'in') as 'in' })),
  };
}

/** Something made of a plain material. */
export const thing = (id: string, label: string, position: readonly number[], size: readonly number[], color: string, surface: object): Entity =>
  ({ id, label, position: [...position], size: [...size], color, solid: false, surface: { material: 'concrete', tint: color, ...surface } } as Entity);

export type Bar = readonly [centre: readonly number[], size: readonly number[]];
/**
 * Many bars as few objects, twelve at a time (the most boxes an object holds): the boards
 * are only looked at, they stop neither R-01, nor the camera, nor the light.
 */
export function bars(id: string, label: string, color: string, surface: object, all: readonly Bar[]): Entity[] {
  return Array.from({ length: Math.ceil(all.length / 12) }, (_, k) => {
    const some = all.slice(k * 12, (k + 1) * 12), axes = [0, 1, 2] as const;
    const low = axes.map(axis => Math.min(...some.map(([at, size]) => at[axis]! - size[axis]! / 2)));
    const size = axes.map(axis => Math.max(...some.map(([at, bar]) => at[axis]! + bar[axis]! / 2)) - low[axis]!);
    const share = (axis: number, value: number) => Math.min(1, Math.max(0, (value - low[axis]!) / size[axis]!));
    return {
      ...thing(`${id}-${k}`, label, axes.map(axis => low[axis]! + size[axis]! / 2), size, color, surface),
      solid: true, mesh: { robot: false, camera: false, optics: false },
      colliders: some.map(([at, bar]) => ({ min: axes.map(axis => share(axis, at[axis]! - bar[axis]! / 2)), max: axes.map(axis => share(axis, at[axis]! + bar[axis]! / 2)) })),
    } as unknown as Entity;
  });
}
