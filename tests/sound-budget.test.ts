import { expect, test } from 'vitest';
import { SoundPlayer } from '../src/audio/sound-player';
import { soundBudget, soundLayers, SOUND_LIMITS, type SoundMeasure } from '../src/apps/sound-editor/sound-budget';
import { ambienceReaction } from '../src/apps/sound-editor/source-kind';
import { CUE_ASSETS } from '../src/audio/cue-assets';
import { complexeRoom } from '../src/content/maps/complexe';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { designBudget } from '../src/content/resources/budgets';
import type { Entity, Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const measure = (room: Room, id: SoundMeasure) => soundBudget(room).lines.find(line => line.id === id)!;

test('Sons : le budget de Complexe compte ses sons continus, ses voix au pire, ses sons personnalisés et ses haut-parleurs', () => {
  const room = complexeValidesRoom();
  const budget = soundBudget(room);
  expect(budget.profile).toBe('low-spec');
  expect(budget.lines.map(line => line.id)).toEqual(['continuous', 'voices', 'recipes', 'size', 'speakers', 'music', 'replaced']);
  // The ventilation upstairs, the stairwell belt's run phase (audio v2, A5) and the two conveyors
  // of the hall and the first piece of the hall's line, which rub while they run (SONS-CACHES; the
  // two other flights and the line's other pieces are set silent).
  expect(measure(room, 'continuous')).toMatchObject({ value: 5, text: '5 / 4', percent: 125 });
  // The hum (chime, 2 layers) held, plus the richest triggered sound of the level.
  const voices = measure(room, 'voices');
  expect(voices.text).toBe(`${voices.value} / ${SOUND_LIMITS.voices['low-spec']}`);
  expect(voices.value).toBeGreaterThan(CUE_ASSETS.chime.length);
  // One voice more per loop of a belt (SONS-CACHES).
  expect(voices.value).toBeLessThanOrEqual(CUE_ASSETS.chime.length + 6 + measure(room, 'continuous').value);
  // The crate's push, the belt's three phases and the red button's composed click (audio v2).
  expect(measure(room, 'recipes')).toMatchObject({ value: 5, text: `5 / ${designBudget('export.audio-recipes', 'low-spec')}` });
  expect(measure(room, 'size').text).toMatch(/^1,\d+ \/ 6 Kio$/);
  // What the exported game keeps of it (SO-U12): less, without the types of the points of the Plan sonore.
  const kept = /Le jeu exporté en garde (\d,\d+) Kio/.exec(measure(room, 'size').detail);
  expect(kept).not.toBeNull();
  expect(Number(kept![1]!.replace(',', '.'))).toBeLessThan(measure(room, 'size').value);
  expect(measure(room, 'speakers')).toMatchObject({ value: 6, text: '6 / 8', state: 'watch' });
  // Objects whose sound was replaced: counted, never limited (the red button's click; one more once a door takes a variant).
  expect(measure(room, 'replaced')).toMatchObject({ value: 1, text: '1', percent: null });
  const door = room.entities.find(entity => entity.id === 'plan-door-porte-rouge')!;
  const replaced = { ...room, entities: room.entities.map(entity => entity === door ? { ...door, soundCues: { 'door-open': 'son-carton' as const } } : entity) };
  expect(measure(replaced, 'replaced')).toMatchObject({ value: 2, text: '2', percent: null });
  expect(measure(replaced, 'replaced').detail).toContain(door.label);
  // The line shows the most loaded measure: five loops for the four of « PC modeste » (SONS-CACHES):
  // the game plays the four loudest where R-01 is (greg: Complexe may go over to test).
  expect(budget.limiting?.id).toBe('continuous');
  expect(budget.percent).toBe(125);
  expect(budget.state).toBe('over');
  expect(budget.lines.filter(line => line.advice).map(line => line.id)).toEqual(['continuous', 'speakers', 'music']);
});

test('Sons : trop de sons continus pour le profil : la mesure passe au-dessus de sa limite et nomme les sources', () => {
  const room = complexeValidesRoom();
  const hum = room.entities.find(entity => entity.id === 'zia-ventilation')!;
  const more: Entity[] = [1, 2, 3, 4].map(n => ({ ...hum, id: `boucle-${n}`, label: `Boucle ${n}`, position: [hum.position[0] - n, hum.position[1], hum.position[2]] }));
  const loaded = roomSchema.parse({ ...room, entities: [...room.entities, ...more],
    reactions: [...room.reactions ?? [], ...more.map(entity => ambienceReaction(`ambiance-${entity.id}`, entity, { on: 'level-starts' }, 10))] });
  const continuous = measure(loaded, 'continuous');
  expect(continuous).toMatchObject({ value: 9, text: '9 / 4', percent: 225, state: 'over' });
  expect(continuous.advice).toContain('Ventilation de l’étage');
  expect(continuous.advice).toContain('(9)');
  const budget = soundBudget(loaded);
  expect(budget.limiting?.id).toBe('continuous');
  expect(budget.state).toBe('over');
  // Five held sounds of two layers each and their background noise (one voice, A1), plus the richest triggered one.
  expect(measure(loaded, 'voices').value).toBe(measure(room, 'voices').value + 4 * (CUE_ASSETS.chime.length + 1));
  expect(measure(loaded, 'speakers')).toMatchObject({ value: 10, state: 'over' });

  // « PC ancien » : the same level weighs more against smaller limits; « libre » limits nothing.
  const old = roomSchema.parse({ ...room, settings: { ...room.settings, resources: { target: 'ultra-low' } } });
  expect(measure(old, 'continuous')).toMatchObject({ text: '5 / 2', percent: 250 });
  expect(measure(old, 'speakers')).toMatchObject({ text: '6 / 4', state: 'over' });
  expect(measure(old, 'speakers').advice).toBeTruthy();
  const free = soundBudget(roomSchema.parse({ ...room, settings: { ...room.settings, resources: { target: 'free' } } }));
  expect(free.state).toBe('free');
  expect(free.percent).toBeNull();
  expect(free.lines.every(line => line.percent === null && line.state === 'free' && !line.advice)).toBe(true);
  expect(free.lines.find(line => line.id === 'continuous')!.text).toBe('5');
});

test('Sons : les couches d’un son viennent de sa recette du niveau, sinon du son d’origine ; une variante inconnue ne compte pas', () => {
  const room = complexeRoom();
  expect(soundLayers({ settings: undefined }, 'chime')).toBe(CUE_ASSETS.chime.length);
  const [variant] = Object.keys(room.settings?.soundLibrary ?? {}) as `son-${string}`[];
  expect(variant).toBeDefined();
  const recipe = room.settings!.soundLibrary![variant!]!;
  expect(soundLayers(room, variant!)).toBe((recipe.recipe.layers ?? CUE_ASSETS[recipe.base]).length);
  expect(soundLayers(room, 'son-inconnu')).toBe(0);
});

test('A1 : un objet avec un bruit de fond compte dans les sons continus, même sans haut-parleur', () => {
  const room = complexeRoom();
  const crate = room.entities.find(entity => entity.mechanism?.type === 'push-block')!;
  const loaded = roomSchema.parse({ ...room, entities: room.entities.map(entity => entity === crate ? { ...entity, soundLoop: { kind: 'machine' } } : entity) });
  expect(measure(loaded, 'continuous').value).toBe(measure(room, 'continuous').value + 1);
  expect(SOUND_LIMITS.continuous['low-spec']).toBe(new SoundPlayer(() => true).loopCap);
});
