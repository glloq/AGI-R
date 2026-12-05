import { logicMechanisms } from './asset-kit';
import type { AnimationClip, AnimationTrack } from './animation/schema';
import { ports, type Mechanism, type Room } from './room';

/**
 * A stack of actions of the atelier « Automatiser » (docs/44 § 9, A13): « allumer A, attendre
 * 2 s, ouvrir B, répéter 3 fois ». A stack is a way to *write* a sequence of « Animer », never a
 * second engine: its steps become one clip — a yes/no signal track per input commanded, one
 * track of events for the waits, the sounds and the other animations — and one backstage block
 * per input, that reads its track and commands the input. Nothing is stored that says « this is a
 * stack »: `readStack` recognises the clip the steps would give, and gives the steps back. A clip
 * changed by hand in « Animer » so that no list of steps gives it is simply a sequence again.
 */
export type StackStep =
  /** A yes/no input held on, or released: « allumer », « éteindre ». */
  | { readonly do: 'set'; readonly entity: string; readonly input: string; readonly on: boolean }
  /** A short yes on an input that counts its rising edges: « compter +1 », « inverser ». */
  | { readonly do: 'pulse'; readonly entity: string; readonly input: string }
  | { readonly do: 'wait'; readonly seconds: number }
  /** Holds until the yes/no signal of `entity` has `value`. */
  | { readonly do: 'wait-signal'; readonly entity: string; readonly value: boolean }
  | { readonly do: 'play' | 'stop'; readonly clip: string }
  /** Holds until the animation is done. */
  | { readonly do: 'wait-clip'; readonly clip: string }
  | { readonly do: 'sound'; readonly cue: SoundCue };
type EventsTrack = Extract<AnimationTrack, { type: 'events' }>;
type StackEvent = EventsTrack['events'][number];
type SoundCue = Extract<StackEvent, { do: 'sound' }>['cue'];

export interface Stack {
  readonly label: string;
  readonly steps: readonly StackStep[];
  /** How many times the whole stack runs; absent: once. */
  readonly repeat?: number | 'forever';
}

/** Seconds, unless said otherwise. `pulse`: how long a short yes lasts; `gap`: the no between two of them. */
export const STACK = { pulse: 0.2, gap: 0.1, step: 0.05, steps: 24, minWait: 0.05, maxWait: 300, maxRepeat: 99 } as const;

const round = (time: number) => Math.round(time * 1000) / 1000;
const EPSILON = 1e-6;
export const targetKey = (step: { readonly entity: string; readonly input: string }) => `${step.entity}/${step.input}`;

/** Blocks with a memory: their inputs count rising edges, so a stack gives them a short yes. */
const pulsed: readonly Mechanism['type'][] = ['latch', 'count', 'sequence', 'signal-timer', 'tick-delay'];
/**
 * How a stack commands a yes/no input: held (`level` — a door, a lamp, a conveyor), by a short
 * yes (`pulse` — a counter, a memory), or not at all (gates, controllers of animations: those are
 * started and stopped by name).
 */
export function stackInputKind(type: Mechanism['type'], input: string): 'level' | 'pulse' | undefined {
  if (ports[type].inputs?.[input] !== 'boolean') return undefined;
  if (pulsed.includes(type)) return 'pulse';
  return (logicMechanisms as readonly string[]).includes(type) ? undefined : 'level';
}

export interface StackTimeline {
  readonly duration: number;
  /** One per input commanded, in the order the steps first name them. */
  readonly channels: readonly { readonly key: string; readonly keys: readonly { readonly t: number; readonly v: boolean }[] }[];
  readonly events: readonly StackEvent[];
}

/** Where a step starts, given where the steps before it left the clock. */
interface Clock { t: number; readonly free: Map<string, number>; readonly played: Map<string, number> }
function startOf(clock: Clock, step: StackStep): number {
  // Two short yeses on one input need a no between them; an animation is awaited once it has started.
  if (step.do === 'pulse') return Math.max(clock.t, clock.free.get(targetKey(step)) ?? 0);
  if (step.do === 'wait-clip') return Math.max(clock.t, round((clock.played.get(step.clip) ?? -1) + STACK.step));
  return clock.t;
}

/**
 * The steps on a time line: what `writeStack` puts in the clip, and what `readStack` compares a
 * clip with. A step takes no time unless it waits; a wait for a signal or for an animation is a
 * gate of the clip, and what follows it stands one small step later.
 */
