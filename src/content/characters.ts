import type { ClipStarter } from './animation/clip-starters';
import type { AnimationClip } from './animation/schema';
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
  agv: 'AGV', 'pallet-agv': 'AGV porte-palette', 'pallet-truck': 'Camion autonome', 'robot-vacuum': 'Aspirateur', quadruped: 'Robot chien', drone: 'Drone',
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

/** Whether an animation moves this character (undefined: R-01); an empty one waits for the one it was made for, or for any. */
export function movesCharacter(clip: AnimationClip, subject: string | undefined): boolean {
  if (!clip.tracks.length) return clip.owner === undefined || clip.owner === (subject ?? '@robot');
  return clip.tracks.some(track => (subject === undefined ? track.type === 'robot' : (track.type === 'keys' || track.type === 'behaviour') && track.targets.includes(subject)));
}

/** The animations of a character to choose from: those that move it, and the empty ones made for it. */
export const ownClips = (room: Pick<Room, 'animations'>, id: string) => (room.animations?.clips ?? []).filter(clip => (clip.tracks.length > 0 || clip.owner === id) && movesCharacter(clip, id));

export type MoveRole = NonNullable<AnimationClip['role']>;
export const moveRoles: Readonly<Record<MoveRole, readonly [label: string, description: string]>> = {
  move: ['Déplacement', 'Quand il part, avance, ou arrive à un point de son trajet'],
  action: ['Action', 'Ce qu’il fait quand le niveau le lui demande'],
  reaction: ['Réaction', 'Ce que R-01 ou un autre objet provoque chez lui'],
  behaviour: ['Comportement', 'Ce qu’il fait de lui-même : attendre, patrouiller, porter'],
};
/** What a character can do, read from its model and its settings: « Personnages » shows only what concerns it. */
export function abilitiesOf(entity: Entity, joints: number): string[] {
  const { companion, courier, route, slime } = entity, puppet = puppetOf(entity);
  return [
    joints ? `${joints} pièces mobiles` : 'bouge d’un bloc',
    ...(slime ? ['se déplace en rampant', ...(slime.laser ? ['tire au laser'] : [])] : mobileRobot(entity) ? [route ? 'suit son trajet' : 'peut suivre un trajet'] : ['reste à sa place']),
    ...(puppet ? [`${Object.keys(puppet.gestures).length} gestes tout faits`] : []),
    ...(puppet?.voiced ? ['parle'] : []),
    ...(companion || slime || (puppet && puppet.id !== 'companion') ? ['réagit à R-01'] : []),
    ...(courier ? ['porte des caisses'] : []),
  ];
}
/** The kinds of animations a character may have: one that stays at its place has no « Déplacement ». */
export const rolesOf = (entity: Entity | undefined): readonly MoveRole[] => (Object.keys(moveRoles) as MoveRole[]).filter(role => role !== 'move' || !entity || entity.slime || mobileRobot(entity));
/** The role of a movement of a character: its author's choice, else what starts it. */
export function moveRole(clip: AnimationClip, starters: readonly ClipStarter[] = []): MoveRole {
  return clip.role ?? (starters.some(({ kind }) => kind === 'route') ? 'move' : clip.autoplay ? 'behaviour' : starters.some(({ kind }) => kind === 'reaction') ? 'reaction' : 'action');
}

/** What « Personnages » leaves out of the view: everything but the character and what it carries, R-01 (`@robot`) among the rest. */
export function aroundCharacter({ entities, routes }: Pick<Room, 'entities' | 'routes'>, subject: string | undefined): Set<string> {
  const others = entities.filter(({ id, parent }) => subject === undefined || (id !== subject && parent !== subject));
  return new Set([...others, ...(routes ?? []), ...(subject === undefined ? [] : [{ id: '@robot' }])].map(({ id }) => id));
}
