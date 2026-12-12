import { parseHistory, startPlay, type PlayerHistory } from '../content/player-history';
import type { World } from '../runtime/world';

/**
 * The player's history of a level on their machine (lot Z-11, greg 2026-12-12), in localStorage:
 * never sent anywhere. Opened when a play starts (the play is counted), written again when
 * something worth keeping changed (a fall, her mood, a kept memory) and when the play ends (won,
 * battery empty, restarted). Storage refused (private browsing): the play is a first one.
 */
const KEY = 'agi-r.player-history.';

export type PlayEnding = 'won' | 'battery' | 'restart';

export function openPlayerHistory(level: string, world: World) {
  const key = `${KEY}${level}`;
  let stored: PlayerHistory;
  let written = '';
  let ended = false;
  try {
    const { read, stored: start } = startPlay(parseHistory(localStorage.getItem(key)));
    world.useHistory(read);
    stored = start;
  } catch {
    return undefined;
  }
  const base = { falls: stored.falls, disconnections: stored.disconnections };
  const write = () => {
    const text = JSON.stringify(stored);
    if (text === written) return;
    written = text;
    try { localStorage.setItem(key, text); } catch { /* storage refused: this play only */ }
  };
  /** What this play changed, folded into the stored history. */
  const refresh = () => {
    stored = {
      ...stored,
      falls: base.falls + world.falls, disconnections: base.disconnections + world.disconnections, lastFalls: world.falls,
      mood: world.zia.state.mood, kept: world.keptMemories(),
    };
  };
  write();
  return {
    /** Each second of play: written only when something changed. */
    update() { refresh(); write(); },
    /** The play ends (once): counted, and remembered as the previous play's ending. */
    end(ending: PlayEnding) {
      if (ended) return;
      ended = true;
      refresh();
      stored = {
        ...stored, ending,
        ...(ending === 'won' ? { wins: stored.wins + 1, best: Math.min(stored.best ?? Infinity, Math.round(world.seconds)) } : {}),
        ...(ending === 'battery' ? { battery: stored.battery + 1 } : {}),
        ...(ending === 'restart' ? { restarts: stored.restarts + 1 } : {}),
      };
      write();
    },
  };
}
