import { reactionsCommanding, stepText } from '../content/reaction-words';
import type { World } from '../runtime/world';

const seconds = (time: number) => `${time.toFixed(1).replace('.', ',')} s`;

/**
 * « Pourquoi ? » through the reactions (docs/62, lot PM-4): an object commanded by reactions is
 * explained by them — the last action that commanded it in this test (reaction, action, instant),
 * read from the runner's journal, and which of them is running now. Read only; the journal is
 * the one the atelier shows (200 lines at most), on from the first question.
 */
export function reactionCauses(world: World, id: string): string[] {
  const runner = world.reactions;
  if (!runner) return [];
  const room = world.room;
  const inputs = [...runner.inputs.keys()].filter(key => key.startsWith(`${id}/`)).map(key => key.slice(id.length + 1));
  if (!inputs.length) return [];
  const masters = (room.reactions ?? []).filter(reaction => inputs.some(input => reactionsCommanding(room, id, input).some(item => item.id === reaction.id)));
  const name = (reaction: string) => `« ${room.reactions?.find(item => item.id === reaction)?.label ?? reaction} »`;
  const lines: string[] = [];
  const last = [...runner.log].reverse().find(entry => entry.step && 'entity' in entry.step && entry.step.entity === id && entry.reaction);
  if (last?.step && last.reaction) lines.push(`Commandé à ${seconds(last.time)} par la réaction ${name(last.reaction)} : ${stepText(room, last.step)}.`);
  else lines.push(`Commandé par ${masters.length > 1 ? 'les réactions' : 'la réaction'} ${masters.map(item => name(item.id)).join(', ')} ; aucune de leurs actions ne l’a encore commandé depuis la première question.`);
  const running = masters.filter(item => runner.running.includes(item.id));
  if (running.length) lines.push(`En cours : ${running.map(item => name(item.id)).join(', ')}.`);
  return lines;
}
