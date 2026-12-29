import { fingerprint } from './fingerprint';
import type { Room } from './room';

/**
 * The level's sheet (docs/235, ADR 0307): who made the level, and its versions, newest first. Written
 * by « Exporter le niveau », read back by the Lab, so that two files of one level tell themselves
 * apart. Never in the game (`gameLevel` drops it). Lab only: the game's rooms never have one.
 */
export type LevelIdentity = NonNullable<Room['identity']>;
export type LevelVersion = LevelIdentity['versions'][number];

/** Versions kept in the file: the oldest leave first. */
export const KEPT_VERSIONS = 20;
export const MAX_AUTHORS = 12;

/** Keys in one order, whatever edit or reading wrote them. */
const ordered = (value: unknown): unknown => Array.isArray(value) ? value.map(ordered)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, item]) => [key, ordered(item)]))
    : value;

/** Names the level itself: what the file says of itself (sheet, origin, notice) left out. */
export function levelPrint(room: Room): string {
  return fingerprint(ordered({ ...room, identity: undefined, origin: undefined, AI_README: undefined }));
}

/** The room with its sheet, near the head of its file (or without one). */
export function withIdentity(room: Room, identity: LevelIdentity | undefined): Room {
  const { identity: _before, ...rest } = room;
  void _before;
  return (identity ? { identity, ...rest } : rest) as Room;
}

/** The version « Exporter le niveau » would write now, and whether it is a new one. */
export function nextVersion(room: Room): { readonly version: number; readonly fresh: boolean } {
  const last = room.identity?.versions[0];
  if (last && room.identity?.print === levelPrint(room)) return { version: last.version, fresh: false };
  return { version: (last?.version ?? 0) + 1, fresh: true };
}

/** Names as typed: trimmed, once each, at most `MAX_AUTHORS`. */
export function authorNames(names: readonly string[]): string[] {
  return [...new Set(names.map(name => name.trim().slice(0, 40).trim()).filter(Boolean))].slice(0, MAX_AUTHORS);
}

/** The authors changed by hand; an empty sheet leaves the level. */
export function withAuthors(room: Room, names: readonly string[]): Room {
  const authors = authorNames(names);
  const { authors: _before, ...rest } = room.identity ?? { versions: [] };
  void _before;
  return withIdentity(room, authors.length || rest.versions.length ? { ...(authors.length ? { authors } : {}), ...rest } : undefined);
}

/**
 * The sheet of an export. A level changed since its last version gets the next number; an unchanged
 * one keeps its number and date, and takes the words given since. Only what the author typed is
 * written: no name given, no name in the file.
 */
export function exportedIdentity(room: Room, given: { readonly by?: string; readonly changes?: string }, now: Date): LevelIdentity {
  const by = given.by?.trim().slice(0, 40).trim();
  const changes = given.changes?.trim().slice(0, 200).trim();
  const said = { ...(by ? { by } : {}), ...(changes ? { changes } : {}) };
  const { version, fresh } = nextVersion(room);
  const before = room.identity?.versions ?? [];
  const versions = fresh ? [{ version, date: now.toISOString(), ...said }, ...before].slice(0, KEPT_VERSIONS)
    // Exported again as it is: the one who signed it stays, words given since are added.
    : [{ ...said, ...before[0]!, ...(changes ? { changes } : {}) }, ...before.slice(1)];
  const authors = authorNames([...room.identity?.authors ?? [], ...(by ? [by] : [])]);
  return { ...(authors.length ? { authors } : {}), versions, print: levelPrint(room) };
}

const moment = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : `${date.toLocaleDateString('fr-FR')} à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
};

/** « version 7 du 28/12/2026 à 14:02, par greg : porte du labo déplacée ». */
export const versionText = ({ version, date, by, changes }: LevelVersion) =>
  `version ${version} du ${moment(date)}${by ? `, par ${by}` : ''}${changes ? ` : ${changes}` : ''}`;
