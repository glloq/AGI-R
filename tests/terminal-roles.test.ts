import { describe, expect, it } from 'vitest';
import { moodRoom } from './fixtures/scenes/mood-lab';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { lintTerminals } from '../src/content/terminal-lint';
import { addPasswordProgram, otherTemplates, plainTerminalAsk, terminalRoles } from '../src/content/terminal-roles';
import { terminalTemplates } from '../src/content/terminal-templates';
import { TerminalSimulator } from '../src/runtime/terminal-sim';

const said = (sim: TerminalSimulator) => sim.lines.map(line => line.text).join('\n');

describe('création guidée et conversion en mot de passe (docs/48 § 6.5)', () => {
  it('chaque rôle part d’un modèle existant ; les autres modèles restent proposés, une seule fois', () => {
    const keys = terminalTemplates.map(template => template.key);
    for (const role of terminalRoles) expect(keys).toContain(role.template);
    expect([...terminalRoles.map(role => role.template), ...otherTemplates.map(template => template.key)].sort()).toEqual([...keys].sort());
  });

  it('un terminal à question devient un programme mot de passe avec sa question, ses réponses et son indice', () => {
    const room = moodRoom();
    expect(plainTerminalAsk(room, 'terminal')).toEqual({ prompt: 'Le robot a-t-il des humeurs ?', answers: ['oui'], hint: 'Trois lettres.', output: true });
    const { room: converted, id } = addPasswordProgram(room, 'terminal');
    const parsed = roomSchema.parse(converted);
    const program = parsed.terminals![0]!;
    expect(program).toMatchObject({ id, entity: 'terminal', template: 'password' });
    expect(lintTerminals(parsed).filter(item => item.level === 'error')).toEqual([]);
    // The plain settings stay on the object: removing the program gives them back.
    expect(parsed.entities.find(entity => entity.id === 'terminal')!.mechanism).toEqual(room.entities.find(entity => entity.id === 'terminal')!.mechanism);

    const sim = new TerminalSimulator(parsed, program);
    sim.act({ do: 'connect' });
    expect(said(sim)).toContain('Le robot a-t-il des humeurs ?');
    sim.act({ do: 'type', text: 'non' });
    expect(said(sim)).toContain('Incorrect.');
    sim.act({ do: 'hint' });
    expect(said(sim)).toContain('Trois lettres.');
    sim.act({ do: 'type', text: '  OUI ' });
    expect(said(sim)).toContain('Accès accordé.');
    expect(sim.timeline.some(event => event.text === 'sortie du terminal : oui')).toBe(true);
    expect(sim.sent).toContain(`${id}-ok`);
    // Found once: a new connection says so instead of asking again.
    sim.act({ do: 'disconnect' });
    sim.act({ do: 'connect' });
    expect(said(sim)).toContain('Accès déjà accordé.');
  });

  it('les accents comptent comme sur le terminal à question ; les réponses de l’auteur remplacent celles de l’objet', () => {
    const room = moodRoom();
    const { room: converted } = addPasswordProgram(room, 'terminal', { prompt: 'Code ?', answers: ['été'] });
    const parsed = roomSchema.parse(converted);
    const sim = new TerminalSimulator(parsed, parsed.terminals![0]!);
    sim.act({ do: 'connect' });
    sim.act({ do: 'type', text: 'ete' });
    expect(said(sim)).toContain('Incorrect.');
    sim.act({ do: 'type', text: 'ÉTÉ' });
    expect(said(sim)).toContain('Accès accordé.');
  });

  it('Ghost Protocol reste intact : un terminal avec des codes leurres n’est pas converti', () => {
    const room = moodRoom();
    const ghost: Room = { ...room, entities: room.entities.map(entity => (entity.id === 'terminal' && entity.mechanism?.type === 'terminal' ? { ...entity, mechanism: { ...entity.mechanism, ghost: { answers: ['ancien'] } } } : entity)) };
    expect(plainTerminalAsk(ghost, 'terminal')).toBeUndefined();
    expect(() => addPasswordProgram(ghost, 'terminal')).toThrow(/Ghost Protocol/);
  });

  it('un seul terminal par niveau : pas de seconde conversion', () => {
    const { room } = addPasswordProgram(moodRoom(), 'terminal');
    expect(() => addPasswordProgram(room, 'terminal')).toThrow(/Un seul terminal par niveau/);
  });
});
