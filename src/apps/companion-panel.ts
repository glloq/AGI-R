import { canCompanion, NEW_COMPANION, type Companion } from '../content/companion';
import { companionUsed } from '../content/companion-moments';
import type { Entity, Room } from '../content/room';
import { el } from './dom';

const metres = (value: number) => `${String(value).replace('.', ',')} m`;

/**
 * « Avec R-01 » of a quadruped (lot CHIEN-1, docs/201): whether it minds R-01, from how far, what it
 * does by itself. Its gestures are under it, as for CLERK (`clerk-panel.ts`).
 */
export function companionSection(entity: Entity, room: Room, edit: (change: (room: Room) => Room) => void): HTMLElement | undefined {
  if (!canCompanion(entity)) return undefined;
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
  const minds = tick('on', 'Réagit à R-01', 'Le voit approcher et partir ; ses gestes se choisissent plus bas et dans Orchestrer', Boolean(companion), on => write(on ? { ...NEW_COMPANION } : undefined));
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
  section.append(el('label', { className: 'settings-slider form-param' }, 'Le voit à moins de', range, reading),
    tick('watch', 'Le suit de la tête', 'Tourne la tête vers R-01 tant qu’il est près', companion.watch === true, on => flag('watch', on)).row);
  if (entity.route) section.append(tick('wait', 'S’arrête et l’attend', 'Reste sur place tant que R-01 est près, puis reprend son trajet', companion.wait === true, on => flag('wait', on)).row);
  return section;
}
