import { comparisonSummary, plainNumber, plainSeconds } from './mechanism-summary';
import { gatePorts, type Entity, type Mechanism, type Room } from './room';
import { comparesWith } from './signal-migration';
import { COPY_TAG } from './wiring-copy';
import { disconnect } from './wiring-graph';
import { switchGate } from './wiring-palette';
import { comparisonModes, isLogic, quoted, ruleSentences, sentenceFields, sentenceOf, type FieldKind, type ReadRoom, type Sentence, type SentenceField } from './wiring-reading';
import { ruleActions, ruleSources, writeRule, type RuleAction } from './wiring-rules';
import { readStack, stackInputKind } from './wiring-stack';
import { settleStacks } from './wiring-stack-write';

/**
 * A rule retouched from its sentence (docs/44, A8). Nothing remembers that a sentence wrote a
 * block (ADR 0073), so nothing is « rewritten »: a setting said in the sentence is changed in the
 * block it is read from, the end of the wire is moved to another input, or the wire is cut with
 * the backstage blocks that only served it. Each function gives back an ordinary room, to commit
 * as one undo step.
 */
type RoomLike = ReadRoom & Pick<Room, 'spawn'>;
type Link = ReadRoom['links'][number];
type Edge = Pick<Link, 'to' | 'input'>;
export interface Retouch<T> {
  readonly room: T;
  /** What was done, for the status line. */
  readonly text: string;
  /** The wire of the rule afterwards (absent once the rule is deleted). */
  readonly edge?: Link;
}
type Refusal = { readonly refusal: string };

const wireOf = (room: ReadRoom, edge: Edge) => room.links.find(link => link.to === edge.to && link.input === edge.input);
/** Said first: the status line is one line, and what else changed must not be cut off. */
const others = (count: number) => (count > 1 ? `et ${count} autres avec elle` : 'et une autre avec elle');

/** What the room allows for each setting: the same bounds as the schema, said before the change is tried. */
export const fieldBounds: Readonly<Record<Exclude<FieldKind, 'mode'>, { readonly min: number; readonly max: number; readonly step: number | 'any' }>> = {
  seconds: { min: 0.1, max: 120, step: 0.5 },
  value: { min: -100000, max: 100000, step: 'any' },
  max: { min: -100000, max: 100000, step: 'any' },
  times: { min: 2, max: 16, step: 1 },
  'at-least': { min: 1, max: 4, step: 1 },
  high: { min: -9999, max: 9999, step: 'any' },
  low: { min: -9999, max: 9999, step: 'any' },
};

/** How many sentences of the room read a setting of `block` (the one being edited included). */
export function readersOf(room: ReadRoom, block: string): number {
  return ruleSentences(room).reduce((count, group) => count + group.sentences.filter(sentence => sentenceFields(sentence).some(field => field.block === block)).length, 0);
}

/** A name a rule gave its block says its setting: it follows the setting, any other name is kept. */
function renamed(full: string, before: Mechanism, after: Mechanism, other?: string): string {
  // The copy of a block (docs/44, B13) bears the name of its model and « (copie) »: the name follows the setting all the same.
  const tag = COPY_TAG.exec(full)?.[0] ?? '';
  const label = tag ? full.slice(0, -tag.length) : full;
  const swap = (old: string, next: string, where: 'start' | 'end') =>
    (where === 'start' ? (label.startsWith(old) ? next + label.slice(old.length) : label) : label.endsWith(old) ? label.slice(0, label.length - old.length) + next : label).slice(0, 80 - tag.length) + tag;
  if (before.type === 'compare' && after.type === 'compare') return swap(` ${comparisonSummary(before, other)}`, ` ${comparisonSummary(after, other)}`, 'end');
  if (before.type === 'signal-timer' && after.type === 'signal-timer') {
    const word = before.mode === 'pulse' ? 'Pendant' : 'Depuis';
    return swap(`${word} ${plainSeconds(before.seconds)} · `, `${word} ${plainSeconds(after.seconds)} · `, 'start');
  }
  if (before.type === 'sequence' && after.type === 'sequence') return swap(`${before.steps.length} fois · `, `${after.steps.length} fois · `, 'start');
  return full;
}

/**
 * The room once the setting `field` of the sentence that ends at `edge` holds `value`. The block
 * is changed where it stands: every sentence that reads it changes with it, and the text says so.
 */
