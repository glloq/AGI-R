import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createPiece } from '../src/content/pieces';
import { leadOfBelt, withBeltLead } from '../src/content/belt-lead';
import { extendBelt } from '../src/content/belt-chain';
import { withConveyorLine, withLineCommand, type ConveyorLine } from '../src/content/conveyor-line';
import { linkTargets } from '../src/content/state-links';
import { objectActions } from '../src/content/reaction-words';
import { copyEntities } from '../src/content/room-edit';
import { gameLevel } from '../src/content/game-export';
import type { Entity, Room } from '../src/content/room';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

const LINE: ConveyorLine = { id: 'l', points: [[-3, 0.4, 0], [0, 0.4, 0], [0, 0.4, 3], [-3, 0.4, 3]], speed: 0.6 };
// R-01 starts away from the line, next to the switch.
const shell = () => roomSchema.parse({ ...createClosedRoom('p', 'P', { width: 12, depth: 12, height: 3 }), spawn: [3, 0, -3.4] });
const laid = (room: Room, line: ConveyorLine) => {
  const made = withConveyorLine(room, line);
  if ('reason' in made) throw new Error(made.reason);
  return roomSchema.parse(made.room);
};
const lever = (id: string, x: number) => ({ ...createPiece({ entities: [] }, 'switch', x, -4), id }) as Entity;
const belt = (room: Room, id: string) => {
  const mechanism = room.entities.find(item => item.id === id)?.mechanism;
  if (mechanism?.type !== 'conveyor') throw new Error(id);
  return mechanism;
};
const run = (world: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) world.step(0, 0, 1 / 30); };
const speeds = (world: World, ids = ['l-1', 'l-2', 'l-3']) => ids.map(id => Number(world.beltSpeed(id).toFixed(3)));

