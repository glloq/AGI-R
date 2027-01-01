import { describe, expect, it } from 'vitest';
import type * as z from 'zod/mini';
import { levelTexts, holdsText, lostValues, replaceWords, textAt, textFault, textMatches, withText, writtenText, type LevelText } from '../src/content/level-texts';
import { textMemories, shownText } from '../src/content/live-text';
import { complexeRoom } from '../src/content/maps/complexe';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { niveau3Room } from '../src/content/maps/niveau-3';
import type { Memory } from '../src/content/reactions';
import { roomDocumentSchema, type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { spokenTexts } from '../src/content/spoken-values';
import { opensPanel } from '../src/runtime/affordance';

// ---- The schema, walked: every field where an author may write words ------------------------------

interface Def { type: string; shape?: Record<string, z.core.$ZodType>; element?: z.core.$ZodType; items?: z.core.$ZodType[]; options?: z.core.$ZodType[]; innerType?: z.core.$ZodType; valueType?: z.core.$ZodType; getter?: () => z.core.$ZodType; in?: z.core.$ZodType; checks?: { _zod: { def: { check: string; maximum?: number; format?: string } } }[] }
/** Path of a free text (`entities.*.mechanism.text`) → the longest texts the schema takes there. */
const fields = new Map<string, Set<number>>();
const walked = new Set<string>();
const ids = new Map<unknown, number>();
function walk(schema: z.core.$ZodType, path: string, open: readonly unknown[]) {
  const def = schema._zod.def as unknown as Def;
  // A list of actions inside an action: the same fields again.
  if (open.filter(item => item === schema).length > 1) return;
  if (!ids.has(schema)) ids.set(schema, ids.size);
  const once = `${path}|${ids.get(schema)}`;
  if (walked.has(once)) return;
  walked.add(once);
  const next = [...open, schema];
  if (def.type === 'string') {
    const checks = (def.checks ?? []).map(item => item._zod.def);
    // A pattern: an identifier, a colour… never words (CLERK's display, the only one, is added below).
    if (checks.some(item => item.check === 'string_format') && !/mechanism\.code$|do\.\*.*\.text$/.test(path)) return;
    const max = checks.find(item => item.check === 'max_length')?.maximum;
    if (max === undefined) return;
    fields.set(path, (fields.get(path) ?? new Set()).add(max));
    return;
  }
  for (const [key, value] of Object.entries(def.shape ?? {})) walk(value, path ? `${path}.${key}` : key, next);
  for (const item of [def.element, def.valueType]) if (item) walk(item, `${path}.*`, next);
  for (const item of [...(def.options ?? []), ...(def.innerType ? [def.innerType] : []), ...(def.in ? [def.in] : []), ...(def.getter ? [def.getter()] : [])]) walk(item, path, next);
  for (const item of def.items ?? []) walk(item, `${path}.*`, next);
}
walk(roomDocumentSchema as unknown as z.core.$ZodType, '', []);

/** Inner lists of actions brought back to the list they repeat. */
const flat = (path: string) => path.replace(/^(reactions\.\*\.do\.\*)(\.(then|else|steps|cases\.\*\.steps)\.\*)+/, '$1');
const pattern = (item: LevelText) => flat(item.path.map(key => (typeof key === 'number' ? '*' : key)).join('.'))
  .replace(/^(ziaKeywords\.talk)\.\w+\.lines\.[\w-]+\.(\w+)/, '$1.*.lines.*.$2').replace(/^(ziaKeywords\.fallbacks)\.\w+/, '$1.*');

/**
 * Words of a level the player never reads: names for the author, identifiers without a pattern,
 * answers to type, what is credited. A NEW TEXT FIELD GOES EITHER HERE OR IN `levelTexts`.
 */
const NOT_READ: readonly RegExp[] = [
  /^AI_README$/, /^origin\./,
  // The level's sheet (docs/235): authors and versions, read in the Lab, left out of the game.
  /^identity\./,
  // The author's notes: read in the Lab, left out of the game.
  /^authorNotes\./,
  // Names given by the author, seen in the Lab.
  /^(reactions|dialogues|motions|objectGroups|logicSheets|terminals|terminalScenarios|routes|conveyorLines|factoryLines)\.\*\.(label|group|title|name|note)$/,
  /^ziaReplies\.\*\.label$/, /^ziaKeywords\.families\./, /^animations\./, /^reactions\.\*\.params\./,
  /^dialogues\.\*\.nodes\.\*\.(outs|cases)\.\*\.label$/, /^memories\.\*\.(values\.\*|initial|carry)$/,
  // Followed in the Lab (« Pourquoi ? », « Contrôles du test »), not shown in play.
  /^objectives\./,
  // What the player types, or the logic compares.
  /words\.\*$/, /answers\.\*$/, /^ziaKeywords\.entries\.\*\.words/, /mechanism\.(pattern|result)$/,
  /^reactions\.\*\.(when|if)\b/, /^reactions\.\*\.do\.\*\.(if|until|cases|while)\b.*\.(step|detail|equals)/, /^reactions\.\*\.do\.\*\.(value|params\..*|detail)$/, /\.(step|detail)$/,
  // The sounds and voices.
  /^settings\.(lexicon|soundLibrary|soundFiles|audio)\b/, /mechanism\.music\./,
  // The pieces a gesture of R-01 names.
  /^reactions\.\*\.do\.\*\.action\./,
  // Values of cookies, kept by the browser; the plan's identifiers and names of the author.
  /cookies\.\*\.value$/, /hatchKey/,
  // The old terminal programs: names, words typed, values, tests.
  /^terminals\..*\.(label|group|note|puzzle|prompt|equals|contains|initial|value)$/, /^terminals\..*\.(accept|values|arg)\b/, /^terminalScenarios\./,
];
const ignored = (path: string) => NOT_READ.some(item => item.test(path));

// ---- A level with one text of each kind ----------------------------------------------------------

const answer = { id: 'a', text: ['mot'], await: { message: 'm', text: 'mot', timeoutText: 'mot' }, effects: [{ do: 'print', text: 'mot' }] };
const object = (id: string, mechanism?: unknown, more: object = {}) => ({ id, label: id, ...(mechanism ? { mechanism } : {}), ...more });
const sample = {
  title: 'mot',
  settings: {
    ghostProtocol: { enabled: true, message: 'mot' },
    loading: { title: 'mot', mode: 'mix', transmissions: [{ id: 't', text: 'mot' }], boot: { title: 'mot', text: 'mot' }, robot: { link: 'mot', memory: 'mot', comic: 'mot', battery: 'mot' } },
    browserProtocol: { console: [{ id: 'c', text: 'mot' }], cookies: [] },
  },
  floorPlan: { rooms: [{ id: 'r', label: 'mot' }], storeys: [{ label: 'mot' }], lifts: [{ id: 'l', fake: ['mot'] }] },
  entities: [
    object('affiche', { type: 'decal', content: 'text', text: 'mot', verso: { text: 'mot' } }),
    object('papier', { type: 'decal', content: 'document', document: { title: 'mot', lines: ['mot'] }, verso: { document: { title: 'mot', lines: ['mot'] } } }),
    object('parle', { type: 'speaker', message: 'mot' }), object('clerk', { type: 'clerk', code: 'A1', refusal: 'mot' }), object('fin', { type: 'exit', note: 'mot', answer: 'mot' }),
    object('ecran', { type: 'terminal', prompt: 'mot', answers: ['x'], hint: 'mot', ghost: { answers: ['x'], message: 'mot' } }),
    object('disque', { type: 'item', disk: { label: 'mot', text: 'mot' } }), object('console', { type: 'ai-console', greeting: 'mot' }),
    object('choix', { type: 'selector', labels: ['mot', 'mot'], face: { title: 'mot' } }), object('monte', { type: 'elevator', labels: ['mot'], fake: ['mot'] }),
    object('scores', undefined, { screen: { show: 'scores', scores: { title: 'mot' } } }), object('lu', undefined, { inspect: { title: 'mot', text: 'mot' } }),
  ],
  memories: [{ id: 'm', label: 'mot', kind: 'counter', hud: 'seconds' }],
  reactions: [{ id: 'r', label: 'R', do: [
    { do: 'say', text: 'mot' },
    { do: 'if', then: [{ do: 'lose', text: 'mot' }], else: [{ do: 'terminal', text: 'mot' }] },
    { do: 'choose', cases: [{ steps: [{ do: 'wait' }, { do: 'zia', text: 'mot', choices: [{ label: 'mot', send: 'x' }] }] }] },
    { do: 'repeat', times: 2, steps: [{ do: 'clerk', text: 'MOT' }] },
  ] }],
  dialogues: [{ id: 'd', label: 'D', nodes: [
    { kind: 'choice', id: 'q', text: 'mot', choices: [{ label: 'mot', next: 't' }], nudge: { text: 'mot' } },
    { kind: 'typed', id: 't', text: 'mot', outs: [], nudge: { text: 'mot' } },
    { kind: 'start', id: 's', next: 'n' }, { kind: 'say', id: 'n', text: 'mot', next: 'q' },
  ] }],
  ziaKeywords: { entries: [{ id: 'k', words: ['a'], text: 'mot', replies: ['mot'] }], fallback: 'mot', fallbacks: { bleu: 'mot' },
    talk: { zia: { lines: { salut: { warm: ['mot'], teasing: ['mot'], low: ['mot'], close: ['mot'], again: ['mot'] } } } } },
  ziaReplies: [{ id: 'z', label: 'Z', lines: ['mot'] }],
} as unknown as Room;

describe('Tous les textes du niveau (docs/231)', () => {
  const read = levelTexts(sample);
  const seen = new Set(read.map(pattern));

  it('chaque champ de texte du niveau est dans la liste, ou écarté pour une raison', () => {
    expect(fields.size).toBeGreaterThan(60);
    const paper = (path: string) => /document\.(title|lines\.\*)$/.test(path) && seen.has(path.replace(/\.(title|lines\.\*)$/, ''));
    const missing = [...fields.keys()].map(flat).filter(path => !path.startsWith('terminals.') && !seen.has(path) && !paper(path) && !ignored(path));
    expect([...new Set(missing)], 'un nouveau champ de texte : l’ajouter à levelTexts, ou dire dans NOT_READ pourquoi le joueur ne le lit pas').toEqual([]);
  });

  it('chaque texte garde la longueur que le niveau accepte', () => {
    const known = new Map<string, Set<number>>();
    for (const [path, sizes] of fields) known.set(flat(path), new Set([...known.get(flat(path)) ?? [], ...sizes]));
    const wrong = read.filter(item => !item.paper && !known.get(pattern(item))?.has(item.max)).map(item => `${pattern(item)} : ${item.max}, pas ${[...known.get(pattern(item)) ?? []].join('/')}`);
    expect(wrong).toEqual([]);
  });

  it('les anciens programmes de terminal sont lus en entier', () => {
    const program = { id: 'p', entity: 'ecran', label: 'P', prompt: '>', offText: 'mot', lockedText: 'mot', approach: { refusal: 'mot' }, greeting: [answer], unknown: [answer],
      topics: [{ id: 't', label: 'T', response: answer }], help: { mode: 'custom', text: 'mot' }, hints: [{ id: 'h', text: 'mot' }], inbound: [{ id: 'i', response: answer }],
      commands: [{ id: 'c', name: 'x', description: 'mot', args: { usage: 'mot', values: ['x'] }, lockedText: 'mot', exhaustedText: 'mot', argsText: 'mot', responses: [answer], otherwise: answer }],
      dialogues: [{ id: 'd', label: 'D', nodes: [{ type: 'choice', text: 'mot', choices: [{ id: 'o', label: 'mot' }] }, { type: 'input', failText: 'mot' }] }] };
    const found = levelTexts({ ...sample, terminals: [program] } as unknown as Room).filter(item => item.path[0] === 'terminals');
    const shapes = new Set(found.map(pattern));
    const missing = [...fields.keys()].filter(path => path.startsWith('terminals.') && !ignored(path))
      // The same answer, wherever the program holds one: its last fields tell.
      .filter(path => !shapes.has(path) && !found.some(item => path.split('.').slice(-2).join() === pattern(item).split('.').slice(-2).join()));
    expect(missing).toEqual([]);
    for (const item of found) expect(fields.get(pattern(item)) ?? new Set([item.max]), pattern(item)).toContain(item.max);
  });

  it('les noms montrés en jeu sont ceux des objets qui ouvrent une fenêtre, et des haut-parleurs', () => {
    const room = roomSchema.parse(complexeRoom()) as Room;
    const named = new Set(levelTexts(room).filter(item => item.kind === 'name').map(item => room.entities[item.path[1] as number]!.id));
    for (const entity of room.entities) {
      if (entity.mechanism?.type === 'speaker') expect(named).toContain(entity.id);
      else expect(named.has(entity.id), entity.id).toBe(opensPanel(entity) && entity.inspect?.title === undefined);
    }
  });

  it('une conversation se lit dans l’ordre, avec qui parle et son nœud', () => {
    const talk = read.filter(item => item.group === 'dialogue:d');
    expect(talk.map(item => item.what)).toEqual(['Message', 'Question', 'Réponse 1 du joueur', 'Relance', 'Question', 'Relance']);
    expect(talk[0]).toMatchObject({ who: 'zia', open: { at: 'dialogue', id: 'd', node: 'n' } });
  });

  it.each([['Complexe', complexeRoom], ['niveau 1', niveau1Room], ['niveau 2', niveau2Room], ['niveau 3', niveau3Room]] as const)('%s : chaque texte se corrige à sa place, seul, et le niveau reste valide', (_name, make) => {
    const room = roomSchema.parse(make()) as Room;
    const texts = levelTexts(room);
    expect(texts.length).toBeGreaterThan(3);
    expect(new Set(texts.map(item => item.key)).size).toBe(texts.length);
    let next = room;
    for (const item of texts) {
      expect(holdsText(room, item), item.key).toBe(true);
      expect(textFault(item, item.text), item.key).toBeUndefined();
      expect(writtenText(item, shownText(item.text, room.memories), room.memories), item.key).toBe(item.text.trim());
      expect(withText(room, item, item.text)).toEqual(room);
      if (item.path[0] !== 'floorPlan') next = withText(next, item, replaceWords(item.text, 'e', 'a').text);
    }
    expect(roomSchema.safeParse(next).error?.issues ?? []).toEqual([]);
    expect(next.entities.map(entity => entity.position)).toEqual(room.entities.map(entity => entity.position));
  });
});

describe('Corriger un texte', () => {
  const memories = [{ id: 'cartons', label: 'Cartons restants', kind: 'counter' }, { id: 'etape', label: 'Étape', kind: 'flag' }] as unknown as Memory[];
  const say = levelTexts(sample).find(item => item.what === 'Message' && item.kind === 'message')!;
  const at = (what: string) => levelTexts(sample).find(item => item.what === what)!;

  it('la valeur d’une mémoire reste la même, partout, ce que disent les IA compris', () => {
    const stored = 'Il rest {cartons} cartons.';
    expect(shownText(stored, memories)).toBe('Il rest {Cartons restants} cartons.');
    for (const item of [say, at('Question'), at('Relance')]) {
      const text = writtenText({ ...item, text: stored }, 'Il reste {Cartons restants} cartons.', memories);
      expect(text).toBe('Il reste {cartons} cartons.');
      expect(textMemories(text)).toEqual(['cartons']);
      expect(lostValues(stored, text, memories)).toEqual([]);
    }
    expect(lostValues(stored, 'Il reste des cartons.', memories)).toEqual(['{Cartons restants}']);
  });

  it('« + valeur » est offert dans tout ce que dit une IA (docs/214)', () => {
    for (const room of [sample, complexeRoom(), niveau1Room(), niveau2Room(), niveau3Room()]) {
      const offered = levelTexts(room).filter(item => item.values).map(item => item.text);
      expect(spokenTexts(room).map(item => item.text).filter(text => !offered.includes(text))).toEqual([]);
    }
    expect(levelTexts(complexeRoom()).filter(item => item.what.includes('du joueur') && item.values)).toEqual([]);
  });

  it('remplacer un mot ne touche jamais une valeur', () => {
    expect(replaceWords('Cartons : {Cartons restants}, Cartons', 'Cartons', 'Colis')).toEqual({ text: 'Colis : {Cartons restants}, Colis', count: 2 });
    expect(replaceWords('a.b', '.', '$&')).toEqual({ text: 'a$&b', count: 1 });
    expect(replaceWords('mot', '', 'x').count).toBe(0);
  });

  it('chercher ignore accents, majuscules et forme de l’apostrophe', () => {
    expect(textMatches('L’étage est FERMÉ', "l'etage est ferme")).toBe(true);
  });

  it('dit pourquoi un texte ne va pas', () => {
    expect(textFault(say, '  ')).toContain('ne se vide pas');
    expect(textFault(say, 'x'.repeat(201))).toContain('200 au plus');
    expect(textFault(at('Texte'), 'a\nb\nc\nd\ne')).toContain('4 au plus');
    expect(textFault(at('Texte'), `ok\n${'x'.repeat(41)}`)).toContain('Ligne 2');
    expect(textFault(at('Texte'), `{etape}${'x'.repeat(36)}`)).toBeUndefined();
    expect(textFault(at('Code affiché'), 'é')).toContain('majuscules');
    expect(textFault(at('Papier (titre, puis lignes)'), '\nligne')).toContain('titre');
  });

  it('un papier se corrige comme une page', () => {
    const page = at('Papier (titre, puis lignes)');
    expect(textAt(withText(sample, page, 'Titre\n\nligne'), page.path)).toEqual({ title: 'Titre', lines: ['', 'ligne'] });
  });

  it('un texte d’une seule ligne le reste', () => {
    expect(writtenText(say, 'un \n deux')).toBe('un deux');
    expect(writtenText(at('Texte'), 'un\ndeux')).toBe('un\ndeux');
  });
});
