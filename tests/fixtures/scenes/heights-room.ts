import { createClosedRoom } from '../../../src/content/room-builder';
import { type Entity, type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';
import { applyRoomStyle } from '../../../src/content/room-styles';

type Vec3 = [number, number, number];

const HEIGHT = 4;
/** Floor levels: ground, mezzanine, summit (gangway at the summit level). */
export const LEVELS = { ground: 0, mezzanine: 1.2, summit: 2.4 } as const;
const SLAB = 0.15;

/** A box given by its corners (x0..x1, y0..y1, z0..z1). */
const block = (id: string, label: string, x: [number, number], y: [number, number], z: [number, number], color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

/** Guard rail on a deck edge: 0.3 m high, the robot cannot drive through it. */
const rail = (id: string, top: number, x: [number, number], z: [number, number]) =>
  block(id, 'Garde-corps', x, [top, top + 0.3], z, '#e2b13c', { castShadow: false });

/** Floating deck on pillars: the robot drives under it (more than its height of clearance). */
function deck(id: string, label: string, top: number, x: [number, number], z: [number, number], pillars: [number, number][]): Entity[] {
  return [
    block(id, label, x, [top - SLAB, top], z, '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }),
    ...pillars.map(([px, pz], index) => block(`${id}-pillar-${index + 1}`, `Pilier · ${label}`, [px - 0.1, px + 0.1], [0, top - SLAB], [pz - 0.1, pz + 0.1], '#536a76')),
  ];
}

/** A control board painted on the south wall, facing the hall (keys drawn as key caps). */
const panel = (id: string, title: string, lines: string[], position: Vec3, width = 1.6): Entity => ({
  id, label: `Panneau · ${title}`, position, size: [width, 0.8, 0.01], color: '#15222c', solid: false,
  mechanism: { type: 'decal', facing: '-z', content: 'document', document: { title, lines, style: 'panel' }, frame: 'none', clue: true, reveal: 'always' },
} as Entity);

const light = (id: string, label: string, position: Vec3, intensity: number, range: number, on = true): Entity => ({
  id, label, position, size: [0.8, 0.08, 0.4], color: '#fff2d6', solid: false,
  mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity, range, on, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: false },
} as Entity);

/**
 * « Hauteurs et passerelles »: a 12 × 10 m hall under 4 m with three levels. Stairs (6 cm risers)
 * lead to a mezzanine at 1.2 m, a second flight to a gangway at 2.4 m that crosses the hall to
 * the summit deck; an automatic lift serves the mezzanine and a cyclic lift the summit. Decks
 * float on pillars: the robot drives under them, falls from the unguarded corner, and carries
 * the module found in the dark under the mezzanine up to the summit socket.
 */
export function heightsRoom(): Room {
  const { mezzanine, summit } = LEVELS;
  const shell = createClosedRoom('heights', 'Hauteurs et passerelles', { width: 12, depth: 10, height: HEIGHT });
  const entities: Entity[] = [
    // Mezzanine (west), with rails except where the stairs, the lift and the stairs to the gangway arrive,
    // and an unguarded corner (south-west) to show the fall.
    ...deck('mezzanine', 'Mezzanine', mezzanine, [-6, -2.5], [-5, 1], [[-2.7, 0.8], [-2.7, -2.2], [-2.7, -4.8]]),
    rail('mezzanine-rail-east-1', mezzanine, [-2.6, -2.5], [-5, -4.6]),
    rail('mezzanine-rail-east-2', mezzanine, [-2.6, -2.5], [-3.8, -1.05]),
    rail('mezzanine-rail-east-3', mezzanine, [-2.6, -2.5], [0.05, 1]),
    rail('mezzanine-rail-south-1', mezzanine, [-5.2, -4.65], [0.9, 1]),
    rail('mezzanine-rail-south-2', mezzanine, [-3.55, -2.6], [0.9, 1]),
    // Stairs: ground to mezzanine (rising north), mezzanine to gangway (rising east).
    { id: 'stairs-mezzanine', label: 'Escalier de la mezzanine', position: [-4.1, mezzanine / 2, 2], size: [1, mezzanine, 2], color: '#8a9aa3', solid: false, shape: 'stairs', slope: '-z' } as Entity,
    { id: 'stairs-gangway', label: 'Escalier de la passerelle', position: [-3.5, (mezzanine + summit) / 2, -4.2], size: [2, summit - mezzanine, 0.8], color: '#8a9aa3', solid: false, shape: 'stairs', slope: '+x' } as Entity,
    // Gangway across the hall at the summit level, rails on both sides.
    block('gangway', 'Passerelle', [-2.5, 2.5], [summit - 0.1, summit], [-4.6, -3.8], '#6f8794', { surface: { material: 'grating', tint: '#9aa7ad' } }),
    rail('gangway-rail-north', summit, [-2.5, 2.5], [-4.65, -4.6]),
    rail('gangway-rail-south', summit, [-2.5, 2.5], [-3.8, -3.75]),
    // Summit deck (north-east), rails except at the gangway and the lift.
    ...deck('summit', 'Plateforme du sommet', summit, [2.5, 6], [-5, -1.5], [[2.7, -1.7], [5.8, -1.7]]),
    rail('summit-rail-west-1', summit, [2.5, 2.6], [-5, -4.65]),
    rail('summit-rail-west-2', summit, [2.5, 2.6], [-3.75, -1.5]),
    rail('summit-rail-south-1', summit, [2.6, 3.65], [-1.6, -1.5]),
    rail('summit-rail-south-2', summit, [4.75, 6], [-1.6, -1.5]),
    // Lifts: automatic to the mezzanine (east edge), cyclic to the summit (south edge).
    { id: 'lift-mezzanine', label: 'Ascenseur automatique (mezzanine)', position: [-1.95, 0.03, -0.5], size: [1, 0.06, 1], color: '#7ee0a1', solid: true,
      mechanism: { type: 'elevator', mode: 'auto', travel: mezzanine - 0.06, speed: 0.4, dwell: 2 } } as Entity,
    { id: 'lift-summit', label: 'Ascenseur cyclique (sommet)', position: [4.2, 0.03, -0.95], size: [1, 0.06, 1], color: '#6fb4d8', solid: true,
      mechanism: { type: 'elevator', mode: 'cycle', travel: summit - 0.06, speed: 0.5, dwell: 3 } } as Entity,
    // The chain: switch on the mezzanine → light under it → module → summit socket → summit light.
    { id: 'mezzanine-switch', label: 'Interrupteur de la mezzanine', position: [-5.4, mezzanine + 0.045, -1.5], size: [0.22, 0.09, 0.22], color: '#ffd166', solid: false,
      mechanism: { type: 'switch', initial: false } } as Entity,
    light('under-light', 'Lampe sous la mezzanine', [-4.25, mezzanine - SLAB - 0.05, -2.5], 3, 3.5, false),
    { id: 'summit-module', label: 'Module du sommet', position: [-5.2, 0.08, -4.2], size: [0.22, 0.16, 0.18], color: '#e3a33c', solid: false, mechanism: { type: 'item' } } as Entity,
    { id: 'summit-socket', label: 'Socle du sommet', position: [5.2, summit + 0.085, -3.2], size: [0.33, 0.17, 0.33], color: '#e3a33c', solid: false,
      mechanism: { type: 'socket', item: 'summit-module' } } as Entity,
    light('summit-light', 'Projecteur du sommet', [4.25, HEIGHT - 0.06, -3.2], 6, 6, false),
    { id: 'summit-lamp', label: 'Voyant du sommet', position: [4.25, summit + 0.9, -4.93], size: [0.3, 0.2, 0.12], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } } as Entity,
    // A block on the mezzanine, by the unguarded corner: pushed over the edge, it falls onto
    // the weight plate below and lights the « fall » lamp.
    { id: 'drop-block', label: 'Bloc de lest', position: [-5.75, mezzanine + 0.14, 0.25], size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true,
      mechanism: { type: 'push-block', weight: 2 } } as Entity,
    { id: 'drop-plate', label: 'Plaque de réception', position: [-5.75, 0.015, 1.25], size: [0.4, 0.03, 0.4], color: '#75d9af', solid: false,
      mechanism: { type: 'weight-plate', threshold: 2 } } as Entity,
    { id: 'drop-lamp', label: 'Voyant de la chute', position: [-5.75, 0.9, 4.93], size: [0.3, 0.2, 0.12], color: '#ffd166', solid: false, mechanism: { type: 'lamp' } } as Entity,
    // A crate to bring up by the cyclic lift: pushed over its lip, carried to the summit, then
    // pushed onto the plate of the summit deck, it lights the « cargo » lamp.
    { id: 'cargo-block', label: 'Caisse à monter', position: [4.2, 0.14, 0.1], size: [0.24, 0.28, 0.24], color: '#c98a4b', solid: true,
      mechanism: { type: 'push-block', weight: 2 } } as Entity,
    { id: 'cargo-plate', label: 'Plaque du sommet', position: [4.2, summit + 0.015, -2.45], size: [0.4, 0.03, 0.4], color: '#75d9af', solid: false,
      mechanism: { type: 'weight-plate', threshold: 2 } } as Entity,
    { id: 'cargo-lamp', label: 'Voyant de la caisse', position: [3.6, summit + 0.9, -4.93], size: [0.3, 0.2, 0.12], color: '#6fb4d8', solid: false, mechanism: { type: 'lamp' } } as Entity,
    // Hall lighting and boards.
    light('hall-light-west', 'Plafonnier', [-3, HEIGHT - 0.06, 3], 5, 8),
    light('hall-light-east', 'Plafonnier', [2.5, HEIGHT - 0.06, 2], 5, 8),
    panel('panel-heights', 'Hauteurs et passerelles', [
      'Escalier : marches de 6 cm, [Z] pour monter.',
      'Mezzanine (1,2 m) : [E] interrupteur, il',
      'éclaire le dessous. Le coin sans garde-corps : chute.',
      'Sous la mezzanine (lampe [F]) : le module.',
      'Ascenseur cyclique ou passerelle (2,4 m) :',
      'posez le module sur le socle du sommet.',
      'Poussez le bloc [E] par le coin : il tombe sur la plaque.',
      'La caisse monte par l’ascenseur cyclique : plaque du sommet.',
    ], [1.2, 1.6, 4.994], 2.4),
  ];
  const room = roomSchema.parse({
    ...shell,
    spawn: [0, 0, 3.4],
    lighting: { ambient: 1.1, ambientColor: '#e8f0ff', ground: '#4a4f52', sun: true, key: { intensity: 1.6, color: '#fff1db', azimuth: -38.7, elevation: 60 }, contact: true, reflections: 0.2 },
    entities: [...shell.entities, ...entities],
    links: [
      { from: 'mezzanine-switch', to: 'under-light', input: 'in' },
      { from: 'summit-socket', to: 'summit-light', input: 'in' },
      { from: 'summit-socket', to: 'summit-lamp', input: 'in' },
      { from: 'drop-plate', to: 'drop-lamp', input: 'in' },
      { from: 'cargo-plate', to: 'cargo-lamp', input: 'in' },
    ],
  });
  const styled = applyRoomStyle(room, 'workshop');
  // The room keeps its own lighting (brighter key light through the levels).
  return roomSchema.parse({ ...styled, lighting: room.lighting });
}
