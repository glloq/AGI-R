import { ARM_STEPS, gathers } from './parts';
import type { Entity, Room } from './room';
import { routeClip, type Route } from './route-clips';

/**
 * The cycle of what moves by itself (lot LOGIQUE-1, docs/163): the gesture of an arm, the work of a
 * machine, the rhythm of an arrival, the round of a vehicle, cut into the steps an author can name
 * and time. Read from the object's own fields (a round from the very clip the engine plays), never
 * stored: « Animer » draws them as bars, « Orchestrer » says how long each step of a line takes.
 */
export interface CyclePhase {
  readonly label: string;
  /** How long it lasts; 0 for a wait of unknown length (`until`). */
  readonly seconds: number;
  readonly kind: 'move' | 'work' | 'wait';
  /** What it waits for before going on, when it is not a time: an object of the room, or words. */
  readonly until?: { readonly entity?: string | undefined; readonly text: string } | undefined;
  /** The setting this step comes from: the machine's own time, or a leg of the route (0 = to point 1). */
  readonly set?: { readonly of: 'seconds' | 'every' | 'dwell' } | { readonly of: 'speed' | 'wait'; readonly leg: number } | undefined;
}
export interface MotionCycle {
  readonly entity: string;
  readonly label: string;
  /** What it is, in a word (« Bras », « Machine »…). */
  readonly kind: string;
  /** What makes it run. */
  readonly starts: string;
  readonly phases: readonly CyclePhase[];
  /** Seconds of one cycle, without the waits of unknown length. */
  readonly seconds: number;
  /** It stops somewhere until something happens: a cycle lasts at least `seconds`. */
  readonly waits: boolean;
}

type CycleRoom = Pick<Room, 'entities' | 'links'>;
const same = (a: readonly number[], b: readonly number[]) => a.every((value, axis) => Math.abs(value - b[axis]!) < 0.002);

/** The moves and the stops of a route, timed by the clip the engine plays. */
function routePhases(entity: Entity, route: Route, name: (id: string) => string): CyclePhase[] {
  const clip = routeClip(entity.id, route, entity);
  const track = clip.tracks.find(item => item.id === 'trajet');
  if (track?.type !== 'keys') return [];
  const keys = track.keys as readonly { readonly t: number; readonly v: readonly number[] }[];
  const events = clip.tracks.find(item => item.type === 'events');
  const gates = events?.type === 'events' ? events.events.flatMap(item => item.do === 'wait' && 'signal' in item && item.signal ? [{ t: item.t, signal: item.signal }] : []) : [];
  const stops = [[0, 0, 0], ...route.points] as readonly (readonly number[])[];
  const place = (at: number) => at === 0 ? 'départ' : `point ${at}`;
  const phases: CyclePhase[] = [];
  let from = 0;
  let next = 1;
  /** Back through its points: they were set on the way there. */
  let back = false;
  let left = keys[0]?.t ?? 0;
  for (let k = 0; k < keys.length; k++) {
    // Still at a stop: until the last key at the same place.
    let end = k;
    while (end + 1 < keys.length && same(keys[end + 1]!.v, keys[k]!.v)) end++;
    const stop = k === 0 ? 0 : next;
    if (k > 0) {
      if (!same(keys[k]!.v, stops[stop % stops.length]!)) continue;
      const arrived = stop % stops.length;
      const leg = arrived - 1;
      phases.push({ label: `Va au ${place(arrived)}`, seconds: keys[k]!.t - left, kind: 'move', ...(leg >= 0 && !back ? { set: { of: 'speed', leg } as const } : {}) });
      from = arrived;
    }
    const still = keys[end]!.t - keys[k]!.t;
    const gate = gates.find(item => item.t >= keys[k]!.t - 0.01 && item.t <= keys[end]!.t + 0.01);
    if (still > 0.001 || gate || (from > 0 && !back)) {
      const set = from === 0 ? { of: 'dwell' } as const : back ? undefined : { of: 'wait', leg: from - 1 } as const;
      phases.push({ label: from === 0 ? 'Au départ : arrêt' : `Au ${place(from)} : arrêt`, seconds: still, kind: 'wait', ...(set ? { set } : {}),
        ...(gate ? { until: { entity: gate.signal, text: `« ${name(gate.signal)} »` } } : {}) });
    }
    left = keys[end]!.t;
    k = end;
    if (!route.closed && (from === stops.length - 1)) back = true;
    next = back ? from - 1 : from + 1;
    if (next < 0) break;
  }
  return phases.filter(phase => phase.seconds > 0.001 || phase.until || phase.set?.of === 'wait');
}

