// Lots ZN (docs/166): the logic nodes of the dialogues — cases, loop, network, words with several answers.
import { expect, test } from 'vitest';
import { addAnswer, addNode, comesBack, dialogueLayout, dropAnswer, linkOut, newDialogue, nodeOuts, removeNode, replaceNode, varyOut } from '../src/content/dialogue-edit';
import { dialogueSchema, dialoguesSchema, exitTargets, nodeExits, type Dialogue } from '../src/content/dialogues';
import { heardOut, wordFamilies, normalizeWords } from '../src/content/zia-answers';
import { Dialogues, type DialogueHost } from '../src/runtime/dialogues';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';
import { levelLogic } from '../src/content/level-logic';
import { gameLevel } from '../src/content/game-export';
import { nodeText } from '../src/apps/terminal-editor/dialogue-node-view';
import { LOOKS, lookOf, outline, TOOLS } from '../src/apps/terminal-editor/dialogue-shapes';
import { at, directAccueil, settle } from './complexe-kit';

function host(level = 3, holds: (value: number) => boolean = () => true) {
  const said: string[] = [];
  const self: DialogueHost = {
    post: step => said.push(step.text ?? ''), answered: () => undefined, mood: () => undefined, send: () => undefined,
    holds: condition => holds((condition.terms[0] as { value: number }).value), network: () => level,
  };
  return { self, said };
}
const parse = (nodes: unknown[]) => dialoguesSchema.parse([{ id: 'd', label: 'D', nodes }]);
const say = (id: string, next?: string) => ({ kind: 'say', id, text: id, ...(next ? { next } : {}) });
const affection = (value: number) => ({ mode: 'all', terms: [{ ziaAffection: 'at-least', value }] });

test('ZN-1 : « Cas » prend la première condition vraie, sinon « sinon »', () => {
  const list = parse([{ kind: 'start', id: 's', next: 'c' },
    { kind: 'cases', id: 'c', cases: [{ if: affection(70), next: 'a' }, { if: affection(40), next: 'b' }], else: { next: 'e' } }, say('a'), say('b'), say('e')]);
  for (const [value, expected] of [[80, 'a'], [50, 'b'], [10, 'e']] as const) {
    const run = new Dialogues(list);
    const h = host(3, limit => value >= limit);
    run.start('d');
    run.step(0, h.self);
    expect(h.said).toEqual([expected]);
  }
});

test('ZN-1 : une boucle fait ses tours, respire entre deux, se sauve à mi-chemin et continue', () => {
  const list = parse([{ kind: 'start', id: 's', next: 'l' }, { kind: 'loop', id: 'l', mode: 'times', times: 3, body: { next: 'tour' }, done: { next: 'apres' } }, say('tour', 'l'), say('apres')]);
  let run = new Dialogues(list);
  const h = host();
  run.start('d');
  run.step(0, h.self);
  // One turn at a time: a turn without a wait never floods the game.
  expect(h.said).toEqual(['tour']);
  expect(run.step(0.5, h.self)).toBe(false);
  const saved = JSON.parse(JSON.stringify(run.snapshot()));
  expect(worldSnapshotSchema.shape.dialogues.safeParse(saved).success).toBe(true);
  run = new Dialogues(list);
  run.restore(saved);
  for (let time = 1; time < 6; time++) run.step(time, h.self);
  expect(h.said).toEqual(['tour', 'tour', 'tour', 'apres']);
  expect(run.active).toBe(false);
});

test('ZN-1 : « tant que » vérifie avant, « une fois, puis tant que » après, et le plafond arrête toujours', () => {
  const play = (mode: string, holds: boolean) => {
    const run = new Dialogues(parse([{ kind: 'start', id: 's', next: 'l' }, { kind: 'loop', id: 'l', mode, times: 4, if: affection(1), body: { next: 'tour' } }, say('tour', 'l')]));
    const h = host(3, () => holds);
    run.start('d');
    for (let time = 0; time < 30; time++) run.step(time, h.self);
    expect(run.active).toBe(false);
    return h.said.length;
  };
  expect(play('while', false)).toBe(0);
  expect(play('do', false)).toBe(1);
  expect(play('while', true)).toBe(4);
  expect(() => parse([{ kind: 'start', id: 's' }, { kind: 'loop', id: 'l', mode: 'while', times: 4 }])).toThrow();
});

