import { icon, type IconName } from '../icons';

/** Small DOM helpers of the reactions panel and its parts (fields, timeline). */

/** Icons parsed once, then cloned: a card redrawn at each change holds dozens of them. */
const parsedIcons = new Map<IconName, Element>();
export function iconNode(name: IconName): Node {
  let parsed = parsedIcons.get(name);
  if (!parsed) {
    const holder = document.createElement('span');
    holder.innerHTML = icon(name);
    parsed = holder.firstElementChild!;
    parsedIcons.set(name, parsed);
  }
  return parsed.cloneNode(true);
}
/** An icon in a span, for the families of the list and the card. */
export const glyph = (name: IconName, family?: string, title?: string) => {
  const node = document.createElement('span');
  node.className = 'rx-ico';
  if (family) node.dataset.family = family;
  if (title) node.title = title;
  node.append(iconNode(name));
  return node;
};

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Record<string, string>> = {}, ...children: (Node | string | undefined)[]) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (name === 'text') node.textContent = value;
    else if (name === 'class') node.className = value;
    else node.setAttribute(name, value);
  }
  for (const child of children) if (child !== undefined) node.append(child);
  return node;
};
export const button = (text: string, props: Partial<Record<string, string>> = {}, onclick?: () => void) => {
  const node = el('button', { type: 'button', ...props, text });
  if (onclick) node.onclick = onclick;
  return node;
};
/** A button with an icon and a name for screen readers (and a tooltip). */
export const iconButton = (name: IconName, label: string, props: Partial<Record<string, string>> = {}, onclick?: () => void) => {
  const node = button('', { class: 'rx-icon-button', 'aria-label': label, title: label, ...props }, onclick);
  node.append(iconNode(name));
  return node;
};
export function select(key: string, options: readonly (readonly [string, string] | { readonly group: string; readonly options: readonly (readonly [string, string])[] })[], value: string, onchange: (value: string) => void, label?: string) {
  const node = el('select', { 'data-key': key, ...(label ? { 'aria-label': label } : {}) });
  for (const option of options) {
    if ('group' in option) {
      if (!option.options.length) continue;
      const group = el('optgroup', { label: option.group });
      for (const [optionValue, text] of option.options) group.append(new Option(text, optionValue));
      node.append(group);
    } else node.append(new Option(option[1], option[0]));
  }
  node.value = value;
  // A value no longer offered (an object deleted…) stays visible as it is, so nothing changes by itself.
  if (node.value !== value) { node.prepend(new Option(`(${value || 'à choisir'})`, value)); node.value = value; }
  node.onchange = () => onchange(node.value);
  return node;
}
export function numberField(key: string, value: number, onchange: (value: number) => void, props: { min?: number; max?: number; step?: number; label?: string } = {}) {
  const node = el('input', { type: 'number', 'data-key': key, class: 'rx-number', ...(props.label ? { 'aria-label': props.label, title: props.label } : {}) });
  if (props.min !== undefined) node.min = String(props.min);
  if (props.max !== undefined) node.max = String(props.max);
  node.step = String(props.step ?? 'any');
  node.value = String(value);
  node.onchange = () => { const next = Number(node.value.replace(',', '.')); if (Number.isFinite(next)) onchange(next); };
  return node;
}
export function textField(key: string, value: string, onchange: (value: string) => void, props: { label?: string; list?: string; max?: number; placeholder?: string } = {}) {
  const node = el('input', { type: 'text', 'data-key': key, ...(props.label ? { 'aria-label': props.label } : {}), ...(props.list ? { list: props.list } : {}), ...(props.placeholder ? { placeholder: props.placeholder } : {}) });
  node.maxLength = props.max ?? 80;
  node.value = value;
  node.onchange = () => onchange(node.value.trim());
  return node;
}
/** A sentence, on as many lines as it takes: it grows as it is written. Enter validates, Maj + Enter starts a line. */
export function textArea(key: string, value: string, onchange: (value: string) => void, props: { label: string; max: number }) {
  const node = el('textarea', { 'data-key': key, class: 'rx-words', rows: '1', 'aria-label': props.label });
  node.maxLength = props.max;
  node.value = value;
  const fit = () => { node.style.height = 'auto'; node.style.height = `${node.scrollHeight + 2}px`; };
  node.oninput = fit;
  node.onchange = () => onchange(node.value.trim());
  let before = value;
  node.onfocus = () => { before = node.value; };
  node.onkeydown = event => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    // By way of its own save, which a field of values wraps (VALEURS-2).
    if (node.value !== before) node.onchange?.(new Event('change'));
  };
  requestAnimationFrame(fit);
  return node;
}
