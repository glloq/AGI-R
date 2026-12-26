import { PLAY_STATS, statText, type StatId, type StatSpec } from '../content/play-stats';
import type { PlayerHistory } from '../content/player-history';
import './end-table.css';

/**
 * The table at the end of a level (lot Z-12, greg 2026-12-12): the statistics the author chose to
 * show, for this play, the record (★ when this play beats it) and every play of the level together.
 * Loaded on demand when R-01 takes the exit; « Continuer » (Entrée) goes on.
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

export function showEndTable(host: HTMLElement, input: EndTableInput, done: () => void) {
  const box = el('div', 'end-table');
  box.dataset.endTable = '';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Fin du niveau');
  const panel = el('section', 'end-table-panel');
  panel.append(el('p', 'end-table-kicker', 'NIVEAU TERMINÉ'), el('h2', 'end-table-title', input.title));
  const plays = input.history?.plays;
  if (plays && plays > 1) panel.append(el('p', 'end-table-note', `Partie n° ${plays} de ce niveau sur cette machine.`));
  if (input.words) {
    const words = el('div', 'end-table-words');
    words.dataset.endWords = '';
    if (input.words.note) words.append(el('p', '', input.words.note));
    if (input.words.answer) words.append(el('strong', '', input.words.answer));
    panel.append(words);
  }
  const table = el('table', 'end-table-grid');
  const head = el('tr', '');
  for (const text of ['', 'Cette partie', 'Record', 'Toutes parties']) head.append(el('th', '', text));
  table.append(el('thead', ''));
  table.tHead!.append(head);
  const body = el('tbody', '');
  let group = '';
  for (const id of input.shown) {
    const spec = PLAY_STATS[id] as StatSpec;
    if (spec.group !== group) {
      group = spec.group;
      const row = el('tr', 'end-table-group');
      const cell = el('th', '', group);
      cell.colSpan = 4;
      row.append(cell);
      body.append(row);
    }
    const value = input.values[id] ?? 0;
    const before = input.previous?.[id];
    const record = input.history?.records[id];
    const beaten = spec.best !== undefined && (before === undefined || (spec.best === 'low' ? value < before : value > before));
    const row = el('tr', '');
    row.dataset.endStat = id;
    const shown = id === 'rooms' && input.rooms ? `${statText(id, value)} / ${input.rooms}` : statText(id, value);
    const mine = el('td', 'end-table-value', shown);
    if (beaten) {
      mine.append(el('span', 'end-table-star', ' ★'));
      mine.title = 'Nouveau record';
      row.dataset.record = '';
    }
    row.append(el('th', '', spec.label), mine, el('td', '', spec.best ? statText(id, record) : '—'), el('td', '', id === 'tries' || id === 'time' ? '—' : statText(id, input.history?.totals[id])));
    body.append(row);
    if (id === 'time') {
      for (const [name, seconds] of input.roomTimes ?? []) {
        const line = el('tr', 'end-table-sub');
        line.dataset.endRoom = name;
        line.append(el('th', '', `· ${name}`), el('td', 'end-table-value', statText('time', seconds)), el('td', '', '—'), el('td', '', '—'));
        body.append(line);
      }
    }
  }
  table.append(body);
  if (input.shown.length) panel.append(table);
  const go = el('button', 'end-table-go', 'Continuer');
  go.type = 'button';
  go.dataset.endTableContinue = '';
  const close = () => {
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
  go.focus({ preventScroll: true });
  return { close };
}
