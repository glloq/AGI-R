import './color-picker.css';
import { closeOutside, fieldPalette } from './field-palette';
import { GLOW_COLORS } from '../../content/theme-palette';
import { THEME_COLORS } from '../../content/theme-colors';
import { hexToRgb, hslToHsv, hsvToHsl, hsvToRgb, parseColor, rgbToHex, rgbToHsv, type Hsv } from './color-math';

/**
 * The Lab's colour picker (greg, 2026-12-12): a small window that can be moved, a colour wheel
 * (hue around, saturation from the centre), one brightness slider, the colour before and after,
 * the last colours used, and a folded « Valeurs » part where a colour is typed (hex, RGB, HSL, or
 * pasted in any of those forms): the dot on the wheel and the slider follow.
 *
 * It replaces the browser's own picker of every `input[type=color]` of the page it is installed
 * on (the Lab, the Studio, the 2D plan; never the game): a click on a field opens it instead. The
 * field stays the only way into the room: the picker writes `input.value`, sends `input` while the
 * dot moves and `change` when a gesture ends, as the browser's picker does. So every existing field
 * gets it without a change of its code. A field marked `data-native-color` keeps the browser's.
 */

const WHEEL = 152;
const KEY_PLACE = 'agi-r.color-picker.place';
const KEY_VALUES = 'agi-r.color-picker.values';
const KEY_THEME = 'agi-r.color-picker.theme';
const KEY_RECENT = 'agi-r.color-picker.recent';
const RECENT = 8;
const MARGIN = 6;

function read<T>(key: string, check: (value: unknown) => value is T): T | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null') as unknown;
    return check(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage refused (private mode): not kept, nothing else changes.
  }
}
const isPlace = (value: unknown): value is { x: number; y: number } => !!value && typeof value === 'object'
  && Number.isFinite((value as { x?: unknown }).x) && Number.isFinite((value as { y?: unknown }).y);