export function editField<T extends ReadRoom>(room: T, edge: Edge, field: Pick<SentenceField, 'block' | 'kind'>, value: number | string): Retouch<T> | Refusal {
  const block = room.entities.find(entity => entity.id === field.block);
  const mechanism = block?.mechanism;
  if (!block || !mechanism) return { refusal: 'Ce bloc n’existe plus.' };
  const refuse = (refusal: string): Refusal => ({ refusal });
  let next: Mechanism | undefined;
  if (field.kind === 'mode') {
    if (mechanism.type !== 'compare' || !comparesWith(mechanism.mode) || typeof value !== 'string' || !(value in comparisonModes)) return refuse('Ce comparateur ne change pas de question ici : réglez-le dans l’inspecteur.');
    // The margin only goes with « vaut ».
    const { tolerance, ...rest } = mechanism;
    next = { ...rest, mode: value as keyof typeof comparisonModes, ...(value === 'equal' && tolerance !== undefined ? { tolerance } : {}) };
  } else {
    const bounds = fieldBounds[field.kind];
    const number = typeof value === 'number' ? value : Number(String(value).replace(',', '.').replace('−', '-'));
    const whole = bounds.step === 1;
    if (!Number.isFinite(number) || String(value).trim() === '') return refuse('Donnez un nombre.');
    if (number < bounds.min || number > bounds.max || (whole && !Number.isInteger(number))) {
      return refuse(`${field.kind === 'seconds' ? 'Une durée' : field.kind === 'times' ? '« N fois »' : field.kind === 'at-least' ? '« Au moins N »' : 'Cette valeur'} va de ${plainNumber(bounds.min)} à ${plainNumber(bounds.max)}${field.kind === 'seconds' ? ' s' : ''}${whole ? ', en nombre entier' : ''}.`);
    }
    if (field.kind === 'seconds' && mechanism.type === 'signal-timer') next = { ...mechanism, seconds: number };
    else if (field.kind === 'value' && mechanism.type === 'compare') {
      if (mechanism.mode === 'between' && number > (mechanism.max ?? number)) return refuse('« Entre » : la première valeur doit rester au plus égale à la seconde.');
      next = { ...mechanism, value: number };
    } else if (field.kind === 'max' && mechanism.type === 'compare' && mechanism.mode === 'between') {
      if (number < (mechanism.value ?? number)) return refuse('« Entre » : la seconde valeur doit rester au moins égale à la première.');
      next = { ...mechanism, max: number };
    } else if (field.kind === 'times' && mechanism.type === 'sequence') next = { ...mechanism, steps: Array.from({ length: number }, () => mechanism.steps[0]!) };
    else if ((field.kind === 'high' || field.kind === 'low') && mechanism.type === 'to-number') next = { ...mechanism, [field.kind]: number };
    else if (field.kind === 'at-least' && mechanism.type === 'or') {
      const linked = gatePorts(port => room.links.some(link => link.to === block.id && link.input === port)).length;
      if (number > linked) return refuse(`« Au moins ${number} » : ce bloc n’a que ${linked} conditions.`);
      next = { type: 'or', ...(number > 1 ? { atLeast: number } : {}) };
    }
  }
  if (!next) return refuse('Ce réglage ne se change pas depuis la phrase : sélectionnez le bloc dans le graphe.');
  if (JSON.stringify(next) === JSON.stringify(mechanism)) return refuse('C’est déjà le réglage de ce bloc.');
  const wired = room.links.find(link => link.to === block.id && link.input === 'with')?.from;
  const other = wired === undefined ? undefined : room.entities.find(entity => entity.id === wired)?.label;
  let changed: T;
  if (next.type === 'or' && mechanism.type === 'or') {
    // The gate keeps its wires; a name that said « Au moins 2 » follows.
    changed = switchGate(room as T & RoomLike, block.id, 'or', next.atLeast ?? 1);
    const before = `Au moins ${mechanism.atLeast ?? 1} de `;
    changed = { ...changed, entities: changed.entities.map(entity => (entity.id === block.id && entity.label.startsWith(before) ? { ...entity, label: `Au moins ${next.atLeast ?? 1} de ${entity.label.slice(before.length)}` } : entity)) };
  } else {
    const label = renamed(block.label, mechanism, next, other);
    changed = { ...room, entities: room.entities.map(entity => (entity.id === block.id ? ({ ...entity, label, mechanism: next } as Entity) : entity)) };
  }
  const wire = wireOf(changed, edge);
  const sentence = wire ? sentenceOf(changed, wire) : undefined;
  const shared = readersOf(changed, block.id) - 1;
  const name = changed.entities.find(entity => entity.id === block.id)!.label;
  return {
    room: changed, ...(wire ? { edge: wire } : {}),
    text: `${sentence ? `Règle modifiée${shared > 0 ? `, ${others(shared)} (même bloc ${quoted(name)})` : ''} — ${sentence.text}` : `${quoted(name)} modifié`}. Ctrl+Z pour revenir.`,
  };
}

/** The source of a wire, as the rules name it. */
const sourceOf = (room: RoomLike, from: string) => ruleSources(room).find(source => source.entity === from);

/**
 * What the wire of a rule could command instead: every free input of an object of the room or of
 * an animation that its signal suits, as the sentence bar would list them. An input something
 * else drives already is left out: moving a rule never cuts another one. So is the input of a
 * logic block: the rule would no longer command anything by itself, and would leave the list.
 */
