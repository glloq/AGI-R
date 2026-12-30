import { behaviour as findBehaviour, reader, type Behaviour, type Reader } from '../../content/animation/behaviours';
import { turnedObstacles, type TurnedObstacles } from '../../content/animation/turning';
import { ease, hash, lerpAngle, lerpColor, slerpEuler, type EaseShape } from '../../content/animation/easing';
import { functionalOn, properties, type AnimationValue, type PropertyId } from '../../content/animation/properties';
import type { AnimationCamera, AnimationClip, AnimationEvent, Animations, AnimationTrack, RobotAction, Stagger, TrackOf } from '../../content/animation/schema';

/**
 * Clips compiled once per room into what a tick or a picture needs: sub-sequences flattened into
 * their parent, muted tracks dropped, keys in flat arrays with a cached cursor, every (target,
 * property) resolved to the list of tracks that may write it. Nothing here keeps time: a compiled
 * clip is evaluated from a play position, so it can be scrubbed, replayed and skipped.
 */
type Vec = readonly number[];

/** A sub-sequence frame: the inner clip starts at `at`, runs `speed` times faster, `repeat` times `duration`. */
interface Frame { readonly at: number; readonly speed: number; readonly duration: number; readonly repeat: number }

interface KeySource {
  readonly kind: 'keys';
  readonly times: number[];
  readonly values: AnimationValue[];
  readonly eases: EaseShape[];
  readonly turn: TrackOf<'keys'>['turn'];
  readonly smooth: boolean;
  /** Segment found by the last evaluation: the next one almost always starts there. */
  cursor: number;
}
interface BehaviourSource {
  readonly kind: 'behaviour';
  readonly definition: Behaviour;
  readonly params: Reader;
  readonly start: number;
  readonly end: number;
  /** Covers the whole clip: its time runs on through loops instead of restarting with each. */
  readonly continuous: boolean;
  readonly flashing: boolean;
}

export interface CompiledTrack {
  readonly id: string;
  readonly clip: number;
  readonly property: PropertyId;
  readonly part: string | undefined;
  readonly pivot: Vec | undefined;
  readonly add: boolean;
  readonly source: KeySource | BehaviourSource;
  readonly frames: readonly Frame[];
}

/** One track on one of its targets, `offset` seconds late (stagger). */
export interface Writer {
  readonly track: CompiledTrack;
  readonly offset: number;
}

/** Everything that may write one property of one entity, lowest clip priority first. */
export interface PropertyGroup {
  readonly target: string;
  readonly property: PropertyId;
  readonly part: string | undefined;
  /** Evaluated by the simulation at each tick (else by the view when it draws). */
  readonly functional: boolean;
  readonly writers: Writer[];
  /** Pivot of the track that won the last evaluation (rotation, scale). */
  pivot: Vec | undefined;
  /** Which play won it, and how long its joints take to follow it (s). */
  play?: number;
  fade?: number | undefined;
}

export interface CompiledChannel {
  readonly name: string;
  readonly kind: 'boolean' | 'number';
  readonly source: KeySource;
  readonly frames: readonly Frame[];
}

/** Something that fires when the play position crosses `t` (clip time). */
export interface TimedEvent { readonly t: number; readonly event: Exclude<AnimationEvent, { do: 'wait' | 'wait-clip' }> }
/** Something the clip may have to wait for at `t`. */
export type Gate =
  | { readonly t: number; readonly kind: 'wait'; readonly signal: string; readonly value: boolean; readonly timeout: number; readonly stop: boolean }
  | { readonly t: number; readonly kind: 'wait-clip'; readonly clip: number; readonly timeout: number; readonly stop: boolean }
  | { readonly t: number; readonly kind: 'robot'; readonly action: RobotAction };

/** Each gate is handled once, by its time: those of one instant are set a hair apart, in their order (SORTIE-4; the second one was lost). */
function spread(gates: Gate[], end: number) {
  const hair = 1e-6;
  const move = (index: number, t: number) => { gates[index] = { ...gates[index]!, t }; };
  for (let k = 1; k < gates.length; k++) if (gates[k]!.t < gates[k - 1]!.t + hair) move(k, gates[k - 1]!.t + hair);
  for (let k = gates.length - 1, last = end; k >= 0 && gates[k]!.t > last; k--, last -= hair) move(k, last);
}

export interface CompiledClip {
  readonly index: number;
  readonly clip: AnimationClip;
  readonly duration: number;
  /** Length of all its plays in seconds (Infinity: endless loop). */
  readonly whole: number;
  readonly channels: readonly CompiledChannel[];
  readonly events: readonly TimedEvent[];
  readonly gates: readonly Gate[];
  readonly shots: TrackOf<'camera'> | undefined;
  readonly markers: readonly number[];
  readonly functionalGroups: PropertyGroup[];
  /**
   * Kept in the world state (play position, status). An ambient clip (endless autoplay loop of
   * visual tracks that nothing controls or reads) derives its position from world time alone.
   */
  readonly stateful: boolean;
}

