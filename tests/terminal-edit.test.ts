import { describe, expect, it } from 'vitest';
import { roomSchema } from '../src/content/room';
import { terminalsLabRoom } from '../src/content/terminals-lab';
import {
  addElement, addNode, addProgram, blankElement, blankNode, connectNodes, copyProgram, duplicateElement, elementKinds, faceTable,
  freeTerminalEntities, importProgram, layoutDialogue, messageTable, moveElement, moveNodeTo, nodeTypes, placeOf, removeElement,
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

  it('ajoute un terminal depuis un modèle, le copie, l’importe, le retire', () => {
    const base = removeProgram(room(), 'archives');
    expect(base.terminalScenarios!.every(scenario => scenario.terminal !== 'archives')).toBe(true);
    expect(freeTerminalEntities(base).map(entity => entity.id)).toEqual(['archive-term']);
    const added = addProgram(base, 'riddle', 'archive-term');
    expect(added.id).toBe('archive-term');
    valid(added.room);
    expect(() => addProgram(added.room, 'riddle', 'archive-term')).toThrow(/ne peut pas recevoir/);
    const freed = removeProgram(room(), 'archives');
    const copied = copyProgram(freed, 'maintenance', 'archive-term');
    expect(copied.id).toBe('maintenance-copie');
    valid(copied.room);
    const imported = importProgram(freed, room().terminals![0]!, 'archive-term');
    expect(imported.id).toBe('maintenance-2');
    valid(imported.room);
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
    expect(placeOf(current, ['terminals', 1, 'commands', 3])).toEqual({ terminal: 'archives', tab: 'commands', index: 3 });
    expect(placeOf(current, ['terminalScenarios', 1, 'steps'])).toEqual({ tab: 'test', index: 1 });
    const broken = structuredClone(current);
    broken.terminals![0]!.dialogues.push({ id: 'orphan', label: 'Orphelin', nodes: [{ id: 'a', type: 'end' }] });
    const item = lintTerminals(broken).find(entry => entry.message.includes('Orphelin'))!;
    expect(placeOf(broken, item.path)).toMatchObject({ terminal: 'maintenance', tab: 'dialogues', index: 2 });
    const program = current.terminals![0]!;
    expect(usesOf(program, 'hints', 'method')).toEqual(['effet : commands › 5 › responses › 0 › effects › 1']);
    expect(usesOf(program, 'variables', 'archives-read')).toEqual(['condition : commands › 9 › responses › 0 › if']);
    const table = messageTable(current);
    const request = table.find(entry => entry.message === 'porte-demande')!;
    expect(request.senders).toEqual(['terminal « Maintenance »']);
    expect(request.listeners).toEqual(['réaction « Demande d’ouverture »']);
    const faces = faceTable(current, program);
    expect(faces.every(face => face.drawn === true)).toBe(true);
  });
});
