import { expect, it } from 'vitest';
import { familiesOf } from '../src/runtime/families';
import { visuals } from '../src/rendering/visuals';

/** Lot OPTIM-4 (docs/153): what a level does not use stays out of the game's download. */
it('asks for the drawing of the markings only where a room has one, or a picture on a screen', async () => {
  expect(visuals.usedBy({ entities: [{ id: 'wall' }] })).not.toContain('decals');
  expect(visuals.usedBy({ entities: [{ mechanism: { type: 'decal' } }] })).toContain('decals');
  expect(visuals.usedBy({ terminals: [{ image: 'landscape' }] })).toContain('decals');
  // A marking may carry a clue: a view never leaves one out in silence.
  expect(visuals.loaded('decals')).toBeUndefined();
  expect(() => visuals.get('decals')).toThrow('Mécanisme non chargé : affiches et marquages');
  expect((await visuals.loadOne('decals')).buildDecal).toBeTypeOf('function');
});

it('asks for the AIs only where one may speak', () => {
  expect(familiesOf({ entities: [], reactions: [{ do: [{ do: 'say', text: 'Bonjour' }] }] })).not.toContain('ai');
  for (const room of [
    { reactions: [{ do: [{ do: 'if', then: [{ do: 'zia', say: 'hello' }] }] }] },
    { terminals: [{ dialogues: [{ nodes: [{ type: 'zia', say: 'hint' }] }] }] },
    { floorPlan: { rooms: [{ ziaNetwork: 3 }] } },
    { ziaKeywords: { entries: [] } },
  ]) expect(familiesOf(room)).toContain('ai');
});
