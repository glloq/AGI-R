import { createClosedRoom } from '../../../src/content/room-builder';
import type { Entity, Room } from '../../../src/content/room';

/**
 * Lab scenes of lot O4 (docs/27): what a projected photo goes through on its way — a filter
 * over part of the picture, a diaphragm, and a photosensitive matrix reading the light pattern.
 * The robot stands on the station start and projects north (−Z) at eye height (0,34 m).
 */

const dim = { ambient: 0.45, ambientColor: '#d8e8ff', sun: false, fill: { intensity: 0.27, color: '#fff1db', azimuth: 15, elevation: 35 } };
const EYE = 0.34;
const part = (id: string, label: string, position: Entity['position'], size: Entity['size'], color: string, solid: boolean, mechanism?: Entity['mechanism']) =>
  ({ id, label, position, size, color, solid, ...(mechanism ? { mechanism } : {}) }) as Entity;
const room = (id: string, title: string, entities: Entity[], links: readonly { from: string; to: string; input?: string }[]) => {
  const base = createClosedRoom(id, title, { width: 4, depth: 4, height: 2.4 });
  return { ...base, spawn: [0, 0, 1.0] as Entity['position'], lighting: dim, entities: [...base.entities, ...entities], links: links as Room['links'] };
};
const sensor = (id: string, label: string, position: Entity['position'], spectrum?: string) =>
  part(id, label, position, [0.16, 0.16, 0.05], '#f2b632', false, { type: 'light-sensor', robotLamp: false, projector: true, ...(spectrum ? { spectrum } : {}) } as Entity['mechanism']);
const door = (x: number) => part('door', 'Porte', [x, 0.45, -1.85], [0.8, 0.9, 0.13], '#dd8050', true, { type: 'door', travel: [0, 0.95, 0] });
const wall = (width: number) => part('screen', 'Mur de projection', [0, 0.9, -1.9], [width, 1.8, 0.05], '#d8dde0', true);
/**
 * The diaphragm's opening by step of its lever: wide at the first, narrow at the second (the
 * former transmission π/2 − lever, kept as the visible gear).
 */
const openings = [0, 1.17].map(detent => 100 * Math.min(1, Math.max(0.1, (1.5708 - detent) / (Math.PI / 2))));
const diaphragm = (diameter: number): Entity[] => [
  part('diaphragm', 'Diaphragme', [0, EYE, 0.2], [0.5, 0.5, 0.03], '#3d4a52', false, { type: 'aperture', axis: 'y', diameter, shape: 'circle', positions: { table: openings } }),
  part('diaphragm-stand', 'Pied du diaphragme', [0.32, 0.25, 0.2], [0.06, 0.5, 0.06], '#2c343a', true),
  part('lever', 'Levier du diaphragme', [0.6, 0.3, 0.7], [0.16, 0.24, 0.12], '#3a8fd8', false, { type: 'lever', axis: 'x', detents: [0, 1.17] }),
  // The visible transmission turns with the lever; the opening comes from the diaphragm's positions.
  part('opening', 'Transmission du diaphragme', [0.6, 0.05, 0.9], [0.1, 0.1, 0.1], '#486572', false, { type: 'gear', axis: 'y', ratio: -1, offset: 0 }),
];

/**
 * O4 — Partial filter: a red pane covers the left half of the projected picture. The left sensor
 * wants red light, the right one white: both see their colour, the door opens.
 */
export const photoFilterRoom = () => room('photo-filter-lab', 'Filtre sur une partie de la photo', [
  wall(2.6),
  part('filter', 'Filtre rouge (moitié gauche de l’image)', [-0.25, EYE, -0.2], [0.4, 0.6, 0.02], '#e05050', false, { type: 'optical-filter', spectrum: 'red', controlled: false }),
  part('filter-stand', 'Pied du filtre', [-0.42, 0.015, -0.2], [0.06, 0.03, 0.06], '#2c343a', true),
  sensor('red', 'Capteur rouge', [-0.4, EYE, -1.85], 'red'),
  sensor('white', 'Capteur blanc', [0.4, EYE, -1.85], 'white'),
  part('both', 'ET', [-1.6, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'and' }),
  door(1.2),
], [{ from: 'red', to: 'both', input: 'a' }, { from: 'white', to: 'both', input: 'b' }, { from: 'both', to: 'door' }]);

/**
 * O4 — Diaphragm: open, the picture lights both sensors; closed down with the lever, only the
 * centre one. Door: centre AND NOT outer.
 */
export const photoMaskRoom = () => room('photo-mask-lab', 'Diaphragme', [
  wall(2.6),
  ...diaphragm(0.4),
  sensor('centre', 'Capteur central', [0, EYE, -1.85]),
  sensor('outer', 'Capteur extérieur (doit rester sombre)', [0.5, EYE, -1.85]),
  part('dark-outer', 'NON extérieur', [-1.6, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'not' }),
  part('solved', 'ET', [-1.4, 0.05, 1.6], [0.1, 0.1, 0.1], '#486572', false, { type: 'and' }),
  door(-1.2),
], [
  { from: 'lever', to: 'opening' }, { from: 'lever', to: 'diaphragm' },
  { from: 'outer', to: 'dark-outer' }, { from: 'centre', to: 'solved', input: 'a' }, { from: 'dark-outer', to: 'solved', input: 'b' },
  { from: 'solved', to: 'door' },
]);

/**
 * O4 — Photosensitive matrix (3 × 3): it wants the centre cell lit and the others dark. Close the
 * diaphragm: only a spot of the picture reaches the matrix centre.
 */
export const photoMatrixRoom = () => room('photo-matrix-lab', 'Matrice photosensible', [
  wall(2.6),
  ...diaphragm(0.4),
  part('matrix', 'Matrice photosensible 3 × 3 (centre seul)', [0, EYE, -1.84], [0.9, 0.9, 0.04], '#76da9b', false, { type: 'photo-matrix', facing: '+z', columns: 3, rows: 3, pattern: '000010000' }),
  door(1.2),
], [{ from: 'lever', to: 'opening' }, { from: 'lever', to: 'diaphragm' }, { from: 'matrix', to: 'door' }]);
