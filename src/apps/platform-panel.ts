import type { Entity } from '../content/room';
import { withFormChange } from '../content/forms';
import { platformChoice, PLATFORM_EDGES, PLATFORM_KINDS, PLATFORM_STYLES, railable } from '../geometry/platform';
import { el } from './dom';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const svg = (body: string) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">${body}</svg>`;

/** The forms, seen from above (steps and bridge from the side). */
const KINDS: Record<(typeof PLATFORM_KINDS)[number], { label: string; icon: string }> = {
  square: { label: 'Carrée', icon: '<rect x="4" y="4" width="16" height="16" rx="1"/>' },
  round: { label: 'Ronde', icon: '<circle cx="12" cy="12" r="8"/>' },
  l: { label: 'En L', icon: '<path d="M4 4h16v8h-8v8H4z"/>' },
  steps: { label: 'Marches', icon: '<path d="M3 20h18V5h-6v5h-6v5H3z"/>' },
  bridge: { label: 'Pont', icon: '<path d="M2 9h20v3H2zM5 12v8M19 12v8"/>' },
};
const STYLES: Record<(typeof PLATFORM_STYLES)[number], { label: string; colour: string; accent: string }> = {
  concrete: { label: 'Béton', colour: '#9a9fa3', accent: '#7d8287' },
  grating: { label: 'Caillebotis', colour: '#4a5259', accent: '#8a949c' },
  wood: { label: 'Bois', colour: '#a8743f', accent: '#6e4826' },
  crate: { label: 'Caisse', colour: '#c08a4c', accent: '#6f4a24' },
  industrial: { label: 'Industriel', colour: '#56616c', accent: '#e8b51e' },
};
const EDGES: Record<(typeof PLATFORM_EDGES)[number], { label: string; icon: string }> = {
  none: { label: 'Aucun', icon: '<path d="M3 15h18"/>' },
  rail: { label: 'Rambarde', icon: '<path d="M3 18h18M4 18V7h16v11M4 12h16"/>' },
  band: { label: 'Bande jaune', icon: '<path d="M3 15h18" stroke-width="3" stroke-dasharray="3 3"/>' },
};

/**
 * Heights that say what R-01 can do (terrain.ts): over a step, a small hop, a charged jump, or
 * beyond its reach. One click sets the deck there.
 */
const HEIGHTS = [
  { value: 0.07, label: '7 cm', title: 'À pied : R-01 la franchit sans sauter' },
  { value: 0.12, label: '12 cm', title: 'Petit saut (Espace)' },
  { value: 0.3, label: '30 cm', title: 'Saut chargé (Espace tenu)' },
  { value: 0.48, label: '48 cm', title: 'Saut chargé, à la limite' },
  { value: 0.8, label: '80 cm', title: 'Hors de portée d’un saut : seulement par une rampe, des marches ou un ascenseur' },
];

const cm = (metres: number) => metres >= 1 ? `${Math.round(metres * 100) / 100} m` : `${Math.round(metres * 100)} cm`;

/**
 * « Plateforme » of the inspector (lot P-0, docs/73): its size (heights that say what R-01 can
 * do), its form, style and edges in pictures. Every change rebuilds the shape and its collision
 * boxes; the jump aid follows.
 */
export function platformSection(entity: Entity, update: Update): HTMLElement {
  const form = entity.form!;
  const p = form.params;
  const choice = platformChoice(p);
  const section = el('section', { className: 'form-settings platform-settings' }, el('h3', {}, 'Plateforme'));
  section.dataset.formSettings = 'platform';
  // The sheet redraws itself after a choice (pressed buttons, a railing refused round): the
  // inspector is not drawn again for a change of the same object.
  const set = (key: string, value: number, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = withFormChange(item, { param: [key, value] })), live);
    if (!live && next) section.replaceWith(platformSection(next, update));
  };
  const group = (label: string, name: string, buttons: HTMLButtonElement[]) => {
    const row = el('div', { className: 'platform-choices', role: 'group' }, ...buttons);
    row.setAttribute('aria-label', label);
    row.dataset.platform = name;
    return el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, label), row);
  };
  const choiceButton = (label: string, picture: string, pressed: boolean, click: () => void, extra: Record<string, string> = {}) => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: label });
    b.innerHTML = `${picture}<span>${label}</span>`;
    b.setAttribute('aria-pressed', String(pressed));
    for (const [key, value] of Object.entries(extra)) b.dataset[key] = value;
    b.onclick = click;
    return b;
  };

  // Size: width and depth on sliders, the height by what the robot can do.
  for (const [key, label] of [['w', 'Largeur'], ['d', 'Profondeur']] as const) {
    const value = p[key] ?? 1;
    const range = el('input', { type: 'range', min: '0.3', max: '4', step: '0.05', value: String(value) });
    range.setAttribute('aria-label', label);
    range.dataset.formParam = key;
    const output = el('output', {}, cm(value));
    range.oninput = () => { output.textContent = cm(range.valueAsNumber); set(key, range.valueAsNumber, true); };
    range.onchange = () => set(key, range.valueAsNumber);
    section.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  }
  const height = p.h ?? 0.3;
  const heights = HEIGHTS.map(item => choiceButton(item.label, '', Math.abs(item.value - height) < 0.005, () => set('h', item.value), { platformHeight: String(item.value) }));
  for (const [index, b] of heights.entries()) b.title = HEIGHTS[index]!.title;
  section.append(group(`Hauteur : ${cm(height)}`, 'height', heights));
  const range = el('input', { type: 'range', min: '0.02', max: '2', step: '0.01', value: String(height) });
  range.setAttribute('aria-label', 'Hauteur libre');
  range.dataset.formParam = 'h';
  range.oninput = () => set('h', range.valueAsNumber, true);
  range.onchange = () => set('h', range.valueAsNumber);
  section.append(el('label', { className: 'settings-slider form-param' }, 'Autre hauteur', range));

  section.append(group('Forme', 'kind', PLATFORM_KINDS.map((kind, index) =>
    choiceButton(KINDS[kind].label, svg(KINDS[kind].icon), choice.kind === kind, () => set('kind', index), { platformKind: kind }))));
  section.append(group('Style', 'style', PLATFORM_STYLES.map((style, index) =>
    choiceButton(STYLES[style].label, `<span class="platform-swatch" style="background:${STYLES[style].colour};border-color:${STYLES[style].accent}"></span>`, choice.style === style, () => set('style', index), { platformStyle: style }))));
  const edges = PLATFORM_EDGES.map((edge, index) =>
    choiceButton(EDGES[edge].label, svg(EDGES[edge].icon), choice.edge === edge, () => set('edge', index), { platformEdge: edge }));
  if (!railable(choice.kind)) {
    edges[1]!.disabled = true;
    edges[1]!.title = 'Pas de rambarde autour d’une plateforme ronde';
  }
  section.append(group('Bords', 'edge', edges));
  section.append(el('p', { className: 'hint' }, choice.edge === 'rail'
    ? 'La rambarde arrête R-01 ; l’avant reste ouvert pour monter.'
    : 'Collisions : le plateau (et ses marches ou ses pieds), sans les détails du style.'));
  return section;
}