/** The cycle of one object, or nothing when it does not move by itself. */
export function motionCycle(room: CycleRoom, entity: Entity): MotionCycle | undefined {
  const name = (id: string) => room.entities.find(item => item.id === id)?.label ?? id;
  const mechanism = entity.mechanism;
  let kind: string;
  let phases: CyclePhase[];
  const wires = room.links.filter(link => link.to === entity.id && link.input === 'in').map(link => `« ${name(link.from)} »`);
  let starts = wires.length ? `Tant que ${wires.join(' ou ')} est actif` : 'Toujours en marche (aucun fil sur son entrée)';
  if (mechanism?.type === 'part-arm') {
    kind = mechanism.from ? 'Bras à fourches' : 'Bras';
    const { reach, take, over, drop } = ARM_STEPS;
    const part = (label: string, share: number, set = false): CyclePhase => ({ label, seconds: share * mechanism.seconds, kind: 'move', ...(set ? { set: { of: 'seconds' } } : {}) });
    const what = mechanism.from ? 'la palette' : 'la pièce';
    phases = [
      { label: 'Attend', seconds: 0, kind: 'wait', until: { text: mechanism.from ? 'une palette pleine, et une place libre là où il charge' : 'une pièce arrêtée au bout d’un tapis, et une place libre là où il charge' } },
      part(`Va chercher ${what}`, reach, true), part('La prend', take - reach), part('La porte', over - take), part('La pose', drop - over), part('Revient', 1 - drop),
    ];
  } else if (mechanism?.type === 'part-station' && mechanism.feeds) {
    kind = 'Vérin stoppeur';
    phases = [{ label: 'Attend', seconds: 0, kind: 'wait', until: { text: 'une pièce devant lui' } }, { label: 'La retient (au moins)', seconds: mechanism.seconds, kind: 'work', set: { of: 'seconds' } },
      { label: 'Attend l’appel', seconds: 0, kind: 'wait', until: { text: `« ${name(mechanism.feeds)} » prête et vide`, entity: mechanism.feeds } }, { label: 'S’ouvre, puis se referme derrière elle', seconds: 0, kind: 'move' }];
  } else if (mechanism?.type === 'part-station') {
    kind = 'Machine';
    phases = [{ label: 'Attend', seconds: 0, kind: 'wait', until: { text: mechanism.passage === 'top' ? 'une pièce qui tombe dedans' : mechanism.passage === 'push' ? 'une pièce à trier devant lui' : mechanism.passage === 'wrap' ? 'un véhicule chargé, arrêté dessous' : gathers(mechanism) > 1 ? `${gathers(mechanism)} pièces, prises une à une` : 'une pièce sous elle' } }, { label: mechanism.passage === 'through' ? 'Travaille la pièce qui la traverse (au moins)' : mechanism.passage === 'top' ? 'Travaille la pièce tombée dedans' : mechanism.passage === 'push' ? 'La pousse hors du tapis, puis revient' : mechanism.passage === 'lift' ? 'La monte, la pose devant, puis redescend' : 'Travaille la pièce arrêtée', seconds: mechanism.seconds, kind: 'work', set: { of: 'seconds' } }];
  } else if (mechanism?.type === 'part-source') {
    kind = 'Arrivée';
    phases = [{ label: 'Prépare la pièce suivante', seconds: mechanism.every, kind: 'wait', set: { of: 'every' } }, { label: 'La laisse tomber', seconds: 0, kind: 'move', until: { text: 'la place libre dessous' } }];
  } else if (entity.route) {
    const route = entity.route;
    kind = 'Trajet';
    phases = routePhases(entity, route, name);
    starts = route.mode === 'cycle' ? 'Toujours, dès le début du niveau' : route.mode === 'auto' ? 'Quand R-01 monte dessus' : route.on ? `Tant que « ${name(route.on)} » est actif` : 'Attend un objet qui la commande (aucun choisi)';
  } else return undefined;
  return { entity: entity.id, label: entity.label, kind, starts, phases, seconds: phases.reduce((sum, phase) => sum + phase.seconds, 0), waits: phases.some(phase => phase.until) };
}

/** Every cycle of the level, in the order of the room. */
export const motionCycles = (room: CycleRoom) => room.entities.flatMap(entity => motionCycle(room, entity) ?? []);

/** The clip name « Animer » opens for the cycle of an object (never a stored clip, like `~p` for a route). */
export const cycleClipId = (entity: string) => `~c${entity}`;

/** The object with one step at another value (its own field, as in its sheet). */
export function withPhase(entity: Entity, set: NonNullable<CyclePhase['set']>, value: number): Entity {
  if (set.of === 'seconds' || set.of === 'every') return { ...entity, mechanism: { ...entity.mechanism, [set.of]: value } as Entity['mechanism'] };
  const route = entity.route;
  if (!route) return entity;
  if (!('leg' in set)) return { ...entity, route: { ...route, dwell: value } };
  const legs = route.points.map((_, index) => ({ ...route.legs?.[index], ...(index === set.leg ? { [set.of]: value } : {}) }));
  return { ...entity, route: { ...route, legs } };
}
