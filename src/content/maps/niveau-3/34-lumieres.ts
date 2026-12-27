// Level 3: the lights hung in the hangar, and the three windows of duct C2 they are seen from.
// Four circuits come on one after the other as the level is put back to work; all of them on, the
// word reads from the middle window, and from nowhere else (`fragments.ts`).
import type { Entity, Room } from '../../room';
import type { NiveauPart } from '../niveau-1/commun';
import { VIEWPOINT } from './commun';
import { BEACONS, GANTRY, HANGERS, POSTS, STRIPS, TIES } from './fragments';

const OFF = '#283646', ON = '#ffd24a';
const thing = (id: string, label: string, position: readonly number[], size: readonly number[], color: string, surface: object): Entity =>
  ({ id, label, position: [...position], size: [...size], color, solid: false, surface: { material: 'concrete', tint: color, ...surface } } as Entity);
const light = (id: string, label: string, position: readonly number[], size: readonly number[]) => ({ ...thing(id, label, position, size, OFF, { emission: 0 }), color: ON });
const METAL = { roughness: 0.91 };

type Bar = readonly [centre: readonly number[], size: readonly number[]];
/**
 * Many bars as few objects, twelve at a time (the most boxes an object holds): the rods and the
 * reflectors are only looked at, they stop neither R-01, nor the camera, nor the light.
 */
function bars(id: string, label: string, color: string, surface: object, all: readonly Bar[]): Entity[] {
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

/** What turns each circuit on. */
export const CIRCUITS = [['A', 'secteur'], ['B', 'formation'], ['C', 'puissance'], ['D', 'reseau']] as const;
const lamps = (circuit: number) => ({
  beacons: BEACONS.flatMap((row, k) => (row[4] === circuit ? [`balise-${k}`] : [])),
  strips: STRIPS.flatMap((row, k) => (row[5] === circuit ? [`rail-${k}`] : [])),
});

export const clips = CIRCUITS.map(([name], circuit) => {
  const { beacons, strips } = lamps(circuit);
  const track = (id: string, targets: string[], property: string, from: number, to: number, off: unknown, on: unknown) =>
    ({ id, enabled: true, type: 'keys', targets, property, keys: [{ t: 0, v: off }, { t: from, v: off }, { t: to, v: on }] });
  return {
    id: `secteur-${circuit}`, label: `Circuit ${name}`, duration: 0.55, loop: 'none', end: 'hold', autoplay: false,
    tracks: [
      track('balises-couleur', beacons, 'material.color', 0.08, 0.3, OFF, ON), track('balises-lumiere', beacons, 'material.emission', 0.08, 0.3, 0, 1.4),
      track('rails-couleur', strips, 'material.color', 0.32, 0.54, OFF, ON), track('rails-lumiere', strips, 'material.emission', 0.32, 0.54, 0, 1.6),
    ],
  };
});

// ---- The windows ------------------------------------------------------------------------------------

/** The stretch of C2 whose north side is opened, the middle of each window and its width between posts. */
const OPEN = [-5, 5] as const, WINDOWS = [-3.25, 0, 3.25] as const, WINDOW = 0.56;
/** Low enough for the bottom of the word, close to the window, to show over it. */
const SILL = VIEWPOINT.floor + 0.1;
const SIDE = { z: VIEWPOINT.z - 0.325, y0: VIEWPOINT.floor, y1: VIEWPOINT.floor + 0.39 } as const;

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
  });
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
  entities: ({ add }) => {
    add(
      ...windows(),
      ...BEACONS.map(([x, y, z, width], k) => light(`balise-${k}`, `Balise suspendue ${k + 1}`, [x, y, z], [width, 0.06, 0.08])),
      ...STRIPS.map(([x, y, z, width, depth], k) => light(`rail-${k}`, `Réglette ${k + 1}`, [x, y, z], [width, 0.01, depth])),
      ...bars('capots', 'Réflecteurs des réglettes', OFF, {}, STRIPS.map(([x, y, z, width]) => [[x, y - 0.017, z], [width + 0.14, 0.024, 0.52]])),
      ...bars('suspentes', 'Suspentes des balises', '#4c6875', METAL, HANGERS.map(([x, y, z, height]) => [[x, y, z], [0.035, height, 0.035]])),
      ...bars('montants', 'Montants des réglettes', '#334654', METAL, POSTS.map(([x, y, z, height]) => [[x, y, z], [0.03, height, 0.03]])),
      ...bars('portique', 'Portique des réglettes', '#364756', METAL, [
        ...GANTRY.map(([x, y, z, ...size]): Bar => [[x, y, z], size]), ...TIES.map(([x, y, z, height]): Bar => [[x, y, z], [0.064, height, 0.064]]),
      ]),
      ...CIRCUITS.map(([name], k) => ({ id: `ctrl-${k}`, label: `Éclairage ${name}`, position: [-0.5 + k, 2.7, 13.8], size: [0.15, 0.15, 0.15], color: '#adceff', solid: false, backstage: true, mechanism: { type: 'animation', clip: `secteur-${k}`, mode: 'follow' } }) as unknown as Entity),
    );
  },
  links: CIRCUITS.map(([, signal], k) => ({ from: signal, to: `ctrl-${k}`, input: 'start' as const })),
} satisfies NiveauPart;
