import { CAPSULE_BATTERY } from '../../../src/content/capsule';
import type { Room } from '../../../src/content/room';
import { content, demoRoom } from '../../../src/content/demos/demo-kit';
import { DEPTH, onePlan } from '../../../src/content/maps/une-piece';

/**
 * « N1 », the published game's level until the level 01 took its place (greg, 2026-12-25): one empty room, R-01 starting
 * folded (« Tank compact ») in its capsule against the west wall, open towards the room. Kept as
 * the light game of the tests only (tests/fixtures/jeu-n1, written by `npm run game:package`): greg took it
 * out of the Lab on 2027-01-01.
 */
export function n1Room(): Room {
  return demoRoom(onePlan('salle-n1', 'Salle N1'), 'niveau-n1', 'N1', {
    // In front of the capsule's exit (« Directement en mode robot » puts R-01 here).
    spawn: [1.7, 0, DEPTH / 2],
    // A battery for the HUD and the capsule's recharge.
    battery: { ...CAPSULE_BATTERY },
    settings: {
      capabilities: { lamp: 'start', jump: 'start', camera: 'off', projector: 'off', gripper: 'off' },
      robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: 'compact' },
      loading: { title: 'N1', mode: 'mix', transmissions: [] },
    },
    entities: structure => {
      const kit = content(structure);
      kit.put('capsule', 'capsule-depart', 'Capsule de départ', [0.47, DEPTH / 2], { mechanism: { type: 'capsule', start: true, opening: 'facade' } }, 1);
      return kit.entities;
    },
  });
}