export function stackTimeline(steps: readonly StackStep[]): StackTimeline {
  const clock: Clock = { t: 0, free: new Map(), played: new Map() };
  const channels = new Map<string, { t: number; v: boolean }[]>();
  const events: StackEvent[] = [];
  let end = 0;
  const put = (key: string, t: number, v: boolean) => {
    let keys = channels.get(key);
    if (!keys) channels.set(key, keys = []);
    // Said twice at one instant: the last word stands.
    if (keys.length && Math.abs(keys.at(-1)!.t - t) < EPSILON) keys.pop();
    keys.push({ t, v });
    end = Math.max(end, t);
  };
  for (const step of steps) {
    const t = clock.t = startOf(clock, step);
    switch (step.do) {
      case 'set': put(targetKey(step), t, step.on); break;
      case 'pulse':
        put(targetKey(step), t, true);
        put(targetKey(step), round(t + STACK.pulse), false);
        clock.free.set(targetKey(step), round(t + STACK.pulse + STACK.gap));
        break;
      case 'wait': clock.t = round(t + step.seconds); break;
      case 'wait-signal':
        events.push({ t, do: 'wait', signal: step.entity, value: step.value, otherwise: 'continue' });
        clock.t = round(t + STACK.step);
        break;
      case 'wait-clip':
        events.push({ t, do: 'wait-clip', clip: step.clip, otherwise: 'continue' });
        clock.t = round(t + STACK.step);
        break;
      case 'play':
        events.push({ t, do: 'play', clip: step.clip });
        clock.played.set(step.clip, t);
        break;
      case 'stop': events.push({ t, do: 'stop', clip: step.clip }); break;
      case 'sound': events.push({ t, do: 'sound', cue: step.cue }); break;
    }
    if (step.do !== 'wait') end = Math.max(end, t);
  }
  return {
    duration: round(Math.max(STACK.step, clock.t, end)),
    // Before its first step an input is not commanded: the track says so from the start.
    channels: [...channels].map(([key, keys]) => ({ key, keys: keys[0]!.t > EPSILON ? [{ t: 0, v: false }, ...keys] : keys })),
    events,
  };
}

type ReadRoom = Pick<Room, 'entities' | 'links'> & { readonly animations?: Room['animations'] };
export interface StackBinding { readonly key: string; readonly kind: 'level' | 'pulse'; readonly reader: string; readonly channel: string }
export interface StackRead {
  readonly clip: AnimationClip;
  readonly stack: Stack;
  /** The block that reads each signal track, and the input it commands. */
  readonly bindings: readonly StackBinding[];
}

const isGate = (type: string) => type === 'and' || type === 'or';

/**
 * The input a reading block commands: its only wire, followed through the gates that join it to
 * what commanded the input already (« le bouton OU la suite »).
 */
export function commandedBy(room: ReadRoom, reader: string): { readonly entity: string; readonly input: string } | undefined {
  let from = reader;
  for (let depth = 0; depth < 5; depth++) {
    const wires = room.links.filter(link => link.from === from);
    if (wires.length !== 1) return undefined;
    const wire = wires[0]!;
    const target = room.entities.find(entity => entity.id === wire.to);
    if (!target?.mechanism) return undefined;
    if (!isGate(target.mechanism.type)) return { entity: target.id, input: wire.input ?? 'in' };
    from = target.id;
  }
  return undefined;
}

const sameEvents = (a: readonly StackEvent[], b: readonly StackEvent[]) => a.length === b.length && a.every((event, index) => {
  const other = b[index]!;
  const keys = new Set([...Object.keys(event), ...Object.keys(other)]);
  return [...keys].every(key => {
    const left = (event as Record<string, unknown>)[key], right = (other as Record<string, unknown>)[key];
    return typeof left === 'number' && typeof right === 'number' ? Math.abs(left - right) < EPSILON : left === right;
  });
});
const sameKeys = (a: StackTimeline['channels'][number]['keys'], b: StackTimeline['channels'][number]['keys']) =>
  a.length === b.length && a.every((key, index) => Math.abs(key.t - b[index]!.t) < EPSILON && key.v === b[index]!.v);

