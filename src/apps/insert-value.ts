import { memoryToken } from '../content/live-text';
import type { Memory } from '../content/reactions';

/**
 * VALEURS-1: the small list beside a text that puts the value of a memory where the author was
 * writing. `field` keeps its own way of saving: `done` is called once the text has changed.
 * The list is empty until `fill`: a form may be built before the level it will show.
 */
export function insertValueList(field: () => HTMLInputElement | HTMLTextAreaElement, memories: () => readonly Memory[], done: () => void) {
  const node = document.createElement('select');
  node.className = 'insert-value';
  node.dataset.insertValue = '';
  node.setAttribute('aria-label', 'Insérer une valeur dans le texte');
  const fill = () => {
    const known = memories();
    node.replaceChildren(new Option('+ valeur', ''), ...known.map(memory => new Option(memory.label, memory.id)));
    node.disabled = known.length === 0;
    node.title = known.length ? 'Insérer la valeur d’une mémoire : le joueur lit le nombre, l’étape, ou oui / non' : 'Créez d’abord une mémoire dans Orchestrer › Mémoires';
  };
  node.onchange = event => {
    // The choice itself is no change of the form: only the text is.
    event.stopPropagation();
    const known = memories();
    const memory = known.find(item => item.id === node.value);
    node.value = '';
    if (!memory) return;
    const target = field();
    const at = target.selectionStart ?? target.value.length;
    // A saved text has lost its last space: « Total : » and the value stay two words.
    const gap = /[\p{L}\d:=]$/u.test(target.value.slice(0, at)) ? ' ' : '';
    target.setRangeText(gap + memoryToken(known, memory), at, target.selectionEnd ?? at, 'end');
    done();
  };
  return { node, fill };
}
