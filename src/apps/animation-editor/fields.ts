import type { AnimationValue, PropertyDefinition } from '../../content/animation/properties';
import { el } from '../dom';

/**
 * Form controls of the animation panels. Every control carries a stable `data-key`: panels are
 * rebuilt after each change, and the focus goes back to the control that had it. A value is
 * reported when it is confirmed (`change`: Entrée, leaving the field, releasing a slider), so
 * one edit is one undo step.
 */
export interface NumberOptions { readonly min?: number | undefined; readonly max?: number | undefined; readonly step?: number | undefined; readonly unit?: string | undefined; readonly title?: string | undefined; readonly disabled?: boolean | undefined }

const clamp = (value: number, { min = -Infinity, max = Infinity }: NumberOptions) => Math.max(min, Math.min(max, value));
/** Numbers as an author types them: no float noise. */
export const tidy = (value: number) => String(Number(value.toFixed(4)));
/** The same for a sentence: a decimal comma. */
export const spoken = (value: number) => tidy(value).replace('.', ',');

export function numberInput(key: string, value: number, options: NumberOptions, change: (value: number) => void) {
  const input = el('input', { type: 'number', value: tidy(value), step: String(options.step ?? 'any'), disabled: options.disabled === true });
  if (options.min !== undefined) input.min = String(options.min);
  if (options.max !== undefined) input.max = String(options.max);
  if (options.title) input.title = options.title;
  input.dataset.key = key;
  input.onchange = () => {
    if (Number.isFinite(input.valueAsNumber)) change(clamp(input.valueAsNumber, options));
    else input.value = tidy(value);
  };
  return input;
}

export function numberField(key: string, label: string, value: number, options: NumberOptions, change: (value: number) => void) {
  return el('label', { className: 'anim-field' }, el('span', {}, options.unit ? `${label} (${options.unit})` : label), numberInput(key, value, options, change));
}

export function textField(key: string, label: string, value: string, max: number, change: (value: string) => void, disabled = false) {
  const input = el('input', { type: 'text', value, maxLength: max, disabled });
  input.dataset.key = key;
  input.onchange = () => { if (input.value.trim()) change(input.value.trim()); else input.value = value; };
  return el('label', { className: 'anim-field' }, el('span', {}, label), input);
}

export function selectInput<T extends string>(key: string, value: T, options: readonly (readonly [T, string])[], change: (value: T) => void, disabled = false) {
  const select = el('select', { disabled });
  select.dataset.key = key;
  for (const [id, name] of options) select.append(new Option(name, id, false, id === value));
  select.onchange = () => change(select.value as T);
  return select;
}

export function selectField<T extends string>(key: string, label: string, value: T, options: readonly (readonly [T, string])[], change: (value: T) => void, title = '', disabled = false) {
  return el('label', { className: 'anim-field', title }, el('span', {}, label), selectInput(key, value, options, change, disabled));
}

export function checkField(key: string, label: string, value: boolean, change: (value: boolean) => void, title = '', disabled = false) {
  const input = el('input', { type: 'checkbox', checked: value, disabled });
  input.dataset.key = key;
  input.onchange = () => change(input.checked);
  return el('label', { className: 'anim-check', title }, input, el('span', {}, label));
}

export function colorInput(key: string, value: string, change: (value: string) => void, disabled = false) {
  const input = el('input', { type: 'color', value, disabled });
  input.dataset.key = key;
  input.onchange = () => change(input.value);
  return input;
}

/** Two or three numbers on one line (X, Y, Z). */
export function vectorInput(key: string, value: readonly number[], options: NumberOptions, change: (value: number[]) => void) {
  const row = el('span', { className: 'anim-vector' });
  value.forEach((component, axis) => {
    const name = 'XYZ'[axis]!;
    const input = numberInput(`${key}.${axis}`, component, { ...options, title: name }, next => change(value.map((other, index) => (index === axis ? next : other))));
    input.setAttribute('aria-label', name);
    row.append(input);
  });
  return row;
}

/**
 * The control of a registry property, built from its definition: a slider with its number, a
 * check box, a colour, or a vector. The Studio has no control written for a particular property.
 */
export function valueEditor(key: string, property: PropertyDefinition, value: AnimationValue, change: (value: AnimationValue) => void, disabled = false): HTMLElement {
  const range: NumberOptions = { min: property.min, max: property.max, step: property.step, disabled };
  switch (property.type) {
    case 'boolean': {
      const input = el('input', { type: 'checkbox', checked: value === true, disabled });
      input.dataset.key = key;
      input.onchange = () => change(input.checked);
      return input;
    }
    case 'color': {
      const input = colorInput(key, typeof value === 'string' ? value : '#ffffff', change, disabled);
      // A surface colour gets the level's palette under it (palette-fields.ts); a light's does not.
      if (property.id === 'material.color') input.dataset.surfaceColor = '';
      return input;
    }
    case 'number': {
      const current = typeof value === 'number' ? value : 0;
      const number = numberInput(key, current, range, change);
      if (property.control !== 'slider' || property.min === undefined || property.max === undefined) return number;
      const slider = el('input', { type: 'range', min: String(property.min), max: String(property.max), step: String(property.step ?? 0.01), value: String(current), disabled });
      slider.dataset.key = `${key}.slider`;
      slider.setAttribute('aria-label', property.label);
      slider.oninput = () => { number.value = slider.value; };
      slider.onchange = () => change(slider.valueAsNumber);
      return el('span', { className: 'anim-slider' }, slider, number);
    }
    case 'vec2': case 'vec3': {
      const size = property.type === 'vec2' ? 2 : 3;
      const current = Array.isArray(value) && value.length === size ? value as number[] : (property.neutral as readonly number[]);
      return vectorInput(key, current, range, change);
    }
  }
}

/** A value of a property as short text (« 0,5 m », « 90° », « oui »). */
export function valueText(property: PropertyDefinition, value: AnimationValue): string {
  const unit = property.unit ? ` ${property.unit}` : '';
  if (typeof value === 'boolean') return value ? 'oui' : 'non';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return `${tidy(value)}${unit}`;
  return `${value.map(tidy).join(' ; ')}${unit}`;
}

/** Runs `render`, then gives the focus back to the control that had it (same `data-key`). */
export function keepFocus(root: HTMLElement, render: () => void) {
  const active = document.activeElement instanceof HTMLElement && root.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
  render();
  if (active === undefined) return;
  for (const candidate of root.querySelectorAll<HTMLElement>('[data-key]')) {
    if (candidate.dataset.key === active) {
      candidate.focus({ preventScroll: true });
      break;
    }
  }
}

export const section = (title: string, ...children: (Node | string)[]) => {
  const details = el('details', { className: 'edit-group anim-section', open: true }, el('summary', {}, title));
  details.append(...children);
  return details;
};

export const iconButton = (markup: string, label: string, click: () => void, more: { pressed?: boolean; disabled?: boolean; title?: string; data?: string } = {}) => {
  const node = el('button', { type: 'button', className: 'has-icon anim-icon', title: more.title ?? label, disabled: more.disabled === true });
  node.innerHTML = markup;
  node.setAttribute('aria-label', label);
  if (more.pressed !== undefined) node.setAttribute('aria-pressed', String(more.pressed));
  if (more.data) node.setAttribute(more.data, '');
  node.onclick = click;
  return node;
};
