import { describe, expect, it } from 'vitest';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';
import { lintTerminals } from '../src/content/terminal-lint';
import { refChoices, termKinds } from '../src/content/terminal-parts';
import { blockSentence, conditionSentence, topicSentence } from '../src/content/terminal-sentences';
import { applyStarter, blockFromTopic, blockReaders, conversationForTopic, starterCondition, topicStarters } from '../src/content/terminal-threads';
import { addElement, setProgram, usesOf } from '../src/content/terminal-edit';
import { blockCycle, expandedTerms, type TerminalProgramInput } from '../src/content/terminals';
import { TerminalEngine } from '../src/runtime/terminal-engine';
import { TerminalSimulator } from '../src/runtime/terminal-sim';

/**
 * Threads of discussion (docs/49): what the level's terminal tells, and when — first visit, the
 * robot in a zone, a puzzle solved, a step of the objectives — written as conditions made of
 * reusable blocks.
 */

type Extra = Partial<Pick<TerminalProgramInput, 'topics' | 'blocks' | 'dialogues' | 'greeting' | 'start'>>;

/** The demo room with a zone by the console, two objectives, and the threads given. */
function roomWith(extra: Extra): Room {
  const base = terminalsLabRoom();
  const program = base.terminals![0]!;
  return roomSchema.parse({
    ...base,
    entities: [...base.entities,
      { id: 'console-zone', label: 'Devant la console', position: [-1.6, 0.5, -2.0], size: [1.2, 1, 1], color: '#44aa88', solid: false, mechanism: { type: 'zone' } }],
    objectives: { order: 'sequence', steps: [
      { id: 'door-step', label: 'Ouvrir la porte', signal: 'door-open', expected: true },
      { id: 'plate-step', label: 'Monter sur la plaque', signal: 'center-plate', expected: true },
    ] },
    terminals: [{ ...program, greeting: [], start: undefined, topics: [], blocks: [], ...extra, dialogues: [...program.dialogues, ...(extra.dialogues ?? [])] }],
  });
}

const said = (sim: TerminalSimulator) => sim.lines.map(line => line.text).join('\n');
const say = (id: string, text: string, extra: Record<string, unknown> = {}) => ({ id, text: [text], ...extra });

