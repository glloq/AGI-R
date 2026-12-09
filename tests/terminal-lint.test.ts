import { describe, expect, it } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';
import { lintTerminals, lintCounts } from '../src/content/terminal-lint';
import { terminalTemplates, fromTemplate, duplicateProgram } from '../src/content/terminal-templates';
import { TerminalSimulator } from '../src/runtime/terminal-sim';

const room = () => terminalsLabRoom();
const messages = (from: Room) => lintTerminals(from).map(item => `${item.level}: ${item.message}`);
const text = (sim: TerminalSimulator) => sim.lines.map(line => line.text).join('\n');

describe('validateur des terminaux', () => {
  it('la scène de démonstration ne porte ni erreur ni avertissement', () => {
    const counts = lintCounts(lintTerminals(room()));
    expect(counts).toMatchObject({ errors: 0, warnings: 0 });
  });

  it('signale nœuds et dialogues inaccessibles, boucles sans attente, attente sans fin', () => {
    const edited = structuredClone(room());
    const program = edited.terminals![0]!;
    program.dialogues.push({ id: 'orphan', label: 'Orphelin', nodes: [{ id: 'a', type: 'message', text: ['…'], as: 'terminal', repeat: 'always' }] });
    program.dialogues.push({ id: 'spin', label: 'Tourne', nodes: [
      { id: 'a', type: 'message', text: ['a'], as: 'terminal', repeat: 'always', next: 'b' },
      { id: 'b', type: 'message', text: ['b'], as: 'terminal', repeat: 'always', next: 'a' },
      { id: 'lost', type: 'end' },
    ] });
    program.commands.push({ id: 'spin', name: 'spin', aliases: [], match: 'normalized', help: 'visible', enabled: true, priority: 0,
      responses: [{ id: 'go', priority: 0, repeat: 'always', text: [], as: 'terminal', effects: [], goto: { dialogue: 'spin' },
        await: { message: 'jamais-envoye' } }] });
    const found = messages(edited);
    expect(found).toContain('warning: Le dialogue « Orphelin » n’est jamais ouvert (ni départ, ni « aller à », ni appel).');
    expect(found).toContain('warning: Le nœud « lost » de « Tourne » n’est jamais atteint.');
    expect(found.some(item => item.startsWith('warning: Boucle sans attente dans « Tourne » : a → b'))).toBe(true);
    expect(found).toContain('warning: Attente sans fin : personne n’envoie « jamais-envoye » et aucun délai n’est prévu.');
  });

  it('signale commandes ambiguës, réponses jamais choisies, secours manquant, commande jamais activée', () => {
    const edited = structuredClone(room());
    const program = edited.terminals![0]!;
    const status = program.commands.find(command => command.id === 'status')!;
    program.commands.push({ ...structuredClone(status), id: 'etat2', name: 'etat2', aliases: ['status'] });
    program.commands.push({ id: 'twice', name: 'twice', aliases: [], match: 'normalized', help: 'visible', enabled: false, priority: 0, responses: [
      { id: 'one', priority: 0, repeat: 'always', text: ['1'], as: 'terminal', effects: [] },
      { id: 'two', priority: 0, repeat: 'always', text: ['2'], as: 'terminal', effects: [] },
    ] });
    program.commands.push({ id: 'cond', name: 'cond', aliases: [], match: 'normalized', help: 'visible', enabled: true, priority: 0, responses: [
      { id: 'only', priority: 0, repeat: 'always', text: ['x'], as: 'terminal', effects: [], if: { memory: 'access', is: true } },
    ] });
    program.commands.push({ id: 'aide', name: 'aide', aliases: [], match: 'normalized', help: 'visible', enabled: true, priority: 0, responses: [{ id: 'x', priority: 0, repeat: 'always', text: ['x'], as: 'terminal', effects: [] }] });
    const found = messages(edited);
    expect(found).toContain('warning: « status » désigne déjà la commande « status » : la plus prioritaire (puis la première) l’emporte.');
    expect(found).toContain('warning: « two » n’est jamais choisie : « one » (même priorité, sans condition) passe avant.');
    expect(found).toContain('warning: « twice » est désactivée et rien ne l’active (ni effet, ni Automatiser).');
    expect(found).toContain('warning: « cond » : aucune réponse de secours quand aucune condition ne tient.');
    expect(found).toContain('warning: « aide » est un mot de l’aide : la commande n’est jamais appelée.');
  });

  it('signale visages non dessinés, indices verrouillés pour toujours, boucle de messages, erreurs bloquantes', () => {
    const edited = structuredClone(room());
    const program = edited.terminals![0]!;
    program.greeting[0]!.face = 'angry';
    program.hints.push({ id: 'never', level: 2, text: 'jamais', locked: true });
    edited.reactions!.push({ id: 'echo', label: 'Écho', when: [{ on: 'message', message: 'ping' }], rerun: 'ignore', do: [{ do: 'send', message: 'pong' }] } as never);
    program.inbound.push({ id: 'pong', on: { on: 'message', message: 'pong' }, strategy: 'silent', priority: 0, dedupe: true, reevaluate: false,
      response: { id: 'r', priority: 0, repeat: 'always', text: [], as: 'terminal', effects: [{ do: 'send', message: 'ping' }] } });
    program.commands[0]!.responses[0]!.effects.push({ do: 'unlock-hint', hint: 'absent' });
    const items = lintTerminals(edited);
    const found = items.map(item => `${item.level}: ${item.message}`);
    expect(found).toContain('warning: L’écran de « Console de maintenance » ne dessine pas le visage « angry » (ajoutez-le à ses visages).');
    expect(found).toContain('warning: L’indice « never » est verrouillé et rien ne le déverrouille.');
    expect(found.some(item => /^warning: Boucle de messages : (ping → pong → ping|pong → ping → pong)/.test(item))).toBe(true);
    const error = items.find(item => item.level === 'error')!;
    expect(error.message).toBe('Cet effet nomme un indice que ce terminal n’a pas.');
    expect(error.terminal).toBe('maintenance');
    expect(error.path.slice(0, 4)).toEqual(['terminals', 0, 'commands', 0]);
  });
});

