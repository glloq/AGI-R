import './style.css';
import { wireBootPage } from './loading/boot-page';
import { fetchGamePackage, type FetchedFile } from './loading/game-package-fetch';
import { loadFamilies, mountPlayer } from './apps/player';
import type { NeuralBoot } from './loading/neural-boot';
import type { BootUpdate } from './loading/browser';

/**
 * The game behind its boot screen (lot NB): fetches the game package, loads the families of
 * mechanisms it uses, then mounts the player. Exported, never run at import (`src/game.ts` calls it
 * once the Neural Boot drew its first frame).
 *
 * While the Neural Boot runs, the loading states of the page go to it (real steps in its log, the
 * room's first image opens the cube, an error removes it and shows the classic screen); after the
 * hand-over, the classic compact card shows the later loads (rooms, restart, WebGL restore).
 */
export async function startGame(input: { base: URL; manifest?: Promise<FetchedFile>; boot?: NeuralBoot; onHandOver(take: () => void): void }) {
  const { boot } = input;
  /** Real milestones of the start and their share of the progress bar (fixed weights, no timer). */
  const MILESTONES: Record<string, number> = {
    'Chargement de la campagne…': 0.1,
    'Familles de mécanismes…': 0.5,
    'Lecture de la sauvegarde': 0.55,
    'Décor et modèles du niveau': 0.65,
    'Validation de la salle et préparation WebGL…': 0.8,
    'Préparation des shaders…': 0.9,
  };
  /** The page's own words for a step, shortened to fit the boot's log (three lines of 36 signs). */
  const SHORT: Record<string, string> = {
    'Validation de la salle et préparation WebGL…': 'Salle et contexte WebGL',
    'Préparation des shaders…': 'Compilation des shaders',
    'Chargement de la campagne…': 'Lecture de la campagne',
  };
  /** Rooms checked so far (`… 3/7`) fill 0.1 to 0.5. */
  const progressOf = (text: string) => {
    const rooms = /(\d+)\/(\d+)$/.exec(text);
    return rooms ? 0.1 + 0.4 * Number(rooms[1]) / Math.max(1, Number(rooms[2])) : MILESTONES[text];
  };
  const active = () => boot !== undefined && boot.phase !== 'disposed' && boot.phase !== 'failed' && boot.phase !== 'transferred';
  const route = (update: BootUpdate) => {
    if (!boot || !active()) return false;
    if (update.state === 'loading') {
      boot.step(SHORT[update.text] ?? update.text.replace(/…/g, ''), progressOf(update.text));
      if (update.level?.title) boot.setLevelTitle(update.level.title);
      return true;
    }
    if (update.state === 'ready') {
      boot.ready();
      return true;
    }
    // An error: the boot gives way, the classic screen shows the message and « Réessayer ».
    boot.fail();
    return false;
  };
  const { app, showBoot } = wireBootPage({ compact: boot !== undefined, route });
  // The player's view is under the boot: entering the cube hands it over (`PlayerBoot.handOver`).
  let take = () => {};
  const handOver = new Promise<void>(resolve => { take = resolve; });
  input.onHandOver(() => take());
  try {
    showBoot({ state: 'loading', text: 'Chargement de la campagne…' });
    const { manifest, rooms } = await fetchGamePackage(input.base, (loaded, total) => {
      showBoot({ state: 'loading', text: `Chargement des salles… ${loaded}/${total}` });
    }, { manifest: input.manifest });
    // The families of mechanisms the visit uses (lot OP-1, docs/61), before its rooms are built.
    showBoot({ state: 'loading', text: 'Familles de mécanismes…' });
    await loadFamilies(rooms);
    if (boot) {
      const entry = rooms.find(room => (room as { id?: string }).id === manifest.campaign.entry) as { title?: string } | undefined;
      if (entry?.title) boot.setLevelTitle(entry.title);
    }
    mountPlayer(app, { rooms, manifest: manifest.campaign }, {}, {
      menus: true,
      ...(boot ? { boot: { step: (line: string) => boot.step(line, progressOf(line)), choosing: (home: HTMLElement | undefined) => boot.over(home), handOver } } : {}),
    });
    // Without the Neural Boot, the home screen waits for the player: the boot screen gives way to it.
    if (!boot) showBoot({ state: 'ready' });
  } catch (error) {
    showBoot({ state: 'error', text: error instanceof Error ? error.message : String(error) });
  }
}
