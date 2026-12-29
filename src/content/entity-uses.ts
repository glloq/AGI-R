import { lineWithout } from './line-removal';
import { withoutFeeds } from './line-stopper';
import { awaiting, groupsWithout, readsObjects } from './object-groups';
import { settledCalls } from './reaction-blocks';
import { armPlaces } from './parts';
import { entityUsage, removeEntityReferences } from './animation/edit';
import type { LogicOpen } from './level-logic';
import { reactionEntities, type Condition, type Reaction, type Step, type Trigger, commandedObjects, stepValues, triggerObjects, termNames, termObjects, type Term } from './reactions';
import type { Entity, Room } from './room';

/**
 * LIENS-3 (docs/140): what else in the level relies on objects about to be deleted, where each use
 * is edited, and the level without those uses. Pure; the room's schema has the last word.
 */
export interface EntityUse {
  readonly text: string;
  /** The line that names the object, in the atelier that edits it. */
  readonly open?: LogicOpen | undefined;
  /** The user of the object cannot do without it: to settle by hand first. */
  readonly blocks?: true;
}

const quoted = (text: string) => `« ${text} »`;

/** What a holder of the room needs the object for: it has no meaning without it. */
function holds(entity: Entity, ids: ReadonlySet<string>): string | undefined {
  const mechanism = entity.mechanism;
  if (mechanism?.type === 'socket' && ids.has(mechanism.item)) return `Le socle ${quoted(entity.label)} l’attend.`;
  if (mechanism?.type === 'decal' && mechanism.light !== undefined && ids.has(mechanism.light)) return `Le marquage ${quoted(entity.label)} apparaît sous sa lumière.`;
  if (mechanism?.type === 'printer' && ids.has(mechanism.sheet)) return `L’imprimante ${quoted(entity.label)} sort cette feuille.`;
  if (mechanism?.type === 'clerk' && mechanism.exits?.some(exit => ids.has(exit.when))) return `Une sortie du guichet ${quoted(entity.label)} attend son signal.`;
  if (mechanism?.type === 'part-arm' && armPlaces(mechanism).some(id => ids.has(id))) return `Le bras ${quoted(entity.label)} le charge.`;
  if ((mechanism?.type === 'part-arm' || mechanism?.type === 'part-exit') && mechanism.stock !== undefined && ids.has(mechanism.stock)) return `${quoted(entity.label)} se sert dans cette pile.`;
  if (entity.route?.legs?.some(leg => leg.on !== undefined && ids.has(leg.on))) return `${quoted(entity.label)} attend son feu vert sur son trajet.`;
  if (entity.courier?.load !== undefined && ids.has(entity.courier.load)) return `${quoted(entity.label)} le porte (sa fiche, « Suivre et porter »).`;
  if (entity.courier?.to !== undefined && ids.has(entity.courier.to)) return `${quoted(entity.label)} y dépose sa caisse (sa fiche, « Suivre et porter »).`;
  return undefined;
}

/** The trigger with the objects left (GROUPES-2); undefined when none is. */
function keptTrigger(trigger: Trigger, ids: ReadonlySet<string>): Trigger | undefined {
  if (!('entity' in trigger) || !trigger.also) return namedByTrigger(trigger, ids) ? undefined : trigger;
  const kept = triggerObjects(trigger).filter(id => !ids.has(id));
  return !kept.length ? undefined : kept.length > trigger.also.length ? trigger : awaiting(trigger, kept, trigger.groupId);
}
const namedByTrigger = (trigger: Trigger, ids: ReadonlySet<string>) => ('entity' in trigger && ids.has(trigger.entity)) || ('terminal' in trigger && ids.has(trigger.terminal));
const namedByStep = (step: Step, ids: ReadonlySet<string>) => ('entity' in step && typeof step.entity === 'string' && ids.has(step.entity))
  || stepValues(step).some(value => typeof value === 'object' && 'entity' in value && ids.has(value.entity))
  || (step.do === 'terminal' && ids.has(step.terminal)) || (step.do === 'shot' && step.of !== undefined && ids.has(step.of))
  || (step.do === 'call' && (step.with ?? []).some(arg => 'entity' in arg && ids.has(arg.entity)))
  || (step.do === 'place-block' && step.at !== undefined && ids.has(step.at))
  || (step.do === 'courier' && [step.load, step.to].some(id => id !== undefined && ids.has(id)));

/** The condition without its terms on the objects; undefined when it had no other. */
function trimmedCondition(condition: Condition, ids: ReadonlySet<string>): Condition | undefined {
  const terms = condition.terms.flatMap((term): Term[] => {
    if (readsObjects(term) && term.also) {
      // GROUPES-3: the state is read on the objects left.
      const kept = termObjects(term).filter(id => !ids.has(id));
      return !kept.length ? [] : [kept.length > term.also.length ? term : awaiting(term, kept, term.groupId)];
    }
    if (!('group' in term)) return termNames(term).some(({ entity }) => entity !== undefined && ids.has(entity)) ? [] : [term];
    const group = trimmedCondition(term.group, ids);
    return group ? [group === term.group ? term : { ...term, group: group as typeof term.group }] : [];
  });
  if (terms.length === condition.terms.length && terms.every((term, index) => term === condition.terms[index])) return condition;
  if (!terms.length) return undefined;
  return { ...condition, terms, ...(condition.count === undefined ? {} : { count: Math.min(condition.count, terms.length) }) };
}

