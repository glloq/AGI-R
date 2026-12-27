import { expect, test } from 'vitest';
import { clipStarters } from '../src/content/animation/clip-starters';
import { animationAdvice } from '../src/content/animation/advice';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { UNBOX_CLIP, UNBOX_REACTION } from './fixtures/maps/complexe-valides/80-sortie-de-boite';

// ANIMER-2a (docs/127): an animation a reaction of « Orchestrer » plays is not « never started ».
test('a reaction or a terminal program playing a clip is read as its starter', () => {
  const room = {
    reactions: [
      { id: 'r1', label: 'Ouvre', do: [{ do: 'play', clip: 'a' }, { do: 'stop', clip: 'b' }] },
      { id: 'r2', label: 'Éteinte', enabled: false, do: [{ do: 'if', then: [{ do: 'rewind', clip: 'c' }] }] },
    ],
    terminals: [{ id: 't1', label: 'Console', nodes: [{ type: 'animation', clip: 'd' }] }],
  };
  const starters = clipStarters(room);
  expect(starters.get('a')).toEqual([{ kind: 'reaction', id: 'r1', label: 'Ouvre' }]);
  const zone = { reactions: [{ id: 'z', label: 'Zone', when: [{ on: 'turns-on', entity: 'zone-1' }], do: [{ do: 'play', clip: 'a' }] }] };
  expect(clipStarters(zone).get('a')![0]!.entity).toBe('zone-1');
  expect(starters.has('b')).toBe(false);
  expect(starters.get('c')).toEqual([{ kind: 'reaction', id: 'r2', label: 'Éteinte', off: true }]);
  expect(starters.get('d')).toEqual([{ kind: 'terminal', id: 't1', label: 'Console' }]);
});

test('Complexe › « Sortie de boîte » is started by its reaction: no « elle ne jouera jamais »', () => {
  const room = complexeValidesRoom();
  expect(clipStarters(room).get(UNBOX_CLIP)?.map(starter => starter.id)).toEqual([UNBOX_REACTION]);
  expect(animationAdvice(room).filter(item => item.clip === UNBOX_CLIP && item.kind === 'never-starts')).toEqual([]);
});
