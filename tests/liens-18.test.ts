import { describe, expect, it } from 'vitest';
import { copiedLogic, copiedLogicText, withCopiedLogic } from '../src/content/logic-copy';
import { applyModel, reactionModels } from '../src/content/reaction-models';
import { copyEntities } from '../src/content/room-edit';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { World } from '../src/runtime/world';
import { animatedRoom, light, ticks, toggle } from './animation-helpers';

const door = { id: 'd', label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } };
const base = (more: Record<string, unknown> = {}) => roomSchema.parse({ ...animatedRoom({ entities: [toggle('a'), toggle('b'), toggle('c'), door, light('lamp')], links: [] }), ...more }) as Room;
/** « Copier » these objects of `room`, « Coller » in `into`. */
function pasted(room: Room, chosen: string[], into = room) {
  const { copies, ids } = copyEntities(room.entities.filter(item => chosen.includes(item.id)), new Set(into.entities.map(item => item.id)), 0.25);
  const logic = copiedLogic(room, into, ids);
  return { ids, logic, room: roomSchema.parse(withCopiedLogic({ ...into, entities: [...into.entities, ...copies] }, logic)) as Room };
}
function press(world: World, id: string) {
  const entity = world.room.entities.find(item => item.id === id)!;
  world.player.splice(0, 3, entity.position[0], 0, entity.position[2] + 0.45);
  expect(world.apply({ type: 'interact', entity: id })).toBe(true);
  ticks(world, 3);
}

describe('LIENS-18 : copier des objets avec leur logique', () => {
  it('une énigme entière recopiée se joue à part de son modèle, avec sa propre mémoire', () => {
    const made = applyModel(base(), reactionModels.find(item => item.id === 'in-order')!);
    if ('refusal' in made) throw new Error(made.refusal);
    const copy = pasted(made.room as Room, ['a', 'b', 'c', 'd']);
    expect(copy.logic.skipped).toEqual([]);
    expect(copy.room.reactions).toHaveLength(6);
    expect(copy.room.memories?.map(item => item.label)).toEqual(['Ordre des boutons', 'Ordre des boutons 2']);
    expect(new Set(copy.room.reactions!.map(item => item.group))).toEqual(new Set(['Ordre', 'Ordre 2']));
    const world = new World(copy.room);
    const order = made.reactions.map(item => (item.when[0] as { entity: string }).entity);
    for (const id of order) press(world, copy.ids.get(id)!);
    expect([world.signalValue('d'), world.signalValue(copy.ids.get('d')!)]).toEqual([false, true]);
  });

  it('les fils : entre copies, ou venus d’un objet laissé ; jamais vers un objet laissé', () => {
    const room = base({ links: [{ from: 'a', to: 'd' }, { from: 'b', to: 'lamp' }] });
    const both = pasted(room, ['a', 'd']);
    expect(both.logic.links).toEqual([{ from: both.ids.get('a'), to: both.ids.get('d'), input: 'in' }]);
    const lamp = pasted(room, ['lamp']);
    expect(lamp.logic.links).toEqual([{ from: 'b', to: lamp.ids.get('lamp'), input: 'in' }]);
    expect(pasted(room, ['a']).logic.links).toEqual([]);
    expect(copiedLogicText(both.logic)).toBe(' avec 1 fil.');
  });

  it('une réaction qui concerne aussi un autre objet n’est pas copiée, et c’est dit', () => {
    const room = base({ reactions: [{ id: 'r', label: 'Ouvrir', when: [{ on: 'activated', entity: 'a' }], do: [{ do: 'set', entity: 'd', input: 'in', value: true }] }] });
    const copy = pasted(room, ['a']);
    expect(copy.room.reactions).toHaveLength(1);
    expect(copiedLogicText(copy.logic)).toBe('. Pas copié, car autre chose y sert aussi : « Ouvrir ».');
  });

  it('un compteur du niveau reste commun ; collé dans un autre niveau, il vient avec', () => {
    const count = (id: string, entity: string) => ({ id, label: id, when: [{ on: 'activated', entity }], do: [{ do: 'add-memory', memory: 'points', value: 1 }] });
    const room = base({ memories: [{ id: 'points', label: 'Points', kind: 'counter' }], reactions: [count('r1', 'a'), count('r2', 'b')] });
    const same = pasted(room, ['a']);
    expect(same.room.memories).toHaveLength(1);
    expect(same.logic.reactions[0]!.do[0]).toMatchObject({ memory: 'points' });
    const other = pasted(room, ['a'], base());
    expect(other.room.memories?.map(item => item.id)).toEqual(['points']);
  });
});
