import { inputHeld } from './approach-door';
import { ports, type Entity } from './room';
import { isProjector } from './projectors';
import type { Face } from './surface-materials';

type Vec3 = [number, number, number];
type Slope = NonNullable<Entity['slope']>;
type Facing = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

/** One quarter turn around +Y (three.js convention): +X goes to -Z, -Z to -X, -X to +Z, +Z to +X. */
const turnFacing: Record<Facing, Facing> = { '+x': '-z', '-z': '-x', '-x': '+z', '+z': '+x', '+y': '+y', '-y': '-y' };
const turnFace: Record<Face, Face> = { east: 'north', north: 'west', west: 'south', south: 'east', top: 'top', bottom: 'bottom' };

const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const rotateVector = ([x, y, z]: Vec3): Vec3 => [z, y, -x];

/**
 * Rotates an entity by `quarters` quarter turns around Y. Its collision box stays axis-aligned and
 * exact: width and depth are swapped, every direction stored in world space turns with it, and
 * `yaw` keeps the visual orientation. Four turns give back the original entity.
 */
export function rotateEntity(entity: Entity, quarters: number): Entity {
  let next: Entity = structuredClone(entity);
  const steps = ((quarters % 4) + 4) % 4;
  for (let step = 0; step < steps; step++) next = next.tilt ? worldTurn(next, 'y') : quarterTurn(next);
  return next;
}

/** Whether an entity may turn by a free angle (props without mechanism, upright, not ramps or stairs). */
export function freelyTurnable(entity: Pick<Entity, 'mechanism' | 'tilt' | 'shape'> & { readonly model?: string | undefined }) {
  // PROJ-1: a commanded projector (its « lamp » mechanism has no direction) still turns freely.
  return (!entity.mechanism || (entity.mechanism.type === 'lamp' && isProjector(entity.model))) && !entity.tilt && entity.shape !== 'ramp' && entity.shape !== 'stairs';
}

/**
 * Turns an entity by `degrees` about the vertical through its centre. Whole quarter turns go
 * through `rotateEntity` (exact boxes, world directions); what is left (−45° to 45°) is kept as
 * the free `angle`, for props only: a mechanism (its directions), a prop lying on a side, a ramp
 * or stairs turn by quarter turns (Error otherwise).
 */
export function turnEntity(entity: Entity, degrees: number): Entity {
  const whole = Math.round(degrees / 90);
  if (Math.abs(degrees - whole * 90) < 1e-6 && !entity.angle) return rotateEntity(entity, whole);
  if (!freelyTurnable(entity)) {
    throw new Error(`« ${entity.label} » tourne par quarts de tour : ${entity.mechanism ? 'ses directions (portes, rayons, capteurs) suivent les axes' : 'couché sur le côté, rampe ou escalier'}. Choisissez 90° sur le curseur Rotation.`);
  }
  const quarters = entity.yaw ?? 0;
  const total = quarters * 90 + (entity.angle ?? 0) + degrees;
  const target = Math.round(total / 90);
  // The quarter-turn part changes the stored box (width and depth swap); the rest is the angle.
  const turned = rotateEntity(entity, target - quarters);
  const rest = Math.round((total - target * 90) * 1000) / 1000;
  if (Math.abs(rest) < 1e-6) delete turned.angle;
  else turned.angle = rest;
  return turned;
}

/**
 * An entity turned before it is placed (POSE-1, docs/250): by `degrees` when it turns freely, by the
 * nearest quarter turn otherwise. Its route, written as offsets from its place, turns with it.
 */
export function turnPiece(entity: Entity, degrees: number): Entity {
  const turn = freelyTurnable(entity) ? degrees : Math.round(degrees / 90) * 90;
  const turned = turnEntity(entity, turn);
  if (!turned.route || !turn) return turned;
  const [cos, sin] = [Math.cos(turn * Math.PI / 180), Math.sin(turn * Math.PI / 180)];
  const tidy = (value: number) => Math.round(value * 1000) / 1000 || 0;
  return { ...turned, route: { ...turned.route, points: turned.route.points.map(([x, y, z]) => [tidy(x * cos + z * sin), y, tidy(z * cos - x * sin)] as Vec3) } };
}

