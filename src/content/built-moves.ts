import { addClip, layParts, newClip, type PartKeys } from './animation/edit';
import type { AnimationClip } from './animation/schema';
import type { MoveRole } from './characters';
import { withTraits } from './character-modes';
import { hasBodyJoints } from './body-joints';
import { MOBILE_GESTURES } from './mobile-gestures';
import { mobileRobot } from './mobile-robots';
import { GOES, movesIn, RESTS } from './own-moves';
import { puppetOf } from './puppets';
import type { Entity, Room } from './room';
import { SLIME_GESTURES, SLIME_MOVES } from './slime-gestures';

/*
 * The movements every character has by itself (docs/238 § 6), as « Personnages » lists them: its walk,
 * its gestures, its sleep. Each may be tried, and given a version of its author, played wherever the
 * character does it. Ateliers only: the game knows them by their id (`runtime/own-moves.ts`).
 */
export interface BuiltMove {
  readonly id: string;
  readonly label: string;
  readonly role: MoveRole;
  /** When the character does it by itself. */
  readonly when: string;
  readonly seconds: number;
  readonly loop?: true;
  /** Where its keys come from; absent: nothing of its body moves then, its version starts empty. */
  readonly keys?: 'puppet' | 'slime';
}

const ASKED = 'Quand une réaction le lui demande';
const goes = (label: string, when: string, more: Partial<BuiltMove> = {}): BuiltMove => ({ id: GOES, label, role: 'move', when, seconds: 1, loop: true, ...more });
const rests = (when: string, label = 'Attendre', more: Partial<BuiltMove> = {}): BuiltMove => ({ id: RESTS, label, role: 'behaviour', when, seconds: 2, loop: true, ...more });

/** What it does by itself besides its gestures, by character of the kit. */
const CLERK_WHEN: Readonly<Record<string, readonly [MoveRole, string]>> = {
  type: ['behaviour', 'Quand il travaille, seul'], file: ['behaviour', 'Quand il travaille, une fois sur quatre'], wave: ['reaction', 'Quand R-01 se présente'], check: ['reaction', 'Quand il contrôle le dossier de R-01'],
  stamp: ['reaction', 'Quand il accepte le dossier'], refuse: ['reaction', 'Quand il refuse le dossier'], point: ['reaction', 'Quand la sortie s’ouvre'], patience: ['reaction', 'Quand R-01 le presse (E)'],
  knock: ['reaction', 'Quand R-01 le presse une deuxième fois'], facepalm: ['reaction', 'Quand R-01 insiste encore'],
};
const PET_WHEN: Readonly<Record<string, readonly [MoveRole, string]>> = {
  sleep: ['behaviour', 'Quand il est seul depuis un moment'], tired: ['behaviour', 'Juste avant de s’endormir'], hello: ['reaction', 'Quand R-01 arrive'], call: ['reaction', 'Quand R-01 s’en va'],
  no: ['reaction', 'Quand R-01 le touche trop (E)'], joy: ['reaction', 'Quand R-01 le touche (E)'], curious: ['reaction', 'Quand R-01 le touche (E)'], laugh: ['reaction', 'Quand R-01 le touche (E)'],
  chat: ['reaction', 'Quand R-01 le touche (E), ou de lui-même'], surprise: ['reaction', 'Quand R-01 le touche (E)'], dance: ['reaction', 'Quand R-01 le touche (E)'],
  look: ['behaviour', 'De lui-même, quand R-01 est là'], ears: ['behaviour', 'De lui-même, quand R-01 est là'], wink: ['behaviour', 'De lui-même, quand R-01 est là'],
};

const DOG_WHEN: Readonly<Partial<Record<string, readonly [MoveRole, string]>>> = {
  stagger: ['reaction', 'Quand R-01 le bouscule sur le côté'], fall: ['reaction', 'Quand R-01 le heurte fort sur le côté'],
};

