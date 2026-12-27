import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity, Room } from '../src/content/room';
import { notesSuccess, rewardsOf, rewardTargets, successMemory, withReward, withSuccessNote } from '../src/content/puzzle-rewards';
import { World } from '../src/runtime/world';

function room(): Room {
  const base = roomSchema.parse(createClosedRoom('r', 'R', { width: 8, depth: 8, height: 3 }));
  const entities = [
    { id: 'code', label: 'Clavier', position: [0, 0.5, -1], size: [0.3, 0.3, 0.1], color: '#333333', solid: false, mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['12'] } },
    { id: 'porte', label: 'Porte', position: [2, 1, -3.5], size: [1, 2, 0.1], color: '#777777', solid: true, mechanism: { type: 'door', travel: [0, 2.1, 0] } },
    { id: 'voyant', label: 'Voyant', position: [1, 1, -1], size: [0.1, 0.1, 0.1], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } },
    { id: 'dalle', label: 'Dalle', position: [-2, 0.5, 2], size: [1, 0.1, 1], color: '#777777', solid: true, trap: { kind: 'appear', on: 'levier' } },
    { id: 'levier', label: 'Levier', position: [-1, 1, -3.5], size: [0.2, 0.3, 0.1], color: '#333333', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'nacelle', label: 'Nacelle', position: [2, 0.5, 2], size: [1, 0.1, 1], color: '#777777', solid: true, route: { points: [[2, 1.5, 2]] } },
  ] as unknown as Entity[];
  return roomSchema.parse({ ...base, entities: [...base.entities, ...entities] });
}

describe('récompense d’une énigme (lot E-8, réponse 217)', () => {
  it('liste les portes, puis les lumières, puis les plateformes, en mots', () => {
    expect(rewardTargets(room(), 'code').map(target => target.words)).toEqual([
      'Ouvrir « Porte »', 'Allumer « Voyant »', 'Faire apparaître « Dalle »', 'Mettre en marche « Nacelle »',
    ]);
  });

  it('un seul choix à la fois : un fil pour une porte, le signal d’une dalle ou d’une nacelle', () => {
    let level = withReward(room(), 'code', 'porte');
    expect(level.links).toContainEqual({ from: 'code', to: 'porte', input: 'in' });
    expect(rewardsOf(level, 'code')).toEqual(['porte']);
    level = withReward(level, 'code', 'dalle');
    expect(level.links.some(link => link.from === 'code')).toBe(false);
    expect(level.entities.find(entity => entity.id === 'dalle')!.trap?.on).toBe('code');
    level = withReward(level, 'code', 'nacelle');
    // No longer the reward, the tile stays fixed (a trap on a signal needs one).
    expect(level.entities.find(entity => entity.id === 'dalle')!.trap).toBeUndefined();
    expect(level.entities.find(entity => entity.id === 'nacelle')!.route).toMatchObject({ mode: 'signal', on: 'code' });
    expect(rewardsOf(level, 'code')).toEqual(['nacelle']);
    level = withReward(level, 'code', undefined);
    expect(rewardsOf(level, 'code')).toEqual([]);
    expect(level.entities.find(entity => entity.id === 'nacelle')!.route).toMatchObject({ mode: 'cycle' });
    expect(roomSchema.safeParse(level).success).toBe(true);
  });

  it('met en marche une machine de production, avec ce qui la commandait déjà (TABLES-2)', () => {
    const base = room();
    const press = { id: 'presse', label: 'Presse', position: [0, 1.15, 2], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, model: 'cube-press', mechanism: { type: 'part-station', seconds: 2 } } as unknown as Entity;
    const wired = roomSchema.parse({ ...base, entities: [...base.entities, press], links: [{ from: 'levier', to: 'presse', input: 'in' }] });
    expect(rewardTargets(wired, 'code').map(target => target.words)[2]).toBe('Mettre en marche « Presse »');
    const started = withReward(withReward(wired, 'code', 'porte'), 'code', 'presse');
    expect(rewardsOf(started, 'code')).toEqual(['presse']);
    // The lever and the puzzle go through one gate « ET », taken off with the puzzle.
    const gate = started.entities.find(entity => entity.mechanism?.type === 'and')!.id;
    expect(started.links.filter(link => link.to === gate).map(link => link.from).sort()).toEqual(['code', 'levier']);
    expect(roomSchema.safeParse(started).success).toBe(true);
    const back = withReward(started, 'code', 'voyant');
    expect(rewardsOf(back, 'code')).toEqual(['voyant']);
    expect(back.links).toContainEqual(expect.objectContaining({ from: 'levier', to: 'presse', input: 'in' }));
    expect(back.entities.some(entity => entity.id === gate)).toBe(false);
  });

  it('garde ce que d’autres objets commandent', () => {
    const level = withReward({ ...room(), links: [{ from: 'voyant', to: 'porte', input: 'in' }] }, 'code', 'voyant');
    expect(level.links).toContainEqual({ from: 'voyant', to: 'porte', input: 'in' });
  });

  it('joué : le code juste ouvre la porte et note l’état « Réussi » dans la Logique', () => {
    const level = roomSchema.parse(withSuccessNote(withReward(room(), 'code', 'porte'), 'code', true));
    expect(notesSuccess(level, 'code')).toBe(true);
    expect(level.memories?.find(memory => memory.id === successMemory('code'))?.label).toBe('Réussi : Clavier');
    const world = new World(level);
    world.placeRobot(0, -0.5, 0);
    expect(world.submitAnswer('code', '12')).toBe('accepted');
    for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
    expect(world.active('porte')).toBe(true);
    const reactions = (world as unknown as { reactions?: { memory(id: string): unknown } }).reactions;
    expect(reactions?.memory(successMemory('code'))).toBe(true);
    // Unticked: the state and its reaction go.
    const plain = withSuccessNote(level, 'code', false);
    expect(notesSuccess(plain, 'code')).toBe(false);
    expect(plain.memories?.some(memory => memory.id === successMemory('code'))).toBe(false);
  });
});
