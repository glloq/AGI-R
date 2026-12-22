import type { EntityUse } from '../content/entity-uses';
import type { LogicOpen } from '../content/level-logic';
import { button, el, hint } from './dom';
import './removal-dialog.css';

/**
 * LIENS-3 (docs/140): an object that serves elsewhere is about to be deleted. Says where, one
 * « Ouvrir » per use, and offers to take those uses away with it (one undo step).
 */
export function askRemoval(host: HTMLElement, request: { readonly title: string; readonly uses: readonly EntityUse[]; open?(target: LogicOpen): void; remove(): void }) {
  host.querySelector('dialog[data-removal]')?.remove();
  const dialog = el('dialog', { className: 'studio-modal removal-dialog' });
  dialog.dataset.removal = '';
  dialog.setAttribute('aria-label', request.title);
  const blocked = request.uses.some(use => use.blocks);
  const list = el('ul', {}, ...request.uses.map(use => {
    const item = el('li', {}, use.text);
    if (request.open && use.open) {
      const target = use.open;
      const go = button('Ouvrir', () => { dialog.close(); request.open!(target); }, 'Ouvrir la ligne concernée, dans l’onglet qui la règle');
      go.dataset.removalOpen = target.at;
      item.append(' ', go);
    }
    return item;
  }));
  const cancel = button('Garder l’objet', () => dialog.close());
  const remove = button('Supprimer avec ces liens', () => { dialog.close(); request.remove(); }, 'Supprimer l’objet et ce qui en parle ailleurs (Ctrl+Z pour revenir)');
  remove.dataset.removalConfirm = '';
  remove.classList.add('removal-go');
  dialog.append(el('h2', {}, request.title), list,
    hint(blocked ? 'Un autre objet du niveau en dépend : changez-le ou supprimez-le d’abord.' : 'Supprimer retire aussi ces liens. Ctrl+Z ramène tout.'),
    el('div', { className: 'removal-actions' }, ...(blocked ? [] : [remove]), cancel));
  // The editor's shortcuts (Suppr, Ctrl+Z…) stay quiet while the question is open.
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove());
  host.append(dialog);
  dialog.showModal();
  cancel.focus();
}
