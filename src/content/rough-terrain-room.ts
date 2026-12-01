import { createClosedRoom } from './room-builder';
import { roomSchema, type Entity, type Room } from './room';
import { applyRoomStyle } from './room-styles';

type Vec3 = [number, number, number];
type Slope = '+x' | '-x' | '+z' | '-z';

const HEIGHT = 3;

/** A ramp (or stairs) by its corners on the floor plan and its rise, climbing towards `slope`. */
const incline = (id: string, label: string, x: [number, number], z: [number, number], rise: number, slope: Slope, base = 0, shape: 'ramp' | 'stairs' = 'ramp'): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, base + rise / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], rise, z[1] - z[0]],
  color: shape === 'stairs' ? '#8a9aa3' : '#7d8c74', solid: false, shape, slope,
} as Entity);

/** A solid box by its corners (x, y, z ranges). */
const box = (id: string, label: string, x: [number, number], y: [number, number], z: [number, number], color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

const panel = (id: string, title: string, lines: string[], position: Vec3): Entity => ({
  id, label: `Panneau · ${title}`, position, size: [2.4, 0.8, 0.01], color: '#15222c', solid: false,
  mechanism: { type: 'decal', facing: '-z', content: 'document', frame: 'none', clue: true, reveal: 'always', document: { title, style: 'panel', lines } },
} as Entity);

/**
 * « Terrain accidenté » : an 8 × 10 m hall to feel R-01's suspension. A long cross slope to
 * drive along (one track lower than the other), a hump (up, landing, down), a strip of boards
 * under one track at a time, stairs up to a platform with a ramp back down, and a 12 cm step
 * that only a hop (Space) gets onto. Each track follows its own ground; the chassis stays
 * nearly level.
 */
export function roughTerrainRoom(): Room {
  const shell = createClosedRoom('rough-terrain', 'Terrain accidenté', { width: 8, depth: 10, height: HEIGHT });
  // Boards 5 cm high, staggered left and right of a lane at x = 0.4: one track rides up at a time.
  const boards = [-3.6, -3.1, -2.6, -2.1, -1.6].map((z, index) =>
    box(`board-${index + 1}`, 'Latte', index % 2 ? [0.4, 0.75] : [0.05, 0.4], [0, 0.05], [z - 0.12, z + 0.12], '#9b7b55'));
  const entities: Entity[] = [
    // Cross slope: rising towards +x, 4 m long along z. Drive along it from its low side (west).
    incline('bank', 'Dévers', [-3.6, -1.8], [-3.5, 0.5], 0.4, '+x'),
    // Hump: up towards −z, a landing, down towards −z (rising towards +z).
    incline('hump-up', 'Montée', [-1.3, -0.3], [-0.2, 1.8], 0.35, '-z'),
    box('hump-top', 'Palier', [-1.3, -0.3], [0, 0.35], [-1.2, -0.2], '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }),
    incline('hump-down', 'Descente', [-1.3, -0.3], [-3.2, -1.2], 0.35, '+z'),
    ...boards,
    // Stairs up to a platform at 0.6 m, a ramp back down towards the south.
    incline('stairs', 'Escalier', [1.6, 2.6], [0.2, 1.4], 0.6, '-z', 0, 'stairs'),
    box('platform', 'Plateforme', [1.6, 3.6], [0, 0.6], [-1.8, 0.2], '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }),
    incline('platform-ramp', 'Rampe de la plateforme', [2.6, 3.6], [0.2, 3.2], 0.6, '-z'),
    // A 12 cm step: too high to drive onto, a hop gets there.
    box('high-step', 'Marche haute (sauter)', [1.6, 3.6], [0, 0.12], [-3.6, -2.4], '#c9a227'),
    { id: 'step-mark', label: 'Repère de la marche', position: [2.6, 0.125, -3.0], size: [1.2, 0.01, 0.5], color: '#f2c14e', solid: false,
      mechanism: { type: 'decal', facing: '+y', content: 'text', text: 'ESPACE', clue: true, reveal: 'always' } } as Entity,
    // Invisible zones: reached the platform (stairs), reached the high step (hop).
    { id: 'on-platform', label: 'Sur la plateforme', position: [2.6, 0.8, -0.8], size: [2, 0.4, 2], color: '#4cd9ff', solid: false, mechanism: { type: 'zone' } } as Entity,
    { id: 'on-high-step', label: 'Sur la marche haute', position: [2.6, 0.3, -3.0], size: [2, 0.3, 1.2], color: '#4cd9ff', solid: false, mechanism: { type: 'zone' } } as Entity,
    panel('board', 'Terrain accidenté', [
      'Chaque chenille suit son sol, le châssis reste droit.',
      'Dévers (ouest) : roulez le long de la pente.',
      'Bosse : montée, palier, descente.',
      'Lattes : une seule chenille monte à la fois.',
      'Escalier vers la plateforme, rampe pour redescendre.',
      'Marche de 12 cm : [Espace] pour sauter dessus.',
    ], [0, 1.6, 4.994]),
  ];
  const room = roomSchema.parse({
    ...shell,
    spawn: [0, 0, 3.5],
    // Slopes read by their shade: three faint fill suns light each face by its orientation.
    lighting: { ambient: 0.9, ambientColor: '#e8f0ff', ground: '#4a4f52', sun: true, key: { intensity: 1.8, color: '#fff1db', azimuth: -40, elevation: 55 }, fill: { intensity: 0.35, color: '#dfe8ff', azimuth: 20, elevation: 30 }, contact: true },
    entities: [...shell.entities, ...entities],
  });
  const styled = applyRoomStyle(room, 'workshop');
  return roomSchema.parse({ ...styled, lighting: room.lighting });
}