export interface CompiledAnimations {
  readonly clips: readonly CompiledClip[];
  readonly byId: ReadonlyMap<string, CompiledClip>;
  readonly cameras: ReadonlyMap<string, AnimationCamera>;
  readonly groups: readonly PropertyGroup[];
  /** The solids whose obstacle turns with them (docs/224). */
  readonly turned: TurnedObstacles | undefined;
  readonly functional: readonly PropertyGroup[];
  readonly visual: readonly PropertyGroup[];
}

interface EntityLike { readonly id: string; readonly solid: boolean; readonly mechanism?: { readonly type: string; readonly clip?: string } | undefined }

/** Delay of target `index` of a staggered track. */
export function staggerOffset(stagger: Stagger | undefined, index: number): number {
  if (!stagger || index === 0 && stagger.mode !== 'random') return 0;
  switch (stagger.mode) {
    case 'fixed': return index * stagger.step;
    case 'progressive': return stagger.step * index * (index + 1) / 2;
    case 'alternate': return (index % 2) * stagger.step;
    case 'random': return hash(stagger.seed ?? 1, index) * stagger.step;
  }
}

function keySource(keys: readonly { t: number; v: AnimationValue; ease?: EaseShape | undefined }[], fallback: EaseShape, turn?: TrackOf<'keys'>['turn'], smooth = false): KeySource {
  return { kind: 'keys', times: keys.map(key => key.t), values: keys.map(key => key.v), eases: keys.map(key => key.ease ?? fallback), turn, smooth, cursor: 0 };
}

/** Value of a keys track at clip time `t`, taken alone (what the Studio shows and keys from). */
export function trackValueAt(track: TrackOf<'keys'>, t: number): AnimationValue {
  const value = sampleKeys(keySource(track.keys, properties[track.property].easings === 'step' ? 'step' : 'linear', track.turn, track.path === 'smooth'), t, []);
  return typeof value === 'object' ? [...value] : value;
}

/** Tracks that play: enabled ones, or only the solo ones when the clip has some. */
export function playing(clip: AnimationClip): AnimationTrack[] {
  const solo = clip.tracks.some(track => track.solo && track.enabled);
  return clip.tracks.filter(track => track.enabled && (!solo || track.solo));
}

/**
 * `preview` (Studio): every clip is played by a player of its own, so a decorative loop can be
 * paused, scrubbed and stepped like the others instead of following world time.
 */
