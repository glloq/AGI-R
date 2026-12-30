import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { filterLogic, levelLogic, objectLogic } from '../src/content/level-logic';
import { animatedRoom, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const plate = (id: string, x: number) => ({ id, label: `Plaque ${id}`, position: [x, 0.02, -1], size: [0.5, 0.04, 0.5], color: '#888888', solid: false, mechanism: { type: 'plate' } });
const lamp = (id: string) => ({ id, label: 'Lampe', position: [1, 1, 1], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'light', kind: 'point' } });
const base = (more: Record<string, unknown> = {}, links: unknown[] = []): Room =>
  roomSchema.parse({ ...animatedRoom({ entities: [toggle('s'), door('d'), plate('p', 2), plate('q', 3), lamp('l')], links }), ...more });

test('logique du niveau : chaque système est lu, chaque ligne dit les objets qu’elle nomme', () => {
  const room = base({
    memories: [{ id: 'n', label: 'Appuis', kind: 'counter', max: 3 }],
    reactions: [
      { id: 'r1', label: 'Ouvrir', group: 'Sas', when: [{ on: 'activated', entity: 's' }], if: { mode: 'all', terms: [{ entity: 'q', is: true }] },
        do: [{ do: 'set', entity: 'd', input: 'in', value: true }, { do: 'add-memory', memory: 'n', value: 1 }, { do: 'send', message: 'alarme' }] },
      { id: 'r2', label: 'Alarme', when: [{ on: 'message', message: 'alarme' }], do: [{ do: 'sound', cue: 'click' }] },
    ],
    objectives: { order: 'any', steps: [{ id: 'o1', label: 'Trois appuis', signal: 'n', expected: 3 }] },
  }, [{ from: 'p', to: 'l', input: 'in' }]);
  const logic = levelLogic(room);
  expect(logic.sections.map(section => section.system)).toEqual(['reaction', 'rule', 'memory', 'message', 'objective']);
  const [reactions, rules, memories, messages] = logic.sections;
  expect(reactions!.lines.map(line => [line.label, line.group])).toEqual([['Ouvrir', 'Sas'], ['Alarme', undefined]]);
  const open = reactions!.lines[0]!;
  const names = new Map(room.entities.map(item => [item.id, item.label]));
  expect(filterLogic(logic, { names, words: 'PORTE' }).flatMap(section => section.lines)).toEqual([open]);
  expect(filterLogic(logic, { names, words: 'Porte', object: 'p' })).toEqual([]);
  expect([...open.objects.get('s')!]).toEqual(['listens']);
  expect([...open.objects.get('q')!]).toEqual(['reads']);
  expect([...open.objects.get('d')!]).toEqual(['commands']);
  expect(rules!.lines).toHaveLength(1);
  expect(rules!.lines[0]!.open).toEqual({ at: 'rule', to: 'l', input: 'in' });
  expect(rules!.lines[0]!.detail).toContain('Plaque p');
  expect(memories!.lines[0]!.detail).toBe('Compteur · écrite par réaction « Ouvrir » · lue par les objectifs');
  expect(messages!.lines[0]!.detail).toBe('envoyé par réaction « Ouvrir » · reçu par réaction « Alarme »');
  expect(logic.warnings).toEqual([]);

  // « Qu'est-ce qui ouvre cette porte ? » ; et ce que déclenche l'interrupteur.
  const porte = objectLogic(logic, 'd');
  expect(porte.commanded.map(line => line.label)).toEqual(['Ouvrir']);
  expect(objectLogic(logic, 's').starts.map(line => line.label)).toEqual(['Ouvrir']);
  expect(objectLogic(logic, 'q').read.map(line => line.label)).toEqual(['Ouvrir']);
  expect(objectLogic(logic, 'l').commanded.map(line => line.system)).toEqual(['rule']);

  // Le filtre sur un objet garde aussi la mémoire et le message que ses lignes utilisent.
  expect(filterLogic(logic, { object: 'd' }).map(section => [section.system, section.lines.map(line => line.key)])).toEqual([
    ['reaction', ['r1']], ['memory', ['n']], ['message', ['alarme']],
  ]);
  expect(filterLogic(logic, { words: 'alarme' }).flatMap(section => section.lines.map(line => line.key))).toEqual(['r1', 'r2', 'alarme']);
});

