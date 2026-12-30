import type { AnimationClip } from './animation/schema';
import { mobileRobot, placedHeading, type MobileRobot } from './mobile-robots';
import type { Entity } from './room';
import { rolls, type SlopeLine, slopeLine } from './slope-line';

/**
 * Moving platforms (v93, lot P-2, docs/73): the `route` of a solid prop is played by the one
 * animation engine as a clip made here from the room alone, like the clips of the reactions
 * (`reaction-clips.ts`): it is never saved, its identifier starts with « ~ » (hidden from the
 * Studio library) and it is rebuilt the same way each time a room is opened, so a saved game
 * finds it again. The engine moves the solid, carries R-01 and stops when something is in the way.
 */
export interface Route {
  readonly points: readonly (readonly [number, number, number])[];
  readonly mode: 'cycle' | 'signal' | 'auto';
  readonly speed: number;
  readonly dwell: number;
  readonly closed?: true | undefined;
  readonly on?: string | undefined;
  /** ROBOTS-2 (docs/217): a mobile robot goes round what bars its way, over this many metres at most; absent: it waits. */
  readonly around?: number | undefined;
  /** For each point, the speed to reach it and the wait there (v94, lot P-2b). */
  readonly legs?: readonly { readonly speed?: number | undefined; readonly wait?: number | undefined; readonly on?: string | undefined; readonly play?: string | undefined }[] | undefined;
  /** Animations of the level (PERS-A, docs/238): at its place, and while it rolls. */
  readonly play?: string | undefined;
  readonly move?: string | undefined;
}

/** Speed to reach point `index` (0 = first point after its place) and the wait there. */
export function routeLeg(route: Route, index: number): { speed: number; wait: number } {
  const leg = route.legs?.[index];
  const last = index === route.points.length - 1;
  return { speed: leg?.speed ?? route.speed, wait: leg?.wait ?? (last && !route.closed ? route.dwell : 0) };
}

/** The clip of the route of `entity`. */
export const routeClipId = (entity: string) => `~p${entity}`;

/** The points of the route, its own place (0, 0, 0) first, back to it when the circuit is closed. */
export function routeStops(route: Pick<Route, 'points' | 'closed'>): [number, number, number][] {
  const stops: [number, number, number][] = [[0, 0, 0], ...route.points.map(point => [...point] as [number, number, number])];
  if (route.closed) stops.push([0, 0, 0]);
  return stops;
}

