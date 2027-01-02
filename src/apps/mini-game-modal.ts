/*
 * Lot MJ-1 (docs/86, greg 2026-12-13): the common 2D window of every mini-game. Always the same
 * layout: the title and a cross at the top right, the game in all the rest, the status line,
 * « Recommencer » and « Fermer » at the bottom right. The author chooses the type of window (its
 * frame), its size, and its colours (background, frame, accent). Loaded on the first mini-game
 * opened (game or Lab); each game is its own small chunk, loaded when it opens.
 */
import type { Wiring } from '../content/logic-table';
import { MINI_GAMES, inkOn, gameLook, validCatalogue, windowOf, type MiniGameId, type MiniGameWindow as WindowLook } from '../content/mini-games';
import type { TableBoard } from '../content/tables/kinds';
import { TABLE_LABELS, tableWindow } from '../content/tables/labels';
import type { CircuitSettings, MiniGameSettings, TableSettings } from '../runtime/affordance';
import { reducedAnimations } from './layout';
import { miniCard, miniCounters, miniPad } from './mini-game-card';
import { wonBefore } from './mini-games/records';
import { paletteOf, type MiniCard, type MiniGame, type MiniGameContext, type MountMiniGame } from './mini-games/stage';
// Loaded with the window: nothing in the game's first CSS.
import './mini-game-window.css';

/** Draws the board as first seen; may return what the level means (« Cibles : 0 / 8 · … », JEUX-1). */
type Preview = (canvas: HTMLCanvasElement, settings: MiniGameSettings, palette: ReturnType<typeof paletteOf>) => string | void;
const GAMES: Record<MiniGameId, () => Promise<{ mount: MountMiniGame; preview: Preview }>> = {
  interlock: () => import('./mini-games/interlock'),
  'black-box': () => import('./mini-games/black-box'),
  'fault-finder': () => import('./mini-games/fault-finder'),
  'microcode': () => import('./mini-games/microcode'),
  'synchronizer': () => import('./mini-games/synchronizer'),
  beams: () => import('./mini-games/beams'),
  'relay-bench': () => import('./mini-games/relay-bench'),
  'inspection-cms': () => import('./mini-games/inspection-cms'),
  'factory-flow': () => import('./mini-games/factory-flow'),
  classifier: () => import('./mini-games/classifier'),
  pipes: () => import('./grid-game-panel'),
  sliding: () => import('./grid-game-panel'),
  lights: () => import('./grid-game-panel'),
  target: () => import('./mini-games/target'),
  pairs: () => import('./mini-games/pairs'),
  sequence: () => import('./mini-games/sequence'),
  dodge: () => import('./mini-games/dodge'),
  paddle: () => import('./mini-games/paddle'),
  snake: () => import('./mini-games/snake'),
  bricks: () => import('./mini-games/bricks'),
  wheels: () => import('./mini-games/wheels'),
  maze: () => import('./mini-games/maze'),
  shooter: () => import('./mini-games/shooter'),
  rhythm: () => import('./mini-games/rhythm'),
  detector: () => import('./mini-games/detector'),
  crates: () => import('./mini-games/crates'),
  crossing: () => import('./mini-games/crossing'),
  tunnel: () => import('./mini-games/tunnel'),
};

/** LOGIQUE-1 (docs/164): a puzzle that is no arcade game, in the same window with its own settings. */
export interface OwnGame {
  /** `data-mini-game-window` of its window. */
  readonly key: string;
  readonly label: string;
  readonly look: WindowLook;
  load(): Promise<(context: Omit<MiniGameContext, 'settings'>) => MiniGame>;
}

/** LOGIQUE-1: the components table, in the look of a green board. */
export const circuitGame = (settings: CircuitSettings, left?: (board: Wiring) => void): OwnGame => ({
  key: 'circuit', label: 'Table à composants',
  look: { frame: 'console', size: 'large', background: '#0d1a16', frameColor: '#1d2f2a', accent: '#ffcf5a' },
  load: () => import('./logic-table-game').then(module => context => module.mount(context, settings, left)),
});

/** TABLES-1: a puzzle table, in the colours of its board; its view is loaded with it. */
export const tableGame = (settings: TableSettings, left?: (board: TableBoard) => void): OwnGame => ({
  key: `table-${settings.kind}`, label: TABLE_LABELS[settings.kind], look: tableWindow(settings.kind),
  load: () => import('./tables/views').then(({ loadTable }) => loadTable(settings.kind)).then(({ shell, view }) => context => shell.mount(context, settings, view, left)),
});

export interface MiniGameWindowOptions {
  /** The screen's entity id: the game keeps its state by it. */
  readonly id: string;
  /** The dialog's accessible name (the screen's label). */
  readonly label: string;
  /** The title shown at the top (the screen's prompt). */
  readonly title: string;
  readonly settings: MiniGameSettings | OwnGame;
  readonly solved: boolean;
  /** Won: gives the screen's answer; true when the world accepts it. */
  win(): boolean;
  /** The window closed (cross, « Fermer », Échap). */
  closed(): void;
  /** Where the dialog goes (the game view; the body in the Lab). */
  readonly host?: HTMLElement;
  /** « Essayer » in the Lab: a note says winning changes nothing. */
  readonly trial?: boolean;
  /** Identity of the running level, shared by successive windows. */
  readonly session?: object;
}

