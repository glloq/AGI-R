import { motionDuration } from './reaction-clips';
import { type Motion, type Step, innerLists, withInner, type StepListKey } from './reactions';

/**
 * The « Chronologie » of a reaction (docs/46 § 6.3): the same list of actions, laid out in time
 * as the executor plays it. An action starts after the group above has ended, or `with` the one
 * above, `delay` seconds later; a group ends when its longest action ends. What lasts has a known
 * duration (a pause, a mouvement, a shot), lasts as long as the reaction (« jusqu'à la fin »), or
 * cannot be known before the level is played (« attendre que… », a walk of R-01): those are drawn
 * as elastic, with no pretence of knowing. Pure: computed from the stored reaction alone.
 */

export type TimelineLane = 'object' | 'camera' | 'robot' | 'sound' | 'text' | 'logic';

export interface TimelineItem {
  /** Where the action is: indexes and list names (`steps`, `then`, `else`) from the top list. */
  readonly path: readonly (number | StepListKey)[];
  readonly step: Step;
  /** Seconds from the start of the reaction. */
  readonly start: number;
  /** Seconds it lasts: 0 for an instant action, `undefined` when it cannot be known. */
  readonly duration: number | undefined;
  /** It lasts until the reaction ends or until it is stopped (a continuous mouvement). */
  readonly open: boolean;
  /** The row: an object of the room (`entity`) or one of the fixed rows. */
  readonly lane: TimelineLane;
  readonly entity?: string | undefined;
  /** Inside « Répéter » or « Si »: the band that frames it (`repeat ×3`, `if`). */
  readonly band?: string | undefined;
}

export interface Timeline {
  readonly items: readonly TimelineItem[];
  /** Seconds to the end of what is known (at least 1). */
  readonly length: number;
  /** Something lasts an unknown time: what comes after it starts later than drawn. */
  readonly elastic: boolean;
}

/** Where an action is drawn. */
export function laneOf(step: Step): { lane: TimelineLane; entity?: string } {
  switch (step.do) {
    case 'set': case 'toggle': case 'pulse': case 'set-number': case 'slime': case 'clerk': case 'z-pet': case 'companion': case 'courier': case 'place-block':
    case 'animate': case 'behave': case 'stop-motion': case 'motion':
      return { lane: 'object', entity: step.entity };
    case 'shot': case 'camera-back': return { lane: 'camera' };
    case 'robot': case 'robot-mode': return { lane: 'robot' };
    case 'sound': return { lane: 'sound' };
    case 'say': case 'zia': return { lane: 'text' };
    default: return { lane: 'logic' };
  }
}

/** How long an action holds the list (s): 0 when it goes on at once, undefined when unknown. */
export function stepDuration(step: Step, motions: readonly Motion[] = []): number | undefined {
  switch (step.do) {
    case 'wait': return step.from === undefined ? step.seconds : undefined;
    case 'call': return step.wait ? undefined : 0;
    case 'animate': return motionDuration(step.tracks);
    case 'motion': { const motion = motions.find(item => item.id === step.motion); return motion ? motionDuration(motion.tracks) : 0; }
    case 'behave': return typeof step.for === 'number' ? step.for : 0;
    case 'shot': return step.seconds;
    case 'robot': return step.action.do === 'goto' || step.action.do === 'turn' ? undefined : 0.05;
    case 'wait-until': case 'wait-clip': return undefined;
    default: return 0;
  }
}

/** How long an action is drawn (a continuous mouvement shows to the end, a message for its seconds). */
function shownDuration(step: Step, motions: readonly Motion[]): number | undefined {
  if (step.do === 'say') return step.seconds;
  return stepDuration(step, motions);
}

type Path = TimelineItem['path'];

export function reactionTimeline(steps: readonly Step[], motions: readonly Motion[] = []): Timeline {
  const items: TimelineItem[] = [];
  let elastic = false;
  /** Lays out a list from `at`; returns when it ends (undefined: unknown). */
  const list = (actions: readonly Step[], at: number, path: Path, band: string | undefined): number => {
    let time = at;
    for (let index = 0; index < actions.length;) {
      let end = index + 1;
      while (end < actions.length && actions[end]!.start === 'with') end++;
      let groupEnd = time;
      for (let member = index; member < end; member++) {
        const step = actions[member]!;
        const start = time + (step.delay ?? 0);
        groupEnd = Math.max(groupEnd, one(step, start, [...path, member], band));
      }
      time = groupEnd;
      index = end;
    }
    return time;
  };
  const one = (step: Step, start: number, path: Path, band: string | undefined): number => {
    if (step.do === 'choose') {
      const ends = innerLists(step).map(([key, inner], index) => list(inner, start, [...path, key], key === 'else' ? 'sinon' : `cas ${index + 1}`));
      return Math.max(start, ...ends);
    }
    if (step.do === 'repeat') {
      const label = step.times === 'forever' ? 'répéter sans fin' : `répéter ×${step.times}`;
      const pass = list(step.steps, start, [...path, 'steps'], label) - start;
      if (step.times === 'forever' || step.until) { elastic = true; return start + pass; }
      return start + pass * step.times;
    }
    if (step.do === 'if') {
      const then = list(step.then, start, [...path, 'then'], 'si');
      const other = step.else ? list(step.else, start, [...path, 'else'], 'sinon') : start;
      return Math.max(then, other);
    }
    const { lane, entity } = laneOf(step);
    const open = step.do === 'behave' && typeof step.for !== 'number';
    const shown = shownDuration(step, motions);
    items.push({ path, step, start, duration: shown, open, lane, entity, band });
    const holds = stepDuration(step, motions);
    if (holds === undefined) { elastic = true; return start + 1; }
    return start + holds;
  };
  const end = list(steps, 0, [], undefined);
  const length = Math.max(1, end, ...items.map(item => item.start + (item.duration ?? 1)));
  return { items, length, elastic };
}