/** An action given to several objects goes on with those left. */
function keptTargets(step: Step, ids: ReadonlySet<string>): Step {
  if (step.do !== 'set' && step.do !== 'toggle' && step.do !== 'pulse' && step.do !== 'set-number') return step;
  const kept = commandedObjects(step).filter(id => !ids.has(id));
  if (!step.also || !kept.length || kept.length === 1 + step.also.length) return step;
  const next = { ...step, entity: kept[0]!, also: kept.slice(1) };
  if (!next.also.length) delete (next as { also?: string[] }).also;
  return next;
}

function trimmedSteps(steps: readonly Step[], ids: ReadonlySet<string>): Step[] {
  return steps.flatMap((given): Step[] => {
    const step = keptTargets(given, ids);
    if (namedByStep(step, ids)) return [];
    if (step.do === 'repeat') {
      const inner = trimmedSteps(step.steps, ids);
      const until = step.until && trimmedCondition(step.until, ids);
      return inner.length && !(step.until && !until) ? [{ ...step, steps: inner, ...(until ? { until } : {}) }] : [];
    }
    if (step.do === 'choose') {
      const cases = step.cases.flatMap(item => {
        const condition = item.if && trimmedCondition(item.if, ids);
        const inner = trimmedSteps(item.steps, ids);
        return inner.length && !(item.if && !condition) ? [{ ...item, steps: inner, ...(condition ? { if: condition } : {}) }] : [];
      });
      const other = step.else && trimmedSteps(step.else, ids);
      const next = { ...step, cases, ...(other?.length ? { else: other } : {}) };
      if (!other?.length) delete next.else;
      return cases.length ? [next] : [];
    }
    if (step.do === 'wait-until') {
      const until = trimmedCondition(step.until, ids);
      return until ? [{ ...step, until }] : [];
    }
    if (step.do === 'if') {
      const condition = trimmedCondition(step.if, ids);
      const then = trimmedSteps(step.then, ids);
      // Without its question, or with nothing left to do, a branch would mean something else.
      if (!condition || !then.length) return [];
      const other = step.else && trimmedSteps(step.else, ids);
      const next = { ...step, if: condition, then };
      if (other?.length) return [{ ...next, else: other }];
      delete next.else;
      return [next];
    }
    return [step];
  });
}

/**
 * The reaction without the objects. Undefined when nothing triggers it any more, when it does
 * nothing, or when its whole condition was about them (it would otherwise run every time).
 */
function trimmedReaction(reaction: Reaction, ids: ReadonlySet<string>): Reaction | undefined {
  const when = reaction.when.flatMap((trigger): Trigger[] => {
    if (trigger.on !== 'becomes-true') {
      const kept = keptTrigger(trigger, ids);
      return kept ? [kept] : [];
    }
    const condition = trimmedCondition(trigger.if, ids);
    return condition ? [condition === trigger.if ? trigger : { ...trigger, if: condition }] : [];
  });
  const steps = trimmedSteps(reaction.do, ids);
  const condition = reaction.if && trimmedCondition(reaction.if, ids);
  if ((!when.length && reaction.when.length) || !steps.length || (reaction.if && !condition)) return undefined;
  const params = reaction.params?.filter(param => !('entity' in param && ids.has(param.entity)));
  const next = { ...reaction, ...(params ? { params } : {}) };
  if (!params?.length) delete next.params;
  return { ...next, when, do: steps, ...(condition ? { if: condition } : {}) };
}

const touches = (reaction: Reaction, ids: ReadonlySet<string>) =>
  [...reactionEntities(reaction)].some(id => ids.has(id)) || JSON.stringify(trimmedReaction(reaction, ids)) !== JSON.stringify(reaction);

