import type { Entity, Room } from './room';
import type { Reaction, Step, Trigger } from './reactions';
import { freshId } from './reaction-words';
import { actionText, isLogic, quoted } from './wiring-reading';
import { deleteRule } from './wiring-edit';
import { readStack, type StackStep } from './wiring-stack';
import { removeStack } from './wiring-stack-write';

/**
 * « Convertir en réaction » (docs/61, lot PM-3; RX-7 of docs/45): a rule of the wiring that has
 * the sense of an event — « et le garder » (a memory set), « en l'inversant à chaque fois » (a
 * toggle), « pendant N s » (a pulse timer), or a stack of actions (ADR 0077) — becomes the reaction
 * it always meant: « Quand la source passe à oui : faire… ». Never automatic: a rule « tant que »
 * stays a state link, and a rule with something the reaction cannot say exactly is refused with
 * the reason. The blocks the rule made backstage leave with it.
 */

type Edge = { readonly to: string; readonly input: string };
type Link = Room['links'][number];
export type Conversion = { readonly room: Room; readonly reaction: Reaction; readonly text: string };
type Refusal = { readonly refusal: string };

const entityOf = (room: Room, id: string | undefined) => room.entities.find(entity => entity.id === id);
const into = (room: Room, id: string, input: string) => room.links.find(link => link.to === id && link.input === input);
const readers = (room: Room, id: string) => room.links.filter(link => link.from === id);

/** The instant a source gives: its rise, or the fall of what an inverter reads. */
function triggerOf(room: Room, from: string): Trigger | Refusal {
  const source = entityOf(room, from);
  if (!source?.mechanism) return { refusal: 'La source de cette règle n’existe plus.' };
  if (!isLogic(source.mechanism.type)) return { on: 'turns-on', entity: source.id };
  if (source.mechanism.type === 'not') {
    const origin = entityOf(room, into(room, source.id, 'in')?.from);
    if (origin?.mechanism && !isLogic(origin.mechanism.type)) return { on: 'turns-off', entity: origin.id };
  }
  return { refusal: `La condition passe par ${quoted(source.label)} (plusieurs sources, ou un calcul) : une réaction ne la dit pas à l’identique. Gardez la règle, ou écrivez la réaction à la main.` };
}

/** What a rule does once its condition comes true, read from the block right before the object. */
function shapeOf(room: Room, wire: Link): { readonly kind: 'keep' | 'toggle' | 'pulse'; readonly from: string; readonly seconds?: number; readonly block: Entity } | Refusal {
  const block = entityOf(room, wire.from);
  const mechanism = block?.mechanism;
  const shared = block && readers(room, block.id).length > 1;
  if (mechanism?.type === 'latch') {
    const set = into(room, block!.id, 'set');
    const flip = into(room, block!.id, 'toggle');
    if (into(room, block!.id, 'reset')) return { refusal: 'Cette mémoire a une remise à zéro : écrivez deux réactions (l’une ouvre, l’autre referme), ou gardez la règle.' };
    if (shared) return { refusal: `${quoted(block!.label)} sert aussi à une autre règle : convertissez d’abord celle-là, ou gardez les deux.` };
    if (set && !flip) return { kind: 'keep', from: set.from, block: block! };
    if (flip && !set) return { kind: 'toggle', from: flip.from, block: block! };
  }
  if (mechanism?.type === 'signal-timer' && mechanism.mode === 'pulse') {
    const origin = into(room, block!.id, 'in');
    if (shared) return { refusal: `${quoted(block!.label)} sert aussi à une autre règle : convertissez d’abord celle-là, ou gardez les deux.` };
    if (origin) return { kind: 'pulse', from: origin.from, seconds: mechanism.seconds, block: block! };
  }
  return { refusal: 'Cette règle dit un état (« tant que ») : elle reste un lien d’état. Une réaction fait une chose à un instant.' };
}

