import { expect, test } from 'vitest';
import { fitLine, liveText, shownText, storedText, textMemories, textWidth, unknownValues } from '../src/content/live-text';
import type { Memory } from '../src/content/reactions';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { memoryDisplays, reactionMemories } from '../src/content/reactions';
import { reactionWarnings, stepText } from '../src/content/reaction-words';
import { copiedLogic } from '../src/content/logic-copy';
import { levelLogic } from '../src/content/level-logic';
import { atlasPoster, fixedPosters } from '../src/content/static-entity';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

const memories = [
  { id: 'cartons', label: 'Cartons restants', kind: 'counter', min: 0, max: 99, initial: 3 },
  { id: 'chrono', label: 'Chrono', kind: 'counter', min: 0, max: 900, initial: 125, hud: 'tenths' },
  { id: 'alarme', label: 'Alarme', kind: 'flag', initial: false },
  { id: 'phase', label: 'Phase', kind: 'steps', values: ['rouge', 'bleu'] },
] as unknown as Memory[];
const sign = (text: string, id = 'affiche') => ({ id, label: 'Affiche', position: [1, 1, 1], size: [0.4, 0.2, 0.02], color: '#ffffff', solid: false, mechanism: { type: 'decal', facing: '+z', content: 'text', text } });
const raw = (more: Record<string, unknown> = {}, entities: unknown[] = [toggle('s'), sign('Reste {cartons}')]) => ({ ...animatedRoom({ entities, links: [] }), memories, ...more });
const room = (more?: Record<string, unknown>, entities?: unknown[]): Room => roomSchema.parse(raw(more, entities));

test('une valeur se lit comme le joueur l’attend, une accolade inconnue reste écrite', () => {
  const values: Record<string, boolean | number> = { cartons: 12, chrono: 125, alarme: true, phase: 2 };
  const read = (text: string) => liveText(text, id => memories.find(item => item.id === id), id => values[id]);
  expect(read('{cartons} / {chrono} / {alarme} / {phase} / {rien} / {A}')).toBe('12 / 12,5 / oui / bleu / {rien} / {A}');
  expect(textMemories('{cartons} {A} {phase}')).toEqual(['cartons', 'phase']);
});

test('le Lab montre les noms et garde les identifiants, même avec deux noms pareils', () => {
  expect(shownText('Reste {cartons}', memories)).toBe('Reste {Cartons restants}');
  expect(storedText('Reste {Cartons restants} {Autre}', memories)).toBe('Reste {cartons} {Autre}');
  const twins = [...memories, { ...memories[0]!, id: 'cartons-2' }] as Memory[];
  for (const id of ['cartons', 'cartons-2']) expect(storedText(shownText(`{${id}}`, twins), twins)).toBe(`{${id}}`);
  expect(unknownValues('{cartons} {Cartons}', memories)).toEqual(['Cartons']);
});

test('la largeur d’une ligne compte la valeur, pas son nom, et ne la coupe pas', () => {
  expect(textWidth('{cartons-de-la-tres-grande-reserve}')).toBe(4);
  expect(fitLine('abc{cartons}', 5)).toBe('abc');
  expect(fitLine('abc{cartons}', 7)).toBe('abc{cartons}');
  expect(roomSchema.safeParse(raw({}, [sign(`${'x'.repeat(36)}{cartons}`)])).success).toBe(true);
  expect(roomSchema.safeParse(raw({}, [sign(`${'x'.repeat(37)}{cartons}`)])).success).toBe(false);
});

test('message, raison de la défaite et affiche donnent la valeur du moment, gardée par une sauvegarde', () => {
  const played = room({ reactions: [{ id: 'dire', label: 'Dire', when: [{ on: 'turns-on', entity: 's' }], do: [
    { do: 'add-memory', memory: 'cartons', value: -1 }, { do: 'say', text: 'Il reste {cartons} cartons.' }, { do: 'wait', seconds: 1 }, { do: 'lose', text: 'Reste : {cartons}' }] }] });
  const world = new World(played);
  expect(world.words('Reste {cartons}')).toBe('Reste 3');
  world.force('s', true);
  ticks(world, 5);
  expect(world.announcements()[0]?.message).toBe('Il reste 2 cartons.');
  expect(world.words('Reste {cartons}')).toBe('Reste 2');
  ticks(world, 60);
  expect(world.failure).toBe('Reste : 2');
});

test('une affiche avec une valeur garde son image à elle ; les autres restent dans l’image commune', () => {
  const live = room(), plain = room({}, [sign('Reste')]);
  expect(atlasPoster(live.entities.find(item => item.id === 'affiche')!)).toBe(false);
  expect(fixedPosters(live).size).toBe(0);
  expect(fixedPosters(plain).has('affiche')).toBe(true);
});

test('Orchestrer sait qui lit la mémoire : phrase, avis, liens, copie', () => {
  const written = room({ reactions: [
    { id: 'dire', label: 'Dire', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'add-memory', memory: 'chrono', value: -1 }, { do: 'say', text: '{chrono} {Faute}' }] },
  ] });
  const reaction = written.reactions![0]!;
  expect(stepText(written, reaction.do[1]!)).toContain('{Chrono}');
  expect([...reactionMemories(reaction, true)]).toEqual(['chrono']);
  const warnings = reactionWarnings(written);
  expect(warnings.some(item => item.text.includes('{Faute}'))).toBe(true);
  expect(warnings.filter(item => item.memory).map(item => item.memory)).toEqual(['alarme', 'phase']);
  expect(memoryDisplays(written.entities, 'cartons').map(item => item.id)).toEqual(['affiche']);
  const line = (id: string) => levelLogic(written).sections.find(section => section.system === 'memory')!.lines.find(item => item.key === id)!.detail;
  expect(line('cartons')).toContain('« Affiche » (affichée)');
  expect(line('chrono')).toContain('lue par réaction « Dire »');
  const copy = copiedLogic(written, written, new Map([['s', 's-2']]));
  const fresh = copy.memories.find(item => item.id !== 'chrono')!;
  expect((copy.reactions[0]!.do[1] as { text: string }).text).toBe(`{${fresh.id}} {Faute}`);
});