test('ZN-1 : un circuit sans attente dessiné à la main ne remplit pas le jeu de messages', () => {
  const run = new Dialogues(parse([{ kind: 'start', id: 's', next: 'a' }, say('a', 'b'), say('b', 'a')]));
  const h = host();
  run.start('d');
  for (let tick = 0; tick < 100; tick++) run.step(tick / 20, h.self);
  expect(h.said.length).toBeLessThanOrEqual(10);
});

test('ZN-1 : « Selon le réseau » choisit le canal, 3 et 2 au téléphone, 1 faible, 0 hors réseau', () => {
  const list = parse([{ kind: 'start', id: 's', next: 'n' }, { kind: 'net', id: 'n', good: { next: 'tel' }, weak: { next: 'notif' }, none: { next: 'hp' } }, say('tel'), say('notif'), say('hp')]);
  for (const [level, expected] of [[3, 'tel'], [2, 'tel'], [1, 'notif'], [0, 'hp']] as const) {
    const run = new Dialogues(list);
    const h = host(level);
    run.start('d');
    run.step(0, h.self);
    expect(h.said).toEqual([expected]);
  }
});

test('ZN-1 : mots reconnus en minuscules, sans accents, puis réponses au hasard ou chacune son tour', () => {
  const nodes = (vary: string) => [{ kind: 'start', id: 's', next: 'q' },
    { kind: 'typed', id: 'q', outs: [{ label: 'cœur', words: ['cœur', 'été'], next: 'a', also: ['b', 'c'], vary }, { label: 'oui', words: [], families: ['oui'] }, { label: 'code', words: ['a 1'], match: 'code' }] },
    say('a', 'q'), say('b', 'q'), say('c', 'q')];
  const list = parse(nodes('order'));
  const typed = list[0]!.nodes[1] as Extract<Dialogue['nodes'][number], { kind: 'typed' }>;
  const heard = (text: string) => heardOut(typed, text, wordFamilies(undefined));
  expect(normalizeWords('Mon CŒUR, l’Été !')).toBe('mon coeur l ete');
  expect([heard('MON CŒUR !'), heard('mon coeur'), heard('L’ÉTÉ'), heard('Ouais.'), heard('A-1'), heard('a 1 b'), heard('rien')]).toEqual([0, 0, 0, 1, 2, -1, -1]);
  const play = (vary: string) => {
    const run = new Dialogues(parse(nodes(vary)));
    const h = host();
    run.start('d');
    run.step(0, h.self);
    // No question asked: she only listens.
    expect(h.said).toEqual([]);
    for (let turn = 1; turn <= 12; turn++) expect(run.typed('Cœur', turn * 1.35, h.self)).toBe(true);
    return h.said;
  };
  expect(play('order').slice(0, 5)).toEqual(['a', 'b', 'c', 'c', 'c']);
  const drawn = play('random');
  expect(new Set(drawn)).toEqual(new Set(['a', 'b', 'c']));
  expect(drawn.every((one, index) => one !== drawn[index - 1])).toBe(true);
});

