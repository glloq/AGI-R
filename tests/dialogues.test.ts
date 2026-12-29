import { expect, test } from 'vitest';
import { dialogueLinks, dialoguesSchema, nodeExits } from '../src/content/dialogues';
import { reactionsSchema } from '../src/content/reactions';
import { stepText } from '../src/content/reaction-words';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';
import { Dialogues, DIALOGUE_SILENT, type DialogueHost } from '../src/runtime/dialogues';
import { at, direct, directValides, settle } from './complexe-kit';

/** A host that keeps what the runner asks, answers by hand. */
function host() {
  const posts: { text?: string | undefined; who?: string | undefined; channel: string; choices?: readonly { send: string }[] | undefined }[] = [];
  const answers = new Map<number, number>();
  const sent: string[] = [];
  const moods: [string, string | undefined][] = [];
  const self: DialogueHost = {
    post: (step, channel) => { posts.push({ text: step.text, who: step.who, channel, choices: step.choices }); return posts.length; },
    answered: seq => answers.get(seq),
    mood: (who, mood) => { moods.push([who, mood]); },
    send: message => { sent.push(message); },
    holds: () => true,
    network: () => 3,
  };
  return { self, posts, answers, sent, moods };
}

const DEMO = dialoguesSchema.parse([{
  id: 'demo', label: 'Démo', who: 'gris', nodes: [
    { kind: 'start', id: 's', next: 'a' },
    { kind: 'say', id: 'a', text: 'Bonjour', next: 'w' },
    { kind: 'wait', id: 'w', seconds: 2, look: 'thinking', next: 'q' },
    { kind: 'choice', id: 'q', text: 'Oui ?', choices: [{ label: 'Oui', next: 'm', send: 'dit-oui' }, { label: 'Non', next: 'f' }] },
    { kind: 'mood', id: 'm', mood: 'happy', next: 't' },
    { kind: 'typed', id: 't', text: 'Le mot ?', outs: [{ label: 'chat', words: ['chat'], next: 'f', send: 'mot-chat' }], other: { next: 'f' } },
    { kind: 'end', id: 'f', send: 'fini' },
  ],
}]);

test('DG-1 : un dialogue suit son graphe (message, attente, question, humeur, question écrite, fin)', () => {
  const run = new Dialogues(DEMO);
  const h = host();
  expect(run.start('demo')).toBe(true);
  expect(run.start('demo')).toBe(false);
  expect(run.start('absent')).toBe(false);
  run.step(0, h.self);
  expect(h.posts).toEqual([{ text: 'Bonjour', who: 'gris', channel: 'notify', choices: undefined }]);
  // The wait thinks on the screens of the grey cat.
  expect(run.faceOf('gris', 1)).toBe('thinking');
  run.step(1, h.self);
  expect(h.posts).toHaveLength(1);
  run.step(2, h.self);
  expect(h.posts[1]).toMatchObject({ text: 'Oui ?', channel: 'phone' });
  // A choice without its own message sends the silent one (the world ignores it).
  expect(h.posts[1]!.choices!.map(choice => choice.send)).toEqual(['dit-oui', DIALOGUE_SILENT]);
  run.step(3, h.self);
  expect(run.state.runs[0]?.node).toBe('q');
  h.answers.set(2, 0);
  run.step(4, h.self);
  expect(h.moods).toEqual([['gris', 'happy']]);
  expect(h.posts[2]).toMatchObject({ text: 'Le mot ?', channel: 'phone' });
  expect(run.faceOf('gris', 4)).toBeUndefined();
  // Saved and restored halfway.
  const saved = JSON.parse(JSON.stringify(run.snapshot()));
  const again = new Dialogues(DEMO);
  again.restore(saved);
  // The phone offers to write to the AI who asked, and only while the question waits.
  expect(again.awaits()).toEqual(['gris']);
  expect(again.typed('un CHAT noir', 5, h.self)).toBe(true);
  expect(again.awaits()).toEqual([]);
  // VALEURS-2: the reactions hear a message before the dialogue goes on.
  expect(h.sent).toEqual(['mot-chat']);
  again.step(5.05, h.self);
  expect(h.sent).toEqual(['mot-chat', 'fini']);
  expect(again.active).toBe(false);
  expect(again.snapshot()).toBeUndefined();
});

test('DG-1 : le schéma refuse deux départs, des ids en double et une sortie vers un nœud absent', () => {
  const base = { id: 'x', label: 'X', nodes: [{ kind: 'start', id: 's', next: 'f' }, { kind: 'end', id: 'f' }] };
  expect(() => dialoguesSchema.parse([base])).not.toThrow();
  expect(() => dialoguesSchema.parse([{ ...base, nodes: [...base.nodes, { kind: 'start', id: 's2' }] }])).toThrow();
  expect(() => dialoguesSchema.parse([{ ...base, nodes: [...base.nodes, { kind: 'end', id: 'f' }] }])).toThrow();
  expect(() => dialoguesSchema.parse([{ ...base, nodes: [{ kind: 'start', id: 's', next: 'perdu' }, { kind: 'end', id: 'f' }] }])).toThrow();
  expect(() => dialoguesSchema.parse([{ ...base, nodes: [...base.nodes, { kind: 'say', id: 'h', channel: 'fax', text: 'x' }] }])).toThrow();
});

