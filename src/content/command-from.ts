import { inputHeld, isApproachLink } from './approach-door';
import { ports, type Entity, type Room } from './room';
import { combine, connect, refusal } from './wiring-graph';
import { quoted } from './wiring-reading';
import { block } from './wiring-rules';

/**
 * LIENS-28 (docs/140): from the inspector of a control, what it commands, without looking for logic
 * blocks. A lever, a selector or a code commands a yes/no at one step of it (a comparator between
 * them), and what something commands already takes a second command (both, or either): the blocks
 * are the ones « Orchestrer » writes (docs/41), backstage.
 */
type RoomLike = Pick<Room, 'entities' | 'links' | 'spawn'>;

/** The steps a control stops at, from 1, with their names if it has some; undefined: any number. */
export function stepsOf(entity: Pick<Entity, 'mechanism'>): readonly string[] | undefined {
  const mechanism = entity.mechanism;
  const crans = (count: number, labels?: readonly string[]) => Array.from({ length: count }, (_, index) => labels?.[index] ?? `cran ${index + 1}`);
  switch (mechanism?.type) {
    case 'lever': return crans(mechanism.detents.length);
    case 'crank': return crans(mechanism.stops);
    case 'selector': return crans(mechanism.labels.length, mechanism.labels);
    case 'step-button': return crans(mechanism.count, mechanism.labels);
    default: return undefined;
  }
}

const emits = (entity: Entity | undefined) => entity?.mechanism ? ports[entity.mechanism.type].output : undefined;

/** The yes/no a control gives: its own, or « at step `value` » through a comparator (the one it has already, else a new one). */
export function yesNoOf<R extends RoomLike>(room: R, source: string, value: number): { readonly room: R; readonly from: string } {
  const entity = room.entities.find(item => item.id === source);
  if (!entity || emits(entity) !== 'number') return { room, from: source };
  const known = room.links.find(link => {
    if (link.from !== source || link.input !== 'in') return false;
    const mechanism = room.entities.find(item => item.id === link.to)?.mechanism;
    return mechanism?.type === 'compare' && mechanism.mode === 'equal' && mechanism.value === value && !mechanism.tolerance
      && !room.links.some(other => other.to === link.to && other.input === 'with');
  });
  if (known) return { room, from: known.to };
  const name = stepsOf(entity)?.[value - 1];
  const made = block(room as RoomLike as Parameters<typeof block>[0], 'compare', entity.position, `${entity.label} · ${name ?? `vaut ${value}`}`, { mechanism: { type: 'compare', mode: 'equal', value } } as Partial<Entity>);
  return { room: connect({ ...room, entities: [...room.entities, made] } as never, source, made.id, 'in') as unknown as R, from: made.id };
}

/** A yes/no input something of the author commands already: it can take a second command. */
export interface SharedTarget { readonly entity: string; readonly input: string; readonly label: string; readonly by: string }
export function sharedTargets(room: Room, source: string): SharedTarget[] {
  return room.links.flatMap(link => {
    const target = room.entities.find(item => item.id === link.to);
    const by = room.entities.find(item => item.id === link.from);
    if (!target?.mechanism || !by || target.id === source || by.id === source || isApproachLink(link) || target.backstage) return [];
    // The second leaf of a plan's door follows the first one: that wire is the plan's.
    if (target.id.startsWith('plan-leaf-')) return [];
    if (ports[target.mechanism.type].inputs?.[link.input] !== 'boolean') return [];
    return [{ entity: target.id, input: link.input, label: link.input === 'in' ? target.label : `${target.label} (${link.input})`, by: by.label }];
  });
}

/** Whether a yes/no given by `source` may take this input alone: nothing of the author's holds it. */
export const freeTargets = (room: Room, source: string) => room.entities.flatMap(item => {
  if (item.id === source || !item.mechanism || item.backstage) return [];
  return Object.entries(ports[item.mechanism.type].inputs ?? {})
    .filter(([input, type]) => type === 'boolean' && !inputHeld(room, item.id, input))
    .map(([input]) => ({ value: `${item.id}/${input}`, label: input === 'in' ? item.label : `${item.label} (${input})` }));
});

/** The room where `source` (at step `value` if it gives a number) commands `input` of `target`, alone or with what does already. */
export function commandFrom(room: Room, source: string, target: string, input: string, how: { readonly value?: number; readonly join: 'and' | 'or' } | { readonly value?: number; readonly join?: undefined }): { readonly room: Room; readonly text: string } | { readonly refusal: string } {
  const read = yesNoOf(room, source, how.value ?? 1);
  const why = refusal(read.room, read.from, target, input);
  if (why) return { refusal: why };
  const name = (id: string) => read.room.entities.find(item => item.id === id)?.label ?? id;
  const before = read.room.links.find(link => link.to === target && link.input === input && !isApproachLink(link));
  if (before?.from === read.from) return { refusal: `${quoted(name(read.from))} commande déjà ${quoted(name(target))}.` };
  // The wire of the approach stays beside: the edit releases the door with its plan (`releaseApproach`).
  if (!before) return { room: { ...read.room, links: [...read.room.links, { from: read.from, to: target, input }] }, text: `${quoted(name(read.from))} commande ${quoted(name(target))}` };
  if (!how.join) return { refusal: `${quoted(name(before.from))} commande déjà ${quoted(name(target))}.` };
  const word = how.join === 'and' ? 'ET' : 'OU';
  const at = read.room.entities.find(item => item.id === target)!.position;
  const gate = block(read.room, how.join, at, `${name(before.from)} ${word} ${name(read.from)}`);
  return {
    room: combine(read.room, read.from, target, input, gate),
    text: `${quoted(name(target))} attend ${how.join === 'and' ? 'les deux' : 'l’un ou l’autre'} : ${quoted(name(before.from))} ${how.join === 'and' ? 'et' : 'ou'} ${quoted(name(read.from))}`,
  };
}

/** What the view draws of the links: between shown objects, straight through the hidden backstage blocks. */
export function shownWires(room: Pick<Room, 'entities' | 'links'>, off: (id: string) => boolean): (readonly [from: string, to: string])[] {
  const behind = new Set(room.entities.filter(item => item.backstage && off(item.id)).map(item => item.id));
  const next = new Map<string, string[]>();
  for (const link of room.links) next.set(link.from, [...next.get(link.from) ?? [], link.to]);
  const wires = new Map<string, readonly [string, string]>();
  for (const source of next.keys()) {
    if (off(source)) continue;
    const seen = new Set<string>();
    const follow = (id: string) => {
      for (const to of next.get(id) ?? []) {
        if (seen.has(to)) continue;
        seen.add(to);
        if (behind.has(to)) follow(to);
        else if (!off(to)) wires.set(`${source}>${to}`, [source, to]);
      }
    };
    follow(source);
  }
  return [...wires.values()];
}