/** Length of the route in metres (one way, or once round the circuit). */
export function routeLength(route: Pick<Route, 'points' | 'closed'>): number {
  const stops = routeStops(route);
  let length = 0;
  for (let index = 1; index < stops.length; index++) length += Math.hypot(...stops[index]!.map((value, axis) => value - stops[index - 1]![axis]!) as [number, number, number]);
  return length;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The clip: keys of `motion.offset` through the points at `speed`. Going by itself (`cycle`), it
 * waits half of `dwell` at both ends and plays back and forth (`ping-pong`), so the platform waits
 * `dwell` at each end; a closed circuit waits `dwell` at its place and loops. Commanded (`signal`,
 * `auto`), it has no wait: the world plays it towards its end or back (`AnimationEngine.follow`).
 */
export function routeClip(entity: string, route: Route, traveller?: Traveller, around: Around = []): AnimationClip {
  const robot = traveller && mobileRobot(traveller);
  if (robot) return robotClip(entity, route, robot, placedHeading(traveller), modeWays(traveller, route), groundOf(traveller, robot, around)).clip;
  const stops = routeStops(route);
  const commanded = route.mode !== 'cycle';
  const pingPong = !commanded && !route.closed;
  // A wait at an end is played twice by ping-pong (there and back): half of it in the keys.
  const rest = commanded ? 0 : route.closed ? route.dwell : route.dwell / 2;
  const keys: { t: number; v: number[] }[] = [{ t: 0, v: [0, 0, 0] }];
  let time = rest;
  if (rest > 0) keys.push({ t: round(time), v: [0, 0, 0] });
  const gates: { t: number; signal: string }[] = [];
  const hold = (seconds: number, at: readonly number[]) => {
    if (seconds <= 0) return;
    time += seconds;
    keys.push({ t: round(time), v: [...at] });
  };
  for (let index = 1; index < stops.length; index++) {
    const step = Math.hypot(...stops[index]!.map((value, axis) => value - stops[index - 1]![axis]!) as [number, number, number]);
    const back = index > route.points.length;
    const leg = back ? { speed: route.speed, wait: 0 } : routeLeg(route, index - 1);
    time += step / leg.speed;
    keys.push({ t: round(time), v: [...stops[index]!] });
    const last = index === stops.length - 1;
    // Commanded, the world waits at the ends itself: only the points on the way hold the clip.
    if (back || (commanded && last)) continue;
    hold(pingPong && last ? leg.wait / 2 : leg.wait, stops[index]!);
    const signal = route.legs?.[index - 1]?.on;
    if (signal && !commanded) gates.push({ t: round(time), signal });
  }
  return {
    id: routeClipId(entity), label: `Trajet de ${entity}`, duration: Math.max(0.05, round(time)), delay: 0, speed: 1,
    loop: commanded ? 'none' : route.closed ? 'loop' : 'ping-pong', end: 'hold', autoplay: !commanded, phase: 0, priority: 0,
    tracks: [{ id: 'trajet', type: 'keys', enabled: true, targets: [entity], property: 'motion.offset', keys }, ...greenLights(gates)],
  };
}

/** Points where the clip waits for the yes of an object (lot USINE-1). */
const greenLights = (gates: readonly { t: number; signal: string }[]): AnimationClip['tracks'] => gates.length
  ? [{ id: 'feux', type: 'events', enabled: true, events: gates.map(({ t, signal }) => ({ t, do: 'wait' as const, signal, value: true, otherwise: 'continue' as const })) }] : [];

/** Time a robot takes to reach its speed, and to stop (s). */
const RAMP = 0.5;

/** The objects of the room, whose slopes its robots take. */
type Around = readonly unknown[];
/** Where its wheels stand as placed, and the slopes they may take; one that flies has none. */
interface Ground { readonly at: readonly [number, number, number]; readonly lines: readonly SlopeLine[] }
function groundOf(traveller: Traveller, robot: MobileRobot, around: Around): Ground | undefined {
  const { position, size } = traveller;
  if (robot.flies || !position || !size) return undefined;
  const lines = (around as readonly Entity[]).flatMap(entity => (entity.slope ? slopeLine(entity, robot.legs) ?? [] : []));
  return lines.length ? { at: [position[0]!, position[1]! - size[1]! / 2, position[2]!], lines } : undefined;
}
/** The slopes met from one point of a route to the next, both from its place: where along it, how high over its place. */
const climbs = ({ at, lines }: Ground, from: readonly number[], to: readonly number[]) =>
  rolls(lines, [at[0] + from[0]!, at[2] + from[2]!], [at[0] + to[0]!, at[2] + to[2]!], at[1] + from[1]!).map(([part, height]) => [part, height - at[1]] as const);
/**
 * The stops of a robot's route at the height its wheels are at (ROBOTS-7): over a ramp drawn flat, it goes
 * up all the same, and stays up there; between two stops, the points where a slope starts and ends.
 */
export function rollingStops(traveller: Traveller, stops: readonly (readonly [number, number, number])[], around: Around, closed = false): [number, number, number][][] {
  const robot = mobileRobot(traveller), ground = robot && groundOf(traveller, robot, around);
  let at = stops[0]!;
  return stops.slice(1).map((stop, index) => {
    const from = at, found = ground ? climbs(ground, from, stop) : [];
    const last = closed && index === stops.length - 2;
    at = last ? stop : [stop[0], found.at(-1)?.[1] ?? from[1] + stop[1] - stops[index]![1], stop[2]];
    return [...found.filter(([part]) => part > 1e-6 && part < 1 - 1e-6).map(([part, y]): [number, number, number] => [from[0] + (stop[0] - from[0]) * part, y, from[2] + (stop[2] - from[2]) * part]), [...at]];
  });
}

/**
 * The clip of a mobile robot on its route (lot ROBOTS-1, docs/133): at each point it stops, turns
 * on the spot towards the next one, then speeds up, cruises and slows down. Going by itself, it
 * comes back through its points front first (a loop there and back, no ping-pong, which would play
 * it in reverse). Commanded, it backs up to its place: the world plays the clip backwards. Its
 * heading is a rotation of its picture, from the way it was placed; its collision box never turns.
 */
function robotClip(entity: string, route: Route, robot: MobileRobot, placed: number, ways: readonly ModeWay[], ground?: Ground): { clip: AnimationClip; rests: (readonly [number, number])[]; tours: Tour[] } {
  const tours: Tour[] = [];
  const rests: (readonly [number, number])[] = [];
  const commanded = route.mode !== 'cycle';
  /** The legs of one way: where each ends, how fast, and the wait there. */
  const legsOf = (route: Route) => {
    const out = routeStops(route);
    const legs = out.slice(1).map((to, index) => ({ to, ...(index >= route.points.length ? { speed: route.speed, wait: 0 } : { ...routeLeg(route, index), on: route.legs?.[index]?.on, play: route.legs?.[index]?.play }) } as { to: [number, number, number]; speed: number; wait: number; on?: string | undefined; play?: string | undefined }));
    if (!commanded && !route.closed) {
      for (let index = route.points.length - 1; index >= 0; index--) legs.push({ to: out[index]!, speed: routeLeg(route, index).speed, wait: index ? routeLeg(route, index - 1).wait : 0, play: route.legs?.[index - 1]?.play });
    }
    return legs;
  };
  const legs = legsOf(route);
  const gates: { t: number; signal: string }[] = [];
  const offsets: { t: number; v: number[]; ease?: 'ease-in' | 'ease-out' }[] = [];
  const turns: { t: number; v: number[]; ease?: 'smoothstep' }[] = [];
  const flat = (from: readonly number[], to: readonly number[]) => Math.hypot(to[0]! - from[0]!, to[2]! - from[2]!) > 0.01;
  const way = (from: readonly number[], to: readonly number[]) => Math.atan2(to[0]! - from[0]!, to[2]! - from[2]!) * 180 / Math.PI - placed;
  const shortest = (angle: number) => ((angle % 360) + 540) % 360 - 180;
  let at: readonly number[] = [0, 0, 0];
  let time = 0;
  const first = legs.findIndex((leg, index) => flat(index ? legs[index - 1]!.to : at, leg.to));
  // By itself it starts facing its way; commanded, as it was placed (on its dock, along a wall).
  const start = commanded || first < 0 ? 0 : shortest(way(first ? legs[first - 1]!.to : at, legs[first]!.to));
  let heading = start;
  const move = (seconds: number, to: readonly number[], ease?: 'ease-in' | 'ease-out') => {
    time += seconds;
    offsets.push({ t: round(time), v: to.map(round), ...(ease ? { ease } : {}) });
  };
  const hold = (seconds: number) => { if (seconds > 0.001) move(seconds, at); };
  const face = (angle: number) => {
    const by = shortest(angle - heading);
    if (Math.abs(by) < 0.5) return;
    turns.push({ t: round(time), v: [0, round(heading), 0] });
    heading += by;
    hold(Math.max(0.15, Math.abs(by) / robot.turn));
    turns.push({ t: round(time), v: [0, round(heading), 0], ease: 'smoothstep' });
  };
  // What it plays on its way (PERS-A): at a point, and from one stop to the next.
  const cues: { t: number; do: 'play' | 'stop'; clip: string }[] = [];
  const cue = (what: 'play' | 'stop', clip: string | undefined) => { if (clip && !commanded) cues.push({ t: round(time), do: what, clip }); };
  offsets.push({ t: 0, v: [0, 0, 0] });
  turns.push({ t: 0, v: [0, round(start), 0] });
  let still = true;
  /** Once round, from its place back to it, facing as it started: the loop closes without a jump, and so does the passage to another way. */
  const tour = (legs: ReturnType<typeof legsOf>, mode?: string) => {
    const from = round(time);
    /** The point drawn before: with slopes, it may be lower than where it is. */
    let drawn: readonly number[] = at;
    cue('play', route.play);
    if (!commanded) hold(legs.length ? route.dwell : Math.max(1, route.dwell));
    legs.forEach((planned, index) => {
      const from = at;
      const met = ground ? climbs(ground, from, planned.to) : [];
      // Back at its place, it is at its height: the loop closes.
      const home = !commanded && index === legs.length - 1;
      const leg = !ground || home ? planned : { ...planned, to: [planned.to[0], round(met.at(-1)?.[1] ?? from[1]! + planned.to[1] - drawn[1]!), planned.to[2]] as [number, number, number] };
      drawn = planned.to;
      const length = Math.hypot(...leg.to.map((value, axis) => value - from[axis]!) as [number, number, number]);
      if (length < 1e-6) return;
      if (still) cue('play', route.move);
      if (flat(from, leg.to)) face(way(from, leg.to));
      // A cubic ease leaves at 3 d / t: over a third of speed × time, it meets the cruise without a jolt.
      const share = Math.min(1 / 3, leg.speed * RAMP / 3 / length);
      const ramp = 3 * share * length / leg.speed;
      const knots: (readonly [number, number])[] = met.length ? [[0, from[1]!], ...met, [1, leg.to[1]]] : [];
      const high = (part: number) => { const next = Math.max(1, knots.findIndex(knot => knot[0] >= part)), [a, low] = knots[next - 1]!, [b, top] = knots[next]!; return b - a < 1e-9 ? top : low + (top - low) * (part - a) / (b - a); };
      const point = (part: number) => leg.to.map((value, axis) => (axis === 1 && knots.length ? high(part) : from[axis]! + (value - from[axis]!) * part));
      move(ramp, point(share), 'ease-in');
      let gone = share;
      for (const [part] of [...met.filter(([part]) => part > share + 1e-4 && part < 1 - share - 1e-4), [1 - share] as const]) { move((part - gone) * length / leg.speed, point(part)); gone = part; }
      move(ramp, leg.to, 'ease-out');
      at = leg.to;
      const arrival = time;
      still = leg.wait > 0 || leg.on !== undefined || leg.play !== undefined || index === legs.length - 1;
      if (still) cue('stop', route.move);
      cue('play', leg.play);
      if (!(commanded && index === legs.length - 1)) hold(leg.wait);
      if (time > arrival || leg.on || leg.play || index === legs.length - 1) rests.push([round(arrival), round(time)]);
      if (leg.on && !commanded) gates.push({ t: round(time), signal: leg.on });
    });
    if (!commanded) face(start);
    tours.push({ mode, from, to: round(time) });
  };
  tour(legs);
  // The ways of its modes, one after the other in the same clip: the world goes from one to another at its place.
  for (const { mode, points, closed } of ways) {
    // A way like the others, without what is said point by point of the common one.
    const { legs: _legs, closed: _closed, ...common } = route;
    void _legs; void _closed;
    tour(legsOf({ ...common, points, ...(closed ? { closed } : {}) }), mode);
  }
  // Two keys never share a time (a turn that starts where the last one ended).
  const keys = turns.filter((key, index) => index === 0 || key.t > turns[index - 1]!.t);
  return { rests, tours, clip: {
    id: routeClipId(entity), label: `Trajet de ${entity}`, duration: Math.max(0.05, round(time)), delay: 0, speed: 1,
    loop: commanded ? 'none' : 'loop', end: 'hold', autoplay: !commanded, phase: 0, priority: 0,
    tracks: [
      { id: 'trajet', type: 'keys', enabled: true, targets: [entity], property: 'motion.offset', keys: offsets },
      { id: 'cap', type: 'keys', enabled: true, targets: [entity], property: 'transform.rotation', keys },
      ...greenLights(gates),
      ...(cues.length ? [{ id: 'gestes', type: 'events' as const, enabled: true, events: cues }] : []),
    ],
  } };
}
/** When a mobile robot stands at a point of its route (it waits there, or the route ends): it never skips one. */
export function robotRests(entity: Traveller & { readonly id: string; readonly route?: Route | undefined }, around: Around = []): readonly (readonly [number, number])[] {
  const robot = mobileRobot(entity);
  return robot && entity.route ? robotClip(entity.id, entity.route, robot, placedHeading(entity), modeWays(entity, entity.route), groundOf(entity, robot, around)).rests : [];
}
/** The ways chained in the clip of a robot whose modes have their own (docs/238 § 4), the common one first; none: nothing to choose. */
export function robotTours(entity: Traveller & { readonly id: string; readonly route?: Route | undefined }, around: Around = []): readonly Tour[] {
  const robot = mobileRobot(entity), ways = entity.route && modeWays(entity, entity.route);
  return robot && ways?.length ? robotClip(entity.id, entity.route!, robot, placedHeading(entity), ways, groundOf(entity, robot, around)).tours : [];
}
/** Where a clip that chains several ways goes on, once its robot is at its place: undefined while it goes on by itself. */
export function nextTour(tours: readonly Tour[], mode: string | undefined, at: number, step: number, dwell: number): number | undefined {
  const now = Math.max(0, tours.filter(({ from }) => at >= from - 1e-6).length - 1);
  const wanted = Math.max(0, tours.findIndex(tour => tour.mode === mode && mode !== undefined));
  const { from, to } = tours[now]!;
  // Over in this tick, or not yet left: the last instant of the way before is the same place, facing the same.
  const over = at + step >= to - 1e-6 && (now + 1) % tours.length !== wanted;
  if (!over && !(now !== wanted && at <= from + dwell && at + step < to)) return undefined;
  return (tours[wanted]!.from || tours.at(-1)!.to) - 1e-4;
}

/** What of an object says how it goes along its route: a mobile robot of the kit, else a platform. */
type Traveller = Parameters<typeof mobileRobot>[0] & { readonly position?: readonly number[] | undefined; readonly size?: readonly number[] | undefined; readonly courier?: unknown; readonly modeTraits?: Readonly<Record<string, { readonly way?: Omit<ModeWay, 'mode'> | undefined }>> | undefined };
interface ModeWay { readonly mode: string; readonly points: Route['points']; readonly closed?: true | undefined }
/** One way in the clip of a robot: the mode it is for (undefined: all the others), when it starts and ends. */
export interface Tour { readonly mode: string | undefined; readonly from: number; readonly to: number }
/** The ways its modes have of their own: only one that goes by itself, and that nobody sends elsewhere. */
const modeWays = (entity: Traveller, route: Route): ModeWay[] => (route.mode !== 'cycle' || entity.courier ? [] : Object.entries(entity.modeTraits ?? {}).flatMap(([mode, { way }]) => (way ? [{ mode, ...way }] : [])));

/** A trap platform (v97, lot P-3): falls under R-01 after `after` seconds, or while `on` says yes. */
export interface Trap {
  readonly kind: 'collapse' | 'signal' | 'appear';
  readonly after: number;
  readonly back: number;
  readonly on?: string | undefined;
}

/** The clip of the trap of `entity`. */
export const trapClipId = (entity: string) => `~t${entity}`;
/** How long a trap shakes before it falls, how long it falls, how far. */
export const TRAP_SHAKE = 0.4;
export const TRAP_DROP = 0.45;
export const TRAP_DEPTH = 1.5;
/**
 * Where a fallen or hidden trap waits, far under the level: never in a storey below (a tile
 * hidden 3 m down stood in the hall under ZIA's room and stopped R-01 there).
 */
export const TRAP_AWAY = 1000;

/**
 * The clip of a trap: it shakes (1,5 cm sideways), then falls `TRAP_DEPTH` metres, faster and
 * faster, and is hidden once down (`TRAP_AWAY` under the level). Played forward to fall and backward to come back (`follow`).
 */
export function trapClip(entity: string, kind: Trap['kind'] = 'collapse'): AnimationClip {
  if (kind === 'appear') return appearClip(entity);
  const shake = TRAP_SHAKE / 4;
  const keys = [
    { t: 0, v: [0, 0, 0] }, { t: shake, v: [0.015, 0, 0] }, { t: 2 * shake, v: [-0.015, 0, 0] }, { t: 3 * shake, v: [0.015, 0, 0] },
    { t: TRAP_SHAKE, v: [0, 0, 0] }, { t: round(TRAP_SHAKE + TRAP_DROP - 0.02), v: [0, -TRAP_DEPTH, 0], ease: 'ease-in' as const },
    { t: round(TRAP_SHAKE + TRAP_DROP), v: [0, -TRAP_AWAY, 0] },
  ];
  return {
    id: trapClipId(entity), label: `Piège ${entity}`, duration: round(TRAP_SHAKE + TRAP_DROP), delay: 0, speed: 1,
    loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0,
    tracks: [
      { id: 'chute', type: 'keys', enabled: true, targets: [entity], property: 'motion.offset', keys },
      { id: 'cache', type: 'keys', enabled: true, targets: [entity], property: 'visible', keys: [{ t: 0, v: true }, { t: round(TRAP_SHAKE + TRAP_DROP - 0.02), v: false }] },
    ],
  };
}

/**
 * The clip of a platform that appears on a signal (lot P-3b, greg answer 216): hidden
 * `TRAP_AWAY` metres down at its start, it rises to its place, slower and slower. Played forward
 * while its signal is on, backward (it falls away) when it goes off.
 */
function appearClip(entity: string): AnimationClip {
  const end = round(TRAP_DROP);
  return {
    id: trapClipId(entity), label: `Apparition ${entity}`, duration: end, delay: 0, speed: 1,
    loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0,
    tracks: [
      { id: 'monte', type: 'keys', enabled: true, targets: [entity], property: 'motion.offset', keys: [{ t: 0, v: [0, -TRAP_AWAY, 0] }, { t: 0.02, v: [0, -TRAP_DEPTH, 0] }, { t: end, v: [0, 0, 0], ease: 'ease-out' as const }] },
      { id: 'cache', type: 'keys', enabled: true, targets: [entity], property: 'visible', keys: [{ t: 0, v: false }, { t: 0.01, v: true }] },
    ],
  };
}

/** The clip of a turntable (`spin`, degrees a second): its picture goes round for ever; the world carries R-01. */
function spinClip(entity: string, spin: number): AnimationClip {
  const duration = round(360 / Math.abs(spin));
  return {
    id: routeClipId(entity), label: `Plateau tournant ${entity}`, duration, delay: 0, speed: 1, loop: 'loop', end: 'hold', autoplay: true, phase: 0, priority: 0,
    tracks: [{ id: 'tour', type: 'keys', enabled: true, targets: [entity], property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: duration, v: [0, 360 * Math.sign(spin), 0] }] }],
  };
}