describe('fils de discussion (docs/49)', () => {
  it('à la connexion : le premier fil vrai, par priorité ; « une seule fois » ; première rencontre puis retour', () => {
    const room = roomWith({ topics: [
      { id: 'again', label: 'Retour', when: 'connection', once: false, response: say('r', 'Te revoilà.') },
      { id: 'first', label: 'Première rencontre', when: 'connection', priority: 10, if: { count: 'visits', compare: 'equal', value: 1 }, response: say('r', 'Enchantée, R-01.') },
    ] });
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'connect' });
    expect(said(sim)).toContain('Enchantée, R-01.');
    expect(said(sim)).not.toContain('Te revoilà.');
    sim.act({ do: 'disconnect' });
    sim.act({ do: 'connect' });
    expect(said(sim).match(/Te revoilà\./g)).toHaveLength(1);
    sim.act({ do: 'disconnect' });
    sim.act({ do: 'connect' });
    // « Retour » is not « once »: told at every connection where it applies.
    expect(said(sim).match(/Te revoilà\./g)).toHaveLength(2);
    expect(sim.engine.toldTopics).toEqual(['first', 'again']);
  });

  it('dès que : le robot entre dans une zone pendant la session, le fil est raconté tout de suite', () => {
    const room = roomWith({ topics: [
      { id: 'near', label: 'Le robot s’approche', when: 'live', if: { zone: 'console-zone', is: true }, response: say('r', 'Tu es tout près de moi.') },
    ] });
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'connect' });
    expect(said(sim)).not.toContain('tout près');
    sim.act({ do: 'signal', entity: 'console-zone', value: true });
    expect(said(sim)).toContain('Tu es tout près de moi.');
    // Leaving and coming back: told once (the default).
    sim.act({ do: 'signal', entity: 'console-zone', value: false });
    sim.act({ do: 'signal', entity: 'console-zone', value: true });
    expect(said(sim).match(/tout près/g)).toHaveLength(1);
  });

  it('dès que, hors connexion : l’énigme résolue est gardée pour la prochaine connexion', () => {
    const room = roomWith({ topics: [
      { id: 'solved', label: 'Porte ouverte', when: 'live', if: { memory: 'door-open', is: true }, response: say('r', 'Bravo pour la porte !', { face: 'proud' }) },
    ] });
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'signal', entity: 'door-open', value: true });
    sim.act({ do: 'wait', seconds: 0.5 });
    expect(said(sim)).not.toContain('Bravo');
    sim.act({ do: 'connect' });
    expect(said(sim)).toContain('Bravo pour la porte !');
  });

  it('dès que, pendant une conversation : le fil attend qu’elle se termine', () => {
    const room = roomWith({
      start: 'welcome',
      topics: [{ id: 'plate', label: 'Plaque', when: 'live', if: { zone: 'center-plate', is: true }, response: say('r', 'Quelqu’un sur la plaque !') }],
    });
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'connect' });
    const view = sim.engine.view();
    expect(view.choices.length).toBeGreaterThan(0);
    sim.act({ do: 'signal', entity: 'center-plate', value: true });
    expect(said(sim)).not.toContain('Quelqu’un sur la plaque');
    // The conversation ends (« Au revoir » or its last choice): the thread is told then.
    const bye = view.choices.at(-1)!;
    sim.act({ do: 'choose', choice: bye.id });
    while (sim.engine.view().choices.length) sim.act({ do: 'choose', choice: sim.engine.view().choices.at(-1)!.id });
    expect(said(sim)).toContain('Quelqu’un sur la plaque !');
  });

  it('une étape des objectifs atteinte, lue comme une condition ; un fil peut ouvrir une conversation', () => {
    const room = roomWith({
      dialogues: [{ id: 'after-door', label: 'Après la porte', nodes: [{ id: 'm', type: 'message', text: ['La suite est derrière la porte.'] }] }],
      topics: [{ id: 'step', label: 'Objectif atteint', when: 'connection', if: { objective: 'door-step', done: true }, response: { id: 'r', text: [], goto: { dialogue: 'after-door' } } }],
    });
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'connect' });
    expect(said(sim)).not.toContain('La suite');
    sim.act({ do: 'disconnect' });
    sim.act({ do: 'signal', entity: 'door-open', value: true });
    sim.act({ do: 'connect' });
    expect(said(sim)).toContain('La suite est derrière la porte.');
    expect(sim.timeline.some(event => event.text === 'terminal.topic step')).toBe(true);
  });

  it('un bloc nommé se réutilise ; un fil déjà raconté se lit ; un cycle de blocs est refusé', () => {
    const room = roomWith({
      blocks: [
        { id: 'ready', label: 'Porte ouverte et robot devant', if: { all: [{ memory: 'door-open', is: true }, { zone: 'console-zone', is: true }] } },
        { id: 'ready-twice', label: 'Prêt (relu)', if: { block: 'ready', is: true } },
      ],
      topics: [
        { id: 'go', label: 'Allons-y', when: 'live', if: { block: 'ready-twice', is: true }, response: say('r', 'On peut y aller.') },
        { id: 'then', label: 'Ensuite', when: 'live', if: { topic: 'go', told: true }, response: say('r', 'Je t’attends de l’autre côté.') },
      ],
    });
    const program = room.terminals![0]!;
    // The thread listens to what its blocks read, through a block of blocks: the memory and the zone.
    expect([...expandedTerms(program, program.topics[0]!.if)]).toEqual([
      { block: 'ready-twice', is: true }, { block: 'ready', is: true }, { memory: 'door-open', is: true }, { zone: 'console-zone', is: true }]);
    const sim = new TerminalSimulator(room, program);
    sim.act({ do: 'connect' });
    sim.act({ do: 'signal', entity: 'door-open', value: true });
    expect(said(sim)).not.toContain('On peut y aller');
    sim.act({ do: 'signal', entity: 'console-zone', value: true });
    expect(said(sim)).toContain('On peut y aller.');
    sim.act({ do: 'wait', seconds: 0.5 });
    expect(said(sim)).toContain('Je t’attends de l’autre côté.');

    const looping = structuredClone(room) as Room & { terminals: { blocks: { if: unknown }[] }[] };
    looping.terminals[0]!.blocks[0]!.if = { block: 'ready-twice', is: true };
    expect(blockCycle(looping.terminals[0] as never, 'ready')).toEqual(['ready', 'ready-twice', 'ready']);
    const result = roomSchema.safeParse(looping);
    expect(result.success).toBe(false);
    expect(result.error!.issues.map(issue => issue.message).join('\n')).toMatch(/se lit lui-même/);
  });

  it('valide les références : zone qui ne détecte pas, objectif, bloc, fil absents', () => {
    const result = roomSchema.safeParse({
      ...roomWith({}),
      terminals: [{ ...roomWith({}).terminals![0]!, topics: [
        { id: 'a', label: 'A', if: { all: [{ zone: 'door-lamp', is: true }, { objective: 'nope', done: true }, { block: 'nope', is: true }, { topic: 'nope', told: true }] }, response: say('r', '…') },
      ] }],
    });
    expect(result.success).toBe(false);
    const messages = result.error!.issues.map(issue => issue.message).join('\n');
    expect(messages).toMatch(/ne détecte pas le robot/);
    expect(messages).toMatch(/étape d’objectif absente/);
    expect(messages).toMatch(/bloc absent/);
    expect(messages).toMatch(/fil absent/);
  });

  it('sauvegarde : les fils racontés sont gardés ; un état d’avant v45 se restaure', () => {
    const room = roomWith({ topics: [{ id: 'first', label: 'Première', response: say('r', 'Bonjour.') }] });
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'connect' });
    const saved = sim.engine.snapshot();
    expect(saved.told).toEqual(['first']);
    const host = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined, carries: () => false, disk: () => null, capability: () => false, powered: () => true, global: () => undefined, setGlobal: () => {}, send: () => {}, writeMemory: () => {}, clipCommand: () => {}, sound: () => {}, output: () => {}, power: () => {}, event: () => {} };
    const engine = new TerminalEngine(room.terminals![0]!, host);
    expect(engine.restore(saved)).toBe(true);
    expect(engine.toldTopics).toEqual(['first']);
    const older = structuredClone(saved) as Record<string, unknown>;
    delete older.told; delete older.pending; delete older.armed;
    expect(engine.restore(older)).toBe(true);
    expect(engine.toldTopics).toEqual([]);
  });

  it('Automatiser peut réagir à un fil raconté ; v44 → v45 ne change que la version (puis v46, docs/50)', () => {
    const room = roomWith({ topics: [{ id: 'first', label: 'Première', response: say('r', 'Bonjour.') }] });
    const parsed = roomSchema.safeParse({ ...room, reactions: [...room.reactions!, { id: 'on-topic', label: 'Fil raconté', when: [{ on: 'terminal', terminal: 'maintenance', event: 'topic', detail: 'first' }], do: [{ do: 'set-memory', memory: 'access', value: true }] }] });
    expect(parsed.success).toBe(true);
    const old = { ...terminalsLabRoom(), schemaVersion: 44 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
  });
});

