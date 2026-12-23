import { expect, test } from 'vitest';
import type { AnimationClip, AnimationTrack } from '../src/content/animation/schema';
import { roomSchema } from '../src/content/room-migrations';
import { deleteRule, editField, readersOf, retarget, retargets, sentenceAt } from '../src/content/wiring-edit';
import { piecesText, ruleSentences, sentenceFields, sentenceOf, type FieldKind } from '../src/content/wiring-reading';
import { ruleActions, ruleSources, writeRule, type Rule, type RuleSource } from '../src/content/wiring-rules';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, prop, ticks, toggle } from './animation-helpers';

const slide: AnimationTrack = { id: 'bouge', type: 'keys', enabled: true, targets: ['caisse'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [1, 0, 0] }] } as AnimationTrack;
// Three switches, a lever with notches, two lamps, a conveyor, a crate an animation moves.
const room = (links: unknown[] = []) => roomSchema.parse(animatedRoom({
  entities: [
    { ...toggle('a'), label: 'Plaque' }, { ...toggle('b', [3, 0.5, 2]), label: 'Levier' }, { ...toggle('c', [3, 0.5, 1]), label: 'Bouton' },
    { ...light('lampe'), label: 'Lampe' }, { ...light('spot', [1, 2.6, 0]), label: 'Spot' }, prop('caisse', [1, 0.2, 1]),
    { id: 'tapis', label: 'Tapis', position: [0, 0.1, 2], size: [2, 0.2, 1], color: '#333333', solid: true, mechanism: { type: 'conveyor', axis: 'x', speed: 1 } },
    { ...logic('cran', { type: 'lever', axis: 'x', detents: [0, 0.5, 1] }), label: 'Manette' },
  ],
  links,
  animations: { clips: [{ id: 'glisse', label: 'Glissière', duration: 1, tracks: [slide] } as AnimationClip], cameras: [] },
}));
type Current = ReturnType<typeof room>;
const done = <T,>(result: T | { readonly refusal: string }) => {
  if (typeof result === 'object' && result !== null && 'refusal' in result) throw new Error(result.refusal);
  return result;
};
const source = (current: Current, key: string) => ruleSources(current).find(item => item.key === key)!;
const action = (current: Current, from: RuleSource, key: string, yesNo = false) => ruleActions(current, from, { yesNo, indirect: true }).find(item => item.key === key)!;
const written = (current: Current, rule: (current: Current) => Rule) => roomSchema.parse(done(writeRule(current, rule(current))).room);
const edge = (to: string, input = 'in') => ({ to, input });
const sentence = (current: Current, to: string, input = 'in') => sentenceAt(current, edge(to, input))!;
const field = (current: Current, to: string, kind: FieldKind, input = 'in') => sentenceFields(sentence(current, to, input)).find(item => item.kind === kind)!;
const edited = (current: Current, to: string, kind: FieldKind, value: number | string, input = 'in') => {
  const result = done(editField(current, edge(to, input), field(current, to, kind, input), value));
  return { ...result, room: roomSchema.parse(result.room) };
};

test('une phrase se lit en pièces : les mêmes mots, et les réglages modifiables là où ils sont dits', () => {
  const current = written(room(), now => ({
    conditions: [{ source: source(now, 'cran'), compare: { mode: 'at-least', value: 2 }, since: 3 }],
    steps: [{ action: action(now, source(now, 'cran'), 'lampe/in', true), during: 5 }],
  }));
  const read = sentence(current, 'lampe');
  expect(read.text).toBe('Quand « Manette » est au moins au cran 2 depuis 3 s : Allumer « Lampe » pendant 5 s');
  // The pieces say exactly the sentence.
  expect(piecesText(read.pieces.when)).toBe(read.when);
  expect(read.pieces.action + piecesText(read.pieces.tail)).toBe(read.does);
  expect(sentenceFields(read).map(item => [item.kind, item.value, item.text])).toEqual([['mode', 'at-least', 'est au moins au cran'], ['value', 2, '2'], ['seconds', 3, '3'], ['seconds', 5, '5']]);
  // Each setting names the block it is read from: three blocks here.
  expect(new Set(sentenceFields(read).map(item => item.block)).size).toBe(3);
  // What has no setting has no field: « est actif », an inverter, a plain gate.
  const plain = written(room(), now => ({ conditions: [{ source: source(now, 'a'), negate: true }, { source: source(now, 'b') }], join: 'and', steps: [{ action: action(now, source(now, 'a'), 'spot/in', true) }] }));
  expect(sentenceFields(sentence(plain, 'spot'))).toEqual([]);
});

