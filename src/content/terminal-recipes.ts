import type { Reaction } from './reactions';
import { objectActions, reactionObjects } from './reaction-words';
import type { Room } from './room';
import { getIn, messageTable, setProgram, setIn, uniqueId } from './terminal-edit';
import type { TerminalResponse } from './terminals';

/**
 * Recipes that link the level's terminal to the room (docs/48 § 6.6, U6). « Et faire : ouvrir la
 * porte » in a response writes, in one step (one undo), what ADR 0088 asks for: the terminal sends
 * a request, a reaction of Automatiser acts and confirms, the terminal waits for the confirmation
 * before saying it is done. The reaction stays an ordinary reaction of Automatiser (its group
 * says where it comes from): it can be read, changed or removed there.
 */

export const RECIPE_GROUP = 'Terminal du niveau';
/** Seconds the terminal waits for the room before saying nothing answered. */
const WAIT = 5;

export interface RecipeChoice {
  /** `entity|action`: the value of a select. */
  readonly value: string;
  readonly label: string;
}

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** What the terminal may do in the room: every yes / no order of every object but its own. */
export function recipeChoices(room: Room, programEntity?: string): RecipeChoice[] {
  const choices: RecipeChoice[] = [];
  for (const entity of reactionObjects(room)) {
    if (entity.id === programEntity) continue;
    for (const action of objectActions(room, entity)) {
      if (!action.value.startsWith('on:') && !action.value.startsWith('off:')) continue;
      choices.push({ value: `${entity.id}|${action.value}`, label: `${entity.label} : ${lower(action.label)}` });
    }
  }
  return choices;
}

/**
 * Adds the recipe to the response at `path` (in the program `programId`): a request sent, a
 * reaction of Automatiser that acts then confirms, the response waiting for the confirmation.
 */
export function addRecipe(room: Room, programId: string, path: readonly (string | number)[], choice: string): { room: Room; message: string; reaction: string } {
  const program = room.terminals?.find(item => item.id === programId);
  if (!program) throw new Error('Aucun terminal programmé.');
  const response = getIn(program, path) as TerminalResponse | undefined;
  if (!response || !Array.isArray(response.effects)) throw new Error('Réponse introuvable.');
  if (response.await) throw new Error(`Cette réponse attend déjà « ${response.await.message} » : une recette par réponse.`);
  const [entityId, actionValue] = choice.split('|');
  const entity = room.entities.find(item => item.id === entityId);
  const action = entity ? objectActions(room, entity).find(item => item.value === actionValue) : undefined;
  if (!entity || !action) throw new Error('Cet objet ne reçoit pas cet ordre.');

  const messages = new Set(messageTable(room).map(entry => entry.message));
  const message = uniqueId(`${action.label} ${entity.label}`, messages);
  messages.add(message);
  const confirm = uniqueId(`${message}-fait`, messages);
  const reactionId = uniqueId(`terminal-${message}`, (room.reactions ?? []).map(item => item.id));
  const reaction: Reaction = {
    id: reactionId, label: `Terminal : ${lower(action.label)} « ${entity.label} »`, group: RECIPE_GROUP,
    when: [{ on: 'message', message }],
    do: [action.make(), { do: 'send', message: confirm }],
    rerun: 'ignore',
  };
  const next: TerminalResponse = {
    ...response,
    effects: [...response.effects, { do: 'send', message }],
    await: { message: confirm, text: `« ${entity.label} » : ${lower(action.label)}, c’est fait.`, timeout: WAIT, timeoutText: 'La salle n’a pas répondu.' },
  };
  const edited = setProgram(room, setIn(program, path, next), programId);
  return { room: { ...edited, reactions: [...(room.reactions ?? []), reaction] }, message, reaction: reactionId };
}
