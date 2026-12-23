import { collisionBodies } from './collision-bodies';
import { standing } from './parts';
import { FITTING_SIDES, FITTINGS, isPort, type FittingKind } from './fitting-kinds';
import { BELT_PORTS, beltPlace, driven, fittable, fittingPlace, footed, NORMALS, own, placed, round, type Box, type Fitting, type FittingSide, type PortKind } from './fitting-place';
import type { Entity, Room } from './room';
import type { Cable, Pipe, Tube, TubePoint } from './route-schema';
import { FACE_NORMALS, surfaceHit } from './tube-route';

/**
 * Options of a production machine (lot USINE-3, docs/172, ADR 0244): a closed electrical cabinet
 * and the points where its cables and pipes plug in. They are drawn in the machine's own mesh, at
 * places known here, so that a cable or a pipe is laid between two points in one click and follows
 * its machine. Nothing flows in them: what the level does stays in its signals. Pure.
 */

type V3 = [number, number, number];
export type { Fitting, FittingSide, PortKind };
export { fittable, isPort, FITTINGS, FITTING_SIDES, type FittingKind };

export const FITTING_LABELS: Record<FittingKind, string> = {
  cabinet: 'Armoire électrique', power: 'Électricité', extract: 'Extraction', gas: 'Gaz', water: 'Eau', air: 'Air comprimé', drain: 'Évacuation d’eau', vacuum: 'Vide', oil: 'Huile hydraulique', data: 'Réseau', beacon: 'Colonne lumineuse', desk: 'Pupitre', guard: 'Grille de protection',
};
export const SIDE_LABELS: Record<FittingSide, string> = { front: 'Devant', back: 'Derrière', top: 'Dessus' };

/** What an option is for, where its name does not say it. */
export const FITTING_HINTS: Partial<Record<FittingKind, string>> = {
  beacon: 'Vert : la machine travaille. Orange : elle attend une pièce, ou de la place pour la sienne. Rouge : elle est arrêtée.',
  desk: 'Un écran sur pied devant la machine : il arrête R-01, mais ne commande rien. Pour un vrai bouton, « + Arrêt de la ligne ».',
  guard: 'Une grille sur toute la largeur, posée au sol : un décor, la machine arrête déjà R-01.',
};

/** The options this machine can take: an arm holds and moves, it has no use for water, gas or a hood; a mouth in the ceiling has no floor before it. */
export const fittingsFor = (entity: Pick<Entity, 'model' | 'mechanism'>): readonly FittingKind[] => (entity.mechanism?.type === 'conveyor' ? BELT_PORTS : footed(entity) ? ['cabinet', 'power', 'air', 'vacuum', 'oil', 'data'] : entity.mechanism?.type === 'part-source' && !standing(entity) ? FITTINGS.filter(kind => kind !== 'desk' && kind !== 'guard') : FITTINGS);
/** The places an option can go: a cabinet and a column of lamps stand against a side. */
export const sidesFor = (kind: FittingKind, entity: Pick<Entity, 'mechanism'>): readonly FittingSide[] => (!isPort(kind) || footed(entity) || entity.mechanism?.type === 'conveyor' ? ['back', 'front'] : ['back', 'front', 'top']);