test('logique du niveau : contrôles croisés entre ateliers', () => {
  const room = base({
    memories: [{ id: 'f', label: 'Fait', kind: 'flag' }, { id: 'g', label: 'Jamais écrite', kind: 'flag' }],
    reactions: [
      { id: 'r1', label: 'Envoie', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'send', message: 'perdu' }, { do: 'set-memory', memory: 'f', value: true }] },
      { id: 'r2', label: 'Attend', when: [{ on: 'message', message: 'fantome' }], if: { mode: 'all', terms: [{ memory: 'g', is: true }] }, do: [{ do: 'sound', cue: 'click' }] },
    ],
    animations: { clips: [
      { id: 'c1', label: 'Porte qui glisse', duration: 1, tracks: [{ id: 't', type: 'keys', targets: ['l'], property: 'light.intensity', keys: [{ t: 0, v: 0 }, { t: 1, v: 1 }] }] },
    ], cameras: [] },
  }, [{ from: 'p', to: 'l', input: 'in' }]);
  const logic = levelLogic(room);
  expect(logic.warnings.map(warning => warning.text)).toEqual([
    'Le message « fantome » est attendu, mais rien ne l’envoie.',
    'Le message « perdu » est envoyé, mais rien ne l’attend.',
    'La mémoire « Fait » est écrite, mais rien ne la lit.',
    'La mémoire « Jamais écrite » est lue, mais rien ne l’écrit : elle garde sa valeur de départ.',
    'L’animation « Porte qui glisse » (mécanisme) n’est lancée par rien.',
    '« Lampe » est commandé par un fil et animé par « Porte qui glisse » : ce qui écrit en dernier l’emporte.',
    '« Porte » reste fermée : rien ne l’ouvre.',
    '« Plaque q » ne commande rien.',
  ]);
  const animation = logic.sections.find(section => section.system === 'animation')!.lines[0]!;
  expect(animation.detail).toBe('Mécanisme · rien ne la lance');
  expect(objectLogic(logic, 'l').commanded.map(line => line.system)).toEqual(['rule', 'animation']);
});

test('logique du niveau : le terminal écrit une mémoire et envoie un message que lisent les réactions et les objectifs', () => {
  const terminal = { id: 'term', label: 'Terminal', position: [0, 0.5, 2], size: [0.4, 0.4, 0.2], color: '#334455', solid: true, mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['1'] } };
  const room = roomSchema.parse({
    ...animatedRoom({ entities: [toggle('s'), door('d'), terminal], links: [] }),
    memories: [{ id: 'code', label: 'Code trouvé', kind: 'flag' }],
    reactions: [{ id: 'r', label: 'Ouvrir', when: [{ on: 'memory-changes', memory: 'code' }], do: [{ do: 'set', entity: 'd', input: 'in', value: true }] },
      { id: 'q', label: 'Bip', when: [{ on: 'message', message: 'bip' }], do: [{ do: 'sound', cue: 'click' }] }],
    objectives: { order: 'any', steps: [{ id: 'o', signal: 'code', expected: true }] },
  });
  // Le programme tel que le format le range (accueil avec effets, signal attendu) ; lu par sa forme seule.
  const program = { id: 'prog', entity: 'term', label: 'Console du sas',
    inbound: [{ id: 'in1', on: { on: 'turns-on', entity: 's' }, strategy: 'store' }],
    greeting: [{ id: 'g', text: 'Bonjour', effects: [{ do: 'set-memory', memory: 'code', value: true }, { do: 'send', message: 'bip' }] }] };
  const withEffects = { ...room, terminals: [program] } as unknown as Room;
  const logic = levelLogic(withEffects);
  const line = logic.sections.find(section => section.system === 'terminal')!.lines[0]!;
  expect(line.open).toEqual({ at: 'terminal', entity: 'term' });
  expect(line.detail).toBe('Sur « Terminal » ; écrit « Code trouvé » ; envoie « bip »');
  expect([...line.objects.get('s')!]).toEqual(['listens']);
  const memory = logic.sections.find(section => section.system === 'memory')!.lines[0]!;
  expect(memory.detail).toBe('Drapeau · écrite par terminal « Console du sas » · lue par réaction « Ouvrir », les objectifs');
  expect(logic.sections.find(section => section.system === 'message')!.lines[0]!.detail).toBe('envoyé par terminal « Console du sas » · reçu par réaction « Bip »');
  expect(logic.warnings).toEqual([]);
});