/** The steps a time line was made from, or undefined when no list of steps gives it. */
function stepsOf(timeline: StackTimeline, kinds: ReadonlyMap<string, 'level' | 'pulse'>): StackStep[] | undefined {
  interface Moment { readonly t: number; readonly rank: number; readonly step: StackStep }
  const moments: Moment[] = [];
  let foreign = false;
  const target = (key: string) => { const cut = key.lastIndexOf('/'); return { entity: key.slice(0, cut), input: key.slice(cut + 1) }; };
  timeline.channels.forEach((channel, index) => {
    // The « not commanded yet » of the start is not a step.
    const keys = channel.keys.length > 1 && channel.keys[0]!.t < EPSILON && !channel.keys[0]!.v ? channel.keys.slice(1) : channel.keys;
    if (kinds.get(channel.key) === 'pulse') {
      for (let at = 0; at < keys.length; at += 2) moments.push({ t: keys[at]!.t, rank: index, step: { do: 'pulse', ...target(channel.key) } });
    } else for (const key of keys) moments.push({ t: key.t, rank: index, step: { do: 'set', ...target(channel.key), on: key.v } });
  });
  timeline.events.forEach((event, index) => {
    // At one instant the waits come last: what is said with them is done before the clip holds.
    const rank = 1000 + index + (event.do === 'wait' || event.do === 'wait-clip' ? 1000 : 0);
    if (event.do === 'wait') moments.push({ t: event.t, rank, step: { do: 'wait-signal', entity: event.signal, value: event.value } });
    else if (event.do === 'wait-clip') moments.push({ t: event.t, rank, step: { do: 'wait-clip', clip: event.clip } });
    else if (event.do === 'play' || event.do === 'stop') moments.push({ t: event.t, rank, step: { do: event.do, clip: event.clip } });
    else if (event.do === 'sound') moments.push({ t: event.t, rank, step: { do: 'sound', cue: event.cue } });
    else foreign = true;
  });
  // A pause, a reaction of the robot: « Animer » wrote those, no step of a stack does.
  if (foreign) return undefined;
  moments.sort((a, b) => a.t - b.t || a.rank - b.rank);
  const clock: Clock = { t: 0, free: new Map(), played: new Map() };
  const steps: StackStep[] = [];
  const wait = (until: number) => {
    const seconds = round(until - clock.t);
    if (seconds > EPSILON) { steps.push({ do: 'wait', seconds }); clock.t = until; }
  };
  for (const { t, step } of moments) {
    // Later than the steps before it put it: the author waited.
    if (t > startOf(clock, step) + EPSILON) wait(t);
    steps.push(step);
    clock.t = startOf(clock, step);
    if (step.do === 'pulse') clock.free.set(targetKey(step), round(clock.t + STACK.pulse + STACK.gap));
    else if (step.do === 'play') clock.played.set(step.clip, clock.t);
    else if (step.do === 'wait-signal' || step.do === 'wait-clip') clock.t = round(clock.t + STACK.step);
  }
  // The clip lasts longer than what it does: the stack ends on a wait.
  const last = Math.max(STACK.step, clock.t, ...timeline.channels.map(channel => channel.keys.at(-1)!.t), ...timeline.events.map(event => event.t));
  if (timeline.duration > last + EPSILON) wait(timeline.duration);
  return steps;
}

/**
 * The stack a clip was written from, with the blocks that carry it — or undefined: the clip is
 * an ordinary animation, or a stack changed by hand since. The test is the writing itself: the
 * steps read back must give this very clip.
 */
export function readStack(room: ReadRoom, id: string | undefined): StackRead | undefined {
  const clip = room.animations?.clips.find(item => item.id === id);
  if (!clip || !clip.tracks.length) return undefined;
  if (clip.loop === 'ping-pong' || clip.delay !== 0 || clip.speed !== 1 || clip.phase !== 0 || clip.end !== 'hold' || clip.priority !== 0) return undefined;
  if (clip.exclusive || clip.cinematic || clip.markers?.length) return undefined;
  const bindings: StackBinding[] = [];
  const channels: { key: string; keys: readonly { t: number; v: boolean }[] }[] = [];
  let events: readonly StackEvent[] | undefined;
  for (const track of clip.tracks) {
    if (track.enabled === false || track.solo) return undefined;
    if (track.type === 'events') {
      if (events) return undefined;
      events = track.events;
      continue;
    }
    if (track.type !== 'signal' || track.kind !== 'boolean') return undefined;
    const readers = room.entities.filter(entity => entity.mechanism?.type === 'animation-state' && entity.mechanism.clip === clip.id && entity.mechanism.read === 'channel' && entity.mechanism.channel === track.channel);
    if (readers.length !== 1) return undefined;
    const commanded = commandedBy(room, readers[0]!.id);
    const mechanism = commanded && room.entities.find(entity => entity.id === commanded.entity)?.mechanism;
    const kind = mechanism && stackInputKind(mechanism.type, commanded.input);
    if (!commanded || !kind) return undefined;
    const key = targetKey(commanded);
    if (bindings.some(binding => binding.key === key)) return undefined;
    bindings.push({ key, kind, reader: readers[0]!.id, channel: track.channel });
    if (track.keys.some(item => typeof item.v !== 'boolean' || item.ease !== undefined)) return undefined;
    channels.push({ key, keys: track.keys.map(item => ({ t: item.t, v: item.v === true })) });
  }
  const timeline: StackTimeline = { duration: clip.duration, channels, events: events ?? [] };
  const steps = stepsOf(timeline, new Map(bindings.map(binding => [binding.key, binding.kind])));
  if (!steps?.some(step => step.do !== 'wait')) return undefined;
  const again = stackTimeline(steps);
  if (Math.abs(again.duration - timeline.duration) > EPSILON || again.channels.length !== channels.length || !sameEvents(again.events, timeline.events)) return undefined;
  for (const channel of again.channels) {
    const written = channels.find(item => item.key === channel.key);
    if (!written || !sameKeys(channel.keys, written.keys)) return undefined;
  }
  const repeat = clip.loop === 'loop' ? clip.repeat ?? 'forever' : 1;
  return { clip, stack: { label: clip.label, steps, ...(repeat !== 1 ? { repeat } : {}) }, bindings };
}