/** A whole assembly turned by quarter turns about the vertical through `at`, each piece with its place. */
export function turnAssembly(entities: readonly Entity[], at: readonly number[], degrees: number): Entity[] {
  const quarters = ((Math.round(degrees / 90) % 4) + 4) % 4;
  return entities.map(entity => {
    let offset = entity.position.map((value, axis) => value - at[axis]!) as Vec3;
    for (let step = 0; step < quarters; step++) offset = rotateVector(offset);
    return { ...turnPiece(entity, quarters * 90), position: offset.map((value, axis) => Math.round((value + at[axis]!) * 10000) / 10000) as Vec3 };
  });
}

// ---- Orientation on three axes (quarter turns): props without mechanism may lie on a side. ----

/** Row-major 3×3 integer rotation matrices. */
type M3 = readonly number[];
const multiply = (a: M3, b: M3): number[] => Array.from({ length: 9 }, (_, k) => {
  const row = Math.floor(k / 3);
  const column = k % 3;
  return a[row * 3]! * b[column]! + a[row * 3 + 1]! * b[3 + column]! + a[row * 3 + 2]! * b[6 + column]!;
});
const IDENTITY: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** +90° about each world axis (three.js convention: Ry sends +X to −Z, Rx sends +Y to +Z, Rz sends +X to +Y). */
const QUARTER: Record<'x' | 'y' | 'z', M3> = {
  x: [1, 0, 0, 0, 0, -1, 0, 1, 0],
  y: [0, 0, 1, 0, 1, 0, -1, 0, 0],
  z: [0, -1, 0, 1, 0, 0, 0, 0, 1],
};
const power = (m: M3, n: number) => {
  let result: M3 = IDENTITY;
  for (let i = 0; i < ((n % 4) + 4) % 4; i++) result = multiply(m, result);
  return result;
};

/** Visual orientation of an entity: Rz^tilt[1] · Rx^tilt[0] · Ry^yaw. */
export function orientationMatrix(entity: Pick<Entity, 'yaw' | 'tilt'>): number[] {
  const [x, z] = entity.tilt ?? [0, 0];
  return multiply(power(QUARTER.z, z), multiply(power(QUARTER.x, x), power(QUARTER.y, entity.yaw ?? 0)));
}

/** Quarter-turn decomposition (yaw, tilt) of an orientation, the smallest tilt first. */
function decompose(target: M3) {
  for (let z = 0; z < 4; z++) for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
    const candidate = orientationMatrix({ yaw: y, tilt: [x, z] });
    if (candidate.every((value, k) => value === target[k])) return { yaw: y, tilt: [x, z] as [number, number] };
  }
  throw new Error('Orientation hors des quarts de tour.');
}

const faceAxis: Record<Face, Vec3> = {
  east: [1, 0, 0], west: [-1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0], south: [0, 0, 1], north: [0, 0, -1],
};
const transform = (m: M3, [x, y, z]: Vec3): Vec3 => [m[0]! * x + m[1]! * y + m[2]! * z, m[3]! * x + m[4]! * y + m[5]! * z, m[6]! * x + m[7]! * y + m[8]! * z];
const faceOf = (v: Vec3) => (Object.entries(faceAxis) as [Face, Vec3][]).find(([, axis]) => axis.every((value, k) => value === v[k]))![0];

/**
 * One quarter turn of a mechanism-free entity about a world axis through its centre: the world
 * box, the per-face materials and the colliders turn with it; the visual orientation is kept as
 * yaw + tilt. Four turns give back the original entity.
 */
