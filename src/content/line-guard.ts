import type { Entity, Room } from './room';
import { ruleActions, ruleSources, writeRule } from './wiring-rules';

/**
 * « + Tapis de sécurité » (lot USINE-3, docs/172): a mat in front of a machine, that stops while R-01
 * stands on it and starts again by itself. The mat is a zone with a look; its inverse commands
 * « marche » of the machine, with what commanded it already, all read in « Orchestrer ». Pure.
 */

/** How far it goes in front of the machine, how much wider it is, and how high it sees (m). */
const DEPTH = 1;
const WIDER = 0.2;
const HIGH = 0.4;
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** The room where R-01 on a mat in front of this machine stops it; or why not. */
export function withGuard(room: Room, id: string): { readonly room: Room; readonly mat: string } | string {
  const machine = room.entities.find(entity => entity.id === id);
  if (!machine) return 'Machine introuvable.';
  if (room.entities.some(entity => entity.parent === id && entity.model === 'safety-mat')) return 'Cette machine a déjà un tapis de sécurité.';
  const used = new Set(room.entities.map(entity => entity.id));
  let mat = `securite-${id}`.slice(0, 60);
  for (let k = 2, name = mat; used.has(mat); k++) mat = `${name}-${k}`;
  // Its front is +z as modelled, turned with it.
  const turn = (machine.yaw ?? 0) % 4;
  const across = turn % 2;
  const [x, z] = ([[0, 1], [1, 0], [0, -1], [-1, 0]] as const)[turn]!;
  const out = machine.size[across ? 0 : 2] / 2 + DEPTH / 2;
  const width = round(machine.size[across ? 2 : 0] + WIDER);
  const entity = {
    id: mat, label: `Tapis de sécurité · ${machine.label}`.slice(0, 80), model: 'safety-mat', color: '#f2c230', solid: false, castShadow: false, parent: id,
    position: [round(machine.position[0] + x * out), round(machine.position[1] - machine.size[1] / 2 + HIGH / 2), round(machine.position[2] + z * out)],
    size: across ? [DEPTH, HIGH, width] : [width, HIGH, DEPTH], ...(turn ? { yaw: turn } : {}), mechanism: { type: 'zone' },
  } as unknown as Entity;
  const laid: Room = { ...room, entities: [...room.entities, entity] };
  const source = ruleSources(laid).find(item => item.entity === mat);
  const action = source && ruleActions(laid, source).find(item => item.key === `${id}/in`);
  if (!source || !action) return 'Cette machine ne peut pas être commandée.';
  const made = writeRule(laid, { conditions: [{ source, negate: true }], steps: [{ action, mode: 'and' }] });
  return 'refusal' in made ? made.refusal : { room: made.room, mat };
}