/** The start of the group an action belongs to, and of the action itself (the delay added). */
export function itemAt(timeline: Timeline, path: Path): TimelineItem | undefined {
  const key = path.join('.');
  return timeline.items.find(item => item.path.join('.') === key);
}

/**
 * A bar dragged to start at `start` (s): the delay that places it there, from where its group
 * starts (its own start minus its current delay). Rounded to the tenth of a second; a delay
 * under 0.05 s is no delay.
 */
export function delayFor(item: TimelineItem, start: number): number | undefined {
  const groupStart = item.start - (item.step.delay ?? 0);
  const delay = Math.round(Math.max(0, start - groupStart) * 10) / 10;
  return delay >= 0.05 ? Math.min(600, delay) : undefined;
}

/** A step with this delay (undefined removes it). */
export function withDelay<S extends Step>(step: S, delay: number | undefined): S {
  const next: Record<string, unknown> = { ...step };
  if (delay === undefined) delete next.delay; else next.delay = delay;
  return next as S;
}

/** A step started « after » (removed) or « with » the one above. */
export function withStart<S extends Step>(step: S, start: 'after' | 'with'): S {
  const next: Record<string, unknown> = { ...step };
  if (start === 'after') delete next.start; else next.start = 'with';
  return next as S;
}

type StepPath = TimelineItem['path'];
/** The action at `path` (indexes and list names from the top list), if there is one. */
export function stepAtPath(steps: readonly Step[], path: StepPath): Step | undefined {
  let list: readonly Step[] | undefined = steps;
  let step: Step | undefined;
  for (let at = 0; at < path.length; at++) {
    const part = path[at]!;
    if (typeof part === 'number') { step = list?.[part]; list = undefined; continue; }
    if (!step) return undefined;
    list = innerLists(step).find(([key]) => key === part)?.[1];
    step = undefined;
  }
  return step;
}
/** The top list with the action at `path` replaced (immutably); unchanged if there is none. */
export function replaceAtPath(steps: readonly Step[], path: StepPath, next: Step): Step[] {
  const [index, key, ...rest] = path as [number, StepListKey?, ...StepPath];
  return steps.map((step, at) => {
    if (at !== index) return step;
    if (key === undefined) return next;
    const inner = innerLists(step).find(([name]) => name === key)?.[1];
    return inner ? withInner(step, key, replaceAtPath(inner, rest, next)) : step;
  });
}

/**
 * Where a new action goes to start at `time` (s) in the top list (« + action à 2,4 s », a key
 * posed on an object without a line): with the last group, `time` after it starts, when that
 * group starts before `time`; after it otherwise.
 */
export function timingAt(steps: readonly Step[], time: number, motions: readonly Motion[] = []): Pick<Step, 'start' | 'delay'> {
  if (!steps.length) return time >= 0.05 ? { delay: Math.round(time * 10) / 10 } : {};
  let leader = steps.length - 1;
  while (leader > 0 && steps[leader]!.start === 'with') leader--;
  const timeline = reactionTimeline(steps, motions);
  const before = reactionTimeline(steps.slice(0, leader), motions);
  const groupStart = leader === 0 ? 0 : (before.elastic ? Number.NaN : lastEnd(steps.slice(0, leader), motions));
  if (!Number.isFinite(groupStart) || time < groupStart) {
    const end = lastEnd(steps, motions);
    const delay = Math.round(Math.max(0, time - end) * 10) / 10;
    return delay >= 0.05 && !timeline.elastic ? { delay } : {};
  }
  const delay = Math.round((time - groupStart) * 10) / 10;
  return delay >= 0.05 ? { start: 'with', delay } : { start: 'with' };
}
/** When a list ends, as the timeline lays it out. */
function lastEnd(steps: readonly Step[], motions: readonly Motion[]): number {
  // The timeline of the list followed by a marker: where the marker starts is where the list ends.
  const marker: Step = { do: 'stop-reaction' };
  const timeline = reactionTimeline([...steps, marker], motions);
  return timeline.items.find(item => item.step === marker)?.start ?? 0;
}