export function compileAnimations(animations: Animations | undefined, entities: readonly EntityLike[], preview = false): CompiledAnimations {
  const source = animations?.clips ?? [];
  const turned = turnedObstacles(entities as Parameters<typeof turnedObstacles>[0], source);
  const byEntity = new Map(entities.map(entity => [entity.id, entity]));
  const index = new Map(source.map((clip, position) => [clip.id, position]));
  const groups = new Map<string, PropertyGroup>();
  // Clips something reads or drives: a controller or a reading block, another clip's events.
  const referenced = new Set<string>();
  for (const entity of entities) if (entity.mechanism?.clip !== undefined && entity.mechanism.type.startsWith('animation')) referenced.add(entity.mechanism.clip);
  for (const clip of source) {
    for (const track of clip.tracks) {
      if (track.type === 'events') for (const event of track.events) if ('clip' in event) referenced.add(event.clip);
    }
  }

  const clips = source.map((clip, position): CompiledClip => {
    const channels: CompiledChannel[] = [];
    const events: TimedEvent[] = [];
    const gates: Gate[] = [];
    const functionalGroups = new Set<PropertyGroup>();
    let shots: TrackOf<'camera'> | undefined;

    /** Clip time at which inner time `t` of a framed track happens, for each repeat of each frame. */
    const outerTimes = (t: number, frames: readonly Frame[]): number[] => {
      let times = [t];
      for (let level = frames.length - 1; level >= 0; level--) {
        const frame = frames[level]!;
        times = times.flatMap(inner => Array.from({ length: frame.repeat }, (_, turn) => frame.at + (turn * frame.duration + inner) / frame.speed));
      }
      return times.filter(time => time <= clip.duration + 1e-9);
    };

    const visit = (owner: AnimationClip, frames: readonly Frame[], depth: number) => {
      for (const track of playing(owner)) {
        switch (track.type) {
          case 'keys':
          case 'behaviour': {
            const definition = properties[track.property];
            const found = track.type === 'behaviour' ? findBehaviour(track.behaviour) : undefined;
            if (track.type === 'behaviour' && !found) break;
            const params = found ? reader(found, track.type === 'behaviour' ? track.params : {}) : undefined;
            const compiled: CompiledTrack = {
              id: track.id, clip: position, property: track.property, part: track.part, pivot: track.pivot,
              add: track.blend === 'add' && definition.additive, frames,
              source: track.type === 'keys'
                ? keySource(track.keys, definition.easings === 'step' ? 'step' : 'linear', track.turn, track.path === 'smooth')
                : {
                  kind: 'behaviour', definition: found!, params: params!, start: track.start, end: track.end ?? Infinity,
                  continuous: track.start === 0 && track.end === undefined && frames.length === 0,
                  flashing: found!.flashing?.(params!) === true,
                },
            };
            track.targets.forEach((target, order) => {
              const entity = byEntity.get(target);
              if (!entity) return;
              const key = `${target}\n${track.property}\n${track.part ?? ''}`;
              let group = groups.get(key);
              if (!group) {
                group = { target, property: track.property, part: track.part, functional: functionalOn(track.property, entity) || (turned?.movers.has(target) === true && !track.part && (track.property === 'transform.rotation' || track.property === 'motion.offset')), writers: [], pivot: undefined };
                groups.set(key, group);
              }
              group.writers.push({ track: compiled, offset: staggerOffset(track.stagger, order) });
              if (group.functional) functionalGroups.add(group);
            });
            break;
          }
          case 'signal':
            channels.push({ name: track.channel, kind: track.kind, source: keySource(track.keys, track.kind === 'boolean' ? 'step' : 'linear'), frames });
            break;
          case 'events':
            for (const event of track.events) {
              for (const t of outerTimes(event.t, frames)) {
                if (event.do === 'wait') gates.push({ t, kind: 'wait', signal: event.signal, value: event.value, timeout: event.timeout ?? Infinity, stop: event.otherwise === 'stop' });
                else if (event.do === 'wait-clip') gates.push({ t, kind: 'wait-clip', clip: index.get(event.clip) ?? -1, timeout: event.timeout ?? Infinity, stop: event.otherwise === 'stop' });
                else events.push({ t, event });
              }
            }
            break;
          case 'camera':
            if (!frames.length) shots = track;
            break;
          case 'robot':
            if (!frames.length) for (const action of track.actions) gates.push({ t: action.t, kind: 'robot', action });
            break;
          case 'sub': {
            const inner = source[index.get(track.clip) ?? -1];
            if (inner && depth < 8) visit(inner, [...frames, { at: track.at, speed: track.speed, duration: inner.duration, repeat: track.repeat }], depth + 1);
            break;
          }
        }
      }
    };
    visit(clip, [], 0);
    events.sort((a, b) => a.t - b.t);
    gates.sort((a, b) => a.t - b.t);
    spread(gates, clip.duration);
    const plays = clip.loop === 'none' ? 1 : clip.repeat ?? Infinity;
    const ambient = clip.autoplay && clip.loop !== 'none' && clip.repeat === undefined && clip.delay === 0 && !referenced.has(clip.id) &&
      !functionalGroups.size && !channels.length && !events.length && !gates.length && !shots && !clip.cinematic && !clip.exclusive;
    return {
      index: position, clip, duration: clip.duration, whole: clip.duration * plays, channels, events, gates, shots,
      markers: (clip.markers ?? []).map(marker => marker.t).sort((a, b) => a - b),
      functionalGroups: [...functionalGroups], stateful: preview || !ambient,
    };
  });

  // Lowest priority first: the last writer that plays wins among equals.
  for (const group of groups.values()) group.writers.sort((a, b) => source[a.track.clip]!.priority - source[b.track.clip]!.priority);
  const all = [...groups.values()];
  return {
    turned, clips, byId: new Map(clips.map(clip => [clip.clip.id, clip])), cameras: new Map((animations?.cameras ?? []).map(camera => [camera.id, camera])),
    groups: all, functional: all.filter(group => group.functional), visual: all.filter(group => !group.functional),
  };
}

/** Clip time (0..duration) of play position `u`, for the clip's loop mode. */
export function foldTime(u: number, duration: number, loop: AnimationClip['loop'], whole: number): number {
  if (u <= 0) return 0;
  if (u >= whole) return loop === 'ping-pong' ? (Math.round(whole / duration) % 2 ? duration : 0) : duration;
  if (loop === 'none') return u;
  const cycle = Math.floor(u / duration);
  const local = u - cycle * duration;
  return loop === 'ping-pong' && cycle % 2 ? duration - local : local;
}

