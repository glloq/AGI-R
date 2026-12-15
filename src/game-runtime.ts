import './style.css';
import { wireBootPage } from './loading/boot-page';
import { fetchGamePackage, type FetchedFile } from './loading/game-package-fetch';
import { loadFamilies, mountPlayer } from './apps/player';
import { bootConfig, mountNeuralBoot, type NeuralBoot } from './loading/neural-boot';
import { rotateLore, type LoreRotation } from './loading/neural-boot-lore';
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
  /** The Neural Boot on screen: the start's, then one per room entered or restarted (greg, q. 391). */
  let boot = input.boot;
  let lore: LoreRotation | undefined;
  const alive = (shown: NeuralBoot) => shown === boot && active();
  /** The internal transmissions in the boot's Zindustries panel (q. 392). */
  const narrate = (shown: NeuralBoot) => {
    lore?.stop();
    lore = rotateLore(text => shown.setText(text), () => alive(shown));
  };
  if (boot) narrate(boot);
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
      if (update.level) lore?.level(update.level);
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
    const first = boot;
    if (first) {
      // The boot's own title (q. 394), the room's otherwise.
      const entry = rooms.find(room => (room as { id?: string }).id === manifest.campaign.entry) as { title?: string } | undefined;
      const title = manifest.boot?.title ?? entry?.title;
      if (title) first.setLevelTitle(title);
    }
    /**
     * A room entered or restarted: a new Neural Boot over the game (its settings are the room's),
     * the room is built behind it, held, and starts when the player enters the cube.
     */
    const next = (kind: 'new' | 'over', room: { title?: string; settings?: { loading?: { boot?: unknown } } }) => {
      const host = document.createElement('div');
      host.id = 'neural-boot';
      document.body.append(host);
      let enter = () => {};
      const entered = new Promise<void>(resolve => { enter = resolve; });
      const shown = mountNeuralBoot(host, { title: 'Zindustries', mode: kind, ...bootConfig(room.settings?.loading?.boot, room.title) }, () => enter(), { pace: true });
      if (!shown) {
        host.remove();
        return undefined;
      }
      boot = shown;
      narrate(shown);
      shown.step(kind === 'over' ? 'Restauration de la salle' : 'Ouverture de la salle', 0.7);
      return { handOver: entered, fail: () => shown.fail() };
    };
    // Only the explicit Pause → Home action requests the start menu. Consume that request once,
    // so refreshing a page always resumes its checkpoint without reopening the menu.
    const url = new URL(location.href);
    const startMenu = url.searchParams.get('accueil') === '1';
    if (startMenu) {
      url.searchParams.delete('accueil');
      history.replaceState(history.state, '', url.href);
    }
    mountPlayer(app, { rooms, manifest: manifest.campaign }, {}, {
      menus: true,
      startMenu,
      ...(first ? { boot: { step: (line: string) => first.step(line, progressOf(line)), choosing: (home: HTMLElement | undefined) => first.over(home), handOver, next } } : {}),
    });
    // Without the Neural Boot, the classic card gives way to the player (or explicit home).
    if (!boot) showBoot({ state: 'ready' });
  } catch (error) {
    showBoot({ state: 'error', text: error instanceof Error ? error.message : String(error) });
  }
}