/** Every use of the objects by the rest of the level, the ones that block first. */
export function entityUses(room: Room, ids: ReadonlySet<string>): EntityUse[] {
  const names = new Map(room.entities.map(entity => [entity.id, entity.label]));
  const name = (id: string) => quoted(names.get(id) ?? id);
  const uses: EntityUse[] = [];
  for (const entity of room.entities) {
    const text = ids.has(entity.id) ? undefined : holds(entity, ids);
    if (text) uses.push({ text, open: { at: 'object', entity: entity.id }, blocks: true });
  }
  for (const entity of room.entities) if (!ids.has(entity.id) && entity.particles?.some(jet => jet.on !== undefined && ids.has(jet.on))) {
    uses.push({ text: `Les particules de ${quoted(entity.label)} sortent tant qu’il est actif : elles s’arrêteraient.`, open: { at: 'object', entity: entity.id } });
  }
  for (const { id, label, mechanism } of room.entities) if (!ids.has(id) && mechanism?.type === 'part-station' && mechanism.feeds !== undefined && ids.has(mechanism.feeds)) {
    uses.push({ text: `Le vérin ${quoted(label)} attend son appel : il ne ferait plus qu’espacer les pièces.`, open: { at: 'object', entity: id } });
  }
  for (const link of room.links) {
    if (ids.has(link.from) === ids.has(link.to)) continue;
    uses.push({ text: ids.has(link.from) ? `Un fil commande ${name(link.to)}.` : `Un fil vient de ${name(link.from)}.`, open: { at: 'rule', to: link.to, input: link.input ?? 'in' } });
  }
  // BLOCS-1: a block written with the object would lose what its calls replace.
  for (const reaction of room.reactions ?? []) for (const param of reaction.params ?? []) if ('entity' in param && ids.has(param.entity)) {
    uses.push({ text: `Le bloc ${quoted(reaction.label)} est écrit avec lui : choisissez un autre objet pour son paramètre ${quoted(param.label)}.`, open: { at: 'reaction', id: reaction.id }, blocks: true });
  }
  for (const reaction of room.reactions ?? []) if (touches(reaction, ids)) {
    uses.push({ text: `La réaction ${quoted(reaction.label)} s’en sert : elle ${trimmedReaction(reaction, ids) ? 'garde le reste' : 'disparaîtrait'}.`, open: { at: 'reaction', id: reaction.id } });
  }
  for (const step of room.objectives?.steps ?? []) if (ids.has(step.signal)) {
    uses.push({ text: `L’objectif ${quoted(step.label ?? step.id)} l’observe.`, open: { at: 'objectives' } });
  }
  const seen = new Set<string>();
  for (const id of ids) for (const use of entityUsage(room.animations, id)) {
    if (seen.has(use.label)) continue;
    seen.add(use.label);
    uses.push({ text: `Animé ou suivi par ${use.label}.`, open: { at: 'animation', clip: use.clip } });
  }
  return uses;
}

/** Particles that followed an object that leaves wait for an animation: nothing comes out by itself. */
function withoutSource(entity: Entity, ids: ReadonlySet<string>): Entity {
  if (!entity.particles?.some(jet => jet.on !== undefined && ids.has(jet.on))) return entity;
  return { ...entity, particles: entity.particles.map(({ on, ...jet }) => (on !== undefined && ids.has(on) ? { ...jet, when: 'clip' as const } : { ...jet, ...(on === undefined ? {} : { on }) })) };
}

/** The room without the objects and without what the rest of the level said of them; a production line goes on without them. */
export function withoutEntities(whole: Room, asked: ReadonlySet<string>): Room {
  const { room, ids } = lineWithout(whole, asked);
  const next: Room = {
    ...room,
    entities: room.entities.filter(entity => !ids.has(entity.id)).map(entity => withoutFeeds(withoutSource(entity, ids), ids)),
    links: room.links.filter(link => !ids.has(link.from) && !ids.has(link.to)),
  };
  if (room.reactions) next.reactions = [...settledCalls(room.reactions.flatMap(reaction => touches(reaction, ids) ? trimmedReaction(reaction, ids) ?? [] : [reaction]))];
  if (room.objectGroups) {
    next.objectGroups = groupsWithout(room.objectGroups, ids);
    if (!next.objectGroups.length) delete next.objectGroups;
  }
  if (room.animations) next.animations = removeEntityReferences(room.animations, ids, id => room.entities.find(entity => entity.id === id)?.position);
  if (room.objectives) {
    const steps = room.objectives.steps.filter(step => !ids.has(step.signal));
    if (steps.length) next.objectives = { ...room.objectives, steps };
    else delete next.objectives;
  }
  return next;
}

/**
 * LIENS-16 (docs/140): what a change of the plan takes away while the level still uses it: a door a
 * button opens, or one that a deleted room leaves shut for good. The wires the plan makes itself do
 * not count. `clean` is the changed room without those uses.
 */
export function planRemoval(before: Room, after: Room): { readonly labels: readonly string[]; readonly uses: readonly EntityUse[]; clean(): Room } {
  const left = new Map(after.entities.map(entity => [entity.id, entity]));
  const gone = before.entities.filter(entity => !left.has(entity.id) || (entity.mechanism && !left.get(entity.id)!.mechanism));
  const ids = new Set(gone.map(entity => entity.id));
  // A reaction the tool takes away itself, with the hatch it opens (CONDUITS-23), is no use left behind.
  const kept = new Set(after.reactions?.map(item => item.id));
  const authored = { ...before, ...(before.reactions ? { reactions: before.reactions.filter(item => kept.has(item.id)) } : {}), links: before.links.filter(link => !(link.from.startsWith('plan-') && link.to.startsWith('plan-'))) };
  const uses = ids.size ? entityUses(authored, ids) : [];
  const named = uses.length ? JSON.stringify([authored.links, authored.reactions ?? [], before.objectives ?? {}, before.animations ?? {}]) : '';
  return {
    uses, labels: gone.filter(entity => named.includes(`"${entity.id}"`)).map(entity => entity.label),
    // A door left shut stays in its wall.
    clean: () => ({ ...withoutEntities(after, ids), entities: after.entities }),
  };
}
