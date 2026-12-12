import { describe, expect, it } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import {
  addConsoleFaces, addElement, addNode, blankElement, getIn, messageTable, renameMessage, setIn, setProgram,
} from '../src/content/terminal-edit';
import { copyNodes, linkNodes, moveNodesBy, nodeOutputs, nodesNamedFrom, pasteNodes, removeNodes, renameNode, setNodeOutput } from '../src/content/terminal-nodes';
import {
  addToCondition, blankPart, conditionAt, conditionDepth, effectKinds, emptyText, inboundTriggerKinds, kindOf, nodeFieldKinds, parseNumber,
  refChoices, replaceCondition, scenarioStepKinds, setGroupMode, setPartField, termKinds, toggleNot, valueShape,
  type PartKind, type PartsContext,
} from '../src/content/terminal-parts';
import { gameTerminals, type Dialogue, type DialogueNode, type TerminalCondition, type TerminalProgram } from '../src/content/terminals';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';

/** The Lab's terminal room, with a counter and a memory with steps, and a number and a text variable. */
function room(): Room {
  const base = terminalsLabRoom();
  const memories = [...(base.memories ?? []),
    { id: 'tries', label: 'Essais', kind: 'counter' as const, min: 0, max: 9, initial: 0 },
    { id: 'phase', label: 'Phase', kind: 'steps' as const, values: ['avant', 'pendant', 'après'] }];
  const terminals = base.terminals!.map((program, index) => (index === 0 ? {
    ...program,
    variables: [...program.variables, { id: 'score', label: 'Score', kind: 'number' as const, scope: 'terminal' as const }, { id: 'nom', label: 'Nom', kind: 'text' as const, scope: 'session' as const },
      { id: 'vu', label: 'Vu', kind: 'flag' as const, scope: 'game' as const }],
    // v45 (docs/49): a named block and a thread, read by the terms « Bloc logique » and « Fil déjà raconté ».
    blocks: [{ id: 'pret', label: 'Prêt', if: { zone: 'center-plate', is: true } }],
    topics: [{ id: 'hello', label: 'Bonjour', response: { id: 'r', text: ['Bonjour.'] } }],
  } : program));
  const objectives = { order: 'any', steps: [{ id: 'door-step', label: 'Ouvrir la porte', signal: 'door-open', expected: true }] };
  return valid({ ...base, memories, terminals, objectives });
}
function valid(candidate: unknown): Room {
  const result = roomSchema.safeParse(candidate);
  if (!result.success) throw new Error(result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('\n'));
  return result.data;
}
const isValid = (candidate: unknown) => roomSchema.safeParse(candidate).success;
const context = (current: Room, index = 0): PartsContext => ({ room: current, program: current.terminals![index]! });
const withProgram = (current: Room, program: TerminalProgram) => setProgram(current, program);

/** A part of every kind: valid in the level's program, or refused in words. */
function eachKind(kinds: readonly PartKind[], place: (current: Room, index: number, part: Record<string, unknown>) => unknown) {
  const current = room();
  const outcome: Record<string, 'valid' | string> = {};
  for (const kind of kinds) {
    let result = '';
    for (const index of [0]) {
      try {
        const part = blankPart(context(current, index), kind);
        expect(kindOf(kinds, part)?.key).toBe(kind.key);
        if (isValid(place(current, index, part))) { result = 'valid'; break; }
        result ||= 'invalid';
      } catch (error) {
        result ||= (error as Error).message;
      }
    }
    outcome[kind.key] = result;
  }
  return outcome;
}