/** Everything a character does by itself, in the order it is listed; R-01's are set elsewhere. */
export function builtMoves(entity: Entity): BuiltMove[] {
  if (entity.slime) {
    const own = (id: keyof typeof SLIME_MOVES, role: MoveRole, when: string): BuiltMove => {
      const move: { readonly label: string; readonly seconds: number; readonly loop?: true } = SLIME_MOVES[id];
      return { id, label: move.label, role, when, seconds: move.seconds, ...(move.loop ? { loop: true } : {}), keys: 'slime' };
    };
    return [
      own('goes', 'move', 'Quand il avance'), own('jump-small', 'move', 'Quand il franchit un petit obstacle, ou de lui-même'), own('jump-big', 'move', 'Quand il franchit un grand obstacle, ou de lui-même'),
      ...(entity.slime.laser ? [own('aim', 'action', 'Quand il vise R-01, avant de tirer')] : []),
      own('touch', 'reaction', 'Quand il vient de toucher R-01'), own('rests', 'behaviour', 'Quand il est réveillé et ne bouge pas'), own('sleep', 'behaviour', 'Quand il ne voit pas R-01'),
    ];
  }
  const puppet = puppetOf(entity), found: BuiltMove[] = [];
  if (puppet?.id === 'companion') found.push(goes('Marcher', 'Quand il avance', { seconds: 0.5, keys: 'puppet' }), rests('Quand il est à l’arrêt'));
  else if (mobileRobot(entity)) found.push(goes(entity.model === 'drone' ? 'Voler' : 'Rouler', 'Quand il avance'), rests('Quand il est à l’arrêt'));
  if (!puppet) return found;
  if (puppet.id === 'z-pet') found.push(rests('Quand il est réveillé et que R-01 est loin'), { id: 'watch', label: 'Regarder R-01', role: 'behaviour', when: 'Quand R-01 est près de lui', seconds: 2, loop: true });
  if (puppet.id === 'clerk') found.push({ id: 'attend', label: 'Attendre R-01', role: 'behaviour', when: 'Entre deux gestes, R-01 devant lui', seconds: 2, loop: true });
  const known = puppet.id === 'clerk' ? CLERK_WHEN : puppet.id === 'z-pet' ? PET_WHEN : DOG_WHEN;
  for (const [id, { label, seconds, loop }] of Object.entries(puppet.gestures)) {
    const [role, when] = known[id] ?? ['action', ASKED] as const;
    found.push({ id, label, role, when, seconds, ...(loop ? { loop } : {}), keys: 'puppet' });
  }
  return found;
}

/** Gestures of no moment of its own, to make an animation from: those of a slime, of a robot on wheels. */
export interface ExtraGesture { readonly label: string; readonly seconds: number; readonly loop?: true }
export const extraGestures = (entity: Entity): readonly (readonly [id: string, gesture: ExtraGesture])[] => (entity.slime ? Object.entries(SLIME_GESTURES) : mobileRobot(entity) && hasBodyJoints(entity.model) ? Object.entries(MOBILE_GESTURES) : []);

/** The movements an animation stands for on this character, in the mode shown (undefined: in every mode). */
export const standsFor = (entity: Entity, clip: string, mode?: string): BuiltMove[] => {
  const own = movesIn(entity, mode === undefined ? undefined : entity.modeTraits?.[mode]) ?? {};
  return builtMoves(entity).filter(({ id }) => own[id] === clip);
};

/** Has this animation played in place of a movement (undefined: the original again), in every mode or in one. */
export function setOwnMove(room: Room, id: string, move: string, clip: string | undefined, mode?: string): Room {
  const change = (moves: Readonly<Record<string, string>> | undefined) => {
    const { [move]: _old, ...others } = moves ?? {};
    void _old;
    const next = clip === undefined ? others : { ...others, [move]: clip };
    return Object.keys(next).length ? next : undefined;
  };
  return {
    ...room,
    entities: room.entities.map(entity => {
      if (entity.id !== id) return entity;
      if (mode !== undefined) return withTraits(entity, mode, { moves: change(entity.modeTraits?.[mode]?.moves) });
      const { moves, ...rest } = entity, next = change(moves);
      return next ? { ...rest, moves: next } : rest;
    }),
  };
}

/** An animation made of the keys of a movement, for the author to change. Undefined when it has no room for them. */
export function moveClip(room: Pick<Room, 'animations'>, entity: Pick<Entity, 'id' | 'label'>, { label, seconds, loop, role }: Pick<BuiltMove, 'label' | 'seconds' | 'loop' | 'role'>, keys: readonly PartKeys[], mode?: string) {
  const name = entity.label.split(' (')[0]!.slice(0, 30);
  let words = `${label} (${name}${mode === undefined ? '' : `, ${mode}`})`;
  const base = words;
  for (let k = 2; room.animations?.clips.some(clip => clip.label === words); k++) words = `${base} ${k}`;
  const made = newClip(room.animations, words.slice(0, 60), { duration: seconds, end: 'reset', fade: FADE, role, owner: entity.id, ...(loop ? { loop: 'loop' as const } : {}), ...(mode === undefined ? {} : { mode }) });
  return layParts(made, entity.id, keys, seconds, 0, entity.label);
}

/** The author's version of a movement: its keys to start from, played in place of the original from now on. */
export function ownVersion(room: Room, entity: Entity, move: BuiltMove, keys: readonly PartKeys[], mode?: string): { readonly room: Room; readonly clip: string } | undefined {
  const made = moveClip(room, entity, move, keys, mode);
  return made && { room: setOwnMove({ ...room, animations: addClip(room.animations, made) }, entity.id, move.id, made.id, mode), clip: made.id };
}

/** One more version of a movement, drawn at random with the others (docs/238 § 4); undefined: it has as many as it may. */
export function addVariant(room: Room, id: string, move: string, clip: string): Room | undefined {
  const now = room.entities.find(entity => entity.id === id)?.variants?.[move] ?? [];
  return now.length >= 4 ? undefined : { ...room, entities: room.entities.map(entity => (entity.id === id ? { ...entity, variants: { ...entity.variants, [move]: [...now, clip] } } : entity)) };
}