test('modifier un seuil, une durée, la question d’un comparateur : le bloc change, son nom suit, la phrase aussi', () => {
  let current = written(room(), now => ({
    conditions: [{ source: source(now, 'cran'), compare: { mode: 'at-least', value: 2 }, since: 3 }],
    steps: [{ action: action(now, source(now, 'cran'), 'lampe/in', true), during: 5 }],
  }));
  const labels = (now: Current) => now.entities.filter(item => item.backstage).map(item => item.label);
  expect(labels(current)).toEqual(['Manette ≥ 2', 'Depuis 3 s · Manette', 'Pendant 5 s · Manette']);
  const first = edited(current, 'lampe', 'value', 3);
  expect(first.text).toBe('Règle modifiée — Quand « Manette » est au moins au cran 3 depuis 3 s : Allumer « Lampe » pendant 5 s. Ctrl+Z pour revenir.');
  expect(first.edge).toEqual({ from: expect.any(String), to: 'lampe', input: 'in' });
  current = first.room;
  // The two durations of the sentence are two blocks: the first one read is « depuis ».
  current = edited(current, 'lampe', 'seconds', 1.5).room;
  const lasting = sentenceFields(sentence(current, 'lampe')).filter(item => item.kind === 'seconds')[1]!;
  current = roomSchema.parse(done(editField(current, edge('lampe'), lasting, '8')).room);
  current = edited(current, 'lampe', 'mode', 'at-most').room;
  expect(sentence(current, 'lampe').text).toBe('Quand « Manette » est au plus au cran 3 depuis 1,5 s : Allumer « Lampe » pendant 8 s');
  // A name the rule gave says the setting: it follows. Same blocks, same wires.
  expect(labels(current)).toEqual(['Manette ≤ 3', 'Depuis 1,5 s · Manette', 'Pendant 8 s · Manette']);
  expect(current.links).toHaveLength(4);
  // A name the author chose is kept.
  const named = { ...current, entities: current.entities.map(item => (item.label === 'Manette ≤ 3' ? { ...item, label: 'Seuil de la manette' } : item)) };
  expect(labels(edited(named, 'lampe', 'value', 1).room)[0]).toBe('Seuil de la manette');
  // A number typed with a comma is read.
  expect(sentence(roomSchema.parse(done(editField(current, edge('lampe'), field(current, 'lampe', 'value'), '2,5')).room), 'lampe').when).toContain('vaut au plus 2,5');
});

