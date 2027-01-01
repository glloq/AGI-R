import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { reactionWarnings } from '../src/content/reaction-words';
import { PROGRAMME } from './fixtures/maps/complexe-valides-accueil/99-programme';
import { World } from '../src/runtime/world';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { at, directAccueil, settle } from './complexe-kit';

const lit = (world: World) => PROGRAMME.lamps.filter(id => world.signalValue(id) === true).length;
/** R-01 drives onto the pedal, coming from beside it. */
const press = (world: World) => { at(world, 2, 2.6); settle(world, 0.3); at(world, 1.1, 2.6); };

test('Complexe ORCH-M : tirage + levier, voyants par cas, bloc qui clignote jusqu’au compte', () => {
  const room = roomSchema.parse(complexeAccueilRoom());
  const ids = new Set(room.reactions!.filter(item => item.group === 'Programme').map(item => item.id));
  expect(ids.size).toBe(4);
  expect(reactionWarnings(room).filter(item => item.reaction && ids.has(item.reaction))).toEqual([]);
  const world = new World(directAccueil());
  settle(world, 1);
  expect(lit(world)).toBe(0);
  press(world); settle(world, 5);
  const draw = Number(world.signalValue(PROGRAMME.draw)), total = Number(world.signalValue(PROGRAMME.total));
  expect(total).toBe(draw + Number(world.signalValue('act-levier')));
  expect(lit(world)).toBe(total >= 4 ? 2 : total === 3 ? 1 : 0);
  // VALEURS-1: the sign reads the numbers just drawn.
  const sign = room.entities.find(item => item.id === PROGRAMME.sign)!.mechanism as { text: string };
  expect(world.words(sign.text)).toBe(`TIRAGE : ${draw}\nTOTAL : ${total}`);
  // The lever at its highest: both lamps whatever is drawn, after the block has counted its four flashes.
  expect(world.force('act-levier', 3)).toBe(true);
  settle(world, 0.2);
  press(world);
  // BLOCS-1: while the number is drawn, the same block lights one lamp, then the other.
  const seen = new Set<string>();
  for (let part = 0; part < 12; part++) { settle(world, 0.1); if (lit(world) === 1) seen.add(PROGRAMME.lamps.find(id => world.signalValue(id) === true)!); }
  expect([...seen]).toEqual([...PROGRAMME.lamps]);
  settle(world, 5);
  expect(lit(world)).toBe(2);
  expect(world.signalValue(PROGRAMME.blinks)).toBe(4);
  // The combination: both controls set while R-01 is folded.
  expect(world.reactions!.snapshot().done).not.toContain('programme-secret');
  world.force('act-selecteur', 2);
  settle(world, 1);
  expect(world.reactions!.snapshot().done).not.toContain('programme-secret');
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  settle(world, 1);
  expect(world.reactions!.snapshot().done).toContain('programme-secret');
});
