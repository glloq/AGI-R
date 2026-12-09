import type { Terminals } from './terminals';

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
}
export type FamilyId = keyof MechanismFamilies;

const registered: { -readonly [K in FamilyId]?: MechanismFamilies[K] } = {};

const loaders: { readonly [K in FamilyId]: () => Promise<MechanismFamilies[K]> } = {
  terminals: () => import('./terminals').then(module => module.Terminals),
};

const names: Readonly<Record<FamilyId, string>> = { terminals: 'terminaux programmables' };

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

/** The families a room document needs (read before validation: the document is not trusted yet). */
export function familiesOf(room: unknown): FamilyId[] {
  const found: FamilyId[] = [];
  const terminals = room && typeof room === 'object' ? (room as { terminals?: unknown }).terminals : undefined;
  if (Array.isArray(terminals) && terminals.length > 0) found.push('terminals');
  return found;
}

async function load(id: FamilyId) {
  if (registered[id]) return;
  const code = await loaders[id]();
  registered[id] ??= code as never;
}

/** Loads the families these rooms need (the game, before the first room of the visit). */
export async function loadFamilies(rooms: Iterable<unknown>) {
  const needed = new Set<FamilyId>();
  for (const room of rooms) for (const id of familiesOf(room)) needed.add(id);
  await Promise.all([...needed].map(load));
}

/** Every family (the Studio and the Lab, whose rooms can use them all). */
export const loadAllFamilies = () => Promise.all((Object.keys(loaders) as FamilyId[]).map(load)).then(() => undefined);
