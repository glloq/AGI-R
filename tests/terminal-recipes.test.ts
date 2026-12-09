import { describe, expect, it } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { addElement, setProgram } from '../src/content/terminal-edit';
import { addRecipe, recipeChoices, RECIPE_GROUP } from '../src/content/terminal-recipes';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';
import { TerminalSimulator } from '../src/runtime/terminal-sim';

/** The demo with a command « ouvre » whose only response says « Ouverture… ». */
function withCommand(): Room {
  const room = terminalsLabRoom();
  const program = room.terminals![0]!;
  const { program: added } = addElement(program, 'commands');
  const command = added.commands.at(-1)!;
  const named = { ...added, commands: [...added.commands.slice(0, -1), { ...command, name: 'ouvre', responses: [{ ...command.responses[0]!, if: undefined, text: ['Ouverture…'] }] }] };
  return roomSchema.parse(setProgram(room, named));
}

describe('recettes du terminal du niveau (docs/48 § 6.6)', () => {
  it('propose les ordres oui / non des objets, sauf le terminal lui-même', () => {
    const choices = recipeChoices(terminalsLabRoom(), 'console-main');
    expect(choices.some(choice => choice.value.startsWith('maint-door|on:'))).toBe(true);
    expect(choices.some(choice => choice.value.startsWith('console-main|'))).toBe(false);
    expect(choices.find(choice => choice.value === 'maint-door|on:in')!.label).toMatch(/^Porte de maintenance : /);
  });

  it('une étape : demande envoyée, réaction d’Automatiser qui agit et confirme, réponse qui attend', () => {
    const room = withCommand();
    const index = room.terminals![0]!.commands.length - 1;
    const path = ['commands', index, 'responses', 0];
    const result = addRecipe(room, 'maintenance', path, 'maint-door|on:in');
    const edited = roomSchema.parse(result.room);
    const reaction = edited.reactions!.find(item => item.id === result.reaction)!;
    expect(reaction.group).toBe(RECIPE_GROUP);
    expect(reaction.when).toEqual([{ on: 'message', message: result.message }]);
    expect(reaction.do[0]).toEqual({ do: 'set', entity: 'maint-door', input: 'in', value: true });
    const response = edited.terminals![0]!.commands[index]!.responses[0]!;
    expect(response.effects.at(-1)).toEqual({ do: 'send', message: result.message });
    expect(response.await?.message).toBe(`${result.message}-fait`);
    // A second recipe on the same response is refused: one wait per response.
    expect(() => addRecipe(edited, 'maintenance', path, 'door-lamp|on:in')).toThrow(/une recette par réponse/);

    // Played: the room's reaction opens the door, then the terminal says it is done.
    const sim = new TerminalSimulator(edited, edited.terminals![0]!);
    sim.act({ do: 'connect' });
    sim.act({ do: 'type', text: 'ouvre' });
    const said = () => sim.lines.map(line => line.text).join('\n');
    sim.advance(0.5);
    expect(sim.timeline.some(event => event.text.includes('maint-door/in = true (automatiser)'))).toBe(true);
    const text = said();
    expect(text).toContain('« Porte de maintenance » : ouvrir, c’est fait.');
    // The reply first, the confirmation once the room has acted — never the timeout text.
    expect(text.indexOf('Ouverture…')).toBeLessThan(text.indexOf('c’est fait'));
    expect(text).not.toContain('La salle n’a pas répondu');
  });
});