/** The clip of a robot that has no route but may be sent somewhere (docs/229): it holds it at its place. */
const placeClip = (entity: string): AnimationClip => ({
  id: routeClipId(entity), label: `Place de ${entity}`, duration: 0.05, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: true, phase: 0, priority: 0,
  tracks: (['motion.offset', 'transform.rotation'] as const).map((property, index) => ({ id: index ? 'cap' : 'place', type: 'keys', enabled: true, targets: [entity], property, keys: [{ t: 0, v: [0, 0, 0] }] })),
});

interface RouteRoom {
  readonly entities: readonly (Traveller & { readonly courier?: unknown; readonly id: string; readonly spin?: number | undefined; readonly route?: Route | undefined; readonly trap?: Trap | undefined })[];
}

interface Carried {
  readonly id: string;
  readonly parent?: string | undefined;
  readonly route?: unknown;
  readonly courier?: unknown;
  readonly structure?: unknown;
  readonly mount?: string | undefined;
  readonly mechanism?: { readonly type: string } | undefined;
}

/**
 * What rides each moving platform (lot P-2b, greg answer 211): the objects placed on it, linked
 * to it as their parent in the Studio, and what is placed on them in turn. Not a block to push
 * (it has its own physics), a cart's passenger, a piece of the structure, or another platform.
 */
export function carriedByRoutes(entities: readonly Carried[]): Map<string, string> {
  const byId = new Map(entities.map(entity => [entity.id, entity]));
  const carried = new Map<string, string>();
  for (const entity of entities) {
    if (entity.route || entity.courier || entity.structure || entity.mount !== undefined || entity.mechanism?.type === 'push-block') continue;
    const seen = new Set([entity.id]);
    for (let up = entity.parent; up !== undefined && !seen.has(up); up = byId.get(up)?.parent) {
      seen.add(up);
      const parent = byId.get(up);
      if (!parent) break;
      if (parent.route || parent.courier) {
        carried.set(entity.id, parent.id);
        break;
      }
    }
  }
  return carried;
}

/** The clips of every route, trap and turntable of the room. */
export function routeClips(room: RouteRoom): AnimationClip[] {
  return room.entities.flatMap(entity => entity.route ? [routeClip(entity.id, entity.route, entity, room.entities)] : entity.trap ? [trapClip(entity.id, entity.trap.kind)] : entity.spin ? [spinClip(entity.id, entity.spin)] : entity.courier ? [placeClip(entity.id)] : []);
}
