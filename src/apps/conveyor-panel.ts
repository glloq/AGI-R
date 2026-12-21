import type { Entity } from '../content/room';
import { CONVEYOR_FORMATS, CONVEYOR_LIMITS, conveyorFormat, conveyorSize, withConveyorSize, withConveyorTurned, type ConveyorSize } from '../content/conveyor-size';
import { el } from './dom';

type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const metres = (value: number) => value >= 1 ? `${String(Math.round(value * 100) / 100).replace('.', ',')} m` : `${Math.round(value * 100)} cm`;
const SLIDERS: readonly [keyof ConveyorSize, string][] = [['length', 'Longueur'], ['width', 'Largeur'], ['height', 'Hauteur']];

/**
 * « Convoyeur » of the inspector (lot TAPIS-1): a ready size in one click, then its length,
 * width and height in metres, and a quarter turn. The model follows (legs every 1,6 m at most,
 * the scrolling belt as wide as the bed); speed and way stay in the conveyor's own fields.
 */
export function conveyorSection(entity: Entity, update: Update): HTMLElement {
  const section = el('section', { className: 'form-settings platform-settings conveyor-settings' }, el('h3', {}, 'Convoyeur'));
  section.dataset.formSettings = 'conveyor';
  const change = (make: (item: Entity) => Entity, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = make(item)), live);
    if (!live && next) section.replaceWith(conveyorSection(next, update));
  };
  const current = conveyorFormat(entity);
  const formats = CONVEYOR_FORMATS.map(format => {
    const b = el('button', { type: 'button', className: 'platform-choice', title: `${metres(format.size.length)} × ${metres(format.size.width)}, ${metres(format.size.height)} de haut` });
    b.innerHTML = `<span>${format.label}</span>`;
    b.setAttribute('aria-pressed', String(current?.id === format.id));
    b.dataset.conveyorFormat = format.id;
    b.onclick = () => change(item => withConveyorSize(item, format.size));
    return b;
  });
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...formats);
  row.setAttribute('aria-label', 'Taille prête');
  section.append(el('div', { className: 'platform-group' }, el('span', { className: 'platform-label' }, 'Taille prête'), row));
  const size = conveyorSize(entity);
  for (const [key, label] of SLIDERS) {
    const [min, max] = CONVEYOR_LIMITS[key];
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: key === 'length' ? '0.1' : '0.05', value: String(size[key]) });
    input.setAttribute('aria-label', label);
    input.dataset.conveyorSize = key;
    const shown = el('output', {}, metres(size[key]));
    input.oninput = () => { shown.textContent = metres(input.valueAsNumber); change(item => withConveyorSize(item, { [key]: input.valueAsNumber }), true); };
    input.onchange = () => change(item => withConveyorSize(item, { [key]: input.valueAsNumber }));
    section.append(el('label', { className: 'settings-slider form-param' }, label, input, shown));
  }
  const turn = el('button', { type: 'button', className: 'platform-choice' }, 'Tourner d’un quart');
  turn.dataset.conveyorTurn = '';
  turn.title = 'La bande porte selon l’autre axe ; longueur et largeur restent';
  turn.onclick = () => change(withConveyorTurned);
  section.append(turn);
  section.append(el('p', { className: 'hint' }, 'Le modèle suit en mètres : des pieds tous les 1,6 m au plus, la bande qui défile sur toute la longueur. Sous 20 cm de haut, il descend jusqu’au sol.'));
  return section;
}