function worldTurn(entity: Entity, axis: 'x' | 'y' | 'z'): Entity {
  const turn = QUARTER[axis];
  const size = transform(turn, entity.size as Vec3).map(Math.abs) as Vec3;
  const { yaw, tilt } = decompose(multiply(turn, orientationMatrix(entity)));
  const turned: Entity = { ...structuredClone(entity), size };
  if (yaw) turned.yaw = yaw;
  else delete turned.yaw;
  if (tilt[0] || tilt[1]) turned.tilt = tilt;
  else delete turned.tilt;
  if (entity.surface?.faces) {
    type Faces = NonNullable<NonNullable<Entity['surface']>['faces']>;
    const faces: Faces = {};
    for (const [face, value] of Object.entries(entity.surface.faces) as [Face, Faces[Face]][]) faces[faceOf(transform(turn, faceAxis[face]))] = value;
    turned.surface = { ...entity.surface, faces };
  }
  if (entity.colliders) {
    // A fraction f along an axis is the point (f − 0.5); turn the corners, then back to fractions.
    turned.colliders = entity.colliders.map(({ min, max }) => {
      const a = transform(turn, min.map(v => v - 0.5) as Vec3);
      const b = transform(turn, max.map(v => v - 0.5) as Vec3);
      const round = (v: number) => Math.round(v * 1e6) / 1e6;
      return {
        min: a.map((v, k) => round(Math.min(v, b[k]!) + 0.5)) as Vec3,
        max: a.map((v, k) => round(Math.max(v, b[k]!) + 0.5)) as Vec3,
      };
    });
  }
  return turned;
}

/**
 * Lays a prop on its side: quarter turns about the world X or Z axis. Refused for mechanisms and
 * ramps, whose directions (doors, lights, slopes…) only turn about the vertical.
 */
export function tiltEntity(entity: Entity, axis: 'x' | 'z', quarters: number): Entity {
  if (entity.mechanism || entity.shape === 'ramp' || entity.shape === 'stairs') {
    throw new Error('Seul un objet sans mécanisme (décor, bloc) se couche sur le côté : les mécanismes tournent autour de la verticale.');
  }
  if (entity.angle) throw new Error(`« ${entity.label} » est tourné de ${entity.angle}° : ramenez-le à un quart de tour (anneau vertical) avant de le coucher sur le côté.`);
  let next = structuredClone(entity);
  for (let step = 0; step < ((quarters % 4) + 4) % 4; step++) next = worldTurn(next, axis);
  return next;
}

function quarterTurn(entity: Entity): Entity {
  const [w, h, d] = entity.size;
  const turned: Entity = { ...entity, size: [d, h, w], yaw: (((entity.yaw ?? 0) + 1) % 4) };
  if (turned.yaw === 0) delete turned.yaw;
  if (entity.slope) turned.slope = turnFacing[entity.slope] as Slope;
  if (entity.surface?.faces) {
    type Faces = NonNullable<NonNullable<Entity['surface']>['faces']>;
    const faces: Faces = {};
    for (const [face, value] of Object.entries(entity.surface.faces) as [Face, Faces[Face]][]) faces[turnFace[face]] = value;
    turned.surface = { ...entity.surface, faces };
  }
  // Collider fractions: new x = old z, new z = 1 - old x (+X turns to -Z).
  if (entity.colliders) {
    turned.colliders = entity.colliders.map(({ min, max }) => ({
      min: [min[2], min[1], 1 - max[0]], max: [max[2], max[1], 1 - min[0]],
    }));
  }
  const mechanism = entity.mechanism;
  if (!mechanism) return turned;
  switch (mechanism.type) {
    case 'door': {
      // Its hinges and the side it opens to turn with it; those of a flap (±y) stay.
      turned.mechanism = { ...mechanism, travel: rotateVector(mechanism.travel), ...(mechanism.swing ? { swing: { hinge: turnFacing[mechanism.swing.hinge], toward: turnFacing[mechanism.swing.toward] } } : {}) };
      break;
    }
    case 'slider':
      turned.mechanism = { ...mechanism, travel: rotateVector(mechanism.travel) };
      break;
    case 'crank':
    case 'lever':
    case 'gear':
    case 'mirror':
      turned.mechanism = { ...mechanism, axis: mechanism.axis === 'x' ? 'z' : mechanism.axis === 'z' ? 'x' : 'y' };
      break;
    case 'conveyor':
      // The centre of a curved belt turns with its box: x becomes z reversed, the way it carries with it.
      if (mechanism.curve) turned.mechanism = { ...mechanism, curve: { ...mechanism.curve, centre: [mechanism.curve.centre[1], -mechanism.curve.centre[0] as 1 | -1] }, speed: -mechanism.speed };
      break;
    case 'projector':
      turned.mechanism = { ...mechanism, radians: wrapAngle(mechanism.radians - Math.PI / 2) };
      break;
    case 'light':
      turned.mechanism = { ...mechanism, yaw: wrapAngle(mechanism.yaw - Math.PI / 2) };
      break;
    case 'decal':
      turned.mechanism = { ...mechanism, facing: turnFacing[mechanism.facing] };
      break;
    default:
      break;
  }
  return turned;
}

