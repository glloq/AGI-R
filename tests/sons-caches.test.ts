import { expect, test } from 'vitest';
import { isSoundSource, soundKindOf } from '../src/apps/sound-editor/source-kind';
import { scriptedSounds, withScriptedCue } from '../src/apps/sound-editor/scripted-sounds';
import { soundBudget } from '../src/apps/sound-editor/sound-budget';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { loopKindOf, playsLoop } from '../src/content/sound-loops';
import { roomSchema } from '../src/content/room-migrations';

test('SONS-CACHES : chaque objet qui fait du bruit en jeu est une source de l’atelier Sons', () => {
  const room = complexeValidesRoom();
  // The game's loops (session.ts reads playsLoop): none may be missing from Sons.
  const looping = room.entities.filter(playsLoop);
  expect(looping.length).toBeGreaterThan(0);
  for (const entity of looping) expect(isSoundSource(entity), entity.id).toBe(true);
  // The conveyors of Industrie and the rising belt of the stair cage, hidden before.
  const conveyors = room.entities.filter(entity => entity.mechanism?.type === 'conveyor');
  expect(conveyors.map(entity => entity.id)).toEqual(expect.arrayContaining(['convoyeur-standard', 'convoyeur-petit', 'plan-stairs-cage-volee-1']));
  for (const conveyor of conveyors) {
    expect(soundKindOf(room, conveyor)).toBe('continuous');
    if (!conveyor.soundEvents?.run) expect(loopKindOf(conveyor)).toBe('tapis');
  }
  // Their rub counts in the budget's continuous sounds.
  const continuous = soundBudget(room).lines.find(line => line.id === 'continuous')!;
  expect(continuous.value).toBe(looping.filter(entity => entity.soundGain !== 0).length);
  // The two other flights of the stairwell's belt are set silent: one motor for the three.
  expect(room.entities.filter(entity => entity.id.startsWith('plan-stairs-cage-volee-')).map(entity => entity.soundGain)).toEqual([0, 0.17, 0]);
});

test('SONS-CACHES : un mécanisme sans son de manœuvre mais avec un bruit de fond est listé, un décor muet non', () => {
  const room = complexeValidesRoom();
  const decor = room.entities.find(entity => !entity.mechanism && !entity.soundLoop)!;
  expect(isSoundSource(decor)).toBe(false);
  expect(isSoundSource({ ...decor, soundLoop: { kind: 'machine' } })).toBe(true);
  expect(isSoundSource({ ...decor, mechanism: { type: 'animation' } as never, soundEvents: { start: 'son-x' } })).toBe(true);
});

test('SONS-CACHES : les sons écrits dans les animations et les réactions sont listés et réglables', () => {
  const room = complexeValidesRoom();
  const found = scriptedSounds(room);
  expect(found.some(sound => sound.atelier === 'Animer')).toBe(true);
  expect(found.some(sound => sound.atelier === 'Orchestrer')).toBe(true);
  const first = found[0]!;
  const other = first.cue === 'hop' ? 'click' : 'hop';
  const changed = roomSchema.parse(withScriptedCue(room, first, other));
  const again = scriptedSounds(changed);
  expect(again).toHaveLength(found.length);
  expect(again[0]!.cue).toBe(other);
  expect(again.slice(1)).toEqual(found.slice(1));
  // A gesture key's sound is found too.
  const gestured = { ...room, animations: { ...room.animations!, gestures: [{ id: 'g', label: 'Salut', keys: [{ t: 0, sound: 'click' as const }, { t: 0.5 }] }] } };
  expect(scriptedSounds(gestured as never).find(sound => sound.atelier === 'Geste de R-01')).toMatchObject({ owner: 'Salut', cue: 'click', field: 'sound' });
});
