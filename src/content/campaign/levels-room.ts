import { ROOM_SCHEMA_VERSION, roomSchema, type Entity, type Room } from '../room';
import { applyRoomStyle } from '../room-styles';

type Vec3 = [number, number, number];

/** Mezzanine level of the room (top of its deck). */
export const LEVELS_MEZZANINE = 1.2;
const HEIGHT = 3;
const SLAB = 0.15;

/** A box given by its corners (x0..x1, y0..y1, z0..z1). */
const box = (id: string, label: string, x: [number, number], y: [number, number], z: [number, number], color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

const rail = (id: string, x: [number, number], z: [number, number]) =>
  box(id, 'Garde-corps', x, [LEVELS_MEZZANINE, LEVELS_MEZZANINE + 0.3], z, '#e2b13c', { castShadow: false });

const light = (id: string, label: string, position: Vec3, intensity: number, range: number): Entity => ({
  id, label, position, size: [0.8, 0.08, 0.4], color: '#fff2d6', solid: false,
  mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity, range, on: true, angle: 0.6, yaw: 0, pitch: -Math.PI / 2, shadows: false },
} as Entity);

/**
 * « Puits des niveaux » (campaign, between the vault and the core): a 6 × 6 m room under 3 m.
 * Stairs with 6 cm risers climb to a mezzanine along the east wall; its rail has a gap above a
 * weight plate. The ballast pushed through the gap falls onto the plate, which unlocks the way
 * to the core. Everything here is data: the engine knows neither the room nor its puzzle.
 */
export function levelsRoom(): Room {
  const m = LEVELS_MEZZANINE;
  const entities: Entity[] = [
    box('floor', 'Sol', [-3, 3], [-0.15, 0], [-3, 3], '#5f6d74'),
    box('wall-left', 'Mur ouest', [-3.0625, -2.9375], [0, HEIGHT], [-3, 3], '#8e9ba1'),
    box('wall-right', 'Mur est', [2.9375, 3.0625], [0, HEIGHT], [-3, 3], '#8e9ba1'),
    box('wall-back', 'Mur sud', [-3, 3], [0, HEIGHT], [2.9375, 3.0625], '#8e9ba1'),
    box('wall-front', 'Mur nord', [-3, 3], [0, HEIGHT], [-3.0625, -2.9375], '#8e9ba1'),
    // Mezzanine on pillars along the east wall: the robot can drive under its west half.
    box('mezzanine', 'Mezzanine', [1.2, 2.9375], [m - SLAB, m], [-2.9375, 0.6], '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }),
    ...[[1.3, 0.5], [1.3, -1.9], [1.3, -2.85]].map(([x, z], index) =>
      box(`mezzanine-pillar-${index + 1}`, 'Pilier de la mezzanine', [x! - 0.08, x! + 0.08], [0, m - SLAB], [z! - 0.08, z! + 0.08], '#536a76')),
    // Rails on the west edge, with a gap above the plate; south edge beside the stairs.
    rail('rail-west-north', [1.2, 1.26], [-2.9375, -1.45]),
    rail('rail-west-south', [1.2, 1.26], [-0.55, 0.6]),
    rail('rail-south', [2.45, 2.9375], [0.54, 0.6]),
    // Stairs from the floor (south) up to the mezzanine (north).
    { id: 'stairs', label: 'Escalier de la mezzanine', position: [1.9, m / 2, 1.6], size: [1, m, 2], color: '#8a9aa3', solid: false, shape: 'stairs', slope: '-z' } as Entity,
    // The ballast on the mezzanine, and the plate below the gap.
    { id: 'ballast', label: 'Lest de la mezzanine', position: [1.5, m + 0.14, -1.0], size: [0.24, 0.28, 0.24], color: '#e1a555', solid: true,
      mechanism: { type: 'push-block', weight: 2 } } as Entity,
    { id: 'ballast-plate', label: 'Plaque de réception', position: [0.95, 0.015, -1.0], size: [0.45, 0.03, 0.45], color: '#75d9af', solid: false,
      mechanism: { type: 'weight-plate', threshold: 2 } } as Entity,
    { id: 'exit-lamp', label: 'Voyant de sortie', position: [0.6, 1.4, -2.92], size: [0.2, 0.16, 0.08], color: '#7ee0a1', solid: false, mechanism: { type: 'lamp' } } as Entity,
    // Exits: back to the vault, on to the core (locked until the plate is pressed).
    { id: 'to-core', label: 'Vers le cœur du complexe', position: [0, 0.04, -2.2], size: [0.65, 0.08, 0.3], color: '#7ee0a1', solid: false, mechanism: { type: 'exit', locked: true } } as Entity,
    { id: 'back-vault', label: 'Retour à la chambre forte', position: [0, 0.04, 2.6], size: [0.65, 0.08, 0.3], color: '#9fb4c0', solid: false, mechanism: { type: 'exit' } } as Entity,
    // Painted board on the north wall: what to do, keys drawn as key caps.
    { id: 'board', label: 'Panneau · Puits des niveaux', position: [-1.2, 1.5, -2.93], size: [2, 0.8, 0.01], color: '#15222c', solid: false,
      mechanism: { type: 'decal', facing: '+z', content: 'document', frame: 'none', clue: true, reveal: 'always', document: { title: 'Puits des niveaux', style: 'panel', lines: [
        'La sortie s’ouvre quand le lest repose sur la plaque.',
        'Escalier à l’est : marches de 6 cm, [Z] pour monter.',
        'Sur la mezzanine, poussez le lest [E] vers l’ouest :',
        'il passe par l’ouverture du garde-corps et tombe.',
      ] } } } as Entity,
    // Décor.
    box('crate-1', 'Caisse', [-2.7, -2.2], [0, 0.5], [1.6, 2.1], '#9b7b55'),
    box('crate-2', 'Caisse', [-2.65, -2.25], [0.5, 0.9], [1.65, 2.05], '#a8875f'),
    box('cabinet', 'Armoire', [-2.9, -2.45], [0, 1.6], [-2.6, -1.4], '#6c7a80'),
    light('light-south', 'Plafonnier', [-0.8, HEIGHT - 0.06, 1.2], 4, 6),
    light('light-north', 'Plafonnier', [-0.4, HEIGHT - 0.06, -1.6], 4, 6),
    light('light-mezzanine', 'Plafonnier', [2.1, HEIGHT - 0.06, -1.2], 3, 4),
  ];
  const room = roomSchema.parse({
    schemaVersion: ROOM_SCHEMA_VERSION, id: 'levels', title: 'Puits des niveaux', spawn: [0, 0, 1.9],
    lighting: { ambient: 1, ambientColor: '#e8f0ff', ground: '#3f474b', sun: true, key: { intensity: 1.4, color: '#fff1db', azimuth: -40, elevation: 62 }, contact: true },
    entities,
    links: [
      { from: 'ballast-plate', to: 'to-core', input: 'in' },
      { from: 'ballast-plate', to: 'exit-lamp', input: 'in' },
    ],
  });
  const styled = applyRoomStyle(room, 'workshop');
  // Keeps its own light (the style's would add reflections, which only the fluid profile shows anyway).
  return roomSchema.parse({ ...styled, lighting: room.lighting });
}