/** Size of the model before its quarter-turn rotation (the world box turned back to the model frame). */
export function localSize(entity: Pick<Entity, 'size' | 'yaw' | 'tilt'>): Vec3 {
  const [w, h, d] = entity.size;
  if (!entity.tilt) return (entity.yaw ?? 0) % 2 ? [d, h, w] : [w, h, d];
  const m = orientationMatrix(entity);
  // local = |Mᵀ| · size (rows of Mᵀ are the columns of M).
  return [0, 1, 2].map(column => Math.abs(m[column]!) * w + Math.abs(m[3 + column]!) * h + Math.abs(m[6 + column]!) * d) as Vec3;
}

/**
 * Quarter turns applied to the visual. Visuals already built in world space ignore it: ramps
 * (world slope), rotating parts (world axis), projectors and spot lights (world aim), markings.
 */
export function visualQuarterTurns(entity: Pick<Entity, 'yaw' | 'shape' | 'mechanism'>) {
  const type = entity.mechanism?.type;
  if (entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve' || type === 'crank' || type === 'lever' || type === 'gear' || type === 'mirror' ||
      type === 'projector' || type === 'decal' || (type === 'light' && entity.mechanism?.type === 'light' && entity.mechanism.style === 'spot')) return 0;
  return entity.yaw ?? 0;
}

const SHELL_IDS = ['floor', 'ceiling', 'north', 'south', 'east', 'west'] as const;

/**
 * Resizes a closed room built by createClosedRoom: moves and stretches its six shell slabs to the
 * new inner size. Other entities keep their place; the caller validates the result (an object
 * left outside the walls is reported by the editor, not silently moved).
 */
export function resizeRoom<R extends { entities: Entity[] }>(room: R, size: { width: number; depth: number; height: number }): R {
  const shell = new Map(room.entities.filter(entity => (SHELL_IDS as readonly string[]).includes(entity.id)).map(entity => [entity.id, entity]));
  if (shell.size !== SHELL_IDS.length) throw new Error('Ce niveau n’a pas l’enveloppe standard (sol, plafond et quatre murs) : redimensionnement impossible.');
  const t = shell.get('east')!.size[0];
  const { width: w, depth: d, height: h } = size;
  const boxes: Record<(typeof SHELL_IDS)[number], { position: Vec3; size: Vec3 }> = {
    floor: { position: [0, -t / 2, 0], size: [w + 2 * t, t, d + 2 * t] },
    ceiling: { position: [0, h + t / 2, 0], size: [w + 2 * t, t, d + 2 * t] },
    west: { position: [-(w + t) / 2, h / 2, 0], size: [t, h, d] },
    east: { position: [(w + t) / 2, h / 2, 0], size: [t, h, d] },
    north: { position: [0, h / 2, -(d + t) / 2], size: [w + 2 * t, h, t] },
    south: { position: [0, h / 2, (d + t) / 2], size: [w + 2 * t, h, t] },
  };
  return { ...room, entities: room.entities.map(entity => (SHELL_IDS as readonly string[]).includes(entity.id)
    ? { ...entity, ...boxes[entity.id as (typeof SHELL_IDS)[number]] } : entity) };
}

/** Inner size of a standard closed room, or undefined. */
export function roomSize(room: { entities: readonly Entity[] }) {
  const east = room.entities.find(entity => entity.id === 'east');
  const north = room.entities.find(entity => entity.id === 'north');
  if (!east || !north) return undefined;
  return { width: Number((2 * east.position[0] - east.size[0]).toFixed(3)), depth: Number((-2 * north.position[2] - north.size[2]).toFixed(3)), height: east.size[1] };
}