describe('un seul ordre pour tout un tapis (TAPIS-4)', () => {
  it('le premier tronçon commande la ligne, les autres le suivent', () => {
    const room = laid(shell(), LINE);
    expect(['l-1', 'l-2', 'l-3'].map(id => belt(room, id).lead)).toEqual([undefined, 'l-1', 'l-1']);
    // Orchestrer offers the line once.
    expect(linkTargets(room).filter(item => item.input === 'in' && item.entity.startsWith('l-')).map(item => item.entity)).toEqual(['l-1']);
    expect(objectActions(room, room.entities.find(item => item.id === 'l-2')!)).toEqual([]);
  });

  it('un fil sur le premier met en marche et arrête tout, chacun dans son sens', () => {
    const base = laid(shell(), LINE);
    const room = roomSchema.parse({ ...base, entities: [...base.entities, lever('levier', 3)], links: [{ from: 'levier', to: 'l-1', input: 'in' }] });
    const world = new World(room);
    run(world, 1);
    expect(speeds(world)).toEqual([0, 0, 0]);
    use(world, 'levier');
    run(world, 1);
    // The third one runs back towards −x.
    expect(speeds(world)).toEqual([0.6, 0.6, -0.6]);
  });

  it('sens inverse et vitesse d’une réaction valent pour toute la ligne', () => {
    const base = laid(shell(), LINE);
    const reaction = { id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [{ do: 'set-number', entity: 'l-1', input: 'speed', value: 1.2 }, { do: 'set', entity: 'l-1', input: 'reverse', value: true }], rerun: 'ignore' };
    const world = new World(roomSchema.parse({ ...base, reactions: [reaction] }));
    run(world, 2);
    expect(speeds(world)).toEqual([-1.2, -1.2, 1.2]);
  });

  it('« Démarre à l’approche » du premier : R-01 près de n’importe quel tronçon', () => {
    const base = laid(shell(), LINE);
    const near = { ...base, entities: base.entities.map(item => (item.id === 'l-1' ? { ...item, mechanism: { ...belt(base, 'l-1'), approach: 1 } } : item)) };
    const at = (x: number, z: number) => {
      const world = new World(roomSchema.parse(near));
      world.placeRobot(x, z, 0);
      run(world, 1);
      return speeds(world);
    };
    // Next to the last piece, far from the first; then far from all.
    expect(at(-3, 4)).toEqual([0.6, 0.6, -0.6]);
    expect(at(4.5, -4)).toEqual([0, 0, 0]);
  });

  it('un tronçon commandé à part garde sa commande', () => {
    const base = laid(shell(), LINE);
    const room = roomSchema.parse({ ...base, entities: [...base.entities, lever('levier', 3)], links: [{ from: 'levier', to: 'l-2', input: 'in' }] });
    expect(leadOfBelt(room, room.entities.find(item => item.id === 'l-2')!)).toBeUndefined();
    expect(leadOfBelt(room, room.entities.find(item => item.id === 'l-3')!)?.id).toBe('l-1');
    const world = new World(room);
    run(world, 1);
    expect(speeds(world)).toEqual([0.6, 0, -0.6]);
  });

  it('« Chaque tronçon » puis « Toute la ligne » ; le réglage tient quand la ligne est refaite', () => {
    const base = laid(shell(), LINE);
    const apart = withLineCommand(base, base.conveyorLines![0]!, false);
    expect(['l-2', 'l-3'].map(id => belt(apart, id).lead)).toEqual([undefined, undefined]);
    const again = laid(apart, { ...apart.conveyorLines![0]!, speed: 1 });
    expect(belt(again, 'l-2').lead).toBeUndefined();
    const together = withLineCommand(again, again.conveyorLines![0]!, true);
    expect(['l-2', 'l-3'].map(id => belt(together, id).lead)).toEqual(['l-1', 'l-1']);
    expect(together.conveyorLines![0]).not.toHaveProperty('apart');
  });

  it('une ligne d’avant, dont un tronçon était arrêté exprès, le reste une fois refaite', () => {
    const base = withBeltLead(laid(shell(), LINE), ['l-1', 'l-2', 'l-3'], false);
    const old = { ...base, entities: base.entities.map(item => (item.id === 'l-2' ? { ...item, mechanism: { ...belt(base, 'l-2'), on: false } } : item)) } as Room;
    const redrawn = laid(old, { ...LINE, width: 0.8 });
    expect(belt(redrawn, 'l-2')).toMatchObject({ on: false });
    expect(belt(redrawn, 'l-2').lead).toBeUndefined();
    expect(belt(redrawn, 'l-3').lead).toBe('l-1');
  });

  it('un tapis au sol prolongé suit son premier tronçon ; une copie suit sa copie', () => {
    const first = { ...createPiece({ entities: [] }, 'floor-belt', -2, 1), id: 'tapis-0' };
    const second = extendBelt({ entities: [first] }, first, 'east', 1)!;
    const third = extendBelt({ entities: [first, second] }, second, 'north', 1.5)!;
    expect([second, third].map(item => (item.mechanism as { lead?: string }).lead)).toEqual(['tapis-0', 'tapis-0']);
    const { copies, ids } = copyEntities([first, second], new Set(['tapis-0', second.id]), 1);
    expect((copies[1]!.mechanism as { lead?: string }).lead).toBe(ids.get('tapis-0'));
    expect((copyEntities([second], new Set(['tapis-0', second.id]), 1).copies[0]!.mechanism as { lead?: string }).lead).toBeUndefined();
  });

  it('le jeu exporté garde la commande de la ligne', () => {
    const room = gameLevel(laid(shell(), LINE)).room;
    expect(belt(roomSchema.parse(room), 'l-3').lead).toBe('l-1');
  });

  it('le premier tronçon dit qu’une chose est quelque part sur la ligne', () => {
    const base = laid(shell(), LINE);
    const crate = { ...createPiece({ entities: [] }, 'push-block', 0, 2), id: 'caisse', size: [0.3, 0.3, 0.3], position: [0, 0.554, 1.5] } as Entity;
    const lamp = { ...createPiece({ entities: [] }, 'lamp', 4, 4), id: 'temoin' };
    const world = new World(roomSchema.parse({ ...base, entities: [...base.entities, crate, lamp], links: [{ from: 'l-1', to: 'temoin', input: 'in' }] }));
    run(world, 0.3);
    expect(world.inputValue('temoin', 'in')).toBe(true);
  });
});
