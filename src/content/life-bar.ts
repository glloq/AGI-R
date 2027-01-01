import { armorIn } from './mode-traits';
import { triggerObjects, walkSteps, type Condition } from './reactions';
import type { Entity, Room } from './room';

/*
 * The life bar of a character R-01 can shoot (docs/238 § 7). Nothing new is counted: its life is the shots left
 * before the mood that puts it out of action, read from the passages the level already has; without such a mood,
 * those left before « reçoit un tir laser ».
 */
type Level = Pick<Room, 'memories' | 'reactions'>;
type Term = Condition['terms'][number];

/** Whether a condition may hold in this mood; what it asks of anything else is not known here (undefined). */
function holds(term: Term, memory: string, mode: string): boolean | undefined {
  if ('group' in term) {
    const each = term.group.terms.map(item => holds(item, memory, mode)), all = term.group.mode === 'all';
    const met = each.includes(!all) ? !all : each.includes(undefined) ? undefined : all;
    return met === undefined ? undefined : met === term.is;
  }
  return 'step' in term && term.memory === memory ? term.step === mode : undefined;
}
const allowed = (condition: Condition | undefined, memory: string, mode: string) => !condition || holds({ is: true, group: condition } as Term, memory, mode) !== false;

export interface LifePlan {
  /** Shots it takes from its first mood. */
  readonly total: number;
  /** Shots from the instant it comes to this mood. */
  from(mode: string | undefined): number;
  /** They end in a mood that puts it out of action. */
  readonly beatable: boolean;
}

/** What its life is made of; undefined: a shot does nothing to it. */
export function lifePlan(room: Level, entity: Entity): LifePlan | undefined {
  const struck = (room.reactions ?? []).filter(({ when, enabled }) => enabled !== false && when.some(trigger => trigger.on === 'shot' && !trigger.how && triggerObjects(trigger).includes(entity.id)));
  const memory = room.memories?.find(item => item.id === entity.modes), modes = memory?.kind === 'steps' ? memory : undefined;
  const hits = (mode: string | undefined) => armorIn(entity, mode)?.hits ?? 1;
  /** Undefined: shots never put it out of action from there. */
  const toEnd = (mode: string, seen: readonly string[] = []): number | undefined => {
    if (entity.modeTraits?.[mode]?.out) return 0;
    if (!modes || seen.includes(mode)) return undefined;
    for (const reaction of struck) {
      if (!allowed(reaction.if, modes.id, mode)) continue;
      for (const { step } of walkSteps(reaction.do)) {
        if (step.do !== 'set-memory' || step.memory !== modes.id || step.value === mode) continue;
        const rest = toEnd(String(step.value), [...seen, mode]);
        if (rest !== undefined) return rest + hits(mode);
      }
    }
    return undefined;
  };
  const from = (mode: string | undefined) => (mode === undefined ? undefined : toEnd(mode)) ?? hits(mode);
  const start = modes && (modes.initial ?? modes.values[0]), beatable = Boolean(start !== undefined && toEnd(start));
  if (!beatable && !struck.length && !entity.armor?.hits && !Object.values(entity.modeTraits ?? {}).some(({ armor }) => armor?.hits)) return undefined;
  return { total: from(start), from, beatable };
}

/** Shown as its author says; else above a slime, or what was given weak points or several shots to take. */
export const showsLife = (entity: Entity, plan: LifePlan | undefined) => entity.solid && plan !== undefined
  && (entity.lifeBar ?? (entity.slime !== undefined || entity.armor !== undefined || Object.values(entity.modeTraits ?? {}).some(({ armor }) => armor)));