/** Objects of the kit that serve a line: what each gives, and where, in shares of its box. */
const SOURCES: Readonly<Partial<Record<string, readonly { readonly kind: PortKind; readonly at: readonly [number, number, number]; readonly to: 'front' | 'back' | 'top' | 'left' | 'right' }[]>>> = {
  // Side by side as well as one over the other: what goes up from one does not hide the others.
  'utility-post': [
    { kind: 'extract', at: [0, 0.475, 0], to: 'top' }, { kind: 'power', at: [-0.21, 0.27, 0.395], to: 'front' }, { kind: 'air', at: [-0.07, 0.1, 0.395], to: 'front' },
    { kind: 'water', at: [0.07, -0.07, 0.395], to: 'front' }, { kind: 'gas', at: [0.21, -0.24, 0.395], to: 'front' },
    { kind: 'data', at: [-0.4, 0.2, 0.08], to: 'left' }, { kind: 'vacuum', at: [-0.4, 0.04, -0.2], to: 'left' }, { kind: 'oil', at: [0.4, 0.2, 0.08], to: 'right' }, { kind: 'drain', at: [0.4, 0, -0.2], to: 'right' },
  ],
  'hydraulic-unit': [{ kind: 'oil', at: [-0.25, -0.2, -0.43], to: 'back' }],
  'vacuum-unit': [{ kind: 'vacuum', at: [-0.3, -0.05, -0.42], to: 'back' }],
  'dust-collector': [{ kind: 'extract', at: [0, 0.48, 0], to: 'top' }],
  'breaker-panel': [{ kind: 'power', at: [0, 0.5, 0], to: 'top' }],
  transformer: [{ kind: 'power', at: [0, 0.3, 0], to: 'top' }],
  'ups-unit': [{ kind: 'power', at: [0, 0.5, 0], to: 'top' }],
  'server-rack': [{ kind: 'data', at: [0, 0.5, 0], to: 'top' }],
  'ai-compute-rack': [{ kind: 'data', at: [0, 0.5, 0], to: 'top' }],
  'patch-panel': [{ kind: 'data', at: [0, 0.5, 0], to: 'top' }],
  compressor: [{ kind: 'air', at: [0, 0.29, 0], to: 'top' }],
  'gas-bottle': [{ kind: 'gas', at: [0, 0.42, 0], to: 'top' }],
  'ibc-tank': [{ kind: 'water', at: [0, 0.47, 0], to: 'top' }],
  tank: [{ kind: 'water', at: [0, 0.5, 0], to: 'top' }],
  'drain-grate': [{ kind: 'drain', at: [0, 0.5, 0], to: 'top' }],
  pump: [{ kind: 'water', at: [0.25, 0.5, 0], to: 'top' }],
  'centrifugal-fan': [{ kind: 'extract', at: [0, 0.5, 0], to: 'top' }],
};
/** The points of a source, as its model draws them. */
export const sourcePorts = (model: string) => SOURCES[model] ?? [];
/** Furniture of a line that is plugged in like a machine, its points always the same (lot 26). */
const NEEDS: typeof SOURCES = {
  'hydraulic-unit': [{ kind: 'power', at: [0.2, -0.2, -0.43], to: 'back' }],
  'vacuum-unit': [{ kind: 'power', at: [0.3, -0.05, -0.42], to: 'back' }],
  'dust-collector': [{ kind: 'power', at: [0.25, -0.1, -0.45], to: 'back' }],
  'agv-dock': [{ kind: 'power', at: [0.18, -0.2, -0.37], to: 'back' }, { kind: 'data', at: [-0.12, -0.2, -0.37], to: 'back' }],
  'line-console': [{ kind: 'power', at: [0.36, -0.28, -0.448], to: 'back' }, { kind: 'data', at: [0.28, -0.28, -0.448], to: 'back' }],
};
/**
 * What the rest of a workshop is plugged to (lot 36), all by the top: kind, then its place in shares
 * of the box, on the model as it is drawn. Kept apart from the line: « Toutes les machines » and the
 * count of the level leave it out, a level may have many.
 */
const top = (...points: readonly (readonly [PortKind, number, number, number])[]) => points.map(([kind, ...at]) => ({ kind, at, to: 'top' as const }));
const WORKSHOP: typeof SOURCES = {
  'drill-press': top(['power', 0, 0.5, -0.2]), 'printer-3d': top(['power', -0.3, 0.5, 0], ['data', 0.3, 0.5, 0]), 'robot-controller': top(['power', -0.2, 0.38, -0.2], ['data', 0, 0.38, -0.2]),
  'diagnostic-station': top(['power', 0, 0.5, -0.35]), compressor: top(['power', 0.2, 0.05, 0]), pump: top(['power', -0.2, 0.21, 0]), 'centrifugal-fan': top(['power', -0.2, 0.23, 0]),
  'server-rack': top(['power', 0.3, 0.5, -0.2]), 'ai-compute-rack': top(['power', 0.25, 0.5, -0.2], ['water', -0.25, 0.5, -0.2]), 'radio-rack': top(['power', 0.2, 0.5, -0.2], ['data', -0.2, 0.5, -0.2]),
  'outdoor-cabinet': top(['power', 0.2, 0.5, -0.2], ['data', -0.2, 0.5, -0.2]), boiler: top(['extract', 0, 0.5, -0.2], ['gas', -0.2, 0.35, -0.2], ['water', 0.2, 0.35, -0.2], ['power', -0.4, 0.35, -0.2]),
  'water-chiller': top(['power', -0.3, 0.49, -0.2], ['water', 0.3, 0.49, -0.2]), 'cooling-tower': top(['water', -0.4, 0.32, -0.35]), autoclave: top(['power', -0.3, 0.44, -0.2], ['water', 0, 0.44, -0.2]),
  incubator: top(['power', 0, 0.5, -0.2]), 'germination-cabinet': top(['power', -0.2, 0.5, -0.2], ['water', 0.2, 0.5, -0.2]), photocopier: top(['power', 0.2, 0.5, -0.2], ['data', -0.2, 0.5, -0.2]),
  'industrial-stove': top(['gas', -0.4, 0.42, -0.35]), 'range-hood': top(['extract', 0, 0.5, -0.2], ['power', -0.3, 0.22, -0.2]), 'dishwasher-hood': top(['power', -0.2, 0.5, -0.2], ['water', 0.2, 0.5, -0.2]),
  'washing-machine': top(['power', -0.2, 0.5, -0.2], ['water', 0.2, 0.5, -0.2]),
};
/** Whether it is plugged in with the line. */
export const onLine = (model: string) => model in NEEDS;
export const WORKSHOP_MODELS = Object.keys(WORKSHOP);
export const needPorts = (model: string) => NEEDS[model] ?? WORKSHOP[model] ?? [];
/** The points an object always has, given or taken. */
export const fixedPorts = (model: string) => [...sourcePorts(model), ...needPorts(model)];
/** Whether this model gives it: a unit that gives oil takes its electricity elsewhere. */
export const gives = (model: string, kind: PortKind) => sourcePorts(model).some(port => port.kind === kind);