/**
 * A signal link from one entity to another, chosen like a wire drawn in the view: the first free
 * input of the destination whose type matches the source output. Returns why it is refused
 * otherwise (no output, no compatible input, all taken, same entity, already linked).
 */
export function proposeLink(room: { entities: readonly Entity[]; links: readonly { from: string; to: string; input: string }[] }, from: string, to: string):
  { link: { from: string; to: string; input: string } } | { reason: string } {
  if (from === to) return { reason: 'Choisissez un autre objet que la source.' };
  const source = room.entities.find(entity => entity.id === from);
  const target = room.entities.find(entity => entity.id === to);
  const output = source?.mechanism && ports[source.mechanism.type].output;
  if (!source || !output) return { reason: `« ${source?.label ?? from} » n’émet pas de signal.` };
  const inputs = target?.mechanism ? Object.entries(ports[target.mechanism.type].inputs ?? {}) : [];
  if (!target || !inputs.length) return { reason: `« ${target?.label ?? to} » ne reçoit pas de signal.` };
  if (room.links.some(link => link.from === from && link.to === to)) return { reason: 'Ces deux objets sont déjà reliés.' };
  const compatible = inputs.filter(([, type]) => type === output);
  if (!compatible.length) return { reason: `Signal ${output === 'number' ? 'nombre' : 'oui/non'} incompatible avec « ${target.label} ».` };
  const free = compatible.find(([name]) => !inputHeld(room, to, name));
  if (!free) return { reason: `Toutes les entrées compatibles de « ${target.label} » sont déjà reliées.` };
  return { link: { from, to, input: free[0] } };
}

/**
 * Copies of entities for « Coller » (pure, tested): new stable ids (`<id>-copy-<n>`, free in
 * `taken`), moved by `offset` metres in X and Z. Links inside the copied set follow the copies
 * (parent, carriage); a link to an entity outside it is kept only if that entity is in `taken`.
 * Floor-plan structure becomes a free block: the plan only owns what it generated. Sockets are
 * not copied (their item would be in two places).
 */
export function copyEntities(sources: readonly Entity[], taken: ReadonlySet<string>, offset: number) {
  const used = new Set(taken);
  const ids = new Map<string, string>();
  const kept = sources.filter(source => source.mechanism?.type !== 'socket');
  for (const source of kept) {
    let serial = 1;
    while (used.has(`${source.id.slice(0, 50)}-copy-${serial}`)) serial++;
    const id = `${source.id.slice(0, 50)}-copy-${serial}`;
    used.add(id);
    ids.set(source.id, id);
  }
  const copies = kept.map(source => {
    const [x, y, z] = source.position;
    const copy: Entity = { ...structuredClone(source), id: ids.get(source.id)!, position: [Number((x + offset).toFixed(3)), y, Number((z + offset).toFixed(3))] };
    delete copy.structure;
    // The reactions that change its modes are about the original: the copy starts without any.
    delete copy.modes;
    delete copy.modeTraits;
    delete copy.moves;
    delete copy.variants;
    if (copy.life?.plays) delete copy.life.plays;
    // Its movements on the way are keys of the original: the copy starts without any.
    if (copy.route) {
      delete copy.route.play;
      delete copy.route.move;
      for (const leg of copy.route.legs ?? []) delete leg.play;
    }
    if (source.parent) {
      if (ids.has(source.parent)) copy.parent = ids.get(source.parent);
      else if (!taken.has(source.parent)) delete copy.parent;
    }
    if (copy.mechanism?.type === 'part-station' && copy.mechanism.feeds !== undefined) {
      const served = ids.get(copy.mechanism.feeds);
      if (served) copy.mechanism.feeds = served;
      else delete copy.mechanism.feeds;
    }
    if (copy.mechanism?.type === 'conveyor' && copy.mechanism.lead !== undefined) {
      const lead = ids.get(copy.mechanism.lead);
      if (lead) copy.mechanism.lead = lead;
      else delete copy.mechanism.lead;
    }
    if (source.mount) {
      if (ids.has(source.mount)) copy.mount = ids.get(source.mount);
      else if (!taken.has(source.mount)) delete copy.mount;
    }
    return copy;
  });
  return { copies, ids };
}
