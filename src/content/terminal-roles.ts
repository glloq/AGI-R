import type { Room } from './room';
import { addProgram, setProgram } from './terminal-edit';
import { passwordProgram, terminalTemplates, type PasswordAsk } from './terminal-templates';
import { terminalsSchema } from './terminals';

/**
 * Guided creation of the level's terminal (docs/48 § 6.5, U5): the author picks what the terminal
 * is for — a role — rather than a model's name; the other models stay offered after. A plain
 * terminal (a question and its answers) becomes a password program with what it already had.
 */

export interface TerminalRole {
  /** The model it starts from. */
  readonly template: string;
  readonly label: string;
}

export const terminalRoles: readonly TerminalRole[] = [
  { template: 'password', label: 'Mot de passe' },
  { template: 'narrative', label: 'Conversation' },
  { template: 'computer', label: 'Terminal de commandes' },
  { template: 'archives', label: 'Lecture d’archives' },
  { template: 'faulty', label: 'Terminal en panne' },
];

/** The models that no role names, offered after the roles. */
export const otherTemplates = terminalTemplates.filter(template => !terminalRoles.some(role => role.template === template.key));

type PlainTerminal = { readonly type: 'terminal'; readonly prompt: string; readonly answers: readonly string[]; readonly hint?: string | undefined; readonly ghost?: unknown };

/** The question of a plain terminal, when it may become a password program (never with Ghost codes). */
export function plainTerminalAsk(room: Room, entity: string): PasswordAsk | undefined {
  const mechanism = room.entities.find(item => item.id === entity)?.mechanism as PlainTerminal | { readonly type: string } | undefined;
  if (mechanism?.type !== 'terminal') return undefined;
  const plain = mechanism as PlainTerminal;
  // Ghost Protocol stays the plain terminal's: its decoy codes are read on the plain answer only.
  if (plain.ghost) return undefined;
  return { prompt: plain.prompt, answers: plain.answers, hint: plain.hint, output: true };
}

/**
 * The level's terminal as a password program on `entity`: with `ask` as given (the author's
 * answers), or — `ask` absent — with the plain terminal's own question, answers and hint. The
 * object keeps its plain settings (removing the program gives them back).
 */
export function addPasswordProgram(room: Room, entity: string, ask?: PasswordAsk): { room: Room; id: string } {
  const plain = plainTerminalAsk(room, entity);
  const target = room.entities.find(item => item.id === entity);
  if (!ask && !plain) {
    throw new Error(target?.mechanism?.type === 'terminal' ? 'Ce terminal a des codes Ghost Protocol : il garde ses réglages tels quels.' : 'Seul un terminal à question se convertit en mot de passe.');
  }
  const added = addProgram(room, 'password', entity);
  // On a plain terminal, its own output turns on too (what its links already wait for).
  const chosen = ask ? { ...ask, output: target?.mechanism?.type === 'terminal' } : plain!;
  const program = terminalsSchema.parse([passwordProgram(added.id, entity, target?.label ?? 'Mot de passe', chosen)])[0]!;
  return { room: setProgram(added.room, program), id: added.id };
}
