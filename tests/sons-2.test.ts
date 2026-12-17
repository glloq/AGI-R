import { expect, test } from 'vitest';
import { knockable, objectImpact } from '../src/content/material-sounds';
import { withObjectImpact } from '../src/apps/sound-editor/material-sounds-pane';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';

test('SONS-2 : le choc propre d’un objet passe avant sa matière ; « Silence » le fait taire ; retiré, la matière revient', () => {
  const crate = { id: 'caisse', label: 'Caisse', position: [0, 0.3, 0], size: [0.6, 0.6, 0.6], color: '#888888', solid: true, soundCues: { click: 'success' } } as Entity;
  const room = { ...createClosedRoom('c', 'Chocs', { width: 4, depth: 4, height: 2.5 }), entities: [crate] };
  expect(objectImpact(crate)).toBeUndefined();
  const own = withObjectImpact(room, 'caisse', 'son-bonk' as never);
  expect(objectImpact(own.entities[0])).toBe('son-bonk');
  expect(own.entities[0]!.soundCues).toEqual({ click: 'success', thud: 'son-bonk' });
  expect(objectImpact(withObjectImpact(room, 'caisse', 'silent').entities[0])).toBe('silent');
  const back = withObjectImpact(own, 'caisse', undefined).entities[0]!;
  expect(back.soundCues).toEqual({ click: 'success' });
  expect(knockable(crate)).toBe(true);
  expect(knockable({ ...crate, structure: 'wall' } as Entity)).toBe(false);
  expect(knockable({ ...crate, solid: false })).toBe(false);
});
