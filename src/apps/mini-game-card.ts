/*
 * JEUX-4 (docs/188): what the window draws around a mini-game: the card over the board (start,
 * pause, won, lost) with the rule and the controls, the counters at the bottom, and the arrow
 * buttons for a finger. Loaded with the window.
 */
import { MINI_GAME_CONTROLS } from '../content/mini-game-controls';
import { MINI_GAME_RULES } from '../content/mini-game-rules';
import { MINI_GAMES, type MiniGameId } from '../content/mini-games';
import { fingerDriven } from '../loading/phone';
import type { MiniCard } from './mini-games/stage';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = '') => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
};
/** A button that leaves the keyboard to the board: taking the focus would pause the game. */
const quiet = (element: HTMLButtonElement) => {
  element.type = 'button';
  element.onmousedown = event => event.preventDefault();
  return element;
};

const TITLES: Readonly<Record<Exclude<MiniCard['kind'], 'ready'>, string>> = { pause: 'En pause', won: 'Réussi', lost: 'Perdu' };
const GO: Readonly<Record<MiniCard['kind'], string>> = { ready: 'Jouer', pause: 'Reprendre', won: 'Rejouer', lost: 'Rejouer' };

/** The card over the board. A click beside its buttons goes through to the board. */
export function miniCard(id: MiniGameId, card: MiniCard, leave: () => void) {
  const about = MINI_GAMES[id], rules = MINI_GAME_RULES[id], controls = MINI_GAME_CONTROLS[id];
  const finger = fingerDriven();
  const veil = make('div', `mg-veil mg-${card.kind}`);
  veil.dataset.miniCard = card.kind;
  const box = make('div', 'mg-card');
  const head = make('div', 'mg-card-head');
  head.append(make('strong', '', card.kind === 'ready' ? about.label : TITLES[card.kind]), make('span', '', card.level));
  box.append(head);
  if (card.text) box.append(make('p', 'mg-card-text', card.text));
  if (card.kind === 'ready' || card.kind === 'pause') {
    box.append(make('p', 'mg-card-rule', rules.rule.replace(/\.?$/, '.')));
    if (finger) box.append(make('p', 'mg-card-touch', controls.touch));
    else {
      const list = make('ul', 'mg-keys');
      for (const [keys, words] of controls.keys) {
        const row = make('li', '');
        const caps = make('span', '');
        // « Clic droit » is one cap; the letters and arrows are one each.
        for (const key of keys.startsWith('Clic') ? [keys] : keys.split(' ')) caps.append(make(key === '…' ? 'span' : 'kbd', '', key));
        row.append(caps, make('span', '', words));
        list.append(row);
      }
      box.append(list);
    }
  }
  if (card.record) box.append(make('p', 'mg-card-record', card.record));
  const actions = make('div', 'mg-card-actions');
  if (card.go) {
    const go = quiet(make('button', 'mg-go', GO[card.kind]));
    go.dataset.miniGo = '';
    go.onclick = card.go;
    actions.append(go);
  }
  if (card.kind === 'won') {
    const next = quiet(make('button', 'mg-go', 'Continuer'));
    next.dataset.miniNext = '';
    next.onclick = leave;
    actions.prepend(next);
    actions.querySelector('[data-mini-go]')?.classList.remove('mg-go');
  }
  box.append(actions);
  veil.append(box);
  return { element: veil, actions };
}

/** Counters of losses: red as soon as there is one. */
const HURT = /^(Chocs|Erreurs|Manquées|Touchées|Passés|Machine)$/;

/**
 * The status line as counters: « Tenir : 12 s · Chocs : 1 / 3 » gives two, a short sentence stays a
 * sentence. The text read by a screen reader (and the tests) stays the game's own line.
 */
export function miniCounters(text: string) {
  const line = document.createDocumentFragment();
  text.split(' · ').forEach((part, index) => {
    if (index) line.append(make('span', 'mg-sep', ' · '));
    const named = /^([^:]{1,18}) : ([^:]{1,12})$/.exec(part) ?? /^(\D{1,18}) (\d+(?:\s*\/\s*\d+)?)$/.exec(part);
    if (!named) { line.append(make('span', 'mg-say', part)); return; }
    const [, label, value] = named;
    const counter = make('span', 'mg-counter');
    counter.append(make('small', '', label), make('span', 'mg-sep', part.slice(label!.length, part.length - value!.length)), make('b', '', value));
    const share = /^(\d+) ?\/ ?(\d+)$/.exec(value!);
    if (share) counter.style.setProperty('--share', `${Math.min(100, 100 * Number(share[1]) / Math.max(1, Number(share[2])))}%`);
    if (HURT.test(label!) && Number.parseInt(value!, 10) > 0) counter.classList.add('mg-hurt');
    line.append(counter);
  });
  return line;
}

/** Arrow buttons for a finger: each one plays its key on the board, held as long as the finger. */
export function miniPad(id: MiniGameId, board: () => HTMLElement | undefined) {
  const { pad, extra } = MINI_GAME_CONTROLS[id];
  if (!pad || !fingerDriven()) return;
  const element = make('div', 'mg-pad');
  element.dataset.miniPad = '';
  const add = (key: string, face: string, name: string, place: string) => {
    const button = quiet(make('button', `mg-pad-${place}`, face));
    button.setAttribute('aria-label', name);
    button.dataset.miniKey = key;
    const send = (type: 'keydown' | 'keyup') => board()?.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
    let down = false;
    button.onpointerdown = event => {
      event.preventDefault();
      if (button.setPointerCapture && event.isTrusted) button.setPointerCapture(event.pointerId);
      down = true;
      send('keydown');
    };
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = () => { if (down) { down = false; send('keyup'); } };
    // A screen reader or a keyboard clicks without a pointer.
    button.onclick = event => { if (!event.detail) { send('keydown'); send('keyup'); } };
    button.oncontextmenu = event => event.preventDefault();
    element.append(button);
  };
  add('ArrowUp', '▲', 'Haut', 'up');
  add('ArrowLeft', '◀', 'Gauche', 'left');
  add('ArrowRight', '▶', 'Droite', 'right');
  add('ArrowDown', '▼', 'Bas', 'down');
  if (extra) add(extra[0], extra[1], extra[1], 'extra');
  return element;
}
