import { it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { World } from '../src/runtime/world';
import { applyControls, equivalenceRooms, roomState, type Assignment, type Reference } from './signal-equivalence';

/** Recorded once with the angle engine (v15), before SN-1. */
it('génère la référence', async () => {
  const references: Reference[] = [];
  for (const { key, room } of await equivalenceRooms()) {
    const type = (id: string) => room.entities.find(item => item.id === id)?.mechanism?.type;
    const controls = room.entities.filter(item => item.mechanism?.type === 'lever' || item.mechanism?.type === 'crank');
    if (!controls.length && !room.entities.some(item => ['angle-window', 'threshold'].includes(item.mechanism?.type ?? ''))) continue;
    const skip = room.entities.filter(item => ['lever', 'crank', 'gear', 'angle-sum', 'angle-select'].includes(item.mechanism?.type ?? '')).map(item => item.id);
    const count = (id: string) => { const m = room.entities.find(item => item.id === id)!.mechanism!; return m.type === 'lever' ? m.detents.length : m.type === 'crank' ? m.stops : 0; };
    /** Controls and select switches upstream of an entity. */
    const upstream = (id: string, seen = new Set<string>()): { controls: Set<string>; switches: Set<string> } => {
      const result = { controls: new Set<string>(), switches: new Set<string>() };
      for (const link of room.links.filter(item => item.to === id)) {
        if (seen.has(link.from)) continue;
        seen.add(link.from);
        const t = type(link.from);
        if (t === 'lever' || t === 'crank') result.controls.add(link.from);
        else if (link.input === 'select') result.switches.add(link.from);
        else if (t === 'gear' || t === 'angle-sum' || t === 'angle-select') {
          const deeper = upstream(link.from, seen);
          deeper.controls.forEach(c => result.controls.add(c));
          deeper.switches.forEach(c => result.switches.add(c));
        }
      }
      return result;
    };
    const sets = new Map<string, Assignment>([['{}', {}]]);
    const add = (set: Assignment) => sets.set(JSON.stringify(Object.entries(set).sort()), set);
    for (const control of controls) for (let i = 0; i < count(control.id); i++) add({ [control.id]: i });
    for (const node of room.entities.filter(item => item.mechanism?.type === 'angle-sum' || item.mechanism?.type === 'angle-select')) {
      const up = upstream(node.id);
      let product: Assignment[] = [{}];
      for (const c of up.controls) product = product.flatMap(set => Array.from({ length: count(c) }, (_, i) => ({ ...set, [c]: i })));
      for (const s of up.switches) product = product.flatMap(set => [{ ...set, [s]: false }, { ...set, [s]: true }]);
      product.forEach(add);
    }
    const cases = [...sets.values()].map(set => {
      const world = new World(room);
      applyControls(world, set, (entity, index) => entity.mechanism?.type === 'lever' ? entity.mechanism.detents[index]! : entity.mechanism?.type === 'crank' ? index * 2 * Math.PI / entity.mechanism.stops : 0);
      return { set, state: roomState(world, new Set(skip)) };
    });
    references.push({ key, skip, cases });
  }
  writeFileSync('tests/fixtures/signal-equivalence-v15.json', JSON.stringify(references));
  console.log(references.length, references.reduce((n, r) => n + r.cases.length, 0));
}, 300_000);