/** A stack's step in the words of a reaction; undefined when it has none (a short yes to a logic block). */
function stackStep(room: Room, step: StackStep): Step | undefined {
  switch (step.do) {
    case 'set': {
      const target = entityOf(room, step.entity);
      return target?.mechanism && !isLogic(target.mechanism.type) ? { do: 'set', entity: step.entity, input: step.input, value: step.on } : undefined;
    }
    case 'pulse': {
      const target = entityOf(room, step.entity);
      return target?.mechanism && !isLogic(target.mechanism.type) ? { do: 'pulse', entity: step.entity, input: step.input } : undefined;
    }
    case 'wait': return { do: 'wait', seconds: step.seconds };
    case 'wait-signal': return { do: 'wait-until', until: { mode: 'all', terms: [{ entity: step.entity, is: step.value }] } };
    case 'play': case 'stop': return { do: step.do, clip: step.clip };
    case 'wait-clip': return { do: 'wait-clip', clip: step.clip };
    case 'sound': return { do: 'sound', cue: step.cue };
  }
}

/** Whether the rule that ends at `edge` can become a reaction, and the reaction it would be. */
export function ruleConversion(room: Room, edge: Edge): Conversion | Refusal {
  const wire = room.links.find(link => link.to === edge.to && link.input === edge.input);
  if (!wire) return { refusal: 'Cette règle n’existe plus.' };
  const target = entityOf(room, wire.to);
  if (!target?.mechanism) return { refusal: 'L’objet commandé n’existe plus.' };
  const ids = [...(room.reactions ?? []).map(item => item.id)];

  // A stack of actions started by a rule: its steps, as written.
  if (target.mechanism.type === 'animation' && wire.input === 'start') {
    const read = readStack(room, target.mechanism.clip);
    if (!read) return { refusal: 'Cette animation n’est pas une suite d’actions : elle se lance depuis une réaction avec « Jouer ».' };
    const trigger = triggerOf(room, wire.from);
    if ('refusal' in trigger) return trigger;
    const steps: Step[] = [];
    for (const step of read.stack.steps) {
      const made = stackStep(room, step);
      if (!made) return { refusal: 'Une étape de cette suite commande un bloc logique (compter, mémoriser) : une réaction commande des objets ; gardez la suite, ou utilisez une mémoire.' };
      steps.push(made);
    }
    if (!steps.length) return { refusal: 'Cette suite n’a pas d’étape.' };
    const body: Step[] = read.stack.repeat === undefined || read.stack.repeat === 1 ? steps : [{ do: 'repeat', times: read.stack.repeat, steps }];
    // The rule and the stack leave together: the wire, the controller, the readers and their clip.
    const cut = deleteRule(room, wire);
    if ('refusal' in cut) return cut;
    let next = cut.room;
    if (next.animations?.clips.some(clip => clip.id === read.clip.id)) next = removeStack(next, read.clip.id).room;
    const reaction: Reaction = { id: freshId(read.stack.label, ids), label: read.stack.label.slice(0, 80), when: [trigger], do: body, rerun: 'ignore' };
    return { room: { ...next, reactions: [...next.reactions ?? [], reaction] }, reaction, text: `Suite ${quoted(read.stack.label)} convertie en réaction (Ctrl+Z pour revenir).` };
  }

  if (isLogic(target.mechanism.type)) return { refusal: 'Cette règle commande un bloc logique : elle reste dans le câblage.' };
  const shape = shapeOf(room, wire);
  if ('refusal' in shape) return shape;
  const trigger = triggerOf(room, shape.from);
  if ('refusal' in trigger) return trigger;
  const input = wire.input;
  const verb = actionText(room, target, input);
  const steps: Step[] = shape.kind === 'keep' ? [{ do: 'set', entity: target.id, input, value: true }]
    : shape.kind === 'toggle' ? [{ do: 'toggle', entity: target.id, input }]
    : [{ do: 'set', entity: target.id, input, value: true }, { do: 'wait', seconds: shape.seconds! }, { do: 'set', entity: target.id, input, value: false }];
  const cut = deleteRule(room, wire);
  if ('refusal' in cut) return cut;
  const label = (shape.kind === 'toggle' ? `Basculer · ${target.label}` : shape.kind === 'pulse' ? `${verb} pendant ${String(shape.seconds).replace('.', ',')} s` : verb).slice(0, 80);
  // A pulse timer starts again at each rise: so does the reaction.
  const reaction: Reaction = { id: freshId(label, ids), label, when: [trigger], do: steps, rerun: shape.kind === 'pulse' ? 'restart' : 'ignore' };
  return { room: { ...cut.room, reactions: [...cut.room.reactions ?? [], reaction] }, reaction, text: `Règle convertie en réaction ${quoted(label)} (Ctrl+Z pour revenir).` };
}
