import { ROOM_THEMES } from '../floor-plan-data';
import { CAPSULE_BATTERY } from '../capsule';
import type { FloorPlanInput, Room } from '../room';
import { content, demoRoom } from '../demos/demo-kit';
import { asNewLevel } from '../new-level';

const HEIGHT = 2.8;
const WALL = 0.15;
/** The one room: 8 m by 6 m, its west wall at x 0. */
const WIDTH = 8;
const DEPTH = 6;

/** The plan of a level of one room only (a lit office, ceiling as a LED panel). */
function onePlan(id: string, label: string): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    rooms: [{
      id, label, x: 0, z: 0, width: WIDTH, depth: DEPTH, theme: 'office', light: 'warm', fixtures: { kind: 'glow' },
      floor: ROOM_THEMES.office.floor, ceiling: ROOM_THEMES.office.ceiling, walls: ROOM_THEMES.office.walls,
    }],
    doors: [],
  };
}

/**
 * « N1 », the published game's level until the level 01 took its place (greg, 2026-12-25): one empty room, R-01 starting
 * folded (« Tank compact ») in its capsule against the west wall, open towards the room. Kept as
 * the light game of the tests (tests/fixtures/jeu-n1, written by `npm run game:package`); the Lab opens it at /AGI-R/Lab/N1.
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

/**
 * « Pièce vide », what /AGI-R/Lab opens (greg, 2026-12-14): one empty room, R-01 in the middle,
 * ready to build a level from nothing.
 */
export function videRoom(): Room {
  return asNewLevel(demoRoom(onePlan('piece', 'Pièce'), 'piece-vide', 'Pièce vide', {
    spawn: [WIDTH / 2, 0, DEPTH / 2],
    entities: () => [],
  }));
}