/** A point to plug something in, in the room: its place on the object and the way out of it. */
export interface Port { readonly kind: PortKind; readonly at: V3; readonly normal: V3 }
/** Every point of an object where a cable or a pipe can be plugged. */
export function portsOf(entity: Box): Port[] {
  if (entity.tilt) return [];
  const size = own(entity);
  const fixed = fixedPorts(entity.model ?? '');
  if (fixed.length) return fixed.map(({ kind, at, to }) => ({ kind, ...placed(entity, at.map((share, axis) => share * size[axis]!) as V3, NORMALS[to]) }));
  const belt = entity.mechanism?.type === 'conveyor' && driven(entity) ? entity.mechanism.axis : undefined;
  if (!belt && !fittable(entity)) return [];
  return (entity.fittings ?? []).flatMap(fitting => {
    const { kind } = fitting;
    if (!isPort(kind) || belt && kind !== 'power' && kind !== 'data') return [];
    const { at, normal } = belt ? beltPlace(fitting, size, belt, entity.slope) : fittingPlace(fitting, size, footed(entity));
    return [{ kind, ...placed(entity, at, normal) }];
  });
}

/** The cable or pipe of each kind of point (route-schema.ts). */
const LOOKS: Record<PortKind, Omit<Cable, 'id' | 'points'> | Omit<Pipe, 'id' | 'points'>> = {
  power: { profile: 'cable', color: 'black', radius: 0.012, sag: 0, look: 'conduit' },
  extract: { profile: 'pipe', color: 'metal', radius: 0.1, clamps: false },
  gas: { profile: 'pipe', color: 'yellow', radius: 0.02, clamps: false },
  water: { profile: 'pipe', color: 'green', radius: 0.03, clamps: false },
  air: { profile: 'pipe', color: 'blue', radius: 0.018, clamps: false },
  drain: { profile: 'pipe', color: 'grey', radius: 0.035, clamps: false },
  vacuum: { profile: 'pipe', color: 'metal', radius: 0.02, clamps: false },
  oil: { profile: 'pipe', color: 'orange', radius: 0.016, clamps: false },
  data: { profile: 'cable', color: 'blue', radius: 0.009, sag: 0, look: 'bare' },
};
export const PORT_COLORS: Record<PortKind, string> = { power: '#2b3035', extract: '#b9c0c4', gas: '#f2c230', water: '#35a56a', air: '#3f86d6', drain: '#6f7a80', vacuum: '#8e7cc3', oil: '#e8792b', data: '#4cd9ff' };
/** Height of the tubes that go over the machines (m), and how far under it each kind goes, so that they do not touch. */
const HIGH = 2.7;
const DROP: Record<PortKind, number> = { extract: 0, water: 0.14, vacuum: 0.21, gas: 0.28, oil: 0.35, air: 0.42, data: 0.49, power: 0.56, drain: 0.64 };
/** Straight out of its point before it turns (m): it goes up close to its machine, out of the way of R-01. */
const OUT = 0.05;
export type Way = 'high' | 'floor';
/** Water leaves by the ground, whatever way the others go. */
export const wayOf = (kind: PortKind, way: Way): Way => (kind === 'drain' ? 'floor' : way);
export const WAY_LABELS: Record<Way, string> = { high: 'Par le haut', floor: 'Par le sol' };