test('DG-1 : Orchestrer lit les messages que les dialogues envoient (dialogueLinks) et lance un dialogue', () => {
  const links = dialogueLinks({ dialogues: DEMO });
  expect(links).toEqual([{ id: 'demo', name: 'Démo', who: 'gris', whoName: 'Gris', sends: [
    { message: 'dit-oui', from: expect.any(String) }, { message: 'mot-chat', from: expect.any(String) }, { message: 'fini', from: expect.any(String) },
  ] }]);
  expect(nodeExits(DEMO[0]!.nodes).length).toBeGreaterThan(3);
  const [reaction] = reactionsSchema.parse([{ id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [{ do: 'dialogue', dialogue: 'demo' }] }]);
  expect(stepText({ entities: [], dialogues: DEMO } as never, reaction!.do[0]!)).toBe('Lancer le dialogue « Démo »');
});

test('Complexe DG-1 : Roux mène son dialogue au téléphone, se souvient où il en est, et écoute les mots écrits', () => {
  return import('../src/runtime/world').then(({ World }) => {
    const room = directValides();
    expect(room.reactions?.find(item => item.id === 'ia-roux-oui')?.do).toContainEqual({ do: 'dialogue', dialogue: 'chat-roux-caisse' });
    expect(dialogueLinks(room).find(item => item.id === 'chat-roux-caisse')?.sends).toEqual([{ message: 'roux-caisse-oui', from: expect.any(String) }]);
    const world = new World(room);
    at(world, 4, 3); // l'accueil : réseau moyen
    expect(world.dialogues.start('chat-roux-caisse')).toBe(true);
    settle(world, 0.2);
    const roux = () => world.zia.state.posts.filter(post => post.who === 'roux');
    expect(roux().at(-1)?.text).toBe('Hé, R-01 ! Tu dis oui à tout le monde ?');
    settle(world, 3.2);
    const question = roux().at(-1)!;
    expect(question.text).toBe('Tu m’apportes une caisse vide ?');
    // Saved while the question waits, then answered in the restored world.
    const snapshot = worldSnapshotSchema.parse(JSON.parse(JSON.stringify(world.snapshot())));
    expect(snapshot.dialogues?.runs.filter(run => run.dialogue === 'chat-roux-caisse')).toEqual([{ dialogue: 'chat-roux-caisse', node: 'caisse', seq: question.seq }]);
    const back = World.restore(room, snapshot)!;
    expect(back).toBeDefined();
    expect(back.apply({ type: 'zia-answer', seq: question.seq, choice: 0 })).toBe(true);
    settle(back, 0.2);
    expect(back.zia.moodOf('roux')).toBe('happy');
    expect(back.zia.state.posts.at(-1)?.text).toBe('Écris-moi où tu l’as vue, cette caisse.');
    expect(back.apply({ type: 'zia-type', text: 'dans la salle Rouge', to: 'roux' })).toBe(true);
    settle(back, 0.2);
    expect(back.zia.state.posts.at(-1)?.text).toBe('La salle rouge ! Je la note, merci.');
    expect(back.dialogues.state.runs.some(run => run.dialogue === 'chat-roux-caisse')).toBe(false);
  });
});

test('DG-1, réponse 942 : sans réseau, une notification flotte près d’un haut-parleur, le téléphone attend', async () => {
  const { Zia } = await import('../src/runtime/zia');
  const { floorPlanSchema } = await import('../src/content/room');
  const { storeyElevation } = await import('../src/content/floor-plan-storeys');
  const { complexePlan } = await import('../src/content/maps/complexe');
  const room = direct();
  const up = storeyElevation(floorPlanSchema.parse(complexePlan()), 1);
  const zia = new Zia(room.floorPlan, room.entities);
  zia.setNetwork(0);
  // Near her speaker: the notification floats by it; the phone question waits for the network.
  expect(zia.post({ do: 'zia', text: 'Psst', who: 'roux' }, 1, [4.6, up, 0.9], undefined, 'notify')).toBe(true);
  expect(zia.state.posts.at(-1)).toMatchObject({ via: 'speaker', who: 'roux' });
  expect(zia.post({ do: 'zia', text: 'Allô ?' }, 2, [4.6, up, 0.9], undefined, 'phone')).toBe(false);
  // Far from any speaker: the notification waits too.
  expect(zia.post({ do: 'zia', text: 'Re-psst' }, 3, [11, 0, 5.3], undefined, 'notify')).toBe(false);
  expect(zia.state.pending.map(item => item.text)).toEqual(['Allô ?', 'Re-psst']);
});

test('Complexe DG-1 : ce que Roux envoie (« roux-caisse-oui ») est attendu par une réaction', () => {
  const room = directValides();
  const sent = dialogueLinks(room).flatMap(item => item.sends.map(send => send.message));
  for (const message of sent) expect(room.reactions?.some(reaction => reaction.when.some(when => when.on === 'message' && when.message === message))).toBe(true);
});

test('DG-4a : un nœud Condition lit la logique du niveau (affection de ZIA, mémoire) et prend « oui » ou « non »', async () => {
  const { World } = await import('../src/runtime/world');
  const room = direct();
  const dialogue = dialoguesSchema.parse([{ id: 'lit', label: 'Lit', nodes: [
    { kind: 'start', id: 's', next: 'si' },
    { kind: 'if', id: 'si', if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 40 }, { memory: 'zia-oui-dits', compare: 'at-least', value: 1 }] },
      then: { next: 'oui' }, else: { next: 'non', send: 'pas-encore' } },
    { kind: 'say', id: 'oui', text: 'Tu m’as déjà dit oui.' },
    { kind: 'say', id: 'non', text: 'Jamais de oui ?' },
  ] }])[0]!;
  expect(nodeExits(dialogue.nodes).filter(exit => exit.node === 'si').map(exit => exit.label)).toEqual(['oui', 'non']);
  const world = new World({ ...room, dialogues: [...(room.dialogues ?? []), dialogue] });
  at(world, 4, 3);
  world.dialogues.start('lit');
  settle(world, 0.2);
  expect(world.zia.state.posts.at(-1)?.text).toBe('Jamais de oui ?');
});
