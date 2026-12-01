/**
 * Step controls of the focus panels, drawn in SVG from the mechanism data (number of stops, lever
 * detents): no WebGL, readable at any graphics profile. Shared by the game panels and the Studio
 * inspector preview. A widget never changes the world: it reports the chosen step index and is
 * then told the world's value (`set`).
 */

const SVG = 'http://www.w3.org/2000/svg';
const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attributes: Record<string, string | number> = {}) => {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
};

export const degrees = (radians: number) => Math.round(radians * 180 / Math.PI);

type Point = readonly [number, number];
const points = (list: readonly Point[]) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
/** Corners of a regular polygon (low poly: facets, never circles), first corner at `rotation` from the top. */
const regular = (cx: number, cy: number, radius: number, sides: number, rotation = 0): Point[] =>
  Array.from({ length: sides }, (_, i) => {
    const angle = rotation + i * 2 * Math.PI / sides;
    return [cx + radius * Math.sin(angle), cy - radius * Math.cos(angle)] as const;
  });
/** A flat-shaded polygon: each facet from the centre gets one of two tones, like the kit's flat normals. */
function facets(cx: number, cy: number, radius: number, sides: number, light: string, dark: string, rotation = Math.PI / sides) {
  const group = svg('g', { class: 'lp-facets' });
  const corners = regular(cx, cy, radius, sides, rotation);
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % sides]!;
    // Lit from the top left: facets facing up-left are lighter.
    const middle = Math.atan2((corner[0] + next[0]) / 2 - cx, cy - (corner[1] + next[1]) / 2);
    group.append(svg('polygon', { points: points([[cx, cy], corner, next]), class: Math.cos(middle + Math.PI / 4) > 0 ? light : dark }));
  });
  return group;
}
/** A tapered arm from `from` to `to`, split lengthwise in a lit and a shaded half, ending in a hexagonal knob. */
function arm(from: Point, length: number, base: number, tip: number, knob: number) {
  const group = svg('g', { class: 'dial-needle' });
  const [x, y] = from;
  const end = y - length;
  group.append(
    svg('polygon', { points: points([[x - base / 2, y], [x, y], [x, end], [x - tip / 2, end]]), class: 'lp-light' }),
    svg('polygon', { points: points([[x, y], [x + base / 2, y], [x + tip / 2, end], [x, end]]), class: 'lp-shade' }),
    facets(x, end, knob, 6, 'lp-knob-light', 'lp-knob-dark'),
  );
  return group;
}

export interface StepWidget {
  readonly element: HTMLElement;
  /** Shows the world's current step (after an action, or when the panel refreshes). */
  set(index: number): void;
  focus(): void;
}

interface StepOptions {
  readonly label: string;
  /** Angle of each step in radians, as the world outputs it. */
  readonly angles: readonly number[];
  readonly index: number;
  /** A crank turns round: past the last step comes the first one. */
  readonly wrap: boolean;
  /** Called with the chosen step; absent for a read-only preview. */
  readonly choose?: (index: number) => void;
}

/**
 * Shared behaviour: a focusable `role="slider"`, arrow keys, Home/End, digits, step buttons, and
 * a drag that snaps to the step nearest the pointer.
 */
function stepWidget(options: StepOptions, drawing: SVGSVGElement, place: (index: number) => void, nearest: (point: { x: number; y: number }) => number): StepWidget {
  const { angles, wrap, choose } = options;
  const count = angles.length;
  let current = options.index;
  const element = document.createElement('div');
  element.className = 'step-widget';
  const dial = document.createElement('div');
  dial.className = 'step-dial';
  dial.append(drawing);
  const value = document.createElement('p');
  value.className = 'step-value';
  value.setAttribute('aria-hidden', 'true');
  element.append(dial, value);
  if (choose) {
    dial.tabIndex = 0;
    dial.setAttribute('role', 'slider');
    dial.setAttribute('aria-label', options.label);
    dial.setAttribute('aria-valuemin', '1');
    dial.setAttribute('aria-valuemax', String(count));
  }

  function show(index: number) {
    current = index;
    place(index);
    const text = `Cran ${index + 1} sur ${count} · ${degrees(angles[index]!)}°`;
    value.textContent = text;
    if (choose) {
      dial.setAttribute('aria-valuenow', String(index + 1));
      dial.setAttribute('aria-valuetext', text);
    }
    drawing.querySelectorAll('[data-step]').forEach(node => node.classList.toggle('current', Number((node as SVGElement).dataset.step) === index));
  }

  function go(index: number) {
    const next = wrap ? ((index % count) + count) % count : Math.max(0, Math.min(count - 1, index));
    if (next === current || !choose) return;
    show(next);
    choose(next);
  }

  if (choose) {
    const buttons = document.createElement('div');
    buttons.className = 'step-buttons';
    const button = (text: string, delta: number, name: string) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.textContent = text;
      node.setAttribute('aria-label', name);
      node.onclick = () => go(current + delta);
      return node;
    };
    buttons.append(button('◀', -1, 'Cran précédent'), button('▶', 1, 'Cran suivant'));
    element.append(buttons);
    dial.addEventListener('keydown', event => {
      const key = event.key;
      const digit = /^[1-9]$/.test(key) ? Number(key) - 1 : undefined;
      const next = key === 'ArrowRight' || key === 'ArrowUp' ? current + 1
        : key === 'ArrowLeft' || key === 'ArrowDown' ? current - 1
          : key === 'Home' ? 0 : key === 'End' ? count - 1
            : digit !== undefined && digit < count ? digit : undefined;
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      go(next);
    });
    let dragging = false;
    const point = (event: PointerEvent) => {
      const box = drawing.getBoundingClientRect();
      const viewBox = drawing.viewBox.baseVal;
      return {
        x: viewBox.x + (event.clientX - box.left) / Math.max(1, box.width) * viewBox.width,
        y: viewBox.y + (event.clientY - box.top) / Math.max(1, box.height) * viewBox.height,
      };
    };
    drawing.addEventListener('pointerdown', event => {
      dragging = true;
      drawing.setPointerCapture(event.pointerId);
      dial.focus();
      go(nearest(point(event)));
    });
    drawing.addEventListener('pointermove', event => { if (dragging) go(nearest(point(event))); });
    drawing.addEventListener('lostpointercapture', () => { dragging = false; });
  }
  show(current);
  return { element, set: index => { if (index !== current) show(index); }, focus: () => dial.focus() };
}

