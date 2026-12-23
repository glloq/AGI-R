import * as z from 'zod/mini';

/**
 * Statistics of a play (lot Z-12, greg 2026-12-12: « un système complet pour les stats qu'on veut
 * récupérer pour le jeu, activer celles qu'on veut récupérer et/ou afficher à la fin »). Counted by
 * the world each tick from what it already knows (no new physics), kept between plays with the
 * player's history (Z-11), read by the logic (« Statistique de la partie »), shown in the table at
 * the end of the level. The author chooses which are recorded and which are shown (`room.stats`).
 */

export interface StatSpec {
  readonly label: string;
  readonly group: string;
  /** How the value reads: a count, metres, seconds, a percentage. */
  readonly unit: 'count' | 'm' | 's' | '%';
  /** Which value is the record: the lowest (time), the highest (distance), none (a plain count). */
  readonly best?: 'low' | 'high';
  /** Summed over plays (counts) or kept as the highest (a maximum: the highest drop). */
  readonly total?: 'sum' | 'max';
}

export const PLAY_STATS = {
  time: { label: 'Temps', group: 'Partie', unit: 's', best: 'low' },
  tries: { label: 'Essais', group: 'Partie', unit: 'count', total: 'max' },
  distance: { label: 'Distance parcourue', group: 'Déplacement', unit: 'm' },
  jumps: { label: 'Sauts', group: 'Déplacement', unit: 'count' },
  drops: { label: 'Chutes de plus de 50 cm', group: 'Déplacement', unit: 'count' },
  'high-drops': { label: 'Chutes de plus de 2 m', group: 'Déplacement', unit: 'count' },
  'drop-max': { label: 'Plus haute chute', group: 'Déplacement', unit: 'm', best: 'high', total: 'max' },
  bumps: { label: 'Chocs contre un mur ou un objet', group: 'Déplacement', unit: 'count', best: 'low' },
  'pit-falls': { label: 'Chutes dans un trou', group: 'Échecs', unit: 'count', best: 'low' },
  disconnections: { label: 'Déconnexions (trou noir)', group: 'Échecs', unit: 'count', best: 'low' },
  'battery-used': { label: 'Batterie consommée', group: 'Batterie', unit: '%', best: 'low' },
  /** Lot Z-13 (greg 2026-12-13): what is left at the end (or now). */
  'battery-left': { label: 'Batterie restante', group: 'Batterie', unit: '%', best: 'high', total: 'max' },
  charges: { label: 'Recharges', group: 'Batterie', unit: 'count' },
  'lamp-boosts': { label: 'Boosts de la lampe', group: 'Batterie', unit: 'count' },
  interactions: { label: 'Objets actionnés', group: 'Énigmes', unit: 'count' },
  pickups: { label: 'Objets pris en pince', group: 'Énigmes', unit: 'count' },
  /** Docs/165: laser shots of R-01. */
  'laser-shots': { label: 'Tirs laser', group: 'Énigmes', unit: 'count' },
  photos: { label: 'Photos prises', group: 'Énigmes', unit: 'count' },
  objectives: { label: 'Étapes d’objectif atteintes', group: 'Énigmes', unit: 'count', total: 'max' },
  rooms: { label: 'Pièces visitées', group: 'Exploration', unit: 'count', best: 'high', total: 'max' },
  'zia-messages': { label: 'Messages de ZIA', group: 'ZIA', unit: 'count' },
  'zia-answers': { label: 'Réponses à ZIA', group: 'ZIA', unit: 'count' },
  /** Lot Z-13: what the player wrote that none of her keywords answered (she babbled at random). */
  'zia-babble': { label: 'Messages à ZIA pour rien', group: 'ZIA', unit: 'count' },
} as const satisfies Record<string, StatSpec>;
export type StatId = keyof typeof PLAY_STATS;
export const statIds = Object.keys(PLAY_STATS) as [StatId, ...StatId[]];

/** Shown at the end when the author chose nothing. */
export const DEFAULT_SHOWN_STATS: readonly StatId[] = ['time', 'tries', 'distance', 'jumps', 'drops', 'bumps', 'pit-falls', 'battery-used', 'battery-left', 'rooms', 'zia-babble'];

/**
 * The author's choice (optional, no schema bump): `record` the statistics kept (absent: all),
 * `show` those of the end table (absent: {@link DEFAULT_SHOWN_STATS}; empty: no table).
 */
export const statsSettingsSchema = z.strictObject({
  record: z.optional(z.array(z.enum(statIds)).check(z.maxLength(statIds.length))),
  show: z.optional(z.array(z.enum(statIds)).check(z.maxLength(statIds.length))),
});
export type StatsSettings = z.infer<typeof statsSettingsSchema>;

export const recordedStats = (settings: StatsSettings | undefined): readonly StatId[] => settings?.record ?? statIds;
/** Shown at the end: chosen and recorded. */
export const shownStats = (settings: StatsSettings | undefined): readonly StatId[] => {
  const recorded = new Set(recordedStats(settings));
  return (settings?.show ?? DEFAULT_SHOWN_STATS).filter(id => recorded.has(id));
};

/** A value as the table writes it. */
export function statText(id: StatId, value: number | undefined): string {
  if (value === undefined) return '—';
  const unit = PLAY_STATS[id].unit;
  if (unit === 's') {
    const seconds = Math.round(value);
    return seconds >= 60 ? `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s` : `${seconds} s`;
  }
  if (unit === 'm') return `${(Math.round(value * 10) / 10).toLocaleString('fr-FR')} m`;
  if (unit === '%') return `${Math.round(value)} %`;
  return String(Math.round(value));
}

/** The better of two values of a statistic (its record); undefined when it has none. */
export function betterStat(id: StatId, a: number | undefined, b: number): number | undefined {
  const best = (PLAY_STATS[id] as StatSpec).best;
  if (!best) return undefined;
  if (a === undefined) return b;
  return best === 'low' ? Math.min(a, b) : Math.max(a, b);
}