export interface MiniGameWindow {
  readonly dialog: HTMLDialogElement;
  focus(): void;
  close(): void;
}

const button = (text: string, label?: string) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  if (label) element.setAttribute('aria-label', label);
  return element;
};

function checkedLook(settings: MiniGameSettings) {
  if (!validCatalogue(settings)) throw new Error('Jeu indisponible pour cette génération');
  return gameLook(settings);
}

export function openMiniGameWindow(options: MiniGameWindowOptions): MiniGameWindow {
  const own = 'load' in options.settings ? options.settings : undefined;
  const settings = own ? undefined : options.settings as MiniGameSettings;
  const look = own ? windowOf(own.look) : checkedLook(settings!);
  const about = own ?? MINI_GAMES[settings!.game];
  const dialog = document.createElement('dialog');
  dialog.className = `mini-game-window mg-frame-${look.frame} mg-size-${look.size}${own ? '' : ' mg-play'}`;
  dialog.setAttribute('aria-label', options.label);
  // JOUEUR-2: what plays when a game is won (mini-game-window.css) stays still under « animations réduites ».
  dialog.toggleAttribute('data-calm', reducedAnimations());
  dialog.dataset.miniGameWindow = own?.key ?? settings!.game;
  dialog.style.setProperty('--mg-bg', look.background);
  dialog.style.setProperty('--mg-frame', look.frameColor);
  dialog.style.setProperty('--mg-frame-ink', inkOn(look.frameColor));
  dialog.style.setProperty('--mg-accent', look.accent);
  dialog.style.setProperty('--mg-accent-ink', inkOn(look.accent));

  const title = document.createElement('h2');
  title.textContent = options.title;
  // The cross: its name does not contain « Fermer », the button at the bottom keeps that name.
  const cross = button('✕', 'Quitter le mini-jeu');
  cross.className = 'mg-cross';
  cross.title = 'Fermer (Échap)';
  const header = document.createElement('header');
  // JEUX-4 (docs/188): « Pause et aide » stops the game and shows its rule and controls again.
  const help = button('❚❚', 'Pause et aide');
  help.className = 'mg-help';
  help.title = 'Pause et aide (P)';
  help.dataset.miniHelp = '';
  help.hidden = true;
  // The board keeps the focus: losing it would pause the game before the click.
  help.onmousedown = event => event.preventDefault();
  help.onclick = () => { game?.pause?.(); game?.focus(); };
  header.append(title, help, cross);

  const stage = document.createElement('div');
  stage.className = 'mg-stage';
  const loading = document.createElement('p');
  loading.className = 'mg-loading';
  loading.textContent = `Chargement de « ${about.label} »…`;
  stage.append(loading);

  const status = document.createElement('p');
  status.className = 'grid-game-status mg-status';
  status.setAttribute('role', 'status');
  // MJ-3: a multi-game borne shows its games first; « Autres jeux » comes back to them.
  const others = button('Autres jeux');
  others.dataset.miniMenu = '';
  others.hidden = !settings?.choice;
  const easier = button('Plus facile');
  easier.dataset.miniEasier = '';
  easier.hidden = true;
  const restart = button('Recommencer');
  restart.dataset.gridRestart = '';
  const close = button('Fermer');
  close.className = 'mg-close';
  const footer = document.createElement('footer');
  if (options.trial) {
    const note = document.createElement('span');
    note.className = 'mg-trial';
    note.textContent = 'Essai : gagner ne change rien au niveau.';
    footer.append(status, note, others, easier, restart, close);
  } else footer.append(status, others, easier, restart, close);
  dialog.append(header, stage, footer);

  let solved = options.solved;
  restart.disabled = solved;
  let game: MiniGame | undefined;
  let done = false;
  let request = 0;
  let card: ReturnType<typeof miniCard> | undefined;
  let pad: HTMLElement | undefined;
  let line = '';
  const dropCard = () => {
    // « Plus facile » goes back to its place at the bottom.
    if (card?.actions.contains(easier)) restart.before(easier);
    card?.element.remove();
    card = undefined;
  };
  const say = (text: string) => {
    if (text === line) return;
    line = text;
    if (own) status.textContent = text; else status.replaceChildren(miniCounters(text));
  };
  const clearGame = () => {
    request++;
    dropCard();
    pad?.remove();
    pad = undefined;
    help.hidden = true;
    game?.dispose();
    game = undefined;
    easier.hidden = restart.hidden = true;
    easier.onclick = null;
  };
  const finish = () => {
    if (done) return;
    done = true;
    clearGame();
    dialog.onkeydown = dialog.onclose = dialog.oncancel = null;
    cross.onclick = help.onclick = close.onclick = restart.onclick = others.onclick = null;
    stage.replaceChildren();
    if (dialog.open) dialog.close();
    dialog.remove();
    options.closed();
  };
  cross.onclick = finish;
  close.onclick = finish;
  // Échap (the dialog's cancel) and any other way the browser closes it.
  dialog.onclose = dialog.oncancel = finish;
  // Keys stay in the window: the robot does not drive while a game is played.
  dialog.onkeydown = event => event.stopPropagation();
  restart.onclick = () => { game?.restart(); game?.focus(); };

  (options.host ?? document.body).append(dialog);
  dialog.showModal();
  const play = async (chosen?: MiniGameId) => {
    if (done) return;
    clearGame();
    const ticket = request;
    const current = () => ticket === request && dialog.open && dialog.isConnected;
    others.disabled = false;
    say('');
    loading.textContent = `Chargement de « ${chosen ? MINI_GAMES[chosen].label : about.label} »…`;
    stage.replaceChildren(loading);
    (settings?.choice ? others : cross).focus();
    try {
      const mount = own ? await own.load() : (await GAMES[chosen!]()).mount;
      if (!current()) return;
      restart.hidden = false;
      const context = {
        session: options.trial ? undefined : options.session ?? options,
        id: `${options.id}:${chosen ?? own!.key}`,
        palette: paletteOf(look, settings?.generation),
        solved,
        win: () => {
          if (solved) return true;
          if (!current()) return false;
          solved = options.trial || options.win();
          restart.disabled = solved;
          dialog.dataset.miniGameSolved = String(solved);
          return solved;
        },
        status: say,
        ...(chosen ? {
          card: (next: MiniCard | undefined) => {
            if (!next && !card) return;
            dropCard();
            help.hidden = !!next;
            if (!next) return;
            card = miniCard(chosen, next, finish);
            if (next.kind === 'lost' && !easier.hidden) card.actions.append(easier);
            stage.append(card.element);
          },
        } : {}),
        easier: (action: (() => void) | undefined) => {
          easier.hidden = !action;
          easier.onclick = action ? () => { action(); game?.focus(); } : null;
        },
      };
      game = own ? (mount as Awaited<ReturnType<OwnGame['load']>>)(context) : (mount as MountMiniGame)({ ...context, settings: { ...settings!, game: chosen! } });
      stage.replaceChildren(game.element, ...(card ? [card.element] : []));
      help.hidden = !!card || !game.pause;
      pad = chosen && miniPad(chosen, () => game?.element);
      if (pad) stage.after(pad);
      game.focus();
    } catch {
      if (!current()) return;
      clearGame();
      say('Chargement impossible.');
      const retry = button('Réessayer');
      retry.onclick = () => void play(chosen);
      stage.replaceChildren(retry);
      retry.focus();
    }
  };
  const menu = () => {
    clearGame();
    others.disabled = true;
    restart.hidden = true;
    say(solved ? 'Borne déjà réussie : rejouer pour le plaisir.' : 'Choisir un jeu.');
    const list = document.createElement('div');
    list.className = 'mg-menu';
    list.setAttribute('role', 'list');
    for (const id of settings!.choice!) {
      const entry = button(MINI_GAMES[id].label);
      entry.dataset.miniChoice = id;
      entry.setAttribute('role', 'listitem');
      const group = document.createElement('small');
      group.textContent = MINI_GAMES[id].group;
      entry.append(group);
      // MJ-9: the games this player already won (a record kept by this browser, any screen).
      if (wonBefore(`${id}:`)) {
        const won = document.createElement('small');
        won.className = 'mg-won';
        won.textContent = '✓ réussi';
        entry.dataset.miniWon = '';
        entry.append(won);
      }
      entry.onclick = () => void play(id);
      list.append(entry);
    }
    stage.replaceChildren(list);
    list.querySelector('button')?.focus();
  };
  others.onclick = menu;
  if (settings?.choice) menu(); else void play(settings?.game);
  return { dialog, focus: () => (game ? game.focus() : (stage.querySelector('button') ?? cross).focus()), close: finish };
}

/** MJ-4: draws a game as it looks a moment after it starts (the Studio sheet's preview). */
export async function previewMiniGame(canvas: HTMLCanvasElement, settings: MiniGameSettings, current: () => boolean) {
  const look = checkedLook(settings);
  const { preview } = await GAMES[settings.game]();
  if (!current()) return;
  return preview(canvas, settings, paletteOf(look, settings.generation)) ?? '';
}

/**
 * JEUX-2: the game itself, small, in the Studio sheet: the same game as in its window, started
 * fresh with the sheet's settings; winning changes nothing. `status` gets its bottom line.
 */
export async function playMiniGameHere(settings: MiniGameSettings, id: string, status: (text: string) => void, current: () => boolean): Promise<MiniGame | undefined> {
  const look = checkedLook(settings);
  const { mount } = await GAMES[settings.game]();
  if (!current()) return;
  return mount({ id, settings: { ...settings, reset: true }, palette: paletteOf(look, settings.generation), solved: false, win: () => true, status });
}