const facing = (normal: Readonly<V3>) => FACE_NORMALS.findIndex(face => face[0] * normal[0] + face[1] * normal[1] + face[2] * normal[2] > 0.999) + 1;
const from = (port: Port, out: number): V3 => port.at.map((value, axis) => round(value + port.normal[axis]! * out)) as V3;
/** The end of a tube plugged into this point: a radius off the face, as one laid on it. */
const plugged = (port: Port, radius: number): TubePoint => {
  const face = facing(port.normal);
  return face ? [...from(port, radius), face] : from(port, radius);
};

/** Points of a tube from one plug to another, at right angles; or why there is none. */
function lay(a: Port, b: Port, radius: number, way: Way, room: Pick<Room, 'entities'>): TubePoint[] | string {
  const solids = room.entities.filter(entity => entity.solid && entity.mechanism?.type !== 'zone');
  const [outA, outB] = [from(a, radius + OUT), from(b, radius + OUT)];
  let level: number;
  if (way === 'floor') {
    if (a.normal[1] > 0.5 || b.normal[1] > 0.5) return 'Ce point est sur le dessus : passez par le haut.';
    const ground = [outA, outB].map(at => surfaceHit(solids, at, [0, -1, 0])?.at[1] ?? 0);
    if (Math.abs(ground[0]! - ground[1]!) > 0.02) return 'Le sol n’est pas à la même hauteur des deux côtés : passez par le haut.';
    level = ground[0]! + radius;
  } else {
    const roof = Math.min(...[outA, outB].map(at => surfaceHit(solids, at, [0, 1, 0])?.at[1] ?? Infinity));
    level = Math.min(roof - radius - 0.02, Math.max(outA[1], outB[1], HIGH - DROP[a.kind]));
    if (level < Math.max(outA[1], outB[1]) - 1e-6) return 'Le plafond est trop bas au-dessus de ces machines.';
  }
  const corners = ([[outB[0], level, outA[2]], [outA[0], level, outB[2]]] as V3[]).map(corner => [[outA[0], level, outA[2]] as V3, corner, [outB[0], level, outB[2]] as V3]);
  /** How many things of the room a way goes through, by what they fill: skirtings go round a room, they do not fill it. */
  const filled = collisionBodies(solids);
  const crossed = (path: readonly V3[]) => filled.filter(({ position, size, structure }) => structure !== 'floor' && structure !== 'ceiling' && path.some((to, k) => k > 0 && [0, 1, 2].every(axis =>
    Math.max(path[k - 1]![axis]!, to[axis]!) + radius > position[axis]! - size[axis]! / 2 + 0.002 && Math.min(path[k - 1]![axis]!, to[axis]!) - radius < position[axis]! + size[axis]! / 2 - 0.002))).length;
  const best = corners.map(path => ({ path, hits: crossed(path) })).sort((x, y) => x.hits - y.hits)[0]!;
  if (way === 'floor' && best.hits) return 'Quelque chose barre le passage au sol : passez par le haut.';
  const points: TubePoint[] = [plugged(a, radius), outA, ...best.path.map(point => point.map(round) as V3), outB, plugged(b, radius)];
  const near = (x: TubePoint, y: TubePoint) => Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) < 0.03;
  // Two points on one spot, or one in the middle of a straight part, say nothing.
  const kept = points.filter((point, k) => k === 0 || k === points.length - 1 || !near(point, points[k - 1]!) && !near(point, points[points.length - 1]!));
  return kept.filter((point, k) => {
    const before = kept[k - 1], after = kept[k + 1];
    return !before || !after || [0, 1, 2].filter(axis => Math.abs(before[axis]! - point[axis]!) > 1e-3 || Math.abs(after[axis]! - point[axis]!) > 1e-3).length > 1;
  });
}

/** Which end of a tube is plugged into this point: its index, or −1. */
function endAt(tube: Pick<Tube, 'points' | 'radius'>, port: Port) {
  const at = from(port, tube.radius);
  return [0, tube.points.length - 1].find(end => tube.points[end]!.slice(0, 3).every((value, axis) => Math.abs(value - at[axis]!) < 0.012)) ?? -1;
}
const tubes = (room: Pick<Room, 'routes'>) => (room.routes ?? []).filter(route => route.profile === 'cable' || route.profile === 'pipe') as Tube[];

/** The tubes plugged into a point of an object. */
export const plugsOf = (room: Pick<Room, 'routes'>, entity: Box, kind: PortKind): Tube[] => {
  const port = portsOf(entity).find(item => item.kind === kind);
  return port ? tubes(room).filter(tube => endAt(tube, port) >= 0) : [];
};
/** What is at the other end of a plugged tube, if it is a point too. */
export const otherEnd = (room: Pick<Room, 'entities'>, tube: Tube, id: string) => room.entities.find(entity => entity.id !== id && portsOf(entity).some(port => endAt(tube, port) >= 0));