describe('un seul terminal par niveau', () => {
  it('un second programme est une erreur qui nomme le terminal du niveau', () => {
    const base = room();
    const extra = fromTemplate('riddle', 'extra', 'console-main');
    const items = lintTerminals({ ...base, terminals: [base.terminals![0]!, { ...extra, label: 'En trop' }] });
    const error = items.find(item => item.message.startsWith('Un seul terminal par niveau'))!;
    expect(error).toMatchObject({ level: 'error', terminal: 'extra', path: ['terminals', 1] });
    expect(error.message).toContain('« En trop » est en trop (le terminal du niveau est « Maintenance »)');
  });
});

describe('modèles de terminaux', () => {
  it.each(terminalTemplates.map(template => [template.key, template] as const))('%s : valide, sans erreur, et jouable', (key) => {
    const base = room();
    // One terminal per level: the model replaces the demo's program (and the reactions that named it).
    const program = fromTemplate(key, 'model', 'console-main');
    const placed = roomSchema.parse({ ...base, reactions: [], terminals: [program], terminalScenarios: [] });
    expect(lintCounts(lintTerminals(placed)).errors).toBe(0);
    const sim = new TerminalSimulator(placed, program, { reactions: false });
    expect(sim.act({ do: 'connect' })).toBeUndefined();
    expect(sim.engine.open).toBe(true);
    const view = sim.engine.view();
    if (view.choices.length) sim.act({ do: 'choose', choice: view.choices[0]!.id });
    else if (view.typing) sim.act({ do: 'type', text: 'help' });
    expect(text(sim).length).toBeGreaterThan(0);
  });

  it('énigme : indices selon les essais, résolution, message envoyé', () => {
    const program = fromTemplate('riddle', 'riddle', 'console-main');
    const sim = new TerminalSimulator({ ...room(), reactions: [], terminals: [program] }, program, { reactions: false });
    sim.act({ do: 'connect' });
    sim.act({ do: 'type', text: 'vent' });
    sim.act({ do: 'type', text: 'pierre' });
    expect(sim.engine.availableHints().map(hint => hint.id)).toEqual(['h1', 'h2']);
    sim.act({ do: 'type', text: 'Écho' });
    expect(text(sim)).toContain('Exact !');
    expect(sim.sent).toContain('riddle-resolue');
    expect(sim.engine.variable('solved')).toBe(true);
  });

  it('sécurité : trois essais puis verrouillage et alerte', () => {
    const program = fromTemplate('security', 'sec', 'console-main');
    const sim = new TerminalSimulator({ ...room(), reactions: [], terminals: [program] }, program, { reactions: false });
    sim.act({ do: 'connect' });
    for (const guess of ['a', 'b', 'c']) sim.act({ do: 'type', text: guess });
    expect(sim.sent).toContain('sec-alerte');
    expect(sim.engine.view().locked).toBe(true);
  });

  it('copie indépendante du modèle et des autres copies', () => {
    const one = fromTemplate('computer', 'one', 'console-main');
    const two = duplicateProgram(one, 'two', 'console-main');
    (two.commands[0]!.responses[0]!.text as string[])[0] = 'modifié';
    expect(one.commands[0]!.responses[0]!.text[0]).toBe('journal.txt   notes.txt');
    expect(fromTemplate('computer', 'three', 'console-main').commands[0]!.responses[0]!.text[0]).toBe('journal.txt   notes.txt');
    expect(two.template).toBe('computer');
  });
});
