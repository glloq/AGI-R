import { PLAY_STATS, statText, type StatId, type StatSpec } from '../content/play-stats';
import type { PlayerHistory } from '../content/player-history';
import './end-table.css';

/**
 * The table at the end of a level (lot Z-12, greg 2026-12-12): what the exit leaves to the player
 * first, in large, then the statistics the author chose to show, for this play, with the record (★ when
 * this play beats it) and every play of the level together. It always holds whole in the window, without
 * scrolling (greg, 2026-12-27). Loaded on demand when R-01 takes the exit; « Continuer » (Entrée) goes on.
 */
export interface EndTableInput {
  readonly title: string;
  /** What the exit leaves to the player (SORTIE-1): a line, then a word in large. */
  readonly words?: { readonly note?: string | undefined; readonly answer?: string | undefined } | undefined;
  readonly shown: readonly StatId[];
  readonly values: Partial<Record<StatId, number>>;
  /** The history after this play (totals, records), and the records before it. */
  readonly history?: PlayerHistory | undefined;
  readonly previous?: PlayerHistory['records'] | undefined;
  /** Rooms of the level, for « 3 / 9 ». */
  readonly rooms?: number | undefined;
  /** Lot Z-13: the time in each room, [name, seconds], shown under the time. */
  readonly roomTimes?: readonly (readonly [string, number])[] | undefined;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** Text sizes tried (px), largest first, and what is given up when even the smallest is too tall. */
const TEXT_SIZES = [18, 17, 16, 15, 14, 13, 12, 11] as const;
const DETAILS = ['all', 'no-records', 'no-rooms', 'words'] as const;

/** The largest text at which the panel holds whole in its box; details go before it gets too small to read. */
function fit(box: HTMLElement, panel: HTMLElement) {
  for (const details of DETAILS) {
    box.dataset.endDetails = details;
    for (const size of TEXT_SIZES) {
      panel.style.fontSize = `${size}px`;
      if (panel.scrollHeight <= panel.clientHeight + 1 && panel.scrollWidth <= panel.clientWidth + 1) return;
    }
  }
}

export function showEndTable(host: HTMLElement, input: EndTableInput, done: () => void) {
  // Over the whole window, bars of the page included: the view of the Lab goes past the bottom of a small one.
  const box = el('dialog', 'end-table end-table-window');
  box.dataset.endTable = '';
  box.setAttribute('aria-label', 'Fin du niveau');
  const panel = el('section', 'end-table-panel end-table-fit');
  panel.append(el('p', 'end-table-kicker', 'NIVEAU TERMINÉ'), el('h2', 'end-table-title', input.title));
  if (input.words) {
    const words = el('div', 'end-table-words');
    words.dataset.endWords = '';
    if (input.words.note) words.append(el('p', '', input.words.note));
    if (input.words.answer) words.append(el('strong', '', input.words.answer));
    panel.append(words);
  }
  const plays = input.history?.plays;
  if (plays && plays > 1) panel.append(el('p', 'end-table-note', `Partie n° ${plays} de ce niveau sur cette machine.`));
  const list = el('ul', 'end-table-stats');
  for (const id of input.shown) {
    const spec = PLAY_STATS[id] as StatSpec;
    const value = input.values[id] ?? 0;
    const before = input.previous?.[id];
    const beaten = spec.best !== undefined && (before === undefined || (spec.best === 'low' ? value < before : value > before));
    const item = el('li', '');
    item.dataset.endStat = id;
    const mine = el('strong', '', id === 'rooms' && input.rooms ? `${statText(id, value)} / ${input.rooms}` : statText(id, value));
    if (beaten) {
      mine.append(el('span', 'end-table-star', ' ★'));
      mine.title = 'Nouveau record';
      item.dataset.record = '';
    }
    const past = [
      ...(spec.best ? [`Record ${statText(id, input.history?.records[id])}`] : []),
      ...(id === 'tries' || id === 'time' ? [] : [`En tout ${statText(id, input.history && (input.history.totals[id] ?? 0))}`]),
    ];
    item.append(el('span', '', spec.label), mine, el('small', '', past.join(' · ')));
    list.append(item);
  }
  if (input.shown.length) panel.append(list);
  if (input.shown.includes('time') && input.roomTimes?.length) {
    const rooms = el('p', 'end-table-rooms');
    for (const [name, seconds] of input.roomTimes) {
      const room = el('span', '', `${name} `);
      room.dataset.endRoom = name;
      room.append(el('b', '', statText('time', seconds)));
      rooms.append(room);
    }
    panel.append(rooms);
  }
  const go = el('button', 'end-table-go', 'Continuer');
  go.type = 'button';
  go.dataset.endTableContinue = '';
  const close = () => {
    resized.disconnect();
    box.remove();
    done();
  };
  go.onclick = close;
  box.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
  });
  panel.append(go);
  box.append(panel);
  host.append(box);
  box.showModal();
  // A phone turned, a window resized: it holds whole again.
  const resized = new ResizeObserver(() => fit(box, panel));
  resized.observe(box);
  fit(box, panel);
  go.focus({ preventScroll: true });
  return { close };
}
