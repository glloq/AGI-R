import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

/**
 * Poussée au contact (ADR 0086): R-01 pushes a block by driving into it, slowed down, or by one
 * step per press of E. Middle: a crate to drive onto the large plate (its lamp lights). East: a
 * crate whose step is 2 cm, for the narrow plate (14 cm: the crate's centre must be within 7 cm).
 * West: a crate carrying a box (both go together) up to a stop that holds them.
 */
export function pushLabRoom(): Room {
  const shell = createClosedRoom('push-lab', 'Poussée au contact', { width: 7, depth: 6, height: 2.5 });
  const part = (id: string, label: string, position: [number, number, number], size: [number, number, number], color: string, mechanism?: unknown, solid = false) =>
    ({ id, label, position, size, color, solid, ...(mechanism ? { mechanism } : {}) });
  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 2.2],
    lighting: { ambient: 1.15, sun: false },
    entities: [
      ...shell.entities,
      part('caisse', 'Caisse', [0, 0.25, 0.6], [0.5, 0.5, 0.5], '#b07a4a', { type: 'push-block', weight: 5 }, true),
      part('plaque', 'Plaque', [0, 0.015, -1.6], [0.6, 0.03, 0.6], '#75d9af', { type: 'weight-plate', threshold: 5 }),
      part('voyant', 'Voyant de la plaque', [0, 1.2, -2.9], [0.16, 0.14, 0.16], '#f2c14e', { type: 'lamp' }),
      part('caisse-fine', 'Caisse au pas de 2 cm', [2, 0.2, 0.8], [0.4, 0.4, 0.4], '#c0a070', { type: 'push-block', weight: 5, step: 0.02 }, true),
      part('plaque-fine', 'Plaque étroite', [2, 0.015, -0.9], [0.14, 0.03, 0.14], '#75d9af', { type: 'weight-plate', threshold: 5 }),
      part('voyant-fin', 'Voyant de la plaque étroite', [2, 1.2, -2.9], [0.16, 0.14, 0.16], '#f2c14e', { type: 'lamp' }),
      part('caisse-portee', 'Caisse et sa boîte', [-2, 0.2, 0.6], [0.4, 0.4, 0.4], '#996633', { type: 'push-block', weight: 5 }, true),
      part('boite', 'Boîte posée dessus', [-2, 0.55, 0.6], [0.3, 0.3, 0.3], '#d8b46a', { type: 'push-block', weight: 1 }, true),
      part('butee', 'Butée', [-2, 0.4, -1.8], [1, 0.8, 0.1], '#8f9aa3', undefined, true),
    ],
    links: [
      { from: 'plaque', to: 'voyant', input: 'in' },
      { from: 'plaque-fine', to: 'voyant-fin', input: 'in' },
    ],
  });
}
