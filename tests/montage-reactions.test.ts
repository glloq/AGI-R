import { World } from '../src/runtime/world';
import { expect, test } from 'vitest';
import { localReactions } from '../src/apps/automation-editor/montage-reactions';
import { duplicateMontage } from '../src/content/wiring-copy';
import { roomSchema } from '../src/content/room-migrations';
import { reactionEntities, REACTION_LIMITS } from '../src/content/reactions';
import { animatedRoom, light, ticks, toggle } from './animation-helpers';

const source = { id: 'flash', label: 'Flash', when: [{ on: 'activated', entity: 'a' }],
  do: [{ do: 'repeat', times: 2, steps: [{ do: 'set', entity: 'lamp', input: 'in', value: true }, { do: 'wait', seconds: 1 }] }] };
const candidate = (reactions: unknown[], ids = ['a', 'lamp']) => {
  const room = roomSchema.parse({ ...animatedRoom({ entities: [toggle('a'), light('lamp')] }), reactions });
  const result = duplicateMontage(room, ids);
  if ('refusal' in result) throw new Error(result.refusal);
  return result;
};

test('copie locale explicite · déclencheur et répétition suivent les copies, source et verrou intacts', () => {
  const original = candidate([source, { ...source, id: 'locked', label: 'Verrou', lock: 'all' }]);
  const result = localReactions(original);
  expect(result.included).toEqual(['Flash']);
  expect(result.skipped).toEqual(['Verrou']);
  const parsed = roomSchema.parse(result.room);
  expect(parsed.reactions).toHaveLength(3);
  expect(reactionEntities(parsed.reactions![2]!)).toEqual(new Set(original.ids.values()));
  expect(original.room.reactions).toHaveLength(2);
  expect(reactionEntities(original.room.reactions![0]!)).toEqual(new Set(['a', 'lamp']));
});

test('pas de copie partielle sur cible externe ni au plafond de réactions', () => {
  expect(localReactions(candidate([source], ['a'])).skipped).toEqual(['Flash']);
  const full = candidate([source]);
  full.room.reactions = Array.from({ length: REACTION_LIMITS.reactions }, (_, index) => ({ ...full.room.reactions![0]!, id: 'flash-' + index }));
  expect(localReactions(full).refusal).toContain('au plus');
});

test('dans World chaque interrupteur commande uniquement sa propre lampe', () => {
  const result = candidate([source]);
  const room = roomSchema.parse(localReactions(result).room);
  for (const original of [true, false]) {
    const world = new World(room);
    const id = original ? 'a' : result.ids.get('a')!;
    const object = room.entities.find(entity => entity.id === id)!;
    world.player.splice(0, 3, object.position[0], 0, object.position[2] + 0.45);
    world.apply({ type: 'interact', entity: id });
    ticks(world, 35);
    expect([world.signalValue('lamp'), world.signalValue(result.ids.get('lamp')!)]).toEqual([original, !original]);
  }
});
