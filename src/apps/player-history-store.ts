import { CARRIED_KEY as CARRIED, parseCarried, parseHistory, startPlay, type PlayerHistory } from '../content/player-history';
import { betterStat, PLAY_STATS, recordedStats, type StatId, type StatSpec } from '../content/play-stats';
import type { World } from '../runtime/world';

/**
 * The player's history of a level on their machine (lot Z-11, greg 2026-12-12), in localStorage:
 * never sent anywhere. Opened when a play starts (the play is counted), written again when
 * something worth keeping changed (a fall, her mood, a kept memory) and when the play ends (won,
 * battery empty, restarted). Storage refused (private browsing, a game shown inside another site
 * whose browser blocks it): remembered until the page closes, so a restart is still known.
 */
const KEY = 'agi-r.player-history.';
const unsaved = new Map<string, string>();

export type PlayEnding = 'won' | 'battery' | 'restart';

export function openPlayerHistory(level: string, world: World) {
  const key = `${KEY}${level}`;
  const recall = (name: string) => {
    let text: string | null = null;
    try { text = localStorage.getItem(name); } catch { /* storage refused */ }
    return text ?? unsaved.get(name) ?? null;
  };
  const save = (name: string, text: string) => { try { localStorage.setItem(name, text); } catch { unsaved.set(name, text); } };
  let written = '';
  let shared = '';
  let ended: PlayEnding | undefined;
  const { read, stored: start } = startPlay(parseHistory(recall(key)));
  world.useHistory(read);
  if (world.carriedMemories()) world.useCarried(parseCarried(recall(CARRIED)));
  let stored: PlayerHistory = start;
  const base = { falls: stored.falls, disconnections: stored.disconnections, totals: { ...stored.totals }, records: { ...stored.records }, wins: stored.wins, best: stored.best };
  /** The level's statistics over every play: this play's added (or the highest kept). */
  const totals = () => {
    const result: PlayerHistory['totals'] = { ...base.totals };
    for (const [id, value] of Object.entries(world.stats.state.values) as [StatId, number][]) {
      result[id] = (PLAY_STATS[id] as StatSpec).total === 'max' ? Math.max(result[id] ?? 0, value) : (result[id] ?? 0) + value;
    }
    return result;
  };
  const write = () => {
    const text = JSON.stringify(stored);
    if (text !== written) save(key, written = text);
    // SOUVENIR-1: a level that shares no memory reads and writes nothing more.
    const carried = world.carriedMemories();
    if (!carried) return;
    const mine = JSON.stringify(carried);
    // What the other levels share under other names stays.
    if (mine !== shared) { shared = mine; save(CARRIED, JSON.stringify({ ...parseCarried(recall(CARRIED)), ...carried })); }
  };
  /** What this play changed, folded into the stored history. */
  const refresh = () => {
    stored = {
      ...stored,
      falls: base.falls + world.falls, disconnections: base.disconnections + world.disconnections, lastFalls: world.falls,
      mood: world.zia.state.mood, ...(world.zia.state.affection !== undefined ? { affection: world.zia.state.affection } : {}), kept: world.keptMemories(), totals: totals(),
    };
  };
  /** The records of a won play: each statistic's better value (Z-12). Nothing counted where the lowest wins is a zero: no bump at all is the best play. */
  const records = () => {
    const result: PlayerHistory['records'] = { ...base.records };
    for (const id of recordedStats(world.room.stats)) {
      const value = world.stats.state.values[id] ?? ((PLAY_STATS[id] as StatSpec).best === 'low' ? 0 : undefined);
      if (value === undefined) continue;
      const better = betterStat(id, result[id], value);
      if (better !== undefined) result[id] = better;
    }
    return result;
  };
  write();
  return {
    /** The history as stored now (the end table reads its totals and records). */
    history: () => stored,
    /** The records before this play (a new one is marked in the end table). */
    previousRecords: () => base.records,
    /** Each second of play: written only when something changed. */
    update() { refresh(); write(); },
    /**
     * The play ends (once): counted, and remembered as the previous play's ending. Won when the way
     * out opens, then again when R-01 takes it: the same win, with the values of the end table.
     */
    end(ending: PlayEnding) {
      if (ended && !(ended === 'won' && ending === 'won')) return;
      ended = ending;
      refresh();
      stored = {
        ...stored, ending,
        ...(ending === 'won' ? { wins: base.wins + 1, best: Math.min(base.best ?? Infinity, Math.round(world.seconds)), records: records() } : {}),
        ...(ending === 'battery' ? { battery: stored.battery + 1 } : {}),
        ...(ending === 'restart' ? { restarts: stored.restarts + 1 } : {}),
      };
      write();
    },
  };
}
