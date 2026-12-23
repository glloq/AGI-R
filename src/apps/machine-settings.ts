import { mechanismFields, type Field } from '../content/mechanism-fields';
import type { Entity, Mechanism, Room } from '../content/room';
import { el } from './dom';
import { hasPartsSection, partsSection } from './parts-panel';

/**
 * The settings of a machine of a production line away from « Construire » (lot LOGIQUE-1, docs/163):
 * the same section « Ligne de production », then the numbers and choices of its mechanism, so that
 * « Orchestrer » and « Animer » set what they show. One field, one place in the document: nothing
 * of its own.
 */
export const isMachine = (entity: Entity | undefined) => entity?.mechanism?.type.startsWith('part-') === true;

export function machineSettings(entity: Entity, room: Room, change: (next: Room) => void, latest: () => Room | undefined = () => room): HTMLElement {
  const write = (id: string, edit: (item: Entity) => Entity, live?: boolean) => {
    const now = latest();
    if (!live && now) change({ ...now, entities: now.entities.map(item => item.id === id ? edit(item) : item) });
  };
  const box = el('div', { className: 'machine-settings' });
  box.dataset.machineSettings = entity.id;
  if (hasPartsSection(entity)) box.append(partsSection(entity, write, room));
  const mechanism = entity.mechanism!;
  for (const [key, field] of Object.entries(mechanismFields[mechanism.type]) as [string, Field][]) {
    const value = (mechanism as unknown as Record<string, unknown>)[key];
    const set = (next: unknown) => write(entity.id, item => ({ ...item, mechanism: { ...item.mechanism, [key]: next } as Mechanism }));
    if (field.kind === 'number') {
      const input = el('input', { type: 'number', min: String(field.min), max: String(field.max), step: String(field.step), value: String(value ?? field.fallback ?? field.min) });
      input.dataset.machineField = key;
      input.onchange = () => {
        if (!Number.isFinite(input.valueAsNumber)) { input.value = String(value); return; }
        const kept = Math.max(field.min, Math.min(field.max, input.valueAsNumber));
        set(field.integer ? Math.round(kept) : kept);
      };
      box.append(el('label', { className: 'machine-field', title: field.help ?? '' }, el('span', {}, field.label), input, el('small', {}, field.unit ?? '')));
    } else if (field.kind === 'choice') {
      const select = el('select', {}, ...field.options.map(([option, text]) => el('option', { value: option, selected: option === (value ?? field.fallback) }, text)));
      select.dataset.machineField = key;
      select.onchange = () => set(select.value);
      box.append(el('label', { className: 'machine-field is-choice', title: field.help ?? '' }, el('span', {}, field.label), select));
    }
  }
  return box;
}
