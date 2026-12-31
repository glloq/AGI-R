import { el } from './dom';

/** The folds the author opened, kept from one object to the next until the page is closed. */
const opened = new Set<string>();

/**
 * A long list of choices behind the one chosen (docs/246): « Modèle · Industrielle » says the choice, a click
 * shows the others. What is chosen stays readable without opening anything.
 */
export function choiceFold(key: string, title: string, now: string, ...inside: HTMLElement[]): HTMLDetailsElement {
  const fold = el('details', { className: 'settings-advanced choice-fold', open: opened.has(key) }, el('summary', {}, title, ...(now ? [el('span', { className: 'summary-detail' }, ` · ${now}`)] : [])), ...inside);
  fold.dataset.choiceFold = key;
  // « toggle » comes later than a click and is lost when the choice redraws the sheet: the click itself is kept.
  fold.querySelector('summary')!.addEventListener('click', () => { if (fold.open) opened.delete(key); else opened.add(key); });
  return fold;
}