/** The objects this point can be plugged into, the nearest first. */
export function plugTargets(room: Pick<Room, 'entities'>, entity: Entity, kind: PortKind) {
  const port = portsOf(entity).find(item => item.kind === kind);
  if (!port) return [];
  return room.entities.filter(item => item.id !== entity.id).flatMap(item => {
    const found = portsOf(item).find(other => other.kind === kind);
    return found ? [{ entity: item, distance: Math.hypot(...found.at.map((value, axis) => value - port.at[axis]!)) }] : [];
  }).sort((a, b) => a.distance - b.distance);
}

/** The room with a cable or a pipe between the points of this kind of two objects, or why there is none. */
export function plug(room: Room, fromId: string, kind: PortKind, toId: string, way: Way = 'high'): Room | string {
  const [a, b] = [fromId, toId].map(id => room.entities.find(entity => entity.id === id));
  const [start, end] = [a, b].map(entity => entity && portsOf(entity).find(port => port.kind === kind));
  if (!a || !b || !start || !end) return 'Ces deux objets n’ont pas ce point de branchement.';
  if (plugsOf(room, a, kind).some(tube => endAt(tube, end) >= 0)) return 'Ces deux points sont déjà reliés.';
  const look = LOOKS[kind];
  const points = lay(start, end, look.radius, way, room);
  if (typeof points === 'string') return points;
  const used = new Set((room.routes ?? []).map(route => route.id));
  let id = `branchement-${kind}`;
  for (let k = 2; used.has(id); k++) id = `branchement-${kind}-${k}`;
  // A turned object has no face along the axes: its end is tied to it all the same.
  const route = { ...look, id, points, attach: [{ point: 0, to: a.id }, { point: points.length - 1, to: b.id }] } as Tube;
  return { ...room, routes: [...room.routes ?? [], route] };
}

/** The room without what is plugged into this point. */
export function unplug(room: Room, entity: Entity, kind: PortKind): Room {
  const gone = new Set(plugsOf(room, entity, kind).map(tube => tube.id));
  if (!gone.size) return room;
  const routes = room.routes!.filter(route => !gone.has(route.id));
  const next = { ...room, routes };
  if (!routes.length) delete (next as Partial<Room>).routes;
  return next as Room;
}

/** The room with an option added, moved or taken off a machine; what was plugged in goes with it. */
export function withFitting(room: Room, id: string, kind: FittingKind, on: boolean, side?: FittingSide): Room {
  const entity = room.entities.find(item => item.id === id);
  if (!entity) return room;
  const bare = !on && isPort(kind) ? unplug(room, entity, kind) : room;
  const others = (entity.fittings ?? []).filter(item => item.kind !== kind);
  const fittings = on ? FITTINGS.flatMap(item => (item === kind ? [{ kind, ...(side ? { side } : {}) }] : others.filter(other => other.kind === item))) : others;
  const next: Entity = { ...entity, fittings };
  if (!fittings.length) delete (next as Partial<Entity>).fittings;
  return { ...bare, entities: bare.entities.map(item => (item.id === id ? next : item)) };
}

/**
 * The points of a tube whose object changed: an end that was in a point of `before` goes to the same
 * point of `after`, and what comes out of it with it. Undefined: that end was in no point.
 */
export function followPlug(tube: Pick<Tube, 'points' | 'radius'>, end: number, before: Box, after: Box): TubePoint[] | undefined {
  const port = portsOf(before).find(item => endAt(tube, item) === end);
  const now = port && portsOf(after).find(item => item.kind === port.kind);
  if (!port || !now) return undefined;
  const points = [...tube.points];
  const step = end === 0 ? 1 : -1;
  const old = from(port, tube.radius + OUT);
  const out = from(now, tube.radius + OUT);
  points[end] = plugged(now, tube.radius);
  // The straight part out of the point, then the one that goes up or down.
  for (let k = end + step, last = end === 0 ? points.length - 1 : 0; k !== last; k += step) {
    const point = points[k]!;
    if (Math.abs(point[0] - old[0]) > 0.002 || Math.abs(point[2] - old[2]) > 0.002) break;
    const y = Math.abs(point[1] - old[1]) < 0.002 ? out[1] : point[1];
    points[k] = point.length === 4 ? [out[0], y, out[2], point[3]] : [out[0], y, out[2]];
  }
  return points;
}