/** Where the list of « Personnages » puts a movement (greg, 2026-12-30): its way of moving, its look, its rest, its gestures, what it answers. */
export type MoveGroup = 'move' | 'look' | 'rest' | 'gesture' | 'reaction';
export const moveGroups: Readonly<Record<MoveGroup, readonly [label: string, role: MoveRole]>> = {
  move: ['Se déplacer', 'move'], look: ['Regard', 'behaviour'], rest: ['Au repos', 'behaviour'], reaction: ['Réactions', 'reaction'], gesture: ['Gestes', 'action'],
};
const LOOKS: ReadonlySet<string> = new Set(['watch', 'look', 'wink', 'search', 'aim']);
export const groupOf = ({ id, role }: Pick<BuiltMove, 'id' | 'role'>): MoveGroup => (LOOKS.has(id) ? 'look' : roleGroup(role));
export const roleGroup = (role: MoveRole): MoveGroup => (role === 'move' ? 'move' : role === 'behaviour' ? 'rest' : role === 'reaction' ? 'reaction' : 'gesture');

/** The characters of the kit an author may put in a level, by their choice in the tools of « Construire ». */
export const castable: readonly { readonly choice: string; readonly name: string; is(entity: Entity): boolean }[] = [
  ...([['kit:quadruped', 'Robot chien'], ['clerk', 'CLERK'], ['z-pet', 'Z-PET'], ['slime', 'Slime'], ['kit:robot-vacuum', 'Aspirateur'], ['kit:drone', 'Drone'], ['kit:agv', 'AGV'], ['kit:pallet-agv', 'AGV porte-palette'], ['kit:pallet-truck', 'Camion autonome']] as const)
    .map(([choice, name]) => ({ choice, name, is: (entity: Entity) => (choice === 'slime' ? entity.slime !== undefined : choice.startsWith('kit:') ? entity.model === choice.slice(4) : entity.mechanism?.type === choice) })),
];

type Rests = ReadonlyMap<string, number>;
/** From one movement to the next of a character (s), unless its author says otherwise. */
export const FADE = 0.2;
const partTracks = (clip: AnimationClip, entity: string) => clip.tracks.flatMap(track => (track.type === 'keys' && track.property === 'model.part' && track.targets.includes(entity) ? [track] : []));
/** How far from its rest a movement takes the body, on the whole: what « Ampleur » compares. */
export function amplitude(clip: AnimationClip, entity: string, rests: Rests): number {
  const away = partTracks(clip, entity).flatMap(track => track.keys.map(key => Math.abs(Number(key.v) - (rests.get(track.part ?? '') ?? 0))));
  return away.length ? away.reduce((sum, value) => sum + value, 0) / away.length : 0;
}
/** The same movement, wider or smaller, each joint within its travel. */
export function amplify(clip: AnimationClip, entity: string, rests: Rests, factor: number): AnimationClip {
  const mine = new Set(partTracks(clip, entity).map(({ id }) => id));
  return {
    ...clip,
    tracks: clip.tracks.map(track => {
      if (track.type !== 'keys' || !mine.has(track.id) || track.locked) return track;
      const rest = rests.get(track.part ?? '') ?? 0, low = rest < 0 ? -1 : 0;
      return { ...track, keys: track.keys.map(key => ({ ...key, v: Math.round(Math.min(1, Math.max(low, rest + (Number(key.v) - rest) * factor)) * 1000) / 1000 })) };
    }),
  };
}

/** A free place for a new character, near where R-01 starts: on the floor of its room, clear of what stands there. */
export function placeNear(room: Pick<Room, 'entities' | 'floorPlan' | 'spawn'>, made: Entity): Entity['position'] | undefined {
  const [sx, sy, sz] = room.spawn, [w, h, d] = made.size;
  const rooms = room.floorPlan?.rooms ?? [];
  // A metre all round R-01 when there is room; a big truck in a small room only leaves him the way out.
  const clear = (x: number, z: number, wide: boolean) => (wide ? Math.hypot(x - sx, z - sz) > 1 + Math.max(w, d) / 2 : Math.max(Math.abs(x - sx) - w / 2, Math.abs(z - sz) - d / 2) > 0.7);
  const free = (x: number, z: number, wide: boolean) => (!rooms.length || rooms.some(item => x - w / 2 > item.x + 0.2 && x + w / 2 < item.x + item.width - 0.2 && z - d / 2 > item.z + 0.2 && z + d / 2 < item.z + item.depth - 0.2))
    && clear(x, z, wide)
    && !room.entities.some(({ solid, position: at, size }) => solid && Math.abs(at[0] - x) < (size[0] + w) / 2 + 0.15 && Math.abs(at[2] - z) < (size[2] + d) / 2 + 0.15 && at[1] + size[1] / 2 > sy + 0.05 && at[1] - size[1] / 2 < sy + h);
  for (const wide of [true, false]) for (let ring = 3; ring <= 24; ring++) for (let k = 0; k < 16; k++) {
    const x = Math.round((sx + Math.cos(k * Math.PI / 8) * ring / 2) * 10) / 10, z = Math.round((sz + Math.sin(k * Math.PI / 8) * ring / 2) * 10) / 10;
    if (free(x, z, wide)) return [x, made.position[1] + sy, z];
  }
  return undefined;
}
