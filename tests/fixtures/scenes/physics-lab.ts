import { createClosedRoom } from '../../../src/content/room-builder';
import { type Room } from '../../../src/content/room';
import { roomSchema } from '../../../src/content/room-migrations';

type Vec3 = [number, number, number];

/**
 * Physique du déplacement (ADR 0132): the qualification scene of the kinematic movement, twenty
 * stations in one 12 × 12 m room. Nothing here is special to the runtime: materials, masses and
 * dynamics are the `physics` of ordinary entities.
 *
 *  1 accelerate and brake (bare concrete, marks every metre)   2 turns (open floor)
 *  3 ramps (dry, icy)   4 oily metal   5 rubber   6 steps (stairs, low plates)
 *  7 uneven ground (gravel, bumps)   8 platform edge   9 platform corner
 * 10 one track over the void (walkway)   11 falls and landings (0.3 m, 0.6 m; rubber, concrete)
 * 12 conveyor   13 lift   14 masses (8, 30, 55 kg)   15 floor materials under a block
 * 16 blocks on ramps (icy, dry)   17 block falling off an edge, stacks (carried, left behind)
 * 18 the three robot modes   19 crowded static floor (posts)   20 many blocks, nearly all asleep
 */
export function physicsLabRoom(): Room {
  const shell = createClosedRoom('physics-lab', 'Physique du déplacement', { width: 12, depth: 12, height: 3 });
  const part = (id: string, label: string, position: Vec3, size: Vec3, color: string, extra: Record<string, unknown> = {}, solid = true) =>
    ({ id, label, position, size, color, solid, ...extra });
  const tile = (id: string, label: string, x: number, z: number, material: string, color: string, width = 1.6, depth = 2) =>
    part(id, label, [x, 0.01, z], [width, 0.02, depth], color, { physics: { material } });
  const block = (id: string, label: string, position: Vec3, side: number, color: string, physics: Record<string, unknown>, weight = 5) =>
    part(id, label, position, [side, side, side], color, { mechanism: { type: 'push-block', weight }, physics });
  // A block resting on a ramp rising towards −z: its top is the highest point under its footprint.
  const onRamp = (rampZ: number, z: number, side: number) => 0.3 * (rampZ + 0.7 - (z - side / 2)) / 1.4 + side / 2;

  const marks = Array.from({ length: 7 }, (_, index) =>
    part(`repere-${index + 1}`, `Repère ${index} m`, [-3 + index, 0.003, 0.9], [0.04, 0.006, 0.5], '#e2b13c', { castShadow: false }, false));
  // 19: twenty posts 60 cm apart, R-01 (40 cm wide) threads its way between them.
  const posts = Array.from({ length: 20 }, (_, index) =>
    part(`plot-${index + 1}`, 'Plot', [-5.6 + (index % 5) * 0.6, 0.3, 3.7 + Math.floor(index / 5) * 0.6], [0.15, 0.6, 0.15], '#8f9aa3'));
  // 20: twenty-four light blocks with gravity and sliding, all at rest (asleep) until pushed.
  const field = Array.from({ length: 24 }, (_, index) =>
    block(`champ-${index + 1}`, 'Bloc du champ', [0.2 + (index % 12) * 0.5, 0.15, 4.9 + Math.floor(index / 12) * 0.5], 0.3, index % 2 ? '#a9825a' : '#b9936a',
      { mass: 6, gravity: true, slide: true }, 1));

  return roomSchema.parse({
    ...shell,
    spawn: [0, 0, 1.6],
    lighting: { ambient: 1.15, sun: false },
    settings: { robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'tall' } },
    entities: [
      ...shell.entities,
      ...marks,
      // 4, 5, 7 and ice: floor materials, west.
      tile('sol-huile', 'Métal huileux', -5, 2.2, 'oily', '#3d4a3a'),
      tile('sol-caoutchouc', 'Caoutchouc', -5, 0.1, 'rubber', '#2b2b2e'),
      tile('sol-glace', 'Glace', -5, -2, 'ice', '#b9dbe8'),
      tile('sol-gravier', 'Gravier', -5, -4.2, 'gravel', '#7b756a'),
      part('bosse-1', 'Bosse', [-5.4, 0.035, -4.7], [0.5, 0.03, 0.5], '#6d675d', { physics: { material: 'gravel' } }),
      part('bosse-2', 'Bosse', [-4.7, 0.045, -4.1], [0.4, 0.05, 0.6], '#6d675d', { physics: { material: 'gravel' } }),
      part('bosse-3', 'Bosse', [-5.3, 0.04, -3.6], [0.6, 0.04, 0.3], '#6d675d', { physics: { material: 'gravel' } }),
      // 15: the same 20 kg block on oil and on rubber.
      block('bloc-huile', 'Bloc sur l’huile', [-4.8, 0.22, 2.4], 0.4, '#b07a4a', { mass: 20, inertia: 1 }),
      block('bloc-caoutchouc', 'Bloc sur le caoutchouc', [-4.8, 0.22, 0.3], 0.4, '#b07a4a', { mass: 20, inertia: 1 }),

      // 3, 8, 9: the metal deck (30 cm), its dry ramp and its icy one.
      part('pont', 'Pont métallique', [0, 0.15, -3.5], [3, 0.3, 2.5], '#6f8794', { model: 'platform-block', physics: { material: 'metal' } }),
      part('rampe', 'Rampe sèche', [-1, 0.15, -1.55], [0.8, 0.3, 1.4], '#8a9aa3', { shape: 'ramp', slope: '-z' }, false),
      part('rampe-glace', 'Rampe verglacée', [1, 0.15, -1.55], [0.8, 0.3, 1.4], '#b9dbe8', { shape: 'ramp', slope: '-z', physics: { material: 'ice' } }, false),
      part('interrupteur-pont', 'Interrupteur du pont', [0, 0.345, -4.4], [0.22, 0.09, 0.22], '#e48a3c', { mechanism: { type: 'switch', initial: false } }, false),
      part('voyant-pont', 'Voyant du pont', [0, 1.6, -5.9], [0.3, 0.2, 0.15], '#ffd166', { mechanism: { type: 'lamp' } }, false),
      // 10: a 45 cm walkway of polished metal: R-01 fits, a track over the void if it strays.
      part('passerelle', 'Passerelle étroite', [-2.5, 0.15, -4.2], [2, 0.3, 0.45], '#9fb1bb', { physics: { material: 'polished' } }),
      // 17: a block with gravity at the deck's east edge.
      block('bloc-chute', 'Bloc au bord du pont', [1, 0.5, -4.5], 0.4, '#c98f52', { mass: 10, gravity: true }),

      // 6, 11, 13: the mezzanine (60 cm), stairs from the deck, the lift, a rubber mat to land on.
      part('mezzanine', 'Mezzanine', [4.2, 0.3, -4.5], [3, 0.6, 2.4], '#5f7783', { model: 'platform-block', physics: { material: 'metal' } }),
      part('escalier', 'Escalier du pont', [2.1, 0.45, -3.8], [1.2, 0.3, 0.8], '#8a9aa3', { shape: 'stairs', slope: '+x' }, false),
      part('tapis', 'Tapis de réception', [2.1, 0.01, -5.2], [1.1, 0.02, 0.8], '#2b2b2e', { physics: { material: 'rubber' } }),
      part('ascenseur', 'Ascenseur', [5.2, 0.03, -2.9], [0.8, 0.06, 0.8], '#7ee0a1', { mechanism: { type: 'elevator', mode: 'auto', travel: 0.54, speed: 0.4, dwell: 2 } }),
      part('marche-1', 'Marche basse', [-2.6, 0.02, 2.6], [0.8, 0.04, 0.8], '#7d8f99', { model: 'platform-plate' }),
      part('marche-2', 'Marche haute', [-2.6, 0.06, 2.6], [0.4, 0.04, 0.4], '#93a5ae'),

      // 16: a sliding block on an icy ramp (it goes down by itself) and one on a dry ramp (it stays).
      part('rampe-bloc-glace', 'Rampe verglacée des blocs', [3.2, 0.15, -2.6], [0.8, 0.3, 1.4], '#b9dbe8', { shape: 'ramp', slope: '-z', physics: { material: 'ice' } }, false),
      part('rampe-bloc-seche', 'Rampe sèche des blocs', [4.1, 0.15, -2.6], [0.8, 0.3, 1.4], '#8a9aa3', { shape: 'ramp', slope: '-z' }, false),
      block('bloc-rampe-glace', 'Bloc sur la glace', [3.2, onRamp(-2.6, -2.9, 0.4), -2.9], 0.4, '#d8b46a', { mass: 8, slide: true, gravity: true }),
      block('bloc-rampe-seche', 'Bloc sur rampe sèche', [4.1, onRamp(-2.6, -2.9, 0.4), -2.9], 0.4, '#d8b46a', { mass: 8, slide: true, gravity: true }),

      // 12: a belt running north, a parcel on it.
      part('convoyeur', 'Convoyeur', [4.5, 0.03, 1], [1, 0.06, 4], '#2f3336', { mechanism: { type: 'conveyor', axis: 'z', speed: -0.6, acceleration: 1, on: true } }),
      block('colis', 'Colis', [4.5, 0.21, 2.6], 0.3, '#c0a070', { mass: 6, gravity: true }, 1),

      // 14: three masses; the plate north of the light one proves a push.
      block('masse-8', 'Bloc de 8 kg', [1.4, 0.2, 3.6], 0.4, '#b9936a', { mass: 8 }),
      block('masse-30', 'Bloc de 30 kg', [2.3, 0.2, 3.6], 0.4, '#a17a4f', { mass: 30 }),
      block('masse-55', 'Bloc de 55 kg', [3.2, 0.2, 3.6], 0.4, '#7d5c3a', { mass: 55 }),
      part('plaque-masse', 'Plaque du bloc léger', [1.4, 0.015, 2.4], [0.6, 0.03, 0.6], '#75d9af', { mechanism: { type: 'weight-plate', threshold: 5 } }, false),
      part('voyant-masse', 'Voyant de la plaque', [1.4, 1.6, 5.9], [0.3, 0.2, 0.15], '#75d9af', { mechanism: { type: 'lamp' } }, false),

      // 17: a stack that goes together, and one whose top is left behind (`carry: false`).
      block('pile-bas', 'Caisse porteuse', [-1.4, 0.2, 3.7], 0.4, '#996633', { mass: 10 }),
      block('pile-haut', 'Boîte emportée', [-1.4, 0.55, 3.7], 0.3, '#d8b46a', { mass: 3, gravity: true }, 1),
      block('lisse-bas', 'Caisse lisse', [-2.4, 0.2, 3.7], 0.4, '#6f8794', { mass: 10, carry: false, material: 'polished' }),
      block('lisse-haut', 'Boîte laissée sur place', [-2.4, 0.55, 3.7], 0.3, '#d8b46a', { mass: 3, gravity: true }, 1),

      ...posts,
      ...field,
    ],
    links: [
      { from: 'interrupteur-pont', to: 'voyant-pont', input: 'in' },
      { from: 'plaque-masse', to: 'voyant-masse', input: 'in' },
    ],
  });
}
