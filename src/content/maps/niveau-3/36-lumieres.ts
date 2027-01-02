// Level 3: the location lights of the racks, and the three windows of duct C2 they are seen from.
// Four circuits come on one after the other as the level is put back to work; all of them on, the
// word reads from the middle window, and from nowhere else (`rayonnages.ts`). The music grows with them.
import type { Entity, Room } from '../../room';
import type { NiveauPart } from '../niveau-1/commun';
import { nightLinks, nightSpeakers } from './musique';
import { bars, thing, VIEWPOINT, type Bar } from './commun';
import { DECOYS, SIGNBOARDS, WORD } from './rayonnages';

const OFF = '#283646', ON = '#ffd24a';
const light = (id: string, label: string, position: readonly number[], size: readonly number[]) => ({ ...thing(id, label, position, size, OFF, { emission: 0 }), color: ON });

/** What turns each circuit on. */
export const CIRCUITS = [['A', 'secteur'], ['B', 'clerk'], ['C', 'baies-cooling'], ['D', 'reseau']] as const;
/** The lights of a circuit: one in four of the word, one in four of the others. */
const lamps = (circuit: number) => [
  ...WORD.flatMap((_, k) => (k % 4 === circuit ? [`rail-${k}`] : [])), ...DECOYS.flatMap((_, k) => (k % 4 === circuit ? [`temoin-${k}`] : [])),
];

export const clips = CIRCUITS.map(([name], circuit) => {
  const track = (id: string, property: string, off: unknown, on: unknown) =>
    ({ id, enabled: true, type: 'keys', targets: lamps(circuit), property, keys: [{ t: 0, v: off }, { t: 0.2, v: off }, { t: 0.45, v: on }] });
  return {
    id: `secteur-${circuit}`, label: `Circuit ${name}`, duration: 0.55, loop: 'none', end: 'hold', autoplay: false,
    tracks: [track('couleur', 'material.color', OFF, ON), track('lumiere', 'material.emission', 0, 1.6)],
  };
});

// ---- The windows ------------------------------------------------------------------------------------

/** The stretch of C2 whose north side is opened, the middle of each window and its width between posts. */
const OPEN = [-5, 5] as const, WINDOWS = [-3.25, 0, 3.25] as const, WINDOW = 0.56;
/** Low enough for the bottom of the word, close to the window, to show over it. */
const SILL = VIEWPOINT.floor + 0.1;
const SIDE = { z: VIEWPOINT.z - 0.325, y0: VIEWPOINT.floor, y1: VIEWPOINT.floor + 0.39 } as const;

/** C2 is « the red duct »: painted so, and clear enough to be seen from below in a dark room. */
const painted = (entity: Entity): Entity => (/^plan-duct-vue-(roof-|climb-)?\d+$/.test(entity.id) && entity.surface
  ? { ...entity, color: '#b4493f', surface: { ...entity.surface, tint: '#b4493f', emission: 0.04, faces: { ...entity.surface.faces, bottom: { material: 'plaster', tint: '#a8443b', emission: 0.04 } } } } as Entity : entity);

/** The plan, its duct C2 without the plain north side between -5 and 5 m: `windows` puts it back with three openings. */
export function openedDuct(structure: Room): Room {
  let removed = 0;
  const entities = structure.entities.map(entity => {
    if (!entity.id.startsWith('plan-duct-vue') || !entity.colliders) return entity;
    const at = (axis: 0 | 1 | 2, value: number) => entity.position[axis] + (value - 0.5) * entity.size[axis];
    const near = (a: number, b: number) => Math.abs(a - b) < 0.02;
    const colliders = entity.colliders.filter(({ min, max }) => {
      const plain = near(at(0, min[0]!), OPEN[0]) && near(at(0, max[0]!), OPEN[1]) && at(1, min[1]!) > 1.9 && at(1, max[1]!) - at(1, min[1]!) > 0.3 && at(2, max[2]!) < VIEWPOINT.z - 0.2;
      if (plain) removed++;
      return !plain;
    });
    return colliders.length === entity.colliders.length ? entity : { ...entity, colliders };
  }).map(painted);
  if (removed !== 1) throw new Error(`Conduit C2 : ${removed} paroi à ouvrir au lieu d’une ; revoir openedDuct après un changement du plan.`);
  return { ...structure, entities };
}

function windows(): Entity[] {
  const height = SIDE.y1 - SIDE.y0, middle = (SIDE.y0 + SIDE.y1) / 2, tint = '#8d989f';
  const sheet = (id: string, label: string, x0: number, x1: number, y0: number, y1: number): Entity =>
    ({ id, label, position: [(x0 + x1) / 2, (y0 + y1) / 2, SIDE.z], size: [x1 - x0, y1 - y0, 0.05], color: tint, solid: true, surface: { material: 'panels', tint: '#a7b0b5', scale: 0.5 } } as Entity);
  const edges = [OPEN[0], ...WINDOWS.flatMap(x => [x - WINDOW / 2, x + WINDOW / 2]), OPEN[1]];
  return [
    ...[0, 1, 2, 3].map(k => sheet(`tole-${k}`, 'Paroi du conduit C2', edges[2 * k]!, edges[2 * k + 1]!, SIDE.y0, SIDE.y0 + height)),
    ...WINDOWS.flatMap((x, k) => [
      sheet(`bord-${k}-0`, `Fenêtre ${k + 1}, appui`, x - WINDOW / 2, x + WINDOW / 2, SIDE.y0, SILL),
      sheet(`bord-${k}-1`, `Fenêtre ${k + 1}, linteau`, x - WINDOW / 2, x + WINDOW / 2, middle + 0.099, SIDE.y1),
      ...[-0.22, 0.22].map((dx, side) => sheet(`grille-${k}-${side * 2}`, `Fenêtre ${k + 1}, barreau`, x + dx - 0.009, x + dx + 0.009, SILL, middle + 0.099)),
    ]),
  ];
}

export default {
  entities: ({ structure, add }) => {
    add(
      ...nightSpeakers(structure),
      ...windows(),
      ...WORD.map(({ at, size }, k) => light(`rail-${k}`, `Réglette d’emplacement ${k + 1}`, at, size)),
      ...DECOYS.map(({ at, size }, k) => light(`temoin-${k}`, `Voyant d’emplacement ${k + 1}`, at, size)),
      ...SIGNBOARDS.map((some, k) => bars(`bandeau-${k}`, 'Bandeau lumineux des rayonnages', '#1c2731', { material: 'plaster' }, some.map(({ at, size }): Bar => [at, size]))).flat(),
      ...CIRCUITS.map(([name], k) => ({ id: `ctrl-${k}`, label: `Éclairage ${name}`, position: [-0.5 + k, 2.7, 13.8], size: [0.15, 0.15, 0.15], color: '#adceff', solid: false, backstage: true, mechanism: { type: 'animation', clip: `secteur-${k}`, mode: 'follow' } }) as unknown as Entity),
    );
  },
  links: [...CIRCUITS.map(([, signal], k) => ({ from: signal, to: `ctrl-${k}`, input: 'start' as const })), ...nightLinks],
} satisfies NiveauPart;
