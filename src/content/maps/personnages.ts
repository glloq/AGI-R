import { ownVersion, builtMoves } from '../built-moves';
import type { PartKeys } from '../animation/edit';
import { layModes, modesOf } from '../character-modes';
import { board, content, demoRoom } from '../demos/demo-kit';
import { ROOM_THEMES } from '../floor-plan-data';
import type { Entity, FloorPlanInput, Room } from '../room';
import { roomSchema } from '../room-migrations';
import { SLIME_GESTURES, SLIME_MOVES, slimeKeys } from '../slime-gestures';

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

/** The boss shows its phase on its body: it trembles when it has had enough, and lies flat once beaten. */
function dressBoss(room: Room): Room {
  const boss = room.entities.find(({ id }) => id === CAST.boss)!;
  const [, , third, beaten] = modesOf(room, boss)!.names;
  const rests = builtMoves(boss).find(({ id }) => id === 'rests')!;
  const own = (from: Room, mode: string, seconds: number, keys: readonly PartKeys[]) => ownVersion(from, from.entities.find(({ id }) => id === CAST.boss)!, { ...rests, seconds }, keys, mode)!.room;
  const angry = own(room, third!, SLIME_GESTURES.angry.seconds, slimeKeys(SLIME_GESTURES.angry));
  return own(angry, beaten!, SLIME_MOVES.sleep.seconds, slimeKeys({ label: 'Vaincu', seconds: SLIME_MOVES.sleep.seconds, tracks: { 'corps-hauteur': [[0, 52], [2, 58], [4, 52]], 'corps-largeur': [[0, 130], [2, 126], [4, 130]], paupieres: [[0, 100]] } }));
}

export function personnagesRoom(): Room {
  const slime = (id: string, label: string, [x, z]: readonly [number, number], size: number, more: Entity['slime'], color = '#ef1b17') =>
    ({ id, label, shape: 'box', position: [x, size / 2, z], size: [size, size, size], color, solid: true, slime: more, life: { breath: 1, blink: true } }) as Entity;
  const room = demoRoom(personnagesPlan(), 'personnages', 'Personnages', {
    spawn: [1.2, 0, 6],
    settings: { capabilities: { lamp: 'start', jump: 'start', laser: 'start' } },
    entities: structure => {
      const { put, add, entities } = content(structure);
      put('kit:quadruped', CAST.dog, 'Robot chien', [4, 4.6], { companion: { range: 1.8, watch: true }, life: { breath: 1, plays: ['shake', 'sniff'], every: 10 }, route: { points: [[2.2, 0, 0]], speed: 0.6, dwell: 2, mode: 'cycle' } });
      put('clerk', CAST.clerk, 'CLERK', [2.4, 1.1]);
      put('z-pet', CAST.pet, 'Z-PET', [5.6, 1.1]);
      put('kit:robot-vacuum', CAST.vacuum, 'Robot aspirateur', [4, 6.9], { route: { points: [[3, 0, 0]], speed: 0.4, dwell: 1, mode: 'cycle' } });
      add(
        slime(CAST.slime, 'Slime', [7.6, 2.6], 0.5, { temper: 'curious', sight: 3 }),
        slime(CAST.boss, 'Boss', [WIDTH + 6.5, 3], 1, { temper: 'curious', laser: 'stun' }, '#8d3cc9'),
        board('panneau-boss', 'BOSS', ['TROIS PHASES :', 'UN TIR LASER', 'PAR PHASE'], [WIDTH + 0.09, 1.4, 4], '+x'),
      );
      return entities;
    },
  });
  const dog = (event: 'arrives' | 'leaves', gesture: 'paw' | 'search', label: string) => ({ id: `chien-${event}`, label: `Robot chien : ${label}`, when: [{ on: 'companion', entity: CAST.dog, event }], do: [{ do: 'companion', entity: CAST.dog, gesture }] });
  const minded = { ...room, reactions: [...(room.reactions ?? []), dog('arrives', 'paw', 'donner la patte'), dog('leaves', 'search', 'chercher du regard')] } as Room;
  return roomSchema.parse(dressBoss(layModes(layModes(minded, CAST.slime, 'angry'), CAST.boss, 'boss')));
}