export function retargets(room: RoomLike, edge: Edge): RuleAction[] {
  const wire = wireOf(room, edge);
  if (!wire) return [];
  const without = disconnect(room, wire.to, wire.input);
  const source = sourceOf(without, wire.from);
  if (!source) return [];
  const free = ruleActions(without, source).filter(action => action.group !== 'logic' && !action.taken && !action.convert && !(action.entity === wire.to && action.input === wire.input));
  // One command of a stack of actions (docs/44, A13) moves to an input held the same way: its steps keep their meaning.
  const origin = room.entities.find(entity => entity.id === wire.from)?.mechanism;
  const binding = origin?.type === 'animation-state' && origin.read === 'channel' ? readStack(room, origin.clip)?.bindings.find(item => item.reader === wire.from) : undefined;
  if (!binding) return free;
  return free.filter(action => {
    const mechanism = room.entities.find(entity => entity.id === action.entity)?.mechanism;
    return mechanism !== undefined && stackInputKind(mechanism.type, action.input) === binding.kind;
  });
}

/** The room once the rule that ended at `edge` commands `key` instead (one of `retargets`). */
export function retarget<T extends RoomLike>(room: T, edge: Edge, key: string): (Retouch<T> & { readonly made: readonly Entity[] }) | Refusal {
  const wire = wireOf(room, edge);
  const action = retargets(room, edge).find(item => item.key === key);
  if (!wire || !action) return { refusal: 'Cette règle ne peut pas commander cela : l’entrée est prise, d’un autre type, ou fermerait une boucle.' };
  const before = sentenceOf(room, wire)?.pieces.action ?? '';
  const without = disconnect(room, wire.to, wire.input);
  const source = sourceOf(without, wire.from);
  if (!source) return { refusal: 'Cet objet n’émet pas de signal.' };
  const result = writeRule(without, { conditions: [{ source }], steps: [{ action }] });
  if ('refusal' in result) return result;
  const moved = result.room.links.find(link => link.from === wire.from && link.to === result.focus && link.input === action.input);
  const sentence = moved ? sentenceOf(result.room, moved) : undefined;
  return {
    room: result.room, made: result.made, ...(moved ? { edge: moved } : {}),
    text: `Règle déplacée — ${sentence?.text ?? result.text}${before ? ` (au lieu de : ${before})` : ''}. Ctrl+Z pour revenir.`,
  };
}

/**
 * The room without the rule that ends at `edge`: its wire is cut, and the backstage logic blocks
 * that then serve nothing go with it, one after the other up the chain. A block another rule
 * reads, an objective reads, or that stands in the room (not backstage) is kept.
 */
export function deleteRule<T extends ReadRoom>(room: T, edge: Edge): (Retouch<T> & { readonly removed: readonly Entity[] }) | Refusal {
  const wire = wireOf(room, edge);
  if (!wire) return { refusal: 'Cette règle n’existe plus.' };
  const text = sentenceOf(room, wire)?.text ?? '';
  const watched = new Set(('objectives' in room ? (room as Pick<Room, 'objectives'>).objectives?.steps ?? [] : []).map(step => step.signal));
  let entities = room.entities;
  let links = room.links.filter(link => link !== wire);
  const removed: Entity[] = [];
  const pending = [wire.from];
  while (pending.length) {
    const id = pending.pop()!;
    const block = entities.find(entity => entity.id === id);
    // The controller of an animation commands its clip whatever reads it: it is never « unused ».
    if (!block?.mechanism || block.backstage !== true || !isLogic(block.mechanism.type) || block.mechanism.type === 'animation') continue;
    if (watched.has(id) || links.some(link => link.from === id)) continue;
    pending.push(...links.filter(link => link.to === id).map(link => link.from));
    entities = entities.filter(entity => entity.id !== id);
    links = links.filter(link => link.to !== id);
    removed.push(block);
  }
  const note = removed.length ? ` (${removed.length > 1 ? `${removed.length} blocs en coulisses retirés` : 'bloc en coulisses retiré'} : ${removed.slice(0, 3).map(block => quoted(block.label)).join(', ')}${removed.length > 3 ? '…' : ''})` : '';
  const cut = { ...room, entities, links };
  // A stack of actions (docs/44, A13) follows the rule that started it, or loses the command the rule carried.
  if (!('spawn' in room)) return { room: cut, removed, text: `Règle supprimée${text ? ` — ${text}` : ''}${note}. Ctrl+Z pour revenir.` };
  const settled = settleStacks(room as T & RoomLike, cut as T & RoomLike, wire, removed);
  if ('refusal' in settled) return settled;
  return { room: settled.room, removed: [...removed, ...settled.removed], text: `Règle supprimée${text ? ` — ${text}` : ''}${note}${settled.note}. Ctrl+Z pour revenir.` };
}

/** The sentence of the rule that ends at `edge`, if the wire still stands. */
export function sentenceAt(room: ReadRoom, edge: Edge): Sentence | undefined {
  const wire = wireOf(room, edge);
  return wire ? sentenceOf(room, wire) : undefined;
}
