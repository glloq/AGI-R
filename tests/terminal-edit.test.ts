import { describe, expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';
import {
  addElement, addNode, addProgram, blankElement, blankNode, connectNodes, duplicateElement, elementKinds, faceTable,
  freeTerminalEntities, importProgram, layoutDialogue, levelProgram, messageTable, moveElement, moveNodeTo, moveProgram, nodeTypes, placeOf, removeElement,
  removeNode, removeProgram, setProgram, uniqueId, usesOf,
} from '../src/content/terminal-edit';
import { lintTerminals } from '../src/content/terminal-lint';

const room = () => terminalsLabRoom();
const valid = (candidate: unknown) => {
  const result = roomSchema.safeParse(candidate);
  if (!result.success) throw new Error(result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('\n'));
  return result.data;
};

describe('édition des terminaux (page « Terminaux » du Lab)', () => {
  it('identifiants uniques et propres', () => {
    expect(uniqueId('Ouvrir la porte', [])).toBe('ouvrir-la-porte');
    expect(uniqueId('open', ['open', 'open-2'])).toBe('open-3');
    expect(uniqueId('3D', [])).toBe('x3d');
  });

  it('chaque élément vierge et chaque nœud vierge donnent une salle valide', () => {
    let current = room();
    for (const kind of elementKinds) {
      const program = current.terminals![0]!;
      const { program: next } = addElement(program, kind, blankElement(program, kind));
      current = valid(setProgram(current, next));
    }
    const program = current.terminals![0]!;
    let dialogue = program.dialogues.at(-1)!;
    // Every type, `set-var` and `call` included: a blank node names what the program holds.
    for (const type of nodeTypes) dialogue = addNode(dialogue, type, undefined, program).dialogue;
    expect(blankNode(dialogue, 'end').id).toBe('end-2');
    valid(setProgram(current, { ...program, dialogues: [...program.dialogues.slice(0, -1), dialogue] }));
  });

  it('un seul terminal par niveau : créer, refuser un second, déplacer, remplacer par un fichier, retirer', () => {
    // A second object able to hold the program: a plain terminal of the room.
    const withTerminal = valid({ ...room(), entities: [...room().entities, {
      id: 'spare', label: 'Terminal de secours', position: [3, 0.3, 0], size: [0.4, 0.6, 0.3], color: '#56636b', solid: true,
      mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['1234'] },
    }] });
    expect(levelProgram(withTerminal)?.id).toBe('maintenance');
    expect(freeTerminalEntities(withTerminal).map(entity => entity.id)).toEqual(['spare']);
    expect(() => addProgram(withTerminal, 'riddle', 'spare')).toThrow(/Un seul terminal par niveau/);
    // Moved: the same program (scenarios kept), on the other object.
    const moved = valid(moveProgram(withTerminal, 'maintenance', 'spare'));
    expect(moved.terminals!.map(item => [item.id, item.entity])).toEqual([['maintenance', 'spare']]);
    expect(moved.terminalScenarios!.every(scenario => scenario.terminal === 'maintenance')).toBe(true);
    expect(() => moveProgram(moved, 'maintenance', 'nowhere')).toThrow();
    // A file replaces the level's program (id and object kept): still one terminal.
    // Without the program, the Automatiser reactions that named it go too (the schema refuses them otherwise).
    const empty = { ...removeProgram(withTerminal, 'maintenance'), reactions: [] };
    const riddle = addProgram(empty, 'riddle', 'spare');
    valid(riddle.room);
    const replaced = importProgram(withTerminal, riddle.room.terminals![0]!);
    expect(replaced.id).toBe('maintenance');
    expect(replaced.room.terminals).toHaveLength(1);
    expect(replaced.room.terminals![0]!.entity).toBe('console-main');
    expect(replaced.room.terminals![0]!.template).toBe('riddle');
    // No program yet: the file needs an object.
    expect(empty.terminalScenarios!.every(scenario => scenario.terminal !== 'maintenance')).toBe(true);
    expect(() => importProgram(empty, riddle.room.terminals![0]!)).toThrow(/Choisissez/);
    expect(importProgram(empty, riddle.room.terminals![0]!, 'console-main').room.terminals![0]!.entity).toBe('console-main');
    const added = addProgram(empty, 'riddle', 'spare');
    expect(added.id).toBe('spare');
    valid(added.room);
  });

  it('dupliquer, déplacer, retirer des éléments ; renommer garde les scénarios', () => {
    const program = room().terminals![0]!;
    const { program: twice, id } = duplicateElement(program, 'commands', 0);
    expect(id).toBe('status-copie');
    expect(twice.commands[1]!.id).toBe('status-copie');
    const moved = moveElement(twice, 'commands', 1, -1);
    expect(moved.commands.slice(0, 2).map(command => command.id)).toEqual(['status-copie', 'status']);
    expect(removeElement(moved, 'commands', 0).commands[0]!.id).toBe('status');
    const renamed = setProgram(room(), { ...program, id: 'maint' }, 'maintenance');
    expect(renamed.terminalScenarios!.map(scenario => scenario.terminal)).toEqual(['maint', 'maint']);
    valid(renamed);
  });

  it('graphe : relier, déplacer, retirer un nœud sans laisser de flèche vers lui', () => {
    const dialogue = room().terminals![0]!.dialogues[0]!;
    const layout = layoutDialogue(dialogue);
    expect(layout.get(dialogue.nodes[0]!.id)).toEqual([0, 0]);
    expect(new Set([...layout.values()].map(point => point.join())).size).toBe(dialogue.nodes.length);
    const moved = moveNodeTo(dialogue, 'who', [12.4, 99.6]);
    expect(layoutDialogue(moved).get('who')).toEqual([12, 100]);
    const choice = dialogue.nodes.find(node => node.type === 'choice')!;
    // Every choice already leads somewhere: the fiche says which arrow to set; with its key it is set.
    if (choice.type === 'choice' && choice.choices.every(option => option.next)) expect(() => connectNodes(dialogue, choice.id, 'who')).toThrow(/plusieurs sorties/);
    const linked = connectNodes(dialogue, choice.id, 'who', 'choices.0');
    expect((linked.nodes.find(node => node.id === choice.id) as typeof choice & { type: 'choice' }).choices[0]!.next).toBe('who');
    const target = dialogue.nodes.find(node => node.type === 'message')!;
    const removed = removeNode(dialogue, target.id);
    expect(JSON.stringify(removed)).not.toContain(`"${target.id}"`);
  });

  it('chemins du validateur → onglet et élément ; utilisations ; tables des signaux et des visages', () => {
    const current = room();
    expect(placeOf(current, ['terminals', 0, 'dialogues', 1, 'nodes', 2, 'next'])).toEqual({ terminal: 'maintenance', tab: 'dialogues', index: 1, node: 2 });
    expect(placeOf(current, ['terminalScenarios', 1, 'steps'])).toEqual({ tab: 'test', index: 1 });
    const broken = structuredClone(current);
    broken.terminals![0]!.dialogues.push({ id: 'orphan', label: 'Orphelin', nodes: [{ id: 'a', type: 'end' }] });
    const item = lintTerminals(broken).find(entry => entry.message.includes('Orphelin'))!;
    expect(placeOf(broken, item.path)).toMatchObject({ terminal: 'maintenance', tab: 'dialogues', index: 2 });
    const program = current.terminals![0]!;
    expect(usesOf(program, 'hints', 'method')).toEqual(['effet : commands › 5 › responses › 0 › effects › 1']);
    const flagged = { ...program, variables: [{ id: 'seen', label: 'Vu', kind: 'flag' as const, scope: 'terminal' as const }],
      commands: program.commands.map((command, index) => (index === 1 ? { ...command, responses: [{ ...command.responses[0]!, if: { var: 'seen', is: true } }, ...command.responses.slice(1)] } : command)) };
    expect(usesOf(flagged, 'variables', 'seen')).toEqual(['condition : commands › 1 › responses › 0 › if']);
    const table = messageTable(current);
    const request = table.find(entry => entry.message === 'porte-demande')!;
    expect(request.senders).toEqual(['terminal « Maintenance »']);
    expect(request.listeners).toEqual(['réaction « Demande d’ouverture »']);
    const faces = faceTable(current, program);
    expect(faces.every(face => face.drawn === true)).toBe(true);
  });
});
