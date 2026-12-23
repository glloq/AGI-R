import * as z from 'zod/mini';
import { PLAY_STATS, statIds, statText, type StatId } from './play-stats';

/**
 * The score board (lot Z-13, greg 2026-12-13): a flat screen of the kit posed in the level shows
 * the statistics of the play — the time (in all and room by room), the messages written to ZIA
 * for nothing, the shocks, the battery left — then lines the author chose, or lines drawn at
 * random among the other counters to fill the screen. It comes on when R-01 comes near (or only
 * through the logic, « Afficher les scores ») and follows the play while R-01 stays near.
 * Pure: the schema, the Lab, the runtime and the view share it.
 */

/** A line of the board: a counter, or « the time in each room » (several lines, the longest first). */
export const scoreLineIds = [...statIds, 'room-times'] as const;
export type ScoreLineId = (typeof scoreLineIds)[number];

/** greg's lines (2026-12-13), shown when the author chose nothing. */
export const DEFAULT_SCORE_LINES: readonly ScoreLineId[] = ['time', 'room-times', 'zia-babble', 'bumps', 'battery-left'];

/** Rows a board shows at most (its canvas is drawn for them), and rooms in « room-times ». */
export const SCORE_ROWS = 9;
export const SCORE_ROOMS = 4;
/** R-01 nearer than this (m) lights a board set to come on « à l'approche », and keeps it live. */
export const SCORE_RANGE = 5;

export const scoreWhen = ['near', 'logic'] as const;
export const SCORE_WHEN_WORDS: Readonly<Record<(typeof scoreWhen)[number], string>> = {
  near: 'quand R-01 s’approche (5 m)',
  logic: 'seulement par la logique (« Afficher les scores »)',
};

/**
 * Settings of a board (`screen.scores`, optional, no schema bump): `lines` the author's lines in
 * their order (absent: {@link DEFAULT_SCORE_LINES}), `random: false` no random lines after them,
 * `title` its heading, `when` what lights it (absent: R-01 near).
 */
export const scoreSettingsSchema = z.strictObject({
  lines: z.optional(z.array(z.enum(scoreLineIds)).check(z.maxLength(SCORE_ROWS))),
  random: z.optional(z.literal(false)),
  title: z.optional(z.string().check(z.minLength(1), z.maxLength(32))),
  when: z.optional(z.enum(scoreWhen)),
});
export type ScoreSettings = z.infer<typeof scoreSettingsSchema>;

export const scoreLineLabel = (line: ScoreLineId) => (line === 'room-times' ? 'Temps dans chaque pièce' : PLAY_STATS[line].label);

/** Shorter labels for the screen (its rows are narrow). */
const SHORT: Partial<Record<StatId, string>> = {
  time: 'Temps total', tries: 'Essais', distance: 'Distance', 'high-drops': 'Chutes > 2 m', drops: 'Chutes > 50 cm', 'drop-max': 'Plus haute chute',
  bumps: 'Chocs', 'pit-falls': 'Chutes dans un trou', disconnections: 'Déconnexions', 'battery-used': 'Batterie consommée', 'battery-left': 'Batterie restante',
  'lamp-boosts': 'Boosts de lampe', interactions: 'Objets actionnés', pickups: 'Objets pris', 'laser-shots': 'Tirs laser', objectives: 'Étapes atteintes', rooms: 'Pièces visitées',
  'zia-messages': 'Messages de ZIA', 'zia-answers': 'Réponses à ZIA', 'zia-babble': 'Messages pour rien',
};

export interface ScoreInput {
  readonly values: Partial<Record<StatId, number>>;
  readonly roomTimes?: Readonly<Record<string, number>> | undefined;
  /** Names of the rooms of the floor plan, by id. */
  readonly roomNames?: Readonly<Record<string, string>> | undefined;
  /** The counters the level records (the others are never shown). */
  readonly recorded: ReadonlySet<StatId>;
  /** When the board came on: the seed of its random lines (the same until it comes on again). */
  readonly seed: number;
}

const pick = (seed: number, count: number) => ((Math.imul(Math.floor(seed * 10) + 7, 2654435761) >>> 0) % 2147483647) % count;

/**
 * The rows of a board: [label, value]. The author's lines (or greg's) first, the time in each room
 * the longest first, then — unless `random: false` — counters drawn at random among those the level
 * records, to fill {@link SCORE_ROWS} rows. Deterministic for a seed.
 */
export function scoreRows(settings: ScoreSettings | undefined, input: ScoreInput): [string, string][] {
  const rows: [string, string][] = [];
  const used = new Set<ScoreLineId>();
  for (const line of settings?.lines ?? DEFAULT_SCORE_LINES) {
    if (rows.length >= SCORE_ROWS || used.has(line)) continue;
    used.add(line);
    if (line === 'room-times') {
      if (!input.recorded.has('time')) continue;
      const rooms = Object.entries(input.roomTimes ?? {}).filter(([, seconds]) => seconds >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, SCORE_ROOMS);
      for (const [room, seconds] of rooms) {
        if (rows.length >= SCORE_ROWS) break;
        rows.push([`· ${input.roomNames?.[room] ?? room}`, statText('time', seconds)]);
      }
      continue;
    }
    if (!input.recorded.has(line)) continue;
    rows.push([SHORT[line] ?? PLAY_STATS[line].label, statText(line, input.values[line] ?? 0)]);
  }
  if (settings?.random === false) return rows;
  const others = statIds.filter(id => !used.has(id) && input.recorded.has(id) && id !== 'tries' && (id !== 'laser-shots' || input.values[id]));
  let draw = 0;
  while (rows.length < SCORE_ROWS && others.length) {
    const [id] = others.splice(pick(input.seed + draw++, others.length), 1);
    rows.push([SHORT[id!] ?? PLAY_STATS[id!].label, statText(id!, input.values[id!] ?? 0)]);
  }
  return rows;
}

/** Title of a score board without its own. */
export const DEFAULT_SCORE_TITLE = 'Résultats';