describe('formulaires de la page « Terminaux » : catalogue des parties', () => {
  it('les 24 effets : chacun donne une salle valide, ou un refus qui dit ce qui manque', () => {
    expect(effectKinds).toHaveLength(24);
    const outcome = eachKind(effectKinds, (current, index, effect) => {
      const program = current.terminals![index]!;
      const dialogue = program.dialogues[0]!;
      const node = { id: 'essai', type: 'action', effects: [effect] } as DialogueNode;
      return withProgram(current, { ...program, dialogues: [{ ...dialogue, nodes: [...dialogue.nodes, node] }, ...program.dialogues.slice(1)] });
    });
    // The room has no animation: « Jouer » and « Arrêter » say so. The level's terminal is a
    // console: « Sortie oui / non » (a plain terminal's own output) is refused by the schema.
    expect(outcome.play).toContain(emptyText('clip'));
    expect(outcome.stop).toContain(emptyText('clip'));
    expect(outcome.output).toBe('invalid');
    for (const [key, result] of Object.entries(outcome)) if (!['play', 'stop', 'output'].includes(key)) expect(result, key).toBe('valid');
    // On a plain terminal, the same effect fits.
    const base = room();
    const spare = { id: 'spare', label: 'Terminal', position: [3, 0.3, 0], size: [0.4, 0.6, 0.3], color: '#56636b', solid: true,
      mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['1'] } } as Room['entities'][number];
    const program = { ...base.terminals![0]!, entity: 'spare' };
    const dialogue = program.dialogues[0]!;
    expect(isValid({ ...base, entities: [...base.entities, spare], terminals: [{ ...program,
      dialogues: [{ ...dialogue, nodes: [...dialogue.nodes, { id: 'essai', type: 'action', effects: [{ do: 'output', value: true }] } as DialogueNode] }, ...program.dialogues.slice(1)] }] })).toBe(true);
  });

  it('les termes de condition : chacun valide, ou refusé faute de ce qu’il nomme', () => {
    const outcome = eachKind(termKinds, (current, index, term) => {
      const program = current.terminals![index]!;
      const dialogue = program.dialogues[0]!;
      return withProgram(current, { ...program, dialogues: [{ ...dialogue, nodes: [...dialogue.nodes, { id: 'si', type: 'condition', if: term as TerminalCondition }] }, ...program.dialogues.slice(1)] });
    });
    expect(outcome.clip).toContain(emptyText('clip'));
    for (const [key, result] of Object.entries(outcome)) if (key !== 'clip') expect(result, key).toBe('valid');
  });

  it('déclencheurs des réactions entrantes et étapes de scénario', () => {
    const triggers = eachKind(inboundTriggerKinds, (current, index, on) => {
      const program = current.terminals![index]!;
      const inbound = { ...blankElement(program, 'inbound'), on } as TerminalProgram['inbound'][number];
      return withProgram(current, addElement(program, 'inbound', inbound).program);
    });
    expect(Object.values(triggers).every(result => result === 'valid')).toBe(true);
    const steps = eachKind(scenarioStepKinds, (current, index, step) => ({
      ...current,
      terminalScenarios: current.terminalScenarios!.map((scenario, at) => (at === 0 ? { ...scenario, terminal: current.terminals![index]!.id, steps: [...scenario.steps, step] } : scenario)),
    }));
    for (const [key, result] of Object.entries(steps)) expect(result, key).toBe('valid');
  });

  it('les champs qui suivent un autre champ repartent : valeur d’une mémoire, nœud d’un dialogue', () => {
    const current = room();
    const parts = context(current);
    const setMemory = effectKinds.find(kind => kind.key === 'set-memory')!;
    let effect = blankPart(parts, setMemory, {});
    expect(effect).toEqual({ do: 'set-memory', memory: 'access', value: true });
    effect = setPartField(parts, setMemory, effect, 'memory', 'tries');
    expect(effect.value).toBe(1);
    effect = setPartField(parts, setMemory, effect, 'memory', 'phase');
    expect(effect.value).toBe('avant');
    expect(valueShape(parts, setMemory.fields[1] as Extract<PartKind['fields'][number], { type: 'value' }>, effect)).toEqual({ type: 'enum', values: [['avant', 'avant'], ['pendant', 'pendant'], ['après', 'après']] });
    const goto = effectKinds.find(kind => kind.key === 'goto')!;
    let jump = blankPart(parts, goto);
    jump = setPartField(parts, goto, jump, 'node', refChoices(parts, 'node', jump)[1]![0]);
    expect(jump.node).toBeDefined();
    jump = setPartField(parts, goto, jump, 'dialogue', 'login');
    expect(jump.node).toBeUndefined();
    // Changing kind keeps what still fits.
    const play = { do: 'enable-command', command: 'diag' };
    expect(blankPart(parts, effectKinds.find(kind => kind.key === 'disable-command')!, play)).toEqual({ do: 'disable-command', command: 'diag' });
    // A scenario reads a step memory as its number.
    const expectMemory = scenarioStepKinds.find(kind => kind.key === 'expect-memory')!;
    expect(setPartField(parts, expectMemory, blankPart(parts, expectMemory), 'memory', 'phase').value).toBe(1);
    expect(parseNumber('2,5')).toBe(2.5);
    expect(parseNumber('')).toBeUndefined();
    expect(Object.keys(nodeFieldKinds)).toEqual(['emit', 'wait-signal', 'wait', 'animation', 'sound', 'set-var', 'mode', 'call', 'zia']);
  });

  it('arbre de conditions : ajouter, grouper, NON, changer de groupe, retirer', () => {
    const a = { var: 'vu', is: true } as TerminalCondition;
    const b = { count: 'visits', compare: 'at-least', value: 2 } as TerminalCondition;
    const c = { mode: 'command' } as TerminalCondition;
    let tree = addToCondition(undefined, [], a);
    expect(tree).toEqual(a);
    tree = addToCondition(tree, [], b);
    expect(tree).toEqual({ all: [a, b] });
    tree = addToCondition(tree, [], { any: [c] });
    tree = toggleNot(tree, [1])!;
    expect(conditionAt(tree, [1, 'not'])).toEqual(b);
    tree = setGroupMode(tree, [], 'any')!;
    expect('any' in tree).toBe(true);
    expect(conditionDepth(tree)).toBe(2);
    tree = replaceCondition(tree, [2, 0], undefined)!;
    expect(tree).toEqual({ any: [a, { not: b }] });
    tree = toggleNot(tree, [1])!;
    expect(replaceCondition(replaceCondition(tree, [0], undefined), [0], undefined)).toBeUndefined();
    expect(() => setGroupMode(a, [], 'all')).toThrow(/groupe/);
  });
});