test('synthèse et colonne partagent une lecture par révision, même après recherche et annulation', async () => {
  const { presentationIndex } = await import('../src/apps/automation-editor/presentation-index');
  let reads = 0;
  const index = presentationIndex(room => { reads++; return levelLogic(room); });
  const first = base();
  const second = base({}, [{ from: 'p', to: 'l', input: 'in' }]);
  for (const words of ['', 'a', 'al', 'ala']) filterLogic(index(first), { words });
  expect(reads).toBe(1);
  expect(index(second).total).toBeGreaterThan(index(first).total);
  expect(reads).toBe(3);
  expect(index(first)).toEqual(levelLogic(first));
});

test('les noms recherchés sont communs aux deux vues et suivent le renommage puis son annulation', async () => {
  const { objectNames, presentationIndex } = await import('../src/apps/automation-editor/presentation-index');
  const index = presentationIndex();
  const first = base({}, [{ from: 'p', to: 'l', input: 'in' }]);
  const renamed = { ...first, entities: first.entities.map(item => item.id === 'l' ? { ...item, label: 'Phare nord' } : item) };
  const names = objectNames(index(first), first);
  expect(objectNames(index(first), first)).toBe(names);
  const search = (room: Room) => filterLogic(index(room), { names: objectNames(index(room), room), words: 'phare nord' });
  expect(search(first)).toHaveLength(0);
  expect(search(renamed).length).toBeGreaterThan(0);
  expect(search(first)).toHaveLength(0);
});

test('logique du niveau : les choix d’une étape ZIA et ses mots-clés envoient leurs messages', () => {
  const room = base({
    reactions: [
      { id: 'q', label: 'Question', when: [{ on: 'level-starts' }], do: [{ do: 'zia', text: 'Oui ?', choices: [{ label: 'Oui', send: 'oui' }] }] },
      { id: 'r', label: 'Réponse', when: [{ on: 'message', message: 'oui' }], do: [{ do: 'sound', cue: 'click' }] },
      { id: 'c', label: 'Code', when: [{ on: 'message', message: 'code' }], do: [{ do: 'sound', cue: 'click' }] },
    ],
    ziaKeywords: { entries: [{ id: 'k', words: ['code'], text: 'Le code ?', send: 'code' }] },
  });
  const logic = levelLogic(room);
  const messages = logic.sections.find(section => section.system === 'message')!;
  expect(messages.lines.map(line => line.detail)).toEqual([
    'envoyé par ZIA (mot-clé « k ») · reçu par réaction « Code »',
    'envoyé par réaction « Question » · reçu par réaction « Réponse »',
  ]);
  // The objects of this fixture are wired to nothing: only the messages are looked at here.
  expect(logic.warnings.filter(item => item.open?.at !== 'object')).toEqual([]);
});

test('dialogue de ZIA (DG-1) : section Dialogues, envoyeur des messages, alerte s’il n’est lancé par rien', async () => {
  const { complexeValidesRoom: complexeRoom } = await import('./fixtures/maps/complexe-valides');
  const { levelLogic } = await import('../src/content/level-logic');
  const room = complexeRoom();
  const logic = levelLogic(room);
  const dialogues = logic.sections.find(section => section.system === 'dialogue')!;
  expect(dialogues.lines.map(line => line.key)).toContain('chat-roux-caisse');
  const message = logic.sections.find(section => section.system === 'message')!.lines.find(line => line.key === 'roux-caisse-oui');
  expect(message?.detail).toContain('dialogue « Roux veut une caisse »');
  expect(logic.warnings.some(item => item.text.includes('Roux veut une caisse'))).toBe(false);
  const alone = { ...room, reactions: (room.reactions ?? []).filter(reaction => reaction.id !== 'ia-roux-oui') };
  expect(levelLogic(alone).warnings.some(item => item.text === 'Le dialogue « Roux veut une caisse » n’est lancé par aucune réaction.')).toBe(true);
});

test('un mouvement qu’un personnage joue de lui-même est lancé : niveau « Personnages » sans fausse alerte (FINITION-13)', async () => {
  const { personnagesRoom } = await import('../src/content/maps/personnages');
  const { levelLogic } = await import('../src/content/level-logic');
  const room = personnagesRoom();
  expect(levelLogic(room).warnings.filter(item => item.open?.at === 'animation')).toEqual([]);
  // Taken from its mood, the same animation has nothing to play it.
  const bare = { ...room, entities: room.entities.map(entity => ({ ...entity, modeTraits: undefined })) } as unknown as typeof room;
  expect(levelLogic(bare).warnings.some(item => item.text.startsWith('L’animation « Vaincu'))).toBe(true);
});
