import { describe, expect, it } from 'vitest';
import { terminalsSchema, type TerminalProgramInput } from '../src/content/terminals';
import { TerminalSimulator } from '../src/runtime/terminal-sim';

const entities = [{ id: 'screen', label: 'Écran', mechanism: { type: 'terminal' } }, { id: 'sensor', label: 'Capteur', mechanism: { type: 'plate' } }];
const make = (program: Omit<TerminalProgramInput, 'id' | 'entity' | 'label'>) => {
  const parsed = terminalsSchema.parse([{ id: 't', entity: 'screen', label: 'Test', ...program }])[0]!;
  return new TerminalSimulator({ entities, terminals: [parsed] }, parsed, { reactions: false });
};
const last = (sim: TerminalSimulator) => sim.lines.at(-1)?.text;
const all = (sim: TerminalSimulator) => sim.lines.map(line => line.text);
const said = (sim: TerminalSimulator) => sim.lines.filter(line => line.from !== 'player').map(line => line.text);

describe('moteur de terminal : cas limites', () => {
  it('appel et retour de sous-dialogue, puis suite du dialogue appelant', () => {
    const sim = make({ mode: 'dialogue', start: 'main', dialogues: [
      { id: 'main', label: 'Principal', nodes: [{ id: 'a', type: 'message', text: ['avant'] }, { id: 'c', type: 'call', dialogue: 'sub' }, { id: 'b', type: 'message', text: ['après'] }] },
      { id: 'sub', label: 'Sous', nodes: [{ id: 's', type: 'message', text: ['dans'] }, { id: 'r', type: 'return' }, { id: 'x', type: 'message', text: ['jamais'] }] },
    ] });
    sim.act({ do: 'connect' });
    expect(all(sim)).toEqual(['avant', 'dans', 'après']);
  });

  it('utilisations limitées, arguments vérifiés, priorité des réponses', () => {
    const sim = make({ mode: 'command', commands: [
      { id: 'scan', name: 'scan', maxUses: 2, exhaustedText: 'Batterie vide.', responses: [{ id: 'r', text: ['scan ok'] }] },
      { id: 'go', name: 'go', args: { min: 1, max: 1, values: ['nord', 'sud'], usage: 'go <nord|sud>' },
        responses: [{ id: 'low', text: ['bas'] }, { id: 'high', priority: 5, text: ['haut'], if: { arg: 0, equals: 'nord' } }] },
    ] });
    sim.act({ do: 'connect' });
    for (let i = 0; i < 3; i++) sim.act({ do: 'type', text: 'scan' });
    expect(said(sim).slice(-3)).toEqual(['scan ok', 'scan ok', 'Batterie vide.']);
    sim.act({ do: 'type', text: 'go' });
    expect(last(sim)).toBe('Usage : go <nord|sud>');
    sim.act({ do: 'type', text: 'go ouest' });
    expect(last(sim)).toBe('Usage : go <nord|sud>');
    sim.act({ do: 'type', text: 'GO Nord' });
    expect(last(sim)).toBe('haut');
    sim.act({ do: 'type', text: 'go sud' });
    expect(last(sim)).toBe('bas');
  });

  it('variantes : cycle, évolution, unique, hasard reproductible', () => {
    const program = { mode: 'command' as const, commands: [
      { id: 'c', name: 'c', responses: [{ id: 'r', repeat: 'cycle' as const, text: ['1', '2'] }] },
      { id: 'e', name: 'e', responses: [{ id: 'r', repeat: 'evolve' as const, text: ['a', 'b'] }] },
      { id: 'o', name: 'o', responses: [{ id: 'r', repeat: 'once' as const, text: ['une fois'] }], otherwise: { id: 'x', text: ['plus rien'] } },
      { id: 'h', name: 'h', responses: [{ id: 'r', repeat: 'random' as const, text: ['p', 'q', 'r', 's'] }] },
    ] };
    const run = () => {
      const sim = make(program);
      sim.act({ do: 'connect' });
      for (const word of ['c', 'c', 'c', 'e', 'e', 'e', 'o', 'o', 'h', 'h', 'h', 'h', 'h']) sim.act({ do: 'type', text: word });
      return all(sim).filter((_, index) => index % 2 === 1);
    };
    const first = run();
    expect(first.slice(0, 8)).toEqual(['1', '2', '1', 'a', 'b', 'b', 'une fois', 'plus rien']);
    expect(run()).toEqual(first);
  });

  it('réactions : stockée puis expirée, visuelle, ignorée hors tension, priorité de la file', () => {
    const sim = make({ mode: 'command', queue: 2, inbound: [
      { id: 'old', on: { on: 'message', message: 'm1' }, strategy: 'store', expires: 2, response: { id: 'r', text: ['vieux'] } },
      { id: 'low', on: { on: 'message', message: 'm2' }, strategy: 'store', priority: 1, response: { id: 'r', text: ['bas'] } },
      { id: 'high', on: { on: 'message', message: 'm3' }, strategy: 'store', priority: 9, response: { id: 'r', text: ['urgent'] } },
      { id: 'look', on: { on: 'turns-on', entity: 'sensor' }, strategy: 'visual', response: { id: 'r', face: 'alert', text: ['jamais dit'] } },
    ] });
    sim.act({ do: 'message', message: 'm1' });
    sim.act({ do: 'wait', seconds: 3 });
    sim.act({ do: 'message', message: 'm2' });
    sim.act({ do: 'message', message: 'm3' });
    sim.act({ do: 'signal', entity: 'sensor', value: true });
    expect(sim.engine.face).toBe('alert');
    sim.act({ do: 'connect' });
    // File de 2 : « old » a cédé sa place (priorité la plus basse) ; l’urgent passe d’abord.
    expect(all(sim)).toEqual(['urgent', 'bas']);
    expect(all(sim)).not.toContain('jamais dit');
  });

  it('message expiré au moment de la connexion', () => {
    const sim = make({ mode: 'command', inbound: [{ id: 'old', on: { on: 'message', message: 'm1' }, strategy: 'store', expires: 2, response: { id: 'r', text: ['vieux'] } }] });
    sim.act({ do: 'message', message: 'm1' });
    sim.act({ do: 'wait', seconds: 3 });
    sim.act({ do: 'connect' });
    expect(all(sim)).toEqual([]);
    expect(sim.engine.diagnostics.some(entry => entry.text === 'expiré : old')).toBe(true);
  });

  it('inactivité, attente d’un signal avec délai, verrou par effet', () => {
    const sim = make({ mode: 'hybrid', start: 'd', inbound: [{ id: 'idle', on: { on: 'idle', seconds: 5 }, strategy: 'append', once: true, response: { id: 'r', text: ['Toujours là ?'] } }],
      dialogues: [{ id: 'd', label: 'D', nodes: [
        { id: 'w', type: 'wait-signal', message: 'go', text: 'J’attends…', timeout: 2, next: 'ok', timeoutNext: 'late' },
        { id: 'ok', type: 'message', text: ['reçu'] }, { id: 'e', type: 'end' },
        { id: 'late', type: 'action', effects: [{ do: 'print', text: 'trop tard', as: 'error' }, { do: 'lock' }] },
      ] }] });
    sim.act({ do: 'connect' });
    expect(sim.engine.view().waiting).toBe('signal');
    sim.act({ do: 'wait', seconds: 2.5 });
    expect(all(sim)).toContain('trop tard');
    expect(sim.engine.view().locked).toBe(true);
    sim.act({ do: 'wait', seconds: 6 });
    expect(last(sim)).toBe('Toujours là ?');
    sim.act({ do: 'type', text: 'x' });
    expect(last(sim)).toBe('Terminal verrouillé.');
  });

  it('la saisie n’est jamais interprétée comme du code ni du HTML', () => {
    const sim = make({ mode: 'command', commands: [{ id: 'echo', name: 'echo', args: { min: 0, max: 3 }, responses: [{ id: 'r', text: ['ok'] }] }] });
    sim.act({ do: 'connect' });
    sim.act({ do: 'type', text: '<img src=x onerror=alert(1)>' });
    // Écho du joueur en texte brut (l’interface l’affiche par textContent), commande inconnue.
    expect(sim.lines.at(-2)).toMatchObject({ from: 'player', text: '<img src=x onerror=alert(1)>' });
    expect(last(sim)).toMatch(/^Commande inconnue/);
    sim.act({ do: 'type', text: 'x'.repeat(5000) });
    expect(sim.lines.at(-2)!.text.length).toBeLessThanOrEqual(200);
  });
});
