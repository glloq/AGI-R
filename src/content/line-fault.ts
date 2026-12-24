import { withFitting } from './fittings';
import { buttonOn } from './line-stop';
import { sensorAt } from './part-sensors';
import type { Entity, Room } from './room';
import { block, ruleActions, ruleSources, writeRule } from './wiring-rules';

/**
 * « + Panne à réparer » (lot USINE-3, docs/172): a machine that stops after so many pieces, until
 * R-01 starts it again with the button on its front. Nothing new in the engine: the sensor of its way
 * out, a counter that stops at the number, a comparator to « marche » of the machine, and the button
 * that puts the counter back to zero; all read and changed in « Orchestrer ». Pure.
 */

export const FAULT_AFTER = 10;
const SIZE = [0.12, 0.12, 0.06] as const;

/** The button that starts this machine again, if it breaks down. */
export const faultButton = (room: Pick<Room, 'entities' | 'links'>, id: string) => room.entities.find(entity => entity.parent === id && entity.mechanism?.type === 'timed-button' && room.links.some(link => link.from === entity.id && link.input === 'reset'));
/** Where that button is on the front of the machine. */
export function faultPlace(room: Pick<Room, 'entities'>, machine: Entity) {
  const { position, size, yaw } = buttonOn(room, machine, SIZE, 0.17, { id: 'relance', label: '', model: 'button-round', color: '#35c46a', mechanism: {} });
  return { position, size, ...(yaw ? { yaw } : {}) };
}

/** The room where this machine stops after `after` pieces; or why not. */
export function withFault(room: Room, id: string, after = FAULT_AFTER): { readonly room: Room; readonly button: string; readonly count: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (!machine) return 'Machine introuvable.';
  if (faultButton(room, id)) return 'Cette machine a déjà une panne à réparer.';
  const found = sensorAt(room, machine, 'out');
  if (typeof found === 'string' && !room.entities.some(entity => entity.id === found)) return found;
  const sensor = typeof found === 'string' ? found : found.sensor;
  // Its column of lamps says from afar that it is stopped.
  const base = withFitting(typeof found === 'string' ? room : found.room, id, 'beacon', true, machine.fittings?.find(item => item.kind === 'beacon')?.side);
  const count = block(base, 'count', machine.position, `Pièces avant la panne · ${machine.label}`.slice(0, 80), { mechanism: { type: 'count', min: 0, max: after, wrap: false } } as Partial<Entity>);
  const button = buttonOn(base, machine, SIZE, 0.17, { id: `relance-${id}`, label: `Relancer · ${machine.label}`, model: 'button-round', color: '#35c46a', mechanism: { type: 'timed-button', seconds: 0.5 } });
  const wired: Room = { ...base, entities: [...base.entities, count, button], links: [...base.links, { from: sensor, to: count.id, input: 'up' }, { from: button.id, to: count.id, input: 'reset' }] };
  const source = ruleSources(wired).find(item => item.entity === count.id);
  const action = source && ruleActions(wired, source, { yesNo: true }).find(item => item.key === `${id}/in`);
  if (!source || !action) return 'Cette machine ne peut pas être commandée.';
  const made = writeRule(wired, { conditions: [{ source, compare: { mode: 'at-most', value: after - 1 } }], steps: [{ action, mode: 'and' }] });
  return 'refusal' in made ? made.refusal : { room: made.room, button: button.id, count: count.id };
}
