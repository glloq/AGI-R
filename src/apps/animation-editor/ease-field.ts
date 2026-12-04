import { easingLabels, easingPath, easings, type Easing } from '../../content/animation/easing';
import { el } from '../dom';
import { selectInput } from './fields';

export const easeOptions = easings.map(id => [id, easingLabels[id]] as const);

const WIDTH = 46;
const HEIGHT = 26;

/**
 * The curve of an interpolation, drawn small: time to the right, value upwards, the start and
 * end values as two faint lines (an overshoot reads above the upper one). Decorative: the name
 * in the list next to it says the same to a screen reader.
 */
export function easeCurve(kind: Easing): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'anim-curve');
  svg.setAttribute('viewBox', `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute('width', String(WIDTH));
  svg.setAttribute('height', String(HEIGHT));
  svg.setAttribute('aria-hidden', 'true');
  const guides = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  guides.setAttribute('class', 'anim-curve-guides');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  line.setAttribute('class', 'anim-curve-line');
  svg.append(guides, line);
  drawCurve(svg, kind);
  return svg;
}
function drawCurve(svg: SVGSVGElement, kind: Easing) {
  const { d, y0, y1 } = easingPath(kind, WIDTH, HEIGHT, 3);
  svg.dataset.animCurve = kind;
  svg.children[0]!.setAttribute('d', `M0 ${y0}H${WIDTH}M0 ${y1}H${WIDTH}`);
  svg.children[1]!.setAttribute('d', d);
}

/**
 * The choice of an interpolation with its curve drawn next to it (docs/39 § 10.5): the drawing
 * follows the list as soon as it changes, before the change is written.
 */
export function easeField(key: string, label: string, value: Easing, change: (value: Easing) => void, title = '', disabled = false) {
  const curve = easeCurve(value);
  const select = selectInput<Easing>(key, value, easeOptions, change, disabled);
  select.addEventListener('input', () => drawCurve(curve, select.value as Easing));
  return el('label', { className: 'anim-field anim-ease', title }, el('span', {}, label), el('span', { className: 'anim-ease-choice' }, select, curve));
}
