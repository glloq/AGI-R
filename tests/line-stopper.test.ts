import { describe, expect, it } from 'vitest';
import '../src/runtime/families-all';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { withoutEntities } from '../src/content/entity-uses';
import { withStopper } from '../src/content/line-stopper';
import { additionsOf, withoutAddition } from '../src/content/machine-additions';
import { usineRoom } from '../src/content/maps/usine';
import { createPiece } from '../src/content/pieces';
import { productionLines } from '../src/content/production-line';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { astride } from '../src/runtime/on-belt';
import { World } from '../src/runtime/world';

const room = (entities: object[], links: object[] = []): Room => roomSchema.parse({
  schemaVersion: usineRoom().schemaVersion, id: 'essai', title: 'Essai', spawn: [0, 0, 6],
  entities: [{ id: 'sol', label: 'Sol', position: [0, -0.05, 0], size: [20, 0.1, 20], color: '#888888', solid: true }, ...entities], links,
});
const long = { id: 'tapis', label: 'Tapis', position: [0, 0.45, 0], size: [8, 0.1, 0.6], color: '#444444', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } };
const often = { id: 'arrivee', label: 'Arrivée', model: 'part-chute', position: [-3.4, 2, 0], size: [0.7, 1.2, 0.7], color: '#5b8bb0', solid: false, mechanism: { type: 'part-source', shape: 'cone', colors: ['#4cd9ff'], count: 8, every: 0.8, size: 0.24 } };
const step = (world: World, seconds: number) => { for (let k = 0; k < seconds * 60; k++) world.step(0, 0, 1 / 60); return world.parts!.parts; };

describe('a stopper that waits for the call of its machine (USINE-3)', () => {
  const press = (x = 1.6) => ({ id: 'presse', label: 'Presse', model: 'cube-press', position: [x, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, mechanism: { type: 'part-station', seconds: 4 } });
  /** The most pieces between the stopper and the end of the press, the press's own included, over a minute. */
  const most = (laid: Room, seconds = 60) => {
    const world = new World(laid);
    const [gate, machine] = ['verin-presse', 'presse'].map(id => laid.entities.find(entity => entity.id === id)!.position[0]);
    let worst = 0, done = 0, was = false;
    for (let k = 0; k < seconds * 60; k++) {
      world.step(0, 0, 1 / 60);
      worst = Math.max(worst, world.parts!.parts.filter(part => (part.state === 'belt' || part.state === 'station') && part.at[0] > gate! + 0.05 && part.at[0] <= machine! + 0.01).length);
      const works = !!world.active('presse');
      if (was && !works) done++;
      was = works;
    }
    return { worst, done };
  };
  const laid = () => withStopper(room([long, often, press()]), 'presse') as { room: Room; stopper: string };

  it('is laid before its machine in one click, once, and taken off the same way', () => {
    const { room: made, stopper } = laid();
    expect(roomSchema.safeParse(made).success).toBe(true);
    const gate = made.entities.find(entity => entity.id === stopper)!;
    expect(gate.position[0]).toBeLessThan(1.6 - 0.7);
    expect(gate.mechanism).toMatchObject({ type: 'part-station', feeds: 'presse' });
    expect(withStopper(made, 'presse')).toMatch(/déjà/);
    const machine = made.entities.find(entity => entity.id === 'presse')!;
    expect(additionsOf(made, machine).stopper).toBe(stopper);
    expect((withoutAddition(made, machine, 'stopper') as Room).entities.map(entity => entity.id)).not.toContain(stopper);
    expect(withStopper(room([press()]), 'presse')).toMatch(/Aucun tapis/);
  });

  it('lets one piece go at each call, and the line goes on', () => {
    const { worst, done } = most(laid().room);
    expect(worst).toBe(1);
    expect(done).toBeGreaterThan(6);
  });

  it('keeps all of them while its machine is stopped', () => {
    const made = laid().room;
    const off = roomSchema.parse({ ...made, entities: [...made.entities, { id: 'inter', label: 'Inter', position: [5, 1, 5], size: [0.3, 0.3, 0.3], color: '#ffffff', solid: false, mechanism: { type: 'switch', initial: false } }], links: [{ from: 'inter', to: 'presse', input: 'in' }] });
    expect(Math.max(...step(new World(off), 20).filter(part => part.state !== 'waiting').map(part => part.at[0]))).toBeLessThan(0.7);
  });

  it('is read in « Orchestrer », and only spaces the pieces once its machine is deleted', () => {
    const made = laid().room;
    expect(builtinBehaviours(made.entities, id => id).find(item => item.entity === 'verin-presse')).toMatchObject({ kind: 'Vérin stoppeur', follows: ['presse'] });
    expect(productionLines(made)[0]!.sections.flatMap(section => section.steps).map(item => item.title)).toContain('Vérin stoppeur');
    const alone = withoutEntities(made, new Set(['presse']));
    expect(roomSchema.safeParse(alone).success).toBe(true);
    expect(alone.entities.find(entity => entity.id === 'verin-presse')!.mechanism).not.toHaveProperty('feeds');
    const wrong = { ...made, entities: made.entities.map(entity => (entity.id === 'verin-presse' ? { ...entity, mechanism: { ...entity.mechanism, feeds: 'belt' } } : entity)) };
    expect(roomSchema.safeParse(wrong).success).toBe(false);
  });

  it('laid from the catalogue on a belt, it serves the next machine', () => {
    const bare = room([long, press()]);
    const piece = createPiece(bare, 'kit:part-gate', 0, 0);
    const found = astride(bare, piece, { entity: bare.entities.find(entity => entity.id === long.id)!, point: [0, 0.5, 0] }, 0.1)!;
    expect(found.valid).toBe(true);
    expect(found.entity.mechanism).toMatchObject({ feeds: 'presse' });
  });
});