describe('fils de discussion : catalogue, phrases, vérification (docs/49, F2)', () => {
  it('les pièces de condition lisent les autres onglets : zones, objectifs, blocs, fils, portes logiques du câblage', () => {
    const base = roomWith({
      blocks: [{ id: 'ready', label: 'Prêt', if: { zone: 'console-zone', is: true } }],
      topics: [{ id: 'first', label: 'Première rencontre', response: say('r', 'Bonjour.') }],
    });
    const room = roomSchema.parse({ ...base, entities: [...base.entities,
      { id: 'both', label: 'Porte et plaque', position: [0, 0.05, 1], size: [0.1, 0.1, 0.1], color: '#486572', solid: false, mechanism: { type: 'and' } }] });
    const context = { room, program: room.terminals![0]! };
    for (const key of ['zone', 'objective', 'block', 'topic']) expect(termKinds.some(kind => kind.key === key)).toBe(true);
    expect(refChoices(context, 'zone').map(([id]) => id)).toEqual(['center-plate', 'console-zone']);
    expect(refChoices(context, 'objective')).toEqual([['door-step', 'Ouvrir la porte'], ['plate-step', 'Monter sur la plaque']]);
    expect(refChoices(context, 'block')).toEqual([['ready', 'Prêt']]);
    expect(refChoices(context, 'topic')).toEqual([['first', 'Première rencontre']]);
    // A gate of the wiring is offered after the objects and the memories: reused, not rewritten.
    expect(refChoices(context, 'signal-flag').at(-1)).toEqual(['both', 'Porte et plaque (câblage)']);
  });

  it('une condition, un fil, un bloc se lisent en une phrase', () => {
    const room = roomWith({
      blocks: [{ id: 'ready', label: 'Prêt', if: { all: [{ memory: 'door-open', is: true }, { any: [{ zone: 'console-zone', is: true }, { not: { objective: 'plate-step', done: true } }] }] } }],
      topics: [
        { id: 'first', label: 'Première', priority: 10, if: { count: 'visits', compare: 'equal', value: 1 }, response: say('r', 'Enchantée.') },
        { id: 'go', label: 'Allons-y', when: 'live', if: { block: 'ready', is: true }, once: false, response: { id: 'r', text: [], goto: { dialogue: 'welcome' } } },
      ],
    });
    const program = room.terminals![0]!;
    expect(blockSentence(room, program, program.blocks[0]!)).toBe('« Prêt » = « Porte ouverte » est à oui et (le robot est dans « Devant la console » ou pas : l’étape « Monter sur la plaque » est atteinte)');
    expect(topicSentence(room, program, program.topics[0]!)).toBe('À la connexion, si visites du terminal : vaut 1 : répond « Enchantée. » (une seule fois, priorité 10)');
    expect(topicSentence(room, program, program.topics[1]!)).toMatch(/^Dès que « Prêt » est vrai : ouvre la conversation « .+ » \(à chaque fois\)$/);
    expect(conditionSentence(room, program, { topic: 'first', told: false })).toBe('le fil « Première » n’a pas encore été raconté');
    expect(conditionSentence(room, program, undefined)).toBe('toujours');
  });

  it('vérifier : « dès que » sans condition, bloc jamais lu, fil caché par un autre', () => {
    const room = roomWith({
      blocks: [{ id: 'unused', label: 'Inutile', if: { zone: 'console-zone', is: true } }],
      topics: [
        { id: 'always', label: 'Toujours', priority: 5, once: false, response: say('r', 'Salut.') },
        { id: 'hidden', label: 'Caché', priority: 1, response: say('r', 'Jamais.') },
        { id: 'now', label: 'Tout de suite', when: 'live', response: say('r', 'Maintenant.') },
      ],
    });
    const messages = lintTerminals(room).map(item => item.message).join('\n');
    expect(messages).toMatch(/« Tout de suite » est « dès que » sans condition/);
    expect(messages).toMatch(/« Inutile » n’est lu par aucun fil/);
    expect(messages).toMatch(/« Caché » n’est jamais raconté : « Toujours »/);
  });
});

