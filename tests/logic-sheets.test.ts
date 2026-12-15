import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { gameLevel } from '../src/content/game-export';
import { trajectory } from '../src/core/benchmark-scenarios';
import { simulateTick } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { reactionsLabRoom } from './fixtures/scenes/reactions-lab';

const ref = { at: 'reaction', id: 'open-hall' };
const sheet = { id: 'sas', label: 'Sas', refs: [ref] };

test('les feuilles ne portent que des références bornées, sans fonction ni doublon', () => {
  const room = reactionsLabRoom();
  for (const sheets of [[sheet, sheet], [{ ...sheet, refs: [ref, ref] }], [{ ...sheet, refs: [{ ...ref, do: [] }] }],
    [{ ...sheet, label: '   ' }], [{ ...sheet, refs: [{ at: 'rule', to: 'a' }] }], [{ ...sheet, refs: Array(257).fill(ref) }],
    Array.from({ length: 33 }, (_, i) => ({ ...sheet, id: 's' + i }))]) {
    expect(roomSchema.safeParse({ ...room, logicSheets: sheets }).success).toBe(false);
  }
  expect(roomSchema.parse(room).logicSheets).toBeUndefined();
});

test('deux feuilles, même réaction, aller-retour du projet et export joueur identique à chaque tick', () => {
  const room = reactionsLabRoom();
  const logicSheets = [sheet, { ...sheet, id: 'bis', label: 'Seconde', refs: [ref, { at: 'rule', to: 'absente', input: 'in' }] }];
  const loaded = roomSchema.parse(JSON.parse(JSON.stringify({ ...room, logicSheets })));
  expect(loaded.logicSheets).toEqual(logicSheets);
  expect(loaded.reactions).toEqual(room.reactions);
  const compiled = gameLevel(loaded).room;
  expect(compiled.logicSheets).toBeUndefined();
  expect(JSON.stringify(compiled)).toEqual(JSON.stringify(gameLevel(room).room));
  const game = new World(roomSchema.parse(compiled));
  const original = new World(loaded);
  const pilot = trajectory(99);
  for (let tick = 0; tick < 120; tick++) {
    const input = { drive: pilot.at(tick), actions: [] };
    simulateTick(game, input);
    simulateTick(original, input);
    expect(game.snapshot()).toEqual(original.snapshot());
  }
});
