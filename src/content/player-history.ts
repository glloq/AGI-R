import * as z from 'zod/mini';
import { ziaMoods } from './zia';
import { statIds } from './play-stats';

/**
 * What the game remembers of the player between plays of a level (lot Z-11, greg 2026-12-12: « un
 * cookie pour dire qu'il a déjà joué… des compteurs pour tout et n'importe quoi… savoir que le
 * joueur a déjà fait ce niveau et adapter en fonction du nombre de fois qu'il a recommencé et
 * pourquoi »). Kept on the player's machine only (localStorage), never sent anywhere; read by the
 * logic (conditions « Le joueur… »), so ZIA and the author's reactions adapt; her mood and the
 * memories the author marks « gardée entre les parties » come back at the next play.
 */

/** Counters summed over every play of the level (the current one included). */
export const historyCounters = ['plays', 'wins', 'restarts', 'battery', 'falls', 'disconnections'] as const;
export type HistoryCounter = (typeof historyCounters)[number];
export const historyCounterWords: Readonly<Record<HistoryCounter, string>> = {
  plays: 'parties commencées', wins: 'niveaux réussis', restarts: 'parties recommencées', battery: 'batteries vides',
  falls: 'chutes dans un trou', disconnections: 'déconnexions (trou noir)',
};

/** What a condition « Le joueur… » counts: the counters, and the falls of the previous play. */
export const historyTermCounters = [...historyCounters, 'lastFalls'] as const;
export type HistoryTermCounter = (typeof historyTermCounters)[number];
export const historyTermWords: Readonly<Record<HistoryTermCounter, string>> = { ...historyCounterWords, lastFalls: 'chutes de la partie précédente' };

/** How the previous play ended: none yet, won, battery empty, restarted, left. */
export const historyEndings = ['none', 'won', 'battery', 'restart', 'quit'] as const;
export type HistoryEnding = (typeof historyEndings)[number];
export const historyEndingWords: Readonly<Record<HistoryEnding, string>> = {
  none: 'aucune (première partie)', won: 'niveau réussi', battery: 'batterie vide', restart: 'recommencée', quit: 'quittée en cours',
};

const count = z.int().check(z.gte(0), z.lte(1e6));
export const playerHistorySchema = z.strictObject({
  plays: z._default(count, 0), wins: z._default(count, 0), restarts: z._default(count, 0), battery: z._default(count, 0),
  falls: z._default(count, 0), disconnections: z._default(count, 0),
  /** How the previous play ended (`quit` while one is going on). */
  ending: z._default(z.enum(historyEndings), 'none'),
  /** Falls of the previous play (« il est tombé 3 fois avant de recommencer »). */
  lastFalls: z._default(count, 0),
  /** Her mood when the player left. */
  mood: z.optional(z.enum(ziaMoods)),
  /** Her affection when the player left (ZA-4). */
  affection: z.optional(z.int().check(z.gte(0), z.lte(100))),
  /** Memories marked « gardée entre les parties », as they were. */
  kept: z._default(z.record(z.string().check(z.maxLength(64)), z.union([z.boolean(), z.number()])), {}),
  /** Best time of a won play (s). */
  best: z.optional(z.number().check(z.gte(0))),
  /** Statistics of the level (Z-12): summed (or highest) over every play, and the records of won plays. */
  totals: z._default(z.partialRecord(z.enum(statIds), z.number().check(z.gte(0))), {}),
  records: z._default(z.partialRecord(z.enum(statIds), z.number().check(z.gte(0))), {}),
});
export type PlayerHistory = z.infer<typeof playerHistorySchema>;

/** SOUVENIR-1: what the levels share, by name; a step of a memory goes by its own name. */
const carriedSchema = z.record(z.string().check(z.maxLength(60)), z.union([z.boolean(), z.number(), z.string().check(z.maxLength(30))]));
export type CarriedMemories = z.infer<typeof carriedSchema>;
/** Reads what the other levels left; anything unreadable is nothing. */
export function parseCarried(text: string | null | undefined): CarriedMemories {
  try {
    const parsed = carriedSchema.safeParse(JSON.parse(text ?? '{}'));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** Where the shared memories are kept on the player's machine. */
export const CARRIED_KEY = 'agi-r.carried';

export const freshHistory = (): PlayerHistory => playerHistorySchema.parse({});

/** Reads what was stored; anything unreadable is a first play. */
export function parseHistory(text: string | null | undefined): PlayerHistory {
  if (!text) return freshHistory();
  try {
    const parsed = playerHistorySchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : freshHistory();
  } catch {
    return freshHistory();
  }
}

/**
 * A play starts: the previous one's ending and falls are kept to be read (`ending`, `lastFalls`),
 * the play is counted, and it is « quittée » until something else ends it.
 */
export function startPlay(previous: PlayerHistory): { read: PlayerHistory; stored: PlayerHistory } {
  const read = { ...previous, plays: previous.plays + 1 };
  return { read, stored: { ...read, ending: 'quit', lastFalls: 0 } };
}

/** The value of a counter while playing: the stored total plus what this play added. */
export function historyValue(history: PlayerHistory | undefined, counter: HistoryCounter, live?: Partial<Record<HistoryCounter, number>>) {
  return (history?.[counter] ?? 0) + (live?.[counter] ?? 0);
}

/** What the logic reads: the history at the start of this play, and this play's own counts. */
export interface HistoryReader {
  readonly history: PlayerHistory;
  readonly live: Partial<Record<HistoryCounter, number>>;
}

/** The value a condition « Le joueur… » reads (0 without history: a first play in the Lab). */
export function historyTermValue(reader: HistoryReader | undefined, counter: HistoryTermCounter) {
  if (counter === 'lastFalls') return reader?.history.lastFalls ?? 0;
  return historyValue(reader?.history, counter, reader?.live);
}