/** A crank: `stops` graduations around a dial, the needle on the current step (clockwise from the top). */
export function dialWidget(options: { label: string; stops: number; index: number; choose?: (index: number) => void }): StepWidget {
  const { stops } = options;
  const angles = Array.from({ length: stops }, (_, index) => index * 2 * Math.PI / stops);
  const drawing = svg('svg', { viewBox: '0 0 200 200', class: 'step-svg', 'aria-hidden': 'true' });
  // Faceted rim and face (16 sides at least, so the face still reads as a dial).
  const sides = Math.max(16, stops);
  drawing.append(facets(100, 100, 96, sides, 'lp-rim-light', 'lp-rim-dark'), facets(100, 100, 84, sides, 'lp-face-light', 'lp-face-dark'));
  const at = (angle: number, radius: number) => [100 + radius * Math.sin(angle), 100 - radius * Math.cos(angle)] as const;
  angles.forEach((angle, index) => {
    const group = svg('g', { 'data-step': index, class: 'step-mark' });
    // Each step is a small triangle pointing to the centre.
    const side = Math.min(0.12, Math.PI / stops * 0.6);
    group.append(svg('polygon', { points: points([at(angle, 66), at(angle - side, 82), at(angle + side, 82)]) }));
    // Numbers stay readable up to 12 steps; beyond, the marks alone carry the information.
    if (stops <= 12) {
      const [tx, ty] = at(angle, 50);
      const label = svg('text', { x: tx, y: ty, 'text-anchor': 'middle', 'dominant-baseline': 'central' });
      label.textContent = String(index + 1);
      group.append(label);
    }
    drawing.append(group);
  });
  const needle = arm([100, 100], 60, 16, 9, 9);
  drawing.append(needle, facets(100, 100, 13, 6, 'lp-knob-light', 'lp-knob-dark'));
  return stepWidget({ ...options, angles, wrap: true }, drawing as SVGSVGElement, index => {
    needle.setAttribute('transform', `rotate(${angles[index]! * 180 / Math.PI} 100 100)`);
  }, ({ x, y }) => {
    const angle = Math.atan2(x - 100, 100 - y);
    return ((Math.round(angle * stops / (2 * Math.PI)) % stops) + stops) % stops;
  });
}

/** A lever: an arm on a pivot, one mark per declared detent at its real angle (0 rad: upright). */
export function detentsWidget(options: { label: string; angles: readonly number[]; index: number; choose?: (index: number) => void }): StepWidget {
  const { angles } = options;
  const drawing = svg('svg', { viewBox: '0 0 200 170', class: 'step-svg', 'aria-hidden': 'true' });
  const pivot = [100, 150] as const;
  const at = (angle: number, radius: number) => [pivot[0] + radius * Math.sin(angle), pivot[1] - radius * Math.cos(angle)] as const;
  const [first, last] = [angles[0]!, angles.at(-1)!];
  // The guide slot: a band of flat facets along the travel, a few degrees per facet.
  const pieces = Math.max(4, Math.ceil((last - first) / 0.2));
  for (let i = 0; i < pieces; i++) {
    const a = first + (last - first) * i / pieces;
    const b = first + (last - first) * (i + 1) / pieces;
    drawing.append(svg('polygon', { points: points([at(a, 106), at(b, 106), at(b, 118), at(a, 118)]), class: i % 2 ? 'lp-rim-dark' : 'lp-rim-light' }));
  }
  // Base plate of the lever: a trapezoid in two tones.
  drawing.append(
    svg('polygon', { points: points([[64, 168], [100, 168], [100, 138], [80, 138]]), class: 'lp-rim-light' }),
    svg('polygon', { points: points([[100, 168], [136, 168], [120, 138], [100, 138]]), class: 'lp-rim-dark' }),
  );
  angles.forEach((angle, index) => {
    const group = svg('g', { 'data-step': index, class: 'step-mark' });
    group.append(svg('polygon', { points: points([at(angle, 100), at(angle - 0.06, 122), at(angle + 0.06, 122)]) }));
    const [tx, ty] = at(angle, 136);
    const label = svg('text', { x: tx, y: Math.min(ty, 162), 'text-anchor': 'middle', 'dominant-baseline': 'central' });
    label.textContent = String(index + 1);
    group.append(label);
    drawing.append(group);
  });
  const lever = arm(pivot, 92, 14, 9, 12);
  drawing.append(lever, facets(pivot[0], pivot[1], 11, 6, 'lp-knob-light', 'lp-knob-dark'));
  return stepWidget({ ...options, wrap: false }, drawing as SVGSVGElement, index => {
    lever.setAttribute('transform', `rotate(${angles[index]! * 180 / Math.PI} ${pivot[0]} ${pivot[1]})`);
  }, ({ x, y }) => {
    const angle = Math.atan2(x - pivot[0], pivot[1] - y);
    let best = 0;
    angles.forEach((value, index) => { if (Math.abs(value - angle) < Math.abs(angles[best]! - angle)) best = index; });
    return best;
  });
}
