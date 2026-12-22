import type { Room } from '../content/room';
import { el } from './dom';

type Entity = Room['entities'][number];
type Slime = NonNullable<Entity['slime']>;
type Update = (id: string, change: (entity: Entity) => Entity, live?: boolean) => void;

const TEMPERS: Record<Slime['temper'], { label: string; title: string }> = {
  curious: { label: 'Curieux', title: 'Suit R-01, s’arrête près de lui et le regarde' },
  hunter: { label: 'Chasseur', title: 'Va jusqu’à toucher R-01, puis recule' },
};
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;

/** « Slime » (SLIME-1, docs/147): how it behaves, how far it sees, how fast it goes. */
export function slimeSection(entity: Entity, update: Update): HTMLElement {
  const slime = entity.slime!;
  const section = el('section', { className: 'form-settings platform-settings' }, el('h3', {}, 'Slime'));
  section.dataset.slimeSettings = slime.temper;
  const write = (change: Partial<Slime>, live = false) => {
    let next: Entity | undefined;
    update(entity.id, item => (next = { ...item, slime: { ...item.slime!, ...change } }), live);
    if (!live && next) section.replaceWith(slimeSection(next, update));
  };
  const row = el('div', { className: 'platform-choices', role: 'group' }, ...(Object.keys(TEMPERS) as Slime['temper'][]).map(temper => {
    const button = el('button', { type: 'button', className: 'platform-choice', title: TEMPERS[temper].title }, TEMPERS[temper].label);
    button.dataset.slimeTemper = temper;
    button.setAttribute('aria-pressed', String(slime.temper === temper));
    button.onclick = () => write({ temper });
    return button;
  }));
  row.setAttribute('aria-label', 'Comportement');
  section.append(row, el('p', { className: 'hint' }, `${TEMPERS[slime.temper].title}. Ce qui se passe alors se règle dans Orchestrer : « voit », « perd de vue », « touche R-01 ».`));
  const slider = (label: string, key: 'sight' | 'speed', value: number, min: number, max: number, step: number, unit: string) => {
    const range = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    range.setAttribute('aria-label', label);
    range.dataset.slime = key;
    const output = el('output', {}, `${metres(value)}${unit}`);
    range.oninput = () => { output.textContent = `${metres(range.valueAsNumber)}${unit}`; write({ [key]: range.valueAsNumber }, true); };
    range.onchange = () => write({ [key]: range.valueAsNumber });
    section.append(el('label', { className: 'settings-slider form-param' }, label, range, output));
  };
  slider('Voit jusqu’à', 'sight', slime.sight ?? 6, 1, 15, 0.5, '');
  slider('Vitesse', 'speed', slime.speed ?? 1.15, 0.2, 2.5, 0.05, '/s');
  return section;
}