describe('fils de discussion : construire sans écrire (docs/49, F3)', () => {
  const base = () => roomWith({ topics: [{ id: 'one', label: 'Un', response: say('r', 'Bonjour R-01.') }] });

  it('chaque déclencheur rapide donne un fil valide, ou dit ce qui manque', () => {
    const room = base();
    const outcome: Record<string, string> = {};
    for (const starter of topicStarters) {
      try {
        const program = applyStarter({ room, program: room.terminals![0]! }, 0, starter.key);
        expect(program.topics[0]!.when).toBe(starter.when);
        outcome[starter.key] = roomSchema.safeParse(setProgram(room, program)).success ? 'valid' : 'invalid';
      } catch (error) { outcome[starter.key] = (error as Error).message; }
    }
    // No block yet, no other thread: said in words; everything else is ready to use.
    expect(outcome.block).toMatch(/aucun bloc logique/);
    expect(outcome.after).toMatch(/Aucun autre fil/);
    for (const key of ['first-visit', 'return', 'zone', 'solved', 'objective', 'message', 'time']) expect(outcome[key], key).toBe('valid');
    expect(starterCondition({ room, program: room.terminals![0]! }, 'zone')).toEqual({ zone: 'center-plate', is: true });
  });

  it('« Garder comme bloc logique » : la condition devient un bloc nommé, lu par le fil, réutilisable', () => {
    const room = roomWith({ topics: [{ id: 'near', label: 'Près', when: 'live', if: { all: [{ zone: 'console-zone', is: true }, { memory: 'door-open', is: true }] }, response: say('r', 'Tu es là.') }] });
    const { program, id } = blockFromTopic(room.terminals![0]!, 0);
    expect(program.blocks).toEqual([{ id, label: 'Condition de « Près »', if: { all: [{ zone: 'console-zone', is: true }, { memory: 'door-open', is: true }] } }]);
    expect(program.topics[0]!.if).toEqual({ block: id, is: true });
    const parsed = roomSchema.parse(setProgram(room, program));
    expect(usesOf(parsed.terminals![0]!, 'blocks', id)).toEqual(['condition : topics › 0 › if']);
    expect(blockReaders(parsed.terminals![0]!, id)).toEqual(['le fil « Près »']);
    // Same behaviour as before: told when both are true.
    const sim = new TerminalSimulator(parsed, parsed.terminals![0]!);
    sim.act({ do: 'connect' });
    sim.act({ do: 'signal', entity: 'console-zone', value: true });
    expect(said(sim)).not.toContain('Tu es là.');
    sim.act({ do: 'signal', entity: 'door-open', value: true });
    expect(said(sim)).toContain('Tu es là.');
    expect(() => blockFromTopic(program, 0)).toThrow(/déjà un bloc/);
    expect(() => blockFromTopic(base().terminals![0]!, 0)).toThrow(/pas de condition/);
  });

  it('« Créer une conversation » : les mots du fil passent dans une conversation qu’il ouvre', () => {
    const room = base();
    const { program, id } = conversationForTopic(room.terminals![0]!, 0);
    expect(program.topics[0]!.response).toMatchObject({ text: [], goto: { dialogue: id } });
    const parsed = roomSchema.parse(setProgram(room, program));
    const sim = new TerminalSimulator(parsed, parsed.terminals![0]!);
    sim.act({ do: 'connect' });
    expect(said(sim).match(/Bonjour R-01\./g)).toHaveLength(1);
  });

  it('un fil et un bloc vierges sont valides tels quels', () => {
    const room = base();
    let program = addElement(room.terminals![0]!, 'topics').program;
    program = addElement(program, 'blocks').program;
    expect(roomSchema.safeParse(setProgram(room, program)).success).toBe(true);
  });
});

describe('fils de la salle de démonstration (docs/49)', () => {
  it('porte ouverte avec autorisation → fil raconté ; à la connexion suivante, le rappel du diagnostic', () => {
    const room = terminalsLabRoom();
    const sim = new TerminalSimulator(room, room.terminals![0]!);
    sim.act({ do: 'connect' });
    sim.act({ do: 'signal', entity: 'access', value: true });
    expect(said(sim)).not.toContain('Porte de maintenance ouverte');
    sim.act({ do: 'signal', entity: 'door-open', value: true });
    expect(said(sim)).toContain('Porte de maintenance ouverte. Il reste le diagnostic.');
    sim.act({ do: 'disconnect' });
    sim.act({ do: 'connect' });
    expect(said(sim)).toContain('Rappel : le diagnostic attend la disquette de maintenance.');
  });
});