describe('formulaires : sorties des nœuds et nœuds par lots', () => {
  const dialogue: Dialogue = {
    id: 'd', label: 'D', nodes: [
      { id: 'ask', type: 'input', text: 'Code ?', accept: { match: 'normalized', accept: ['42'] }, effects: [] },
      { id: 'menu', type: 'choice', choices: [{ id: 'a', label: 'A', effects: [] }, { id: 'b', label: 'B', effects: [], next: 'end' }] },
      { id: 'test', type: 'condition', if: { mode: 'command' } },
      { id: 'fork', type: 'branch', branches: [{ if: { mode: 'reading' }, next: 'end' }] },
      { id: 'wait', type: 'wait-signal', message: 'ok' },
      { id: 'end', type: 'end' },
    ],
  };

  it('chaque sortie a son nom et sa cible implicite', () => {
    expect(nodeOutputs(dialogue, 0).map(output => [output.key, output.label, output.fallback])).toEqual([['next', 'Accepté', 'menu'], ['fail', 'Refusé', 'ask']]);
    expect(nodeOutputs(dialogue, 1).map(output => output.key)).toEqual(['choices.0', 'choices.1']);
    expect(nodeOutputs(dialogue, 2).map(output => output.label)).toEqual(['Vrai', 'Faux']);
    expect(nodeOutputs(dialogue, 3).map(output => [output.key, output.required])).toEqual([['branches.0', true], ['else', false]]);
    expect(nodeOutputs(dialogue, 4).map(output => output.label)).toEqual(['Reçu', 'Délai dépassé']);
    expect(nodeOutputs(dialogue, 5)).toEqual([]);
  });

  it('« Relier » : la première sortie libre, ou celle choisie dans la fiche', () => {
    let linked = linkNodes(dialogue, 'menu', 'wait');
    expect(linked.output.key).toBe('choices.0');
    linked = linkNodes(linked.dialogue, 'test', 'end');
    expect(linked.output.label).toBe('Vrai');
    linked = linkNodes(linked.dialogue, 'test', 'fork');
    expect(linked.output.label).toBe('Faux');
    expect(() => linkNodes(linked.dialogue, 'test', 'wait')).toThrow(/plusieurs sorties/);
    linked = linkNodes(linked.dialogue, 'ask', 'end', 'fail');
    expect(linked.dialogue.nodes[0]).toMatchObject({ fail: 'end' });
    expect(() => linkNodes(dialogue, 'end', 'ask')).toThrow(/termine/);
    expect(() => setNodeOutput(dialogue.nodes[3]!, 'branches.0', undefined)).toThrow(/branche/);
    expect(setNodeOutput(dialogue.nodes[4]!, 'timeoutNext', 'end')).toMatchObject({ timeoutNext: 'end' });
  });

  it('copier, coller, retirer, déplacer, renommer plusieurs nœuds', () => {
    const copied = copyNodes(dialogue, ['fork', 'end']);
    const { dialogue: pasted, ids } = pasteNodes(dialogue, copied, 'end');
    expect(ids).toEqual(['fork-2', 'end-2']);
    expect(pasted.nodes.find(node => node.id === 'fork-2')).toMatchObject({ branches: [{ next: 'end-2' }] });
    expect(nodesNamedFrom(dialogue, ['end'])).toEqual(['menu', 'fork']);
    const removed = removeNodes(dialogue, ['end']);
    expect(removed.nodes.find(node => node.id === 'fork')).toBeUndefined();
    expect(JSON.stringify(removed)).not.toContain('"next":"end"');
    expect(() => removeNodes(dialogue, dialogue.nodes.map(node => node.id))).toThrow(/au moins un nœud/);
    const moved = moveNodesBy(dialogue, ['ask', 'menu'], [10, 20], new Map([['ask', [0, 0]], ['menu', [0, 110]]]));
    expect(moved.nodes.slice(0, 2).map(node => node.at)).toEqual([[10, 20], [10, 130]]);
    const renamed = renameNode(dialogue, 'end', 'fin');
    expect(JSON.stringify(renamed)).not.toMatch(/"(id|next)":"end"/);
    expect(renamed.nodes.at(-1)).toMatchObject({ id: 'fin', type: 'end' });
    expect(() => renameNode(dialogue, 'end', 'ask')).toThrow(/existe déjà/);
  });
});

