import './end-table.css';
import { controlKey } from '../core/keyboard';

/**
 * A lit score board read in large (lot Z-13, greg's answer 660): E in front of it opens its rows,
 * sharp, in the style of the end-of-level table; Fermer, Échap or E close it. Loaded on demand.
 */
export function openScoreBoard(host: HTMLElement, title: string, rows: readonly (readonly [string, string])[], closed: () => void) {
  const dialog = document.createElement('dialog');
  dialog.className = 'end-table score-board-window';
  dialog.dataset.scoreBoard = '';
  dialog.setAttribute('aria-label', title);
  const panel = document.createElement('section');
  panel.className = 'end-table-panel';
  const kicker = document.createElement('p');
  kicker.className = 'end-table-kicker';
  kicker.textContent = 'TABLEAU DES SCORES';
  const heading = document.createElement('h2');
  heading.className = 'end-table-title';
  heading.textContent = title;
  const table = document.createElement('table');
  table.className = 'end-table-grid';
  const body = table.createTBody();
  for (const [label, value] of rows) {
    const row = body.insertRow();
    if (label.startsWith('·')) row.className = 'end-table-sub';
    const name = document.createElement('th');
    name.textContent = label.replace(/^·\s*/, '');
    const cell = row.insertCell();
    cell.className = 'end-table-value';
    cell.textContent = value;
    row.prepend(name);
  }
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'end-table-go';
  close.textContent = 'Fermer';
  close.dataset.scoreBoardClose = '';
  close.onclick = () => closed();
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' || controlKey(event) === 'e') { event.preventDefault(); closed(); }
  });
  panel.append(kicker, heading, table, close);
  dialog.append(panel);
  host.append(dialog);
  dialog.showModal();
  close.focus({ preventScroll: true });
  return { dialog, focus: () => close.focus({ preventScroll: true }) };
}
