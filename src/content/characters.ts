import { mobileRobot } from './mobile-robots';
import { puppetOf } from './puppets';
import type { Entity, Room } from './room';
import { planRoomGroups } from './room-groups';

/*
 * Who is a character in a level (docs/238): read from what the engine already plays (the puppets of
 * the kit, the mobile robots, the slimes), never from a name, and never stored. R-01 is not one of
 * the objects of a room: the atelier « Personnages » lists it apart.
 */
export type CharacterFamily = 'robot' | 'puppet' | 'slime';

export interface Character {
  readonly family: CharacterFamily;
  /** What it is, in the author's words. */
  readonly name: string;
}

const ROBOT_NAMES: Readonly<Record<string, string>> = {
  agv: 'AGV', 'pallet-agv': 'AGV porte-palette', 'pallet-truck': 'Transpalette', 'robot-vacuum': 'Aspirateur', quadruped: 'Robot chien', drone: 'Drone',
};

export const characterFamilies: Readonly<Record<CharacterFamily, string>> = { robot: 'Robots mobiles', puppet: 'Personnages animés', slime: 'Slimes' };

export function characterOf(entity: Entity): Character | undefined {
  if (entity.slime) return { family: 'slime', name: 'Slime' };
  // The quadruped is both: it travels first, and has its gestures too.
  if (mobileRobot(entity)) return { family: 'robot', name: ROBOT_NAMES[entity.model!] ?? 'Robot mobile' };
  const puppet = puppetOf(entity);
  return puppet && { family: 'puppet', name: puppet.name };
}

export interface CharacterGroup {
  /** The room of the plan; undefined: outside every room, or a level without a plan. */
  readonly id?: string;
  readonly label: string;
  readonly characters: readonly { readonly entity: Entity; readonly character: Character }[];
}

/** The characters of a level, room by room as in the scene tree; the rooms without any are left out. */
export function charactersByRoom(room: Pick<Room, 'entities' | 'floorPlan'>): CharacterGroup[] {
  const found = room.entities.flatMap(entity => {
    const character = characterOf(entity);
    return character ? [{ entity, character }] : [];
  });
  if (!found.length) return [];
  const groups: CharacterGroup[] = [];
  const placed = new Set<string>();
  for (const { id, label, members } of planRoomGroups(room)?.groups ?? []) {
    const inside = new Set(members);
    const characters = found.filter(({ entity }) => inside.has(entity.id));
    for (const { entity } of characters) placed.add(entity.id);
    if (characters.length) groups.push({ id, label, characters });
  }
  const rest = found.filter(({ entity }) => !placed.has(entity.id));
  if (rest.length) groups.push({ label: groups.length ? 'Hors des pièces' : 'Dans le niveau', characters: rest });
  return groups;
}