test('ZN-1 : éditer plusieurs réponses, renommer, retirer, et créer boucle et réseau tout reliés', () => {
  const base = addNode(newDialogue({}, 'Test'), 'typed', { node: 'message', key: 'next' })!;
  const id = base.id;
  const targets = (d: Dialogue, key: string) => exitTargets(nodeOuts(d.nodes.find(node => node.id === id)!).find(out => out.key === key)!);
  const other = addNode(base.dialogue, 'say', { node: id, key: 'out.0', answer: true }, 'phone')!;
  let d = varyOut(other.dialogue, id, 'out.0', 'order');
  expect(targets(d, 'out.0')).toEqual(['fin', other.id]);
  expect(d.nodes.find(node => node.id === other.id)).toMatchObject({ kind: 'say', channel: 'phone' });
  d = replaceNode(d, other.id, { ...d.nodes.find(node => node.id === other.id)!, id: 'autre' });
  expect(targets(d, 'out.0')).toEqual(['fin', 'autre']);
  expect(nodeExits(d.nodes).find(exit => exit.also)?.vary).toBe('order');
  expect(targets(addAnswer(d, id, 'out.0', 'autre'), 'out.0')).toEqual(['fin', 'autre']);
  d = removeNode(d, 'fin');
  expect(targets(d, 'out.0')).toEqual(['autre']);
  expect(targets(dropAnswer(d, id, 'out.0', 'autre'), 'out.0')).toEqual([]);
  expect(targets(linkOut(d, id, 'other', 'autre'), 'other')).toEqual(['autre']);
  expect(dialogueSchema.safeParse(d).success).toBe(true);
  const loop = addNode(newDialogue({}, 'Test'), 'loop', { node: 'message', key: 'next' })!;
  expect(dialogueSchema.safeParse(loop.dialogue).success).toBe(true);
  expect(comesBack(loop.dialogue, loop.id, 'body')).toBe(true);
  expect(nodeOuts(loop.dialogue.nodes.find(node => node.id === loop.id)!).find(out => out.key === 'done')?.next).toBe('fin');
  const net = addNode(newDialogue({}, 'Test'), 'net', { node: 'message', key: 'next' })!;
  expect(dialogueSchema.safeParse(net.dialogue).success).toBe(true);
  expect(net.dialogue.nodes.flatMap(node => node.kind === 'say' && node.next === 'fin' ? [node.channel] : []).sort()).toEqual(['notify', 'phone', 'speaker']);
  // Drawn, no node covers another.
  const places = [...dialogueLayout(net.dialogue, () => 100).values()];
  for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) expect(Math.abs(a[0] - b[0]) >= 190 || Math.abs(a[1] - b[1]) >= 100).toBe(true);
});

test('ZN-2 : chaque sorte de nœud a son outil, sa forme et dit ses réglages', () => {
  const room = directAccueil();
  const looks = Object.keys(LOOKS) as (keyof typeof LOOKS)[];
  expect(TOOLS.flatMap(tool => tool.looks).concat('start').sort()).toEqual([...looks].sort());
  const game = room.dialogues!.find(item => item.id === 'zia-devinette')!;
  const text = (id: string) => nodeText(room, game, game.nodes.find(node => node.id === id)!);
  expect(text('essais').lines).toEqual(['répète 3 fois']);
  expect(text('question').rows.map(row => row.detail)).toEqual(['vert, emeraude', 'rouge, bleu, gris, roux', 'stop, #Non, #Demandes d’aide', undefined]);
  expect(text('question').rows.at(-1)!.many).toBe('🎲 3');
  expect(text('selon').rows[0]!.detail).toContain('affection de ZIA');
  expect(new Set(game.nodes.map(node => outline(lookOf(node), 196, 80))).size).toBeGreaterThan(6);
});

test('Complexe ZN : « jeu » lance la devinette, une mauvaise réponse revient, « VERT ! » gagne', async () => {
  const { World } = await import('../src/runtime/world');
  const room = directAccueil();
  const world = new World(room);
  at(world, 4, 3);
  world.zia.setNetwork(3);
  const asked = () => world.zia.state.posts.filter(post => post.text?.startsWith('Quelle est ma couleur préférée ?')).length;
  expect(world.apply({ type: 'zia-type', text: 'On fait un JEU ?' })).toBe(true);
  settle(world, 1.5);
  expect(asked()).toBe(1);
  world.apply({ type: 'zia-type', text: 'Bleu' });
  settle(world, 3);
  expect(asked()).toBe(2);
  // VALEURS-2: the tries left, the value of a memory when she asks.
  expect(world.zia.state.posts.map(post => post.text).filter(text => text?.includes('restants')).map(text => text!.slice(-2))).toEqual(['3.', '2.']);
  const back = World.restore(room, worldSnapshotSchema.parse(JSON.parse(JSON.stringify(world.snapshot()))))!;
  back.apply({ type: 'zia-type', text: 'Émeraude !!' });
  settle(back, 1);
  expect(back.zia.state.posts.map(post => post.text)).toContain('Vert, bravo ! Bien observé.');
  // The places drawn in the Lab are not in the game's file, and Orchestrer sees the memories read.
  expect(gameLevel({ ...room, dialogues: room.dialogues!.map(item => ({ ...item, nodes: item.nodes.map(node => ({ ...node, at: [1, 2] as [number, number] })) })) }).room.dialogues!.every(item => item.nodes.every(node => !node.at))).toBe(true);
  expect(levelLogic(room)).toBeDefined();
});