/** Inner time of a framed (sub-sequence) track at clip time `t`, or undefined before the sub-sequence starts. */
function framed(t: number, frames: readonly Frame[]): number | undefined {
  let time = t;
  for (const frame of frames) {
    const inner = (time - frame.at) * frame.speed;
    if (inner < 0) return undefined;
    const length = frame.duration * frame.repeat;
    time = inner >= length ? frame.duration : inner - Math.floor(inner / frame.duration) * frame.duration;
  }
  return time;
}

/** Index of the last key at or before `t` (0 before the first), found from the cached cursor. */
function segment(source: KeySource, t: number): number {
  const times = source.times;
  let low = source.cursor;
  // The common case: the same segment as last time, or the next one.
  if (times[low]! <= t && (low + 1 >= times.length || t < times[low + 1]!)) return low;
  if (low + 1 < times.length && times[low + 1]! <= t && (low + 2 >= times.length || t < times[low + 2]!)) return (source.cursor = low + 1);
  low = 0;
  let high = times.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (times[middle]! <= t) low = middle;
    else high = middle - 1;
  }
  return (source.cursor = low);
}

const catmull = (a: number, b: number, c: number, d: number, s: number) =>
  0.5 * (2 * b + (c - a) * s + (2 * a - 5 * b + 4 * c - d) * s * s + (3 * b - a - 3 * c + d) * s * s * s);

/** Value of a key source at `t`; vectors are written into `out` (returned), nothing is allocated. */
export function sampleKeys(source: KeySource, t: number, out: number[]): AnimationValue {
  const { times, values, eases } = source;
  const index = segment(source, t);
  const from = values[index]!;
  if (index + 1 >= times.length || t <= times[index]!) return copy(from, out);
  const to = values[index + 1]!;
  const span = times[index + 1]! - times[index]!;
  const kind = eases[index + 1]!;
  if (kind === 'step' || span <= 0) return copy(from, out);
  const raw = (t - times[index]!) / span;
  const share = ease(kind, raw);
  if (typeof from === 'number') return typeof to === 'number' ? from + (to - from) * share : from;
  if (typeof from === 'string') return typeof to === 'string' ? lerpColor(from, to, share) : from;
  if (typeof from === 'boolean' || typeof to !== 'object') return from;
  if (source.turn === 'slerp' && from.length === 3) {
    const turned = slerpEuler(from, to, share);
    out.length = 3;
    out[0] = turned[0]; out[1] = turned[1]; out[2] = turned[2];
    return out;
  }
  out.length = from.length;
  for (let axis = 0; axis < from.length; axis++) {
    if (source.turn !== undefined && source.turn !== 'slerp') out[axis] = lerpAngle(from[axis]!, to[axis]!, share, source.turn);
    else if (source.smooth) {
      const before = values[Math.max(0, index - 1)] as Vec;
      const after = values[Math.min(times.length - 1, index + 2)] as Vec;
      out[axis] = catmull(before[axis]!, from[axis]!, to[axis]!, after[axis]!, share);
    } else out[axis] = from[axis]! + (to[axis]! - from[axis]!) * share;
  }
  return out;
}

function copy(value: AnimationValue, out: number[]): AnimationValue {
  if (typeof value !== 'object') return value;
  out.length = value.length;
  for (let axis = 0; axis < value.length; axis++) out[axis] = value[axis]!;
  return out;
}

/**
 * Value a writer gives at play position `u` (clip time `local`), or undefined when it does not
 * write then (before its sub-sequence, outside a behaviour's window). `calm`: flashing
 * behaviours give their steady value (reduced animations; visual properties only).
 */
export function sampleWriter(writer: Writer, u: number, local: number, out: number[], calm = false): AnimationValue | undefined {
  const { source, frames } = writer.track;
  if (source.kind === 'keys') {
    const t = frames.length ? framed(local, frames) : local;
    return t === undefined ? undefined : sampleKeys(source, Math.max(0, t - writer.offset), out);
  }
  let t: number;
  if (source.continuous) t = u - writer.offset;
  else {
    const inner = frames.length ? framed(local, frames) : local;
    if (inner === undefined || inner < source.start || inner > source.end) return undefined;
    t = inner - source.start - writer.offset;
  }
  if (t < 0) t = 0;
  if (calm && source.flashing && source.definition.calm) return source.definition.calm(source.params);
  return source.definition.evaluate(source.params, t, out);
}

/** Value of a signal channel at clip time `local`. */
export function sampleChannel(channel: CompiledChannel, local: number, scratch: number[]): boolean | number {
  const t = channel.frames.length ? framed(local, channel.frames) : local;
  if (t === undefined) return channel.kind === 'boolean' ? false : 0;
  const value = sampleKeys(channel.source, t, scratch);
  return channel.kind === 'boolean' ? value === true : typeof value === 'number' ? value : 0;
}