test('« entre », « N fois », « à… sinon… », « au moins N » se modifient aussi ; ce qui sortirait des bornes est refusé', () => {
  let current = written(room(), now => ({ conditions: [{ source: source(now, 'cran'), compare: { mode: 'between', value: 1, max: 2 } }], steps: [{ action: action(now, source(now, 'cran'), 'lampe/in', true) }] }));
  current = written(current, now => ({ conditions: [{ source: source(now, 'c'), times: 3 }], steps: [{ action: action(now, source(now, 'c'), 'spot/in', true) }] }));
  current = written(current, now => ({ conditions: [{ source: source(now, 'a') }], steps: [{ action: ruleActions(now, source(now, 'a')).find(item => item.key === 'tapis/speed')!, value: { high: 2, low: 0 } }] }));
  expect(sentence(current, 'tapis', 'speed').text).toBe('Quand « Plaque » est actif : Régler la vitesse de « Tapis » à 2 (sinon 0)');
  current = edited(current, 'tapis', 'high', 1.5, 'speed').room;
  current = edited(current, 'tapis', 'low', -1, 'speed').room;
  expect(sentence(current, 'tapis', 'speed').does).toBe('Régler la vitesse de « Tapis » à 1,5 (sinon −1)');
  current = edited(current, 'spot', 'times', 5).room;
  expect(sentence(current, 'spot').when).toBe('Quand « Bouton » a été déclenché 5 fois');
  expect(current.entities.find(item => item.label === '5 fois · Bouton')?.mechanism).toEqual({ type: 'sequence', steps: ['a', 'a', 'a', 'a', 'a'] });
  current = edited(current, 'lampe', 'max', 3).room;
  expect(sentence(current, 'lampe').when).toBe('Quand « Manette » est entre les crans 1 et 3');
  expect(current.entities.find(item => item.mechanism?.type === 'compare')?.label).toBe('Manette 1 … 3');
  const refused = (to: string, kind: FieldKind, value: number | string, input = 'in') => {
    const result = editField(current, edge(to, input), field(current, to, kind, input), value);
    return 'refusal' in result ? result.refusal : 'accepté';
  };
  expect(refused('lampe', 'value', 4)).toBe('« Entre » : la première valeur doit rester au plus égale à la seconde.');
  expect(refused('lampe', 'max', 0)).toBe('« Entre » : la seconde valeur doit rester au moins égale à la première.');
  expect(refused('spot', 'times', 1)).toBe('« N fois » va de 2 à 16, en nombre entier.');
  expect(refused('spot', 'times', 2.5)).toBe('« N fois » va de 2 à 16, en nombre entier.');
  expect(refused('spot', 'times', '')).toBe('Donnez un nombre.');
  expect(refused('spot', 'times', 5)).toBe('C’est déjà le réglage de ce bloc.');
  expect(refused('tapis', 'high', 20000, 'speed')).toBe('Cette valeur va de −9999 à 9999.');
  // « Au moins 2 de ces 3 »: the gate keeps its wires, its name follows, and it cannot ask for more than it has.
  let gate = written(room(), now => ({ conditions: [{ source: source(now, 'a') }, { source: source(now, 'b') }, { source: source(now, 'c') }], atLeast: 2, steps: [{ action: action(now, source(now, 'a'), 'lampe/in', true) }] }));
  expect(sentence(gate, 'lampe').when).toBe('Quand au moins 2 de ces 3 conditions sont vraies : « Plaque » est actif, « Levier » est actif, « Bouton » est actif');
  const asked = editField(gate, edge('lampe'), field(gate, 'lampe', 'at-least'), 4);
  expect('refusal' in asked && asked.refusal).toBe('« Au moins 4 » : ce bloc n’a que 3 conditions.');
  gate = edited(gate, 'lampe', 'at-least', 3).room;
  // All three: the sentence reads it as « et ».
  expect(sentence(gate, 'lampe').when).toBe('Quand « Plaque » est actif et « Levier » est actif et « Bouton » est actif');
  expect(gate.entities.find(item => item.mechanism?.type === 'or')).toMatchObject({ label: 'Au moins 3 de 3 · Plaque…', mechanism: { type: 'or', atLeast: 3 } });
});

test('un réglage lu par plusieurs règles : toutes changent, et la retouche le dit', () => {
  // The same question asked of the same number is one block: two rules read it.
  let current = written(room(), now => ({ conditions: [{ source: source(now, 'cran'), compare: { mode: 'at-least', value: 2 } }], steps: [{ action: action(now, source(now, 'cran'), 'lampe/in', true) }] }));
  current = written(current, now => ({ conditions: [{ source: source(now, 'cran'), compare: { mode: 'at-least', value: 2 } }], steps: [{ action: action(now, source(now, 'cran'), 'spot/in', true) }] }));
  const block = field(current, 'lampe', 'value').block;
  expect(current.entities.filter(item => item.mechanism?.type === 'compare')).toHaveLength(1);
  expect(readersOf(current, block)).toBe(2);
  const result = edited(current, 'lampe', 'value', 3);
  expect(result.text).toBe('Règle modifiée, et une autre avec elle (même bloc « Manette ≥ 3 ») — Quand « Manette » est au moins au cran 3 : Allumer « Lampe ». Ctrl+Z pour revenir.');
  expect(sentence(result.room, 'spot').when).toBe('Quand « Manette » est au moins au cran 3');
  // The game follows the block: the lever on its third notch lights both.
  const world = new World(result.room);
  world.force('cran', 2);
  ticks(world, 2);
  expect([world.signalValue('lampe'), world.signalValue('spot')]).toEqual([false, false]);
  world.force('cran', 3);
  ticks(world, 2);
  expect([world.signalValue('lampe'), world.signalValue('spot')]).toEqual([true, true]);
});

