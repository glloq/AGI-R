import { canCompanion, canMind, KNOCK_LIMITS, NEW_COMPANION, NEW_KNOCK, type Companion, type Knock } from '../content/companion';
import { companionUsed } from '../content/companion-moments';
import type { Entity, Room } from '../content/room';
import { el } from './dom';

const metres = (value: number) => `${String(value).replace('.', ',')} m`;

/** Of a character in Construire: what it does with R-01, set in Personnages only (CHOIX-30, greg 2026-12-30). */
export function companionLine(entity: Entity, open?: () => void): HTMLElement | undefined {
  if (!canMind(entity)) return undefined;
  const { companion } = entity;
  const go = el('button', { type: 'button', className: 'link-button' }, 'Avec R-01, dans Personnages ›');
  go.dataset.companionOpen = '';
  go.onclick = () => open?.();
  const line = el('section', {}, el('h3', {}, 'Avec R-01'),
    el('p', { className: 'hint' }, companion ? `Il voit R-01 à moins de ${metres(companion.range)}.` : 'Il ne réagit pas à R-01.'), ...(open ? [go] : []));
  line.dataset.companionLine = companion ? 'on' : 'off';
  return line;
}

/**
 * « Avec R-01 » of a quadruped (lot CHIEN-1, docs/201): whether it minds R-01, from how far, what it
 * does by itself. Its gestures are under it, as for CLERK (`clerk-panel.ts`).
 */
export function companionSection(entity: Entity, room: Room, edit: (change: (room: Room) => Room) => void): HTMLElement | undefined {
  if (!canMind(entity)) return undefined;
  const dog = canCompanion(entity);
  const { id, companion } = entity;
  const section = el('section', { className: 'form-settings platform-settings' }, el('h3', {}, 'Avec R-01'));
  section.dataset.companion = companion ? 'on' : 'off';
  const write = (next: Companion | undefined) => edit(current => ({ ...current, entities: current.entities.map(item => {
    if (item.id !== id) return item;
    const { companion: _old, ...rest } = item;
    void _old;
    return next ? { ...rest, companion: next } : rest;
  }) }));
  const tick = (key: string, label: string, title: string, checked: boolean, change: (on: boolean) => void) => {
    const box = el('input', { type: 'checkbox', checked });
    box.dataset.companionSet = key;
    box.onchange = () => change(box.checked);
    return { box, row: el('label', { className: 'checkbox', title }, box, label) };
  };
  const minds = tick('on', 'Réagit à R-01', 'Le voit approcher et partir ; ce qu’il fait alors se choisit dans « Ses réactions » et dans Orchestrer', Boolean(companion), on => write(on ? dog ? { ...NEW_COMPANION } : { range: NEW_COMPANION.range } : undefined));
  section.append(minds.row);
  if (!companion) return section;
  if (companionUsed(room, id)) {
    minds.box.disabled = true;
    minds.row.title = 'Des réactions l’utilisent : remettez ses gestes sur « Rien », ou retirez-les dans Orchestrer';
  }
  const range = el('input', { type: 'range', min: '0.5', max: '6', step: '0.5', value: String(companion.range) });
  range.setAttribute('aria-label', 'Le voit à moins de');
  range.dataset.companionRange = '';
  const reading = el('output', {}, metres(companion.range));
  range.oninput = () => { reading.textContent = metres(range.valueAsNumber); };
  range.onchange = () => write({ ...companion, range: range.valueAsNumber });
  const flag = (key: 'watch' | 'wait', on: boolean) => { const { [key]: _old, ...rest } = companion; void _old; write(on ? { ...rest, [key]: true } : rest); };
  section.append(el('label', { className: 'settings-slider form-param' }, 'Le voit à moins de', range, reading));
  if (dog) section.append(tick('watch', 'Le suit de la tête', 'Tourne la tête vers R-01 tant qu’il est près', companion.watch === true, on => flag('watch', on)).row);
  if (entity.route) section.append(tick('wait', 'S’arrête et l’attend', 'Reste sur place tant que R-01 est près, puis reprend son trajet', companion.wait === true, on => flag('wait', on)).row);
  if (!dog) return section;
  const { knock } = companion;
  const feels = tick('knock', 'Perd l’équilibre quand R-01 le heurte', 'Sur le côté : un choc le fait tituber, un choc plus fort le renverse, puis il se relève', knock !== undefined, on => { const { knock: _old, ...rest } = companion; void _old; write(on ? { ...rest, knock: NEW_KNOCK } : rest); });
  section.append(feels.row);
  if (!knock) return section;
  const figure = (key: keyof Knock, label: string, title: string, step: number, says: (value: number) => string) => {
    const [min, max] = KNOCK_LIMITS[key], slider = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(knock[key]) }), shown = el('output', {}, says(knock[key]));
    slider.setAttribute('aria-label', label);
    slider.dataset.companionKnock = key;
    slider.oninput = () => { shown.textContent = says(slider.valueAsNumber); };
    slider.onchange = () => write({ ...companion, knock: { ...knock, [key]: slider.valueAsNumber } });
    return el('label', { className: 'settings-slider form-param', title }, label, slider, shown);
  };
  section.append(figure('falls', 'Choc qui le renverse', 'La vitesse de R-01 au moment du choc. Il roule à 1,3 m/s, et va plus vite avec le boost (Maj)', 0.1, value => `${String(value).replace('.', ',')} m/s`),
    el('p', { className: 'hint' }, 'R-01 roule à 1,3 m/s, et va plus vite avec le boost (Maj). Un choc plus faible le fait seulement tituber.'),
    figure('down', 'Temps au sol', 'Avant de se relever', 0.5, value => `${String(value).replace('.', ',')} s`));
  return section;
}
