import { inputName } from '../../content/wiring-graph';
import { button, el } from './reaction-dom';

/** Defer only the commit. The caller must recheck the document after the dialog. */
export function confirmWire(root: HTMLElement, oldName: string, newName: string, target: string, input: string, apply: () => void) {
  const dialog = el('dialog', { 'aria-label': 'Remplacer un fil' });
  const cancel = button('Annuler', {}, () => dialog.close());
  const accept = button('Remplacer', {}, () => {
    dialog.close();
    apply();
  });
  dialog.append(el('h3', { text: 'Remplacer un fil ?' }),
    el('p', { text: '« ' + target + ' » · ' + inputName(input) }),
    el('p', { text: '« ' + newName + ' » remplacera « ' + oldName + ' » sur cette entrée uniquement.' }),
    el('div', { class: 'sheet-bar' }, cancel, accept));
  root.append(dialog);
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  cancel.focus();
}
