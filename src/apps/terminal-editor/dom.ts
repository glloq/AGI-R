import { spokenMemories } from '../../content/spoken-values';
import type { Memory } from '../../content/reactions';
import { spokenValues } from '../insert-value';

/** Small DOM helpers of the « ZIA » page (no framework: a page drawn only when data change). */

export const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { dataset?: Record<string, string> } = {}, ...children: (Node | string)[]) => {
  const node = document.createElement(tag);
  const { dataset, ...rest } = props;
  Object.assign(node, rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
};

export const button = (text: string, onclick: () => void, title?: string, data?: Record<string, string>) =>
  h('button', { type: 'button', textContent: text, onclick, ...(title ? { title } : {}), ...(data ? { dataset: data } : {}) });

export type Pair = readonly [string, string];

/** Fills a select; with groups, an `<optgroup>` per group, in the order met. */
export const options = (select: HTMLSelectElement, items: readonly Pair[], value?: string, groups?: readonly string[]) => {
  if (!groups) select.replaceChildren(...items.map(([key, label]) => h('option', { value: key, textContent: label })));
  else {
    const made = new Map<string, HTMLOptGroupElement>();
    select.replaceChildren();
    items.forEach(([key, label], at) => {
      const name = groups[at] ?? '';
      if (!name) { select.append(h('option', { value: key, textContent: label })); return; }
      if (!made.has(name)) { const group = h('optgroup', { label: name }); made.set(name, group); select.append(group); }
      made.get(name)!.append(h('option', { value: key, textContent: label }));
    });
  }
  if (value !== undefined) select.value = value;
  return select;
};

/** One field of a fiche: a label and a control that applies its change at once. */
export function field(label: string, control: HTMLElement) {
  return h('label', { className: 'term-field' }, h('span', { textContent: label }), control);
}

/** VALEURS-2: a text an AI says, with the list that inserts the value of a memory. */
export function spokenField(label: string, control: HTMLInputElement | HTMLTextAreaElement, memories: readonly Memory[] | undefined): HTMLElement[] {
  const list = spokenValues(control, spokenMemories(memories));
  return [field(label, control), list];
}

/** A stable key on a control: the page gives the focus back to it after a redraw. */
export function keyed<T extends HTMLElement>(control: T, key: string | undefined): T {
  if (key) control.dataset.termKey = key;
  return control;
}

export function input(value: string | number | undefined, change: (value: string) => void, type = 'text', label?: string, key?: string) {
  const control = h('input', { type, value: value === undefined ? '' : String(value) });
  if (label) control.setAttribute('aria-label', label);
  control.onchange = () => change(control.value);
  return keyed(control, key);
}

export function area(value: string, change: (value: string) => void, rows = 3, label?: string, key?: string) {
  const control = h('textarea', { value, rows });
  if (label) control.setAttribute('aria-label', label);
  control.onchange = () => change(control.value);
  return keyed(control, key);
}

export function check(value: boolean, change: (value: boolean) => void, label?: string, key?: string) {
  const control = h('input', { type: 'checkbox', checked: value });
  if (label) control.setAttribute('aria-label', label);
  control.onchange = () => change(control.checked);
  return keyed(control, key);
}

export function choice(items: readonly Pair[], value: string | undefined, change: (value: string) => void, label?: string, key?: string) {
  const control = options(h('select'), items, value ?? '');
  if (label) control.setAttribute('aria-label', label);
  control.onchange = () => change(control.value);
  return keyed(control, key);
}

/** A copy of `item` with `key` set, or removed when the value is undefined or empty. */
export const without = <T extends object>(item: T, key: string, value: unknown) => {
  const copy = { ...item } as Record<string, unknown>;
  if (value === undefined || value === '') delete copy[key];
  else copy[key] = value;
  return copy as T;
};

/** Lines of a text box, empty ones dropped (variants, accepted answers). */
export const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);
