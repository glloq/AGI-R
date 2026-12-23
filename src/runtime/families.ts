import type { Terminals } from './terminals';
import type { PushBlocks } from './push-blocks';
import type { AnimationEngine } from './animation/engine';
import type * as PhotoKit from './photo-kit';
import type { Slimes } from './slimes';
import type * as LaserKit from './laser';
import { OPTICAL_TYPES } from './optics/has-optics';

/**
 * Families of mechanisms loaded on demand (ADR 0101 DP4, lot OP-1, docs/61). The world asks the
 * registry for the code of a family instead of importing it: a game whose visit does not use a
 * family never downloads it. The Studio and the Lab load every family when they start
 * (`loadAllFamilies`); the game loads those of its visit before the first room (`loadFamilies`).
 * A world that needs a family not loaded refuses to start (DP12): it never runs without a mechanism.
 */
export interface MechanismFamilies {
  /** Programmable terminals (docs/47): their engine, about 10 kB gz. */
  readonly terminals: typeof Terminals;
  /** Pushed blocks and weight plates (ADR 0086, 0132, 0151): their dynamics and pivots, about 6 kB gz. */
  readonly blocks: typeof PushBlocks;
  /** Clips, cameras and the moves of R-01 played by reactions (docs/46): their engine, about 8 kB gz (lot OP-6). */
  readonly animation: typeof AnimationEngine;
  /**
   * Photo and optics (lot OPTIM-2d, docs/119): beams, mirrors, photo projections, about 6 kB gz. The
   * game asks for it as it starts (`preloadFamily`), and waits for it before a room that has an
   * optical or photo mechanism.
   */
  readonly photo: typeof PhotoKit;
  /** Slimes that go after R-01 (docs/147). */
  readonly slimes: typeof Slimes;
  /** Laser shots (docs/165): R-01's own, and those of the objects that fire. */
  readonly laser: typeof LaserKit;
}
export type FamilyId = keyof MechanismFamilies;

const registered: { -readonly [K in FamilyId]?: MechanismFamilies[K] } = {};

const loaders: { readonly [K in FamilyId]: () => Promise<MechanismFamilies[K]> } = {
  terminals: () => import('./terminals').then(module => module.Terminals),
  blocks: () => import('./push-blocks').then(module => module.PushBlocks),
  animation: () => import('./animation/engine').then(module => module.AnimationEngine),
  photo: () => import('./photo-kit'),
  slimes: () => import('./slimes').then(module => module.Slimes),
  laser: () => import('./laser'),
};

const names: Readonly<Record<FamilyId, string>> = { terminals: 'terminaux programmables', blocks: 'caisses à pousser et plaques de poids', animation: 'animations et réactions', photo: 'photo et optique', slimes: 'slimes', laser: 'tir laser' };

/** Registers a family already in hand (tests, a module imported statically). */
export function registerFamily<K extends FamilyId>(id: K, code: MechanismFamilies[K]) {
  registered[id] = code;
}

/** The code of a family, or an error that names it (DP12: never a room without its mechanism). */
export function family<K extends FamilyId>(id: K): MechanismFamilies[K] {
  const code = registered[id];
  if (!code) throw new Error(`Mécanisme non chargé : ${names[id]}. Le niveau ne peut pas démarrer sans lui.`);
  return code as MechanismFamilies[K];
}

export const familyLoaded = (id: FamilyId) => registered[id] !== undefined;

/** A moving platform (v93, lot P-2) or a trap (v97, lot P-3) is played by the animation engine. */
const routed = (room: unknown) => {
  const entities = room && typeof room === 'object' ? (room as { entities?: unknown }).entities : undefined;
  return Array.isArray(entities) && entities.some(entity => entity && typeof entity === 'object' && ('route' in entity || 'trap' in entity));
};

const PHOTO_MECHANISMS = new RegExp(`"type":"(${[...OPTICAL_TYPES, 'photo-projector', 'photo-matrix', 'photo-reader', 'light-sensor'].join('|')})"`);

/** Whether a level or a campaign gives R-01 its laser, from the start or by a floppy (a document not trusted yet). */
export function givesLaser(capabilities: unknown) {
  const source = capabilities && typeof capabilities === 'object' ? (capabilities as { laser?: unknown }).laser : undefined;
  return source === 'start' || source === 'disk';
}

/** The families a room document needs (read before validation: the document is not trusted yet). */
export function familiesOf(room: unknown): FamilyId[] {
  const found: FamilyId[] = [];
  const terminals = room && typeof room === 'object' ? (room as { terminals?: unknown }).terminals : undefined;
  if (Array.isArray(terminals) && terminals.length > 0) found.push('terminals');
  // Wherever they come from in the document (an entity, a prefab, a kit): read as text, once per visit.
  if (room && typeof room === 'object' && /"(push-block|weight-plate)"/.test(JSON.stringify(room))) found.push('blocks');
  // Animations of the level, or reactions (their moves of R-01 are clips of the same engine).
  const listed = (key: string) => {
    const value = room && typeof room === 'object' ? (room as Record<string, unknown>)[key] : undefined;
    return value && typeof value === 'object' ? value as Record<string, unknown> : undefined;
  };
  const animations = listed('animations');
  const reactions = room && typeof room === 'object' ? (room as { reactions?: unknown }).reactions : undefined;
  const entities = listed('entities');
  if (Array.isArray(entities) && entities.some(entity => entity && typeof entity === 'object' && 'slime' in entity)) found.push('slimes');
  const given = listed('settings')?.capabilities;
  // R-01's laser, or the cannons of a slime (SLIME-4).
  if (givesLaser(given) || (Array.isArray(entities) && entities.some(entity => (entity as { slime?: { laser?: unknown } } | null)?.slime?.laser))) found.push('laser');
  // Mechanisms that trace light or read projections from the first tick (not the robot's camera
  // and projector: those wait for the player, the family arrives before).
  if (PHOTO_MECHANISMS.test(JSON.stringify(room ?? null))) found.push('photo');
  if ((Array.isArray(animations?.clips) && animations.clips.length > 0) || (Array.isArray(animations?.cameras) && animations.cameras.length > 0)
    || (Array.isArray(reactions) && reactions.length > 0) || routed(room)) found.push('animation');
  return found;
}

async function load(id: FamilyId) {
  if (registered[id]) return;
  const code = await loaders[id]();
  registered[id] ??= code as never;
}

/** Loads the families these rooms need (the game, before the first room of the visit); `campaign`: the capabilities it gives everywhere. */
export async function loadFamilies(rooms: Iterable<unknown>, campaign?: unknown) {
  const needed = new Set<FamilyId>(givesLaser(campaign) ? ['laser'] : []);
  for (const room of rooms) for (const id of familiesOf(room)) needed.add(id);
  await Promise.all([...needed].map(load));
}

/** Every family (the Studio and the Lab, whose rooms can use them all). */
/** Starts loading a family without waiting for it (the game, at its start). */
export const preloadFamily = (id: FamilyId) => { void load(id).catch(() => undefined); };

export const loadAllFamilies = () => Promise.all((Object.keys(loaders) as FamilyId[]).map(load)).then(() => undefined);
