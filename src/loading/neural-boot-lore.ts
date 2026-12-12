import { levelSequence, TRANSMISSION_INTERVAL_MS } from './boot-screen';
import type { LevelLoading } from './browser';
import { bootTransmissions, shuffleBag } from './transmissions';

/**
 * The internal transmissions in the Neural Boot's Zindustries panel (lot NB, greg q. 392): the
 * panel opens on the author's message (or the V77 notice), then shows, every 6 s, the level's
 * loading texts and the game's transmissions in the order of the classic screen
 * (`levelSequence`). Presentation only: it never waits for a text, and stops with the boot.
 * Not in the boot's chunk (the transmissions are game data): the runtime and the Lab start it.
 */
export interface LoreRotation {
  /** The level being loaded declared its own texts: they come next (the panel's first message stays its 6 s). */
  level(level: LevelLoading): void;
  stop(): void;
}

export function rotateLore(show: (text: string) => void, alive: () => boolean, level?: LevelLoading, everyMs = TRANSMISSION_INTERVAL_MS): LoreRotation {
  const global = shuffleBag(bootTransmissions());
  let next = level ? levelSequence(level, global) : global;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tick = () => {
    timer = undefined;
    if (!alive()) return;
    if (!document.hidden) show(next());
    timer = setTimeout(tick, everyMs);
  };
  timer = setTimeout(tick, everyMs);
  return {
    level(declared) {
      next = levelSequence(declared, global);
    },
    stop() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}
