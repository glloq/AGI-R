import { addClip } from '../animation/edit';
import { CAPSULE_BATTERY } from '../capsule';
import { ownVersion, builtMoves, moveClip } from '../built-moves';
import { layMoods } from '../character-ends';
import { modesOf, withTraits } from '../character-modes';
import { NEW_KNOCK } from '../companion';
import { board, content, demoRoom } from '../demos/demo-kit';
import { ROOM_THEMES } from '../floor-plan-data';
import { bodyTitle } from '../kit-joint-list';
import { MOBILE_GESTURES, mobileKeys } from '../mobile-gestures';
import type { Entity, FloorPlanInput, Room } from '../room';
import { roomSchema } from '../room-migrations';
import { SLIME_GESTURES, slimeKeys } from '../slime-gestures';

/*
 * « Personnages » (docs/238): one of each character of the kit, near the start, and a boss in three
 * phases next door. The map to try the atelier of the same name on: everyone is there already.
 */
export const CAST = { dog: 'chien', clerk: 'clerk', pet: 'z-pet', vacuum: 'aspirateur', slime: 'slime', boss: 'boss' } as const;
const WIDTH = 9, DEPTH = 8, ARENA = 9;

export function personnagesPlan(): FloorPlanInput {
  const room = (id: string, label: string, x: number, width: number) => ({
    id, label, x, z: 0, width, depth: DEPTH, theme: 'storage' as const, light: 'cold' as const, fixtures: { kind: 'glow' as const },
    floor: ROOM_THEMES.storage.floor, ceiling: ROOM_THEMES.storage.ceiling, walls: ROOM_THEMES.storage.walls,
  });
  return {
    version: 1, height: 2.8, wall: 0.15, ambience: { level: 0.8, shadows: false },
    rooms: [room('accueil', 'Accueil', 0, WIDTH), room('arene', 'Arène du boss', WIDTH, ARENA)],
    doors: [{ id: 'passage', x: WIDTH, z: 6, kind: 'passage', width: 1.4 }],
  };
}

/** The boss shows its last phase on its body: it trembles, warns for less time and takes two shots. */
function dressBoss(room: Room): Room {
  const boss = room.entities.find(({ id }) => id === CAST.boss)!, third = modesOf(room, boss)!.names[2]!;
  const rests = builtMoves(boss).find(({ id }) => id === 'rests')!;
  const armed = { ...room, entities: room.entities.map(entity => (entity === boss ? withTraits(entity, third, { aim: 0.8, armor: { hits: 2 } }) : entity)) };
  return ownVersion(armed, armed.entities.find(({ id }) => id === CAST.boss)!, { ...rests, seconds: SLIME_GESTURES.angry.seconds }, slimeKeys(SLIME_GESTURES.angry), third)!.room;
}

export function personnagesRoom(): Room {
  const slime = (id: string, label: string, [x, z]: readonly [number, number], size: number, more: Entity['slime'], color = '#ef1b17') =>
    ({ id, label, shape: 'box', position: [x, size / 2, z], size: [size, size, size], color, solid: true, slime: more, life: { breath: 1, blink: true } }) as Entity;
  const room = demoRoom(personnagesPlan(), 'personnages', 'Personnages', {
    spawn: [1.2, 0, 6],
    settings: { capabilities: { lamp: 'start', jump: 'start', laser: 'start' } },
    // Its life bar: each hit of the boss takes a quarter of it.
    battery: { ...CAPSULE_BATTERY },
    entities: structure => {
      const { put, add, entities } = content(structure);
      put('kit:quadruped', CAST.dog, 'Robot chien', [4, 4.6], { companion: { range: 1.8, watch: true, knock: NEW_KNOCK }, life: { breath: 1, plays: ['shake', 'sniff'], every: 10 }, route: { points: [[2.2, 0, 0]], speed: 0.6, dwell: 2, mode: 'cycle' } });
      put('clerk', CAST.clerk, 'CLERK', [2.4, 1.1]);
      put('z-pet', CAST.pet, 'Z-PET', [5.6, 1.1]);
      put('kit:robot-vacuum', CAST.vacuum, 'Robot aspirateur', [4, 6.9], { companion: { range: 1 }, route: { points: [[3, 0, 0]], speed: 0.4, dwell: 1, mode: 'cycle' } });
      add(
        slime(CAST.slime, 'Slime', [7.6, 2.6], 0.5, { temper: 'curious', sight: 3 }),
        slime(CAST.boss, 'Boss', [WIDTH + 6.5, 3], 1, { temper: 'curious', laser: 'stun', damage: 25 }, '#8d3cc9'),
        board('panneau-boss', 'BOSS', ['TROIS PHASES :', 'UN TIR LASER', 'PAR PHASE'], [WIDTH + 0.09, 1.4, 4], '+x'),
      );
      return entities;
    },
  });
  const dog = (event: 'arrives' | 'leaves', gesture: 'paw' | 'search', label: string) => ({ id: `chien-${event}`, label: `Robot chien : ${label}`, when: [{ on: 'companion', entity: CAST.dog, event }], do: [{ do: 'companion', entity: CAST.dog, gesture }] });
  const startled = MOBILE_GESTURES.start, vacuum = room.entities.find(({ id }) => id === CAST.vacuum)!;
  const start = moveClip(room, vacuum, { ...startled, role: 'reaction' }, mobileKeys(startled, bodyTitle))!;
  const minded = { ...room, animations: addClip(room.animations, start), reactions: [...(room.reactions ?? []), dog('arrives', 'paw', 'donner la patte'), dog('leaves', 'search', 'chercher du regard'),
    { id: 'aspirateur-arrives', label: 'Robot aspirateur : sursauter', when: [{ on: 'companion', entity: CAST.vacuum, event: 'arrives' }], do: [{ do: 'play', clip: start.id }] }] } as Room;
  return roomSchema.parse(dressBoss(layMoods(layMoods(layMoods(minded, CAST.slime, 'angry'), CAST.boss, 'boss'), CAST.vacuum, 'broken')));
}