test('changer la cible : le bout du fil va sur une autre entrée libre, le reste de la règle ne bouge pas', () => {
  let current = written(room([{ from: 'c', to: 'spot' }]), now => ({ conditions: [{ source: source(now, 'a'), since: 2 }], steps: [{ action: action(now, source(now, 'a'), 'lampe/in', true), hold: 'keep' }] }));
  expect(sentence(current, 'lampe').text).toBe('Quand « Plaque » est actif depuis 2 s : Allumer « Lampe » et le garder');
  const options = retargets(current, edge('lampe'));
  // Free yes/no inputs only: not the lamp it commands, not the spot another rule drives, not a number.
  expect(options.map(item => item.key)).toEqual(expect.arrayContaining(['tapis/in', 'tapis/reverse', '@glisse/start', '@glisse/stop']));
  expect(options.map(item => item.key)).not.toContain('lampe/in');
  expect(options.map(item => item.key)).not.toContain('spot/in');
  expect(options.map(item => item.key)).not.toContain('tapis/speed');
  const moved = done(retarget(current, edge('lampe'), 'tapis/reverse'));
  expect(moved.text).toBe('Règle déplacée — Quand « Plaque » est actif depuis 2 s : Inverser le sens de « Tapis » et le garder (au lieu de : Allumer « Lampe »). Ctrl+Z pour revenir.');
  expect(moved.edge).toMatchObject({ to: 'tapis', input: 'reverse' });
  current = roomSchema.parse(moved.room);
  expect(current.links.some(link => link.to === 'lampe')).toBe(false);
  expect(current.entities.filter(item => item.backstage)).toHaveLength(2);
  // An animation nothing commands yet: its controller is made, as the sentence bar would.
  const played = done(retarget(current, edge('tapis', 'reverse'), '@glisse/start'));
  expect(played.made.map(item => item.mechanism?.type)).toEqual(['animation']);
  expect(sentenceOf(played.room, played.edge!)?.does).toBe('Lancer « Glissière » (animation) et le garder');
  expect(roomSchema.safeParse(played.room).success).toBe(true);
  // An input that is taken, or of another type, is refused.
  const no = retarget(current, edge('tapis', 'reverse'), 'spot/in');
  expect('refusal' in no && no.refusal).toContain('ne peut pas commander cela');
});

test('supprimer une règle : son fil, et les blocs en coulisses qui ne servaient qu’à elle', () => {
  // Two rules share the comparator; the second one has its own timer and memory.
  let current = written(room(), now => ({ conditions: [{ source: source(now, 'cran'), compare: { mode: 'at-least', value: 2 } }], steps: [{ action: action(now, source(now, 'cran'), 'lampe/in', true) }] }));
  current = written(current, now => ({
    conditions: [{ source: source(now, 'cran'), compare: { mode: 'at-least', value: 2 }, since: 3 }, { source: source(now, 'a'), negate: true }], join: 'and',
    steps: [{ action: action(now, source(now, 'cran'), 'spot/in', true), hold: 'keep' }],
  }));
  expect(current.entities.filter(item => item.backstage).map(item => item.mechanism?.type).sort()).toEqual(['and', 'compare', 'latch', 'not', 'signal-timer']);
  const gone = done(deleteRule(current, edge('spot')));
  // The memory, the gate, the timer and the inverter served only this rule; the comparator still lights the lamp.
  expect(gone.removed.map(item => item.mechanism?.type).sort()).toEqual(['and', 'latch', 'not', 'signal-timer']);
  expect(gone.text).toMatch(/^Règle supprimée — Quand « Manette » est au moins au cran 2 depuis 3 s et « Plaque » est inactif : Allumer « Spot » et le garder \(4 blocs en coulisses retirés : .*…\)\. Ctrl\+Z pour revenir\.$/);
  const after = roomSchema.parse(gone.room);
  expect(after.entities.filter(item => item.backstage).map(item => item.mechanism?.type)).toEqual(['compare']);
  expect(ruleSentences(after).flatMap(group => group.sentences.map(item => item.text))).toEqual(['Quand « Manette » est au moins au cran 2 : Allumer « Lampe »']);
  // The last rule takes the comparator with it.
  const empty = done(deleteRule(after, edge('lampe')));
  expect(empty.room.entities.some(item => item.backstage)).toBe(false);
  expect(empty.room.links).toEqual([]);
  // A block of the room (not backstage), or one an objective reads, is kept: only the wire goes.
  const visible = room();
  const placed = roomSchema.parse({ ...visible, entities: [...visible.entities, logic('non', { type: 'not' })], links: [{ from: 'a', to: 'non' }, { from: 'non', to: 'lampe' }] });
  expect(done(deleteRule(placed, edge('lampe'))).removed).toEqual([]);
  const watched = roomSchema.parse({ ...current, objectives: { steps: [{ id: 'fait', label: 'Fait', signal: current.links.find(link => link.to === 'spot')!.from, expected: true }] } });
  expect(done(deleteRule(watched, edge('spot'))).removed).toEqual([]);
  const missing = deleteRule(current, edge('tapis'));
  expect('refusal' in missing && missing.refusal).toBe('Cette règle n’existe plus.');
});
