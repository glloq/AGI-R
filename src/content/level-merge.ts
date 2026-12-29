import { applyFloorPlan } from './floor-plan';
import { withIdentity } from './level-identity';
import type { Room } from './room';
import { roomSchema } from './room-migrations';

/**
 * Three versions of one level brought together (docs/200, lot 5): the one the author opened in the
 * Lab (`base`), the one the repository holds now, and the file the author sends back. What only one
 * side changed is taken from that side; where both changed the same thing, the author's file wins and
 * the place is told. Objects, reactions, routes… are matched by their id, so two people can work on
 * the same level at different places. Used by `npm run level:import`, never by the Lab nor the game.
 */
type Json = unknown;
type Dict = Record<string, Json>;
export interface LevelMerge {
  readonly room: Room;
  /** What both sides changed differently: the author's version is the one kept. */
  readonly conflicts: readonly string[];
}

const isDict = (value: Json): value is Dict => typeof value === 'object' && value !== null && !Array.isArray(value);
const isListOfIds = (value: Json): value is Dict[] => Array.isArray(value) && value.length > 0
  && value.every(item => isDict(item) && typeof item.id === 'string') && new Set(value.map(item => (item as Dict).id)).size === value.length;

/** The same value, whatever the order of its keys, float noise aside. */
export function sameValue(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => sameValue(item, b[index]));
  if (!isDict(a) || !isDict(b)) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(key => sameValue(a[key], b[key]));
}

function merge(base: Json, repo: Json, file: Json, path: string, conflicts: string[]): Json {
  if (sameValue(repo, file) || sameValue(base, repo)) return file;
  if (sameValue(base, file)) return repo;
  if (isDict(repo) && isDict(file)) {
    const from = isDict(base) ? base : {};
    const name = typeof file.label === 'string' ? `${path} « ${file.label} »` : path;
    return Object.fromEntries([...new Set([...Object.keys(file), ...Object.keys(repo)])]
      .map(key => [key, merge(from[key], repo[key], file[key], `${name} › ${key}`, conflicts)] as const)
      .filter(([, value]) => value !== undefined));
  }
  const lists = [base ?? [], repo ?? [], file ?? []];
  if (lists.every(list => Array.isArray(list) && (!list.length || isListOfIds(list)))) {
    const [before, ours, theirs] = lists.map(list => new Map((list as Dict[]).map(item => [item.id as string, item]))) as [Map<string, Dict>, Map<string, Dict>, Map<string, Dict>];
    const merged = [...new Set([...theirs.keys(), ...ours.keys()])]
      .map(id => merge(before.get(id), ours.get(id), theirs.get(id), `${path} › ${id}`, conflicts)).filter(item => item !== undefined);
    return merged.length || Array.isArray(file) ? merged : undefined;
  }
  conflicts.push(path);
  return file;
}

/** Wires have no id: the object they leave and the entry they reach name them. */
const wire = (link: Room['links'][number]) => `${link.from}>${link.to}>${link.input ?? 'in'}`;

/** What the file says of itself, not of the level. */
export function levelOnly(room: Room): Room {
  const rest = { ...room };
  delete rest.AI_README;
  delete rest.origin;
  return rest;
}

export function mergeLevel(base: Room, repo: Room, file: Room): LevelMerge {
  const conflicts: string[] = [];
  // The sheet is the author's (docs/235): its versions follow each other, they are never mixed.
  const keyed = (room: Room) => ({ ...withIdentity(levelOnly(room), undefined), links: room.links.map(link => ({ id: wire(link), link })) });
  const merged = merge(keyed(base), keyed(repo), keyed(file), file.title, conflicts) as ReturnType<typeof keyed>;
  let room = { ...merged, links: merged.links.map(item => item.link) } as Room;
  // Both sides redrew the plan: its walls, doors and floors are made again from the plan they share.
  const changed = (side: Room) => !sameValue(base.floorPlan, side.floorPlan);
  if (room.floorPlan && changed(repo) && changed(file) && !sameValue(repo.floorPlan, file.floorPlan)) room = applyFloorPlan(room, room.floorPlan);
  return { room: roomSchema.parse(withIdentity(room, file.identity ?? repo.identity)), conflicts };
}

const PARTS: Readonly<Record<string, string>> = {
  entities: 'objets', reactions: 'réactions', memories: 'mémoires', dialogues: 'dialogues', terminals: 'écrans', routes: 'tracés', links: 'fils', authorNotes: 'notes d’auteur',
};

/** What `after` adds, removes and changes, in lines to read. */
export function levelChanges(before: Room, after: Room): string[] {
  const lines: string[] = [];
  const listed = (room: Room, key: string): Map<string, Json> => new Map<string, Json>(key === 'links' ? room.links.map(link => [wire(link), link] as const)
    : ((room[key as keyof Room] ?? []) as { id: string }[]).map(item => [item.id, item] as const));
  const names = (items: readonly Json[]) => {
    const all = items.map(item => (isDict(item) ? typeof item.label === 'string' ? item.label : typeof item.text === 'string' ? `« ${item.text.slice(0, 30)} »` : String(item.id ?? `${String(item.from)} → ${String(item.to)}`) : ''));
    return `${all.slice(0, 8).join(', ')}${all.length > 8 ? '…' : ''}`;
  };
  for (const [key, label] of Object.entries(PARTS)) {
    const [old, next] = [listed(before, key), listed(after, key)];
    const added = [...next].filter(([id]) => !old.has(id)).map(([, item]) => item);
    const removed = [...old].filter(([id]) => !next.has(id)).map(([, item]) => item);
    const changed = [...next].filter(([id, item]) => old.has(id) && !sameValue(old.get(id), item)).map(([, item]) => item);
    if (added.length) lines.push(`${label} en plus (${added.length}) : ${names(added)}`);
    if (removed.length) lines.push(`${label} en moins (${removed.length}) : ${names(removed)}`);
    if (changed.length) lines.push(`${label} avec un changement (${changed.length}) : ${names(changed)}`);
  }
  const [old, next] = [withIdentity(levelOnly(before), undefined) as unknown as Dict, withIdentity(levelOnly(after), undefined) as unknown as Dict];
  const rest = [...new Set([...Object.keys(old), ...Object.keys(next)])].filter(key => !(key in PARTS) && !sameValue(old[key], next[key]));
  if (rest.length) lines.push(`réglages du niveau changés : ${rest.join(', ')}`);
  return lines;
}

/** The file of a level in the repository: one object, reaction or wire a line, so that git shows what changed. */
export function levelText(room: Room): string {
  const fields = Object.entries(levelOnly(room)).filter(([, value]) => value !== undefined).map(([key, value]) => Array.isArray(value) && value.length && isDict(value[0])
    ? `  ${JSON.stringify(key)}: [\n${value.map(item => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]`
    : `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`);
  return `{\n${fields.join(',\n')}\n}\n`;
}