const isColors = (value: unknown): value is string[] => Array.isArray(value) && value.every(item => typeof item === 'string' && /^#[0-9a-f]{6}$/.test(item));

/** The words that name a colour field: its own label, or « Couleur ». */
function fieldName(input: HTMLInputElement): string {
  const named = input.getAttribute('aria-label') ?? input.title;
  if (named) return named;
  const label = input.closest('label') ?? (input.id ? document.querySelector<HTMLLabelElement>(`label[for="${CSS.escape(input.id)}"]`) : null);
  const words = label?.textContent?.replace(/\s+/g, ' ').trim();
  return words || 'Couleur';
}

export interface ColorPicker {
  readonly root: HTMLElement;
  /** Opens the picker on a colour field (the field the picker writes). */
  open(input: HTMLInputElement): void;
  /** Closes it; `cancel` puts the field's colour back as it was when the picker opened. */
  close(cancel?: boolean): void;
  dispose(): void;
}

export function createColorPicker(doc: Document = document): ColorPicker {
  const root = doc.createElement('section');
  root.className = 'color-picker';
  root.setAttribute('popover', 'manual');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'false');
  root.dataset.colorPicker = '';
  root.innerHTML = `
    <header class="color-picker-head" title="Glisser pour déplacer la fenêtre">
      <span class="color-picker-grip" aria-hidden="true">⠿</span>
      <h2 class="color-picker-title" data-color-title></h2>
      <button type="button" class="color-picker-close" data-color-close aria-label="Valider et fermer" title="Valider et fermer (Entrée ; Échap annule)">×</button>
    </header>
    <div class="color-picker-wheel" data-color-wheel tabindex="0" role="slider" aria-label="Teinte et saturation"
      title="Tourner : teinte ; vers le bord : couleur plus vive (flèches du clavier aussi)">
      <canvas width="${WHEEL}" height="${WHEEL}"></canvas>
      <span class="color-picker-dot" data-color-dot></span>
    </div>
    <input class="color-picker-bright" data-color-bright type="range" min="0" max="100" step="1" aria-label="Luminosité" title="Luminosité">
    <div class="color-picker-compare">
      <button type="button" class="color-picker-before" data-color-before title="Couleur d’avant (clic : la reprendre)" aria-label="Reprendre la couleur d’avant"></button>
      <span class="color-picker-after" data-color-after aria-hidden="true"></span>
      <output class="color-picker-hex" data-color-hex></output>
    </div>
    <div class="color-picker-recent" data-color-palette role="group" aria-label="Palette du niveau" title="Palette du niveau (une suggestion : toute couleur reste possible)"></div>
    <div class="color-picker-recent" data-color-recent role="group" aria-label="Couleurs récentes" title="Couleurs récentes"></div>
    <details class="color-picker-theme" data-color-theme>
      <summary title="Couleurs conseillées pour tout le jeu (une suggestion : toute couleur reste possible)">Palette du thème</summary>
      <div class="color-picker-theme-grid" data-color-theme-colors role="group" aria-label="Palette du thème"></div>
      <div class="color-picker-recent" data-color-glows role="group" aria-label="Couleurs lumineuses"
        title="Couleurs lumineuses (voyants, lampes) : une couleur lumineuse proche est dessinée comme elles"></div>
    </details>
    <details class="color-picker-values" data-color-values>
      <summary>Valeurs (hex, RGB, HSL)</summary>
      <label class="color-picker-code">Code <input data-color-code type="text" spellcheck="false" autocomplete="off"
        placeholder="#ff8800, rgb(…), hsl(…)" title="Coller ou taper une couleur : #rgb, #rrggbb, rgb(255, 136, 0), 255 136 0, hsl(32, 100%, 50%), 1 0.5 0"></label>
      <div class="color-picker-triple" role="group" aria-label="RGB (0 à 255)">
        <label>R <input data-color-part="r" type="number" min="0" max="255" step="1"></label>
        <label>G <input data-color-part="g" type="number" min="0" max="255" step="1"></label>
        <label>B <input data-color-part="b" type="number" min="0" max="255" step="1"></label>
      </div>
      <div class="color-picker-triple" role="group" aria-label="TSL (teinte en degrés, saturation et luminosité en %)">
        <label>T <input data-color-part="h" type="number" min="0" max="360" step="1"></label>
        <label>S <input data-color-part="s" type="number" min="0" max="100" step="1"></label>
        <label>L <input data-color-part="l" type="number" min="0" max="100" step="1"></label>
      </div>
    </details>`;
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const head = $<HTMLElement>('.color-picker-head');
  const title = $<HTMLElement>('[data-color-title]');
  const wheel = $<HTMLElement>('[data-color-wheel]');
  const canvas = wheel.querySelector('canvas')!;
  const dot = $<HTMLElement>('[data-color-dot]');
  const bright = $<HTMLInputElement>('[data-color-bright]');
  const before = $<HTMLButtonElement>('[data-color-before]');
  const after = $<HTMLElement>('[data-color-after]');
  const hexOut = $<HTMLOutputElement>('[data-color-hex]');
  const recentRow = $<HTMLElement>('[data-color-recent]');
  const paletteRow = $<HTMLElement>('[data-color-palette]');
  const values = $<HTMLDetailsElement>('[data-color-values]');
  const theme = $<HTMLDetailsElement>('[data-color-theme]');
  theme.open = read(KEY_THEME, (value): value is boolean => typeof value === 'boolean') ?? false;
  theme.addEventListener('toggle', () => write(KEY_THEME, theme.open));
  const code = $<HTMLInputElement>('[data-color-code]');
  const parts = [...root.querySelectorAll<HTMLInputElement>('[data-color-part]')];
  values.open = read(KEY_VALUES, (value): value is boolean => typeof value === 'boolean') ?? false;
  values.addEventListener('toggle', () => write(KEY_VALUES, values.open));

  let input: HTMLInputElement | undefined;
  let hsv: Hsv = { h: 0, s: 0, v: 1 };
  let original = '#ffffff';
  let committed = '#ffffff';
  let drawnV = -1;
  let place = read(KEY_PLACE, isPlace);
  let x = 0;
  let y = 0;
  const hex = () => rgbToHex(hsvToRgb(hsv));

  const drawWheel = () => {
    if (drawnV === hsv.v) return;
    drawnV = hsv.v;
    const context = canvas.getContext('2d');
    if (!context) return;
    const image = context.createImageData(WHEEL, WHEEL);
    const radius = WHEEL / 2;
    for (let row = 0; row < WHEEL; row++) {
      for (let column = 0; column < WHEEL; column++) {
        const dx = column + 0.5 - radius;
        const dy = row + 0.5 - radius;
        const distance = Math.hypot(dx, dy) / radius;
        if (distance > 1) continue;
        const color = hsvToRgb({ h: (Math.atan2(-dy, dx) * 180) / Math.PI, s: distance, v: hsv.v });
        const at = (row * WHEEL + column) * 4;
        image.data[at] = color.r;
        image.data[at + 1] = color.g;
        image.data[at + 2] = color.b;
        // Soft edge: one pixel of fade.
        image.data[at + 3] = Math.round(255 * Math.min(1, (1 - distance) * radius + 0.5));
      }
    }
    context.putImageData(image, 0, 0);
  };

  /** Shows the colour everywhere, except in the field the author is typing in. */
  const show = (typing?: HTMLInputElement) => {
    const value = hex();
    drawWheel();
    const angle = (hsv.h * Math.PI) / 180;
    dot.style.left = `${50 + Math.cos(angle) * hsv.s * 50}%`;
    dot.style.top = `${50 - Math.sin(angle) * hsv.s * 50}%`;
    dot.style.background = value;
    wheel.setAttribute('aria-valuetext', `teinte ${Math.round(hsv.h)}°, saturation ${Math.round(hsv.s * 100)} %`);
    if (typing !== bright) bright.value = String(Math.round(hsv.v * 100));
    bright.style.setProperty('--bright-top', rgbToHex(hsvToRgb({ ...hsv, v: 1 })));
    after.style.background = value;
    hexOut.textContent = value;
    root.style.setProperty('--picked', value);
    if (typing !== code) code.value = value;
    const rgb = hsvToRgb(hsv);
    const hsl = hsvToHsl(hsv);
    const numbers: Record<string, number> = { r: rgb.r, g: rgb.g, b: rgb.b, h: Math.round(hsv.h) % 360, s: Math.round(hsl.s * 100), l: Math.round(hsl.l * 100) };
    for (const part of parts) if (part !== typing) part.value = String(numbers[part.dataset.colorPart!]);
    for (const swatch of root.querySelectorAll<HTMLButtonElement>('.color-picker-swatch')) swatch.setAttribute('aria-pressed', String(swatch.dataset.colorSwatch === value));
  };

  /** Writes the colour into the field: `input` at once, `change` when a gesture ends. */
  const apply = (end: boolean) => {
    if (!input) return;
    const value = hex();
    if (input.value.toLowerCase() !== value) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (end && committed !== value) {
      committed = value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };
  const set = (next: Hsv, end: boolean, typing?: HTMLInputElement) => {
    hsv = { h: ((next.h % 360) + 360) % 360, s: Math.min(1, Math.max(0, next.s)), v: Math.min(1, Math.max(0, next.v)) };
    show(typing);
    apply(end);
  };
  /** A colour from outside (typed, a swatch, the colour before): its hue kept when it is grey. */
  const setHex = (value: string, end: boolean, typing?: HTMLInputElement) => {
    const rgb = hexToRgb(value);
    if (!rgb) return;
    const next = rgbToHsv(rgb);
    if (next.s === 0 || next.v === 0) next.h = hsv.h;
    if (next.v === 0) next.s = hsv.s;
    set(next, end, typing);
  };

  const recent = () => read(KEY_RECENT, isColors) ?? [];
  const drawSwatches = (row: HTMLElement, colors: readonly { color: string; label: string }[], name: string) => {
    row.hidden = !colors.length;
    row.replaceChildren(...colors.map(({ color, label }) => {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'color-picker-swatch';
      button.style.background = color;
      button.dataset.colorSwatch = color;
      button.title = label === color ? color : `${label} (${color})`;
      button.setAttribute('aria-label', `${name} ${color}`);
      button.addEventListener('click', () => setHex(color, true));
      return button;
    }));
  };
  drawSwatches($<HTMLElement>('[data-color-theme-colors]'), THEME_COLORS, 'Palette du thème');
  drawSwatches($<HTMLElement>('[data-color-glows]'), GLOW_COLORS, 'Couleur lumineuse');
  const drawRecent = () => drawSwatches(recentRow, recent().map(color => ({ color, label: color })), 'Couleur récente');
  const remember = (color: string) => write(KEY_RECENT, [color, ...recent().filter(item => item !== color)].slice(0, RECENT));

  // The wheel: a click or a drag places the dot.
  const fromPointer = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const dx = (event.clientX - (box.left + box.width / 2)) / (box.width / 2);
    const dy = (event.clientY - (box.top + box.height / 2)) / (box.height / 2);
    return { ...hsv, h: (Math.atan2(-dy, dx) * 180) / Math.PI, s: Math.min(1, Math.hypot(dx, dy)) };
  };
  let wheelPointer: number | undefined;
  wheel.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    wheelPointer = event.pointerId;
    wheel.setPointerCapture(event.pointerId);
    wheel.focus();
    // A dark colour picked on the wheel: it gets enough light to be seen.
    const next = fromPointer(event);
    set(hsv.v < 0.05 ? { ...next, v: 1 } : next, false);
    event.preventDefault();
  });
  wheel.addEventListener('pointermove', event => {
    if (event.pointerId === wheelPointer) set(fromPointer(event), false);
  });
  const wheelEnd = (event: PointerEvent) => {
    if (event.pointerId !== wheelPointer) return;
    wheelPointer = undefined;
    apply(true);
  };
  wheel.addEventListener('pointerup', wheelEnd);
  wheel.addEventListener('pointercancel', wheelEnd);
  wheel.addEventListener('keydown', event => {
    const step = event.shiftKey ? 10 : 2;
    const moves: Record<string, Partial<Hsv>> = {
      ArrowLeft: { h: hsv.h + step }, ArrowRight: { h: hsv.h - step },
      ArrowUp: { s: hsv.s + step / 100 }, ArrowDown: { s: hsv.s - step / 100 },
    };
    const move = moves[event.key];
    if (!move) return;
    set({ ...hsv, ...move }, true);
    event.preventDefault();
  });

  bright.addEventListener('input', () => set({ ...hsv, v: Number(bright.value) / 100 }, false, bright));
  bright.addEventListener('change', () => apply(true));
  before.addEventListener('click', () => setHex(original, true));

  // « Valeurs »: what is typed moves the dot and the slider at once; the field gets it at Enter or
  // when the author leaves the box.
  code.addEventListener('input', () => {
    const value = parseColor(code.value);
    code.toggleAttribute('data-invalid', !value && code.value.trim() !== '');
    if (value) setHex(value, false, code);
  });
  code.addEventListener('change', () => {
    if (parseColor(code.value)) apply(true);
    code.removeAttribute('data-invalid');
    show();
  });
  for (const part of parts) {
    part.addEventListener('input', () => {
      const read = (name: string) => Number(parts.find(item => item.dataset.colorPart === name)!.value) || 0;
      if ('rgb'.includes(part.dataset.colorPart!)) setHex(rgbToHex({ r: read('r'), g: read('g'), b: read('b') }), false, part);
      else set(hslToHsv({ h: read('h'), s: Math.min(1, read('s') / 100), l: Math.min(1, read('l') / 100) }), false, part);
    });
    part.addEventListener('change', () => {
      apply(true);
      show();
    });
  }

  // The window: moved by its head, kept inside the page, its place kept for the next time.
  const placeAt = (left: number, top: number) => {
    const width = root.offsetWidth || 200;
    const height = root.offsetHeight || 300;
    x = Math.min(Math.max(MARGIN, innerWidth - width - MARGIN), Math.max(MARGIN, left));
    y = Math.min(Math.max(MARGIN, innerHeight - height - MARGIN), Math.max(MARGIN, top));
    root.style.left = `${x}px`;
    root.style.top = `${y}px`;
  };
  let drag: { pointer: number; dx: number; dy: number } | undefined;
  head.addEventListener('pointerdown', event => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
    drag = { pointer: event.pointerId, dx: event.clientX - x, dy: event.clientY - y };
    head.setPointerCapture(event.pointerId);
    root.classList.add('is-dragged');
    event.preventDefault();
  });
  head.addEventListener('pointermove', event => {
    if (drag?.pointer === event.pointerId) placeAt(event.clientX - drag.dx, event.clientY - drag.dy);
  });
  const drop = (event: PointerEvent) => {
    if (drag?.pointer !== event.pointerId) return;
    drag = undefined;
    root.classList.remove('is-dragged');
    place = { x: Math.round(x), y: Math.round(y) };
    write(KEY_PLACE, place);
  };
  head.addEventListener('pointerup', drop);
  head.addEventListener('pointercancel', drop);

  // Clicks and keys in the window are the window's: the view and the ateliers behind do not get them.
  for (const type of ['pointerdown', 'wheel', 'contextmenu', 'click'] as const) root.addEventListener(type, event => event.stopPropagation());
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      close(true);
      event.preventDefault();
    } else if (event.key === 'Enter' && event.target !== before && !(event.target as HTMLElement).closest('summary, button')) {
      (event.target as HTMLElement).blur?.();
      close();
      event.preventDefault();
    }
    event.stopPropagation();
  });
  $<HTMLButtonElement>('[data-color-close]').addEventListener('click', () => close());

  // The field gone (its panel drawn again for another object) or changed by someone else: the
  // picker no longer speaks for it and closes, leaving it as it is.
  let watch: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    watch = undefined;
    if (input && (!input.isConnected || !input.getClientRects().length || input.value.toLowerCase() !== hex())) close(false, true);
  };
  const outside = (event: Event) => {
    if (!input || root.contains(event.target as Node)) return;
    clearTimeout(watch);
    watch = setTimeout(check, 60);
  };
  doc.addEventListener('pointerup', outside, true);
  doc.addEventListener('keyup', outside, true);
  // A press outside closes it, keeping the colour, unless the Lab's settings say otherwise (q. 522).
  // A press on another colour field opens the picker there instead.
  const pressOutside = (event: PointerEvent) => {
    const target = event.target as Element | null;
    if (!input || !target || root.contains(target) || target === input) return;
    if (target instanceof HTMLInputElement && target.type === 'color') return;
    if (closeOutside()) close();
  };
  doc.addEventListener('pointerdown', pressOutside, true);

  function close(cancel = false, quiet = false) {
    if (!input) return;
    const field = input;
    if (!quiet) {
      if (cancel) setHex(original, true);
      else apply(true);
    }
    if (!cancel && committed !== original) remember(committed);
    input = undefined;
    field.removeAttribute('aria-expanded');
    try {
      root.hidePopover();
    } catch {
      // Already hidden.
    }
    root.hidden = true;
    if (!quiet && doc.activeElement && root.contains(doc.activeElement)) field.focus();
  }

  function open(field: HTMLInputElement) {
    if (input === field) return;
    close();
    input = field;
    original = committed = /^#[0-9a-f]{6}$/i.test(field.value) ? field.value.toLowerCase() : '#000000';
    title.textContent = fieldName(field);
    root.setAttribute('aria-label', `Choisir une couleur : ${title.textContent}`);
    before.style.background = original;
    before.title = `Couleur d’avant ${original} (clic : la reprendre)`;
    drawRecent();
    drawSwatches(paletteRow, fieldPalette(field).filter(item => /^#[0-9a-f]{6}$/.test(item.color)), 'Palette du niveau');
    hsv = rgbToHsv(hexToRgb(original)!);
    show();
    // In the field's dialog when it has one: a modal dialog leaves every other element inert.
    const host = field.closest('dialog') ?? doc.body;
    if (root.parentElement !== host) host.append(root);
    root.hidden = false;
    try {
      root.showPopover();
    } catch {
      // No popover support: the window is fixed over the page all the same.
    }
    field.setAttribute('aria-expanded', 'true');
    if (place) placeAt(place.x, place.y);
    else {
      const box = field.getBoundingClientRect();
      placeAt(box.right + 8, box.top - 40);
    }
    wheel.focus({ preventScroll: true });
  }

  root.hidden = true;
  return {
    root,
    open,
    close,
    dispose() {
      close(false, true);
      doc.removeEventListener('pointerup', outside, true);
      doc.removeEventListener('keyup', outside, true);
      doc.removeEventListener('pointerdown', pressOutside, true);
      root.remove();
    },
  };
}