describe('formulaires : salle entière (messages, visages, chemins, notes v37)', () => {
  it('renommer un message le change dans les terminaux, les réactions et les scénarios', () => {
    const current = room();
    const before = messageTable(current).map(entry => entry.message);
    const name = before.find(message => messageTable(current).find(entry => entry.message === message)!.senders.length && messageTable(current).find(entry => entry.message === message)!.listeners.length)!;
    const renamed = valid(renameMessage(current, name, 'nouveau-nom'));
    const after = messageTable(renamed);
    expect(after.some(entry => entry.message === name)).toBe(false);
    const entry = after.find(item => item.message === 'nouveau-nom')!;
    expect(entry.senders.length + entry.listeners.length).toBe(messageTable(current).find(item => item.message === name)!.senders.length + messageTable(current).find(item => item.message === name)!.listeners.length);
    expect(() => renameMessage(current, name, before.find(message => message !== name)!)).toThrow(/déjà un message/);
    expect(() => renameMessage(current, name, 'Pas Bon')).toThrow(/minuscules/);
  });

  it('visages ajoutés à la console ; écrire et lire dans un programme', () => {
    const current = room();
    const program = current.terminals![0]!;
    const withFaces = valid(addConsoleFaces(current, program.entity, ['happy', 'error']));
    const faces = (withFaces.entities.find(entity => entity.id === program.entity)!.mechanism as { faces: string[] }).faces;
    expect(faces).toEqual(expect.arrayContaining(['happy', 'error']));
    expect(() => addConsoleFaces(current, 'maint-door', ['happy'])).toThrow(/terminal de ZIA/);
    const path = ['commands', 0, 'showIf'];
    const changed = setIn(program, path, { mode: 'command' });
    expect(getIn(changed, path)).toEqual({ mode: 'command' });
    expect(getIn(setIn(changed, path, undefined), path)).toBeUndefined();
    expect(setIn([1, 2, 3], [1], undefined)).toEqual([1, 3]);
  });

  it('une note d’auteur sur un nœud (v37) reste au Lab : retirée de l’export pour le jeu', () => {
    const current = room();
    const program = current.terminals![0]!;
    const dialogue = program.dialogues[0]!;
    const noted = valid(setProgram(current, { ...program, dialogues: [{ ...dialogue, nodes: dialogue.nodes.map((node, at) => (at === 0 ? { ...node, note: 'Premier contact.' } : node)) }, ...program.dialogues.slice(1)] }));
    expect(noted.terminals![0]!.dialogues[0]!.nodes[0]!.note).toBe('Premier contact.');
    expect(JSON.stringify(gameTerminals(noted))).not.toContain('Premier contact.');
    // A blank node of every type stays valid with a note.
    let added = program.dialogues[0]!;
    added = addNode(added, 'message', undefined, program).dialogue;
    expect(isValid(setProgram(current, { ...program, dialogues: [{ ...added, nodes: added.nodes.map(node => ({ ...node, note: 'x' })) }, ...program.dialogues.slice(1)] }))).toBe(true);
  });
});
