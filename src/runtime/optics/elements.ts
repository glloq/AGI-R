import type { Entity } from '../../content/room';
import { mirrorTilt } from '../signals';
import { stopsLight } from '../mesh-registry';
import { SPECTRA, type Rgb, type SpectrumName } from './spectrum';
import { dot, sub, type ReadVec3, type Vec3 } from './vec';

type Signal = boolean | number | undefined;
type Axis = 'x' | 'y' | 'z';

/**
 * Optical description of the room, derived from the entities and their signals and independent of
 * any mesh: what a ray can meet and what it does there. Rendering and logic read the same list.
 */
export type OpticalElement =
  /** `curvature`: radius of a spherical mirror (positive concave), 0 for a plane one. */
  | { readonly kind: 'mirror'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly frame: MirrorFrame; readonly curvature: number; readonly reflectance: number }
  /** Thin lens: focal per in-plane axis (Infinity: no power on that axis). */
  | { readonly kind: 'lens'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly frame: MirrorFrame; readonly focal: readonly [horizontal: number, vertical: number]; readonly round: boolean; readonly transmission: number }
  /** Colour filter; `frame` is the plane of its box's thinnest side (photo projections cross it). */
  | { readonly kind: 'filter'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly transmit: Rgb; readonly frame: MirrorFrame; readonly plate: readonly [number, number] }
  /** Semi-reflecting plane: `reflect` goes back like a mirror, the rest goes through (lot O5). */
  | { readonly kind: 'splitter'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly frame: MirrorFrame; readonly reflect: number }
  /** Prism: turns the light around its up axis; `dispersion` spreads a laser's colours (lot O5). */
  | { readonly kind: 'prism'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly frame: MirrorFrame; readonly deviation: number; readonly dispersion: number }
  /** Opaque plate with one opening (diameter now, circle or square) at its centre. */
  | { readonly kind: 'aperture'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly frame: MirrorFrame; readonly opening: number; readonly round: boolean }
  | { readonly kind: 'receiver'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly spectrum?: SpectrumName; readonly threshold?: number }
  /** Anything solid that stops light (walls, props, a light-blocking slider). */
  | { readonly kind: 'blocker'; readonly entity: Entity; readonly centre: Vec3; readonly size: ReadVec3; readonly yaw?: number };

/** A ray source (laser emitter, mechanism `projector`): origin, unit direction, reach, colour. */
export interface OpticalSource {
  readonly entity: Entity;
  readonly origin: Vec3;
  readonly direction: Vec3;
  readonly range: number;
  readonly rgb: Rgb;
}

/** Plane of a mirror turned by `angle` around its axis: unit normal and the two in-plane axes. */
export interface MirrorFrame {
  readonly normal: Vec3;
  readonly horizontal: Vec3;
  readonly vertical: Vec3;
}

export function mirrorFrame(axis: Axis, angle: number): MirrorFrame {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  if (axis === 'x') return { normal: [0, -s, c], horizontal: [1, 0, 0], vertical: [0, c, s] };
  if (axis === 'y') return { normal: [s, 0, c], horizontal: [c, 0, -s], vertical: [0, 1, 0] };
  return { normal: [0, 0, 1], horizontal: [c, s, 0], vertical: [-s, c, 0] };
}

/**
 * Where a ray from `start` along unit `direction` crosses the mirror rectangle, if it does: its
 * distance and the mirror normal. The rectangle is the entity box width × height in the plane.
 */
export function mirrorHit(start: ReadVec3, direction: ReadVec3, element: Extract<OpticalElement, { kind: 'mirror' | 'lens' | 'aperture' | 'splitter' | 'prism' }>, epsilon = 1e-4) {
  const { normal, horizontal, vertical } = element.frame;
  const denominator = dot(direction, normal);
  if (Math.abs(denominator) < epsilon) return undefined;
  const relative = sub(start, element.centre);
  const distance = -dot(relative, normal) / denominator;
  if (distance <= epsilon) return undefined;
  const hit: Vec3 = [relative[0] + direction[0] * distance, relative[1] + direction[1] * distance, relative[2] + direction[2] * distance];
  const across = dot(hit, horizontal);
  const up = dot(hit, vertical);
  // A round lens: its useful diameter is the smaller side of its box.
  if (element.kind === 'lens' && element.round) {
    if (Math.hypot(across, up) > Math.min(element.size[0], element.size[1]) / 2) return undefined;
  } else if (Math.abs(across) > element.size[0] / 2 || Math.abs(up) > element.size[1] / 2) return undefined;
  return { distance, normal, offset: [across, up] as const };
}

/** The plane of a box's thinnest side (a filter pane): its frame and the pane's two sides. */
function thinPlane(size: ReadVec3): { frame: MirrorFrame; plate: [number, number] } {
  const thin = size[0] <= size[1] && size[0] <= size[2] ? 0 : size[1] <= size[2] ? 1 : 2;
  if (thin === 0) return { frame: { normal: [1, 0, 0], horizontal: [0, 0, -1], vertical: [0, 1, 0] }, plate: [size[2], size[1]] };
  if (thin === 1) return { frame: { normal: [0, 1, 0], horizontal: [1, 0, 0], vertical: [0, 0, -1] }, plate: [size[0], size[2]] };
  return { frame: { normal: [0, 0, 1], horizontal: [1, 0, 0], vertical: [0, 1, 0] }, plate: [size[0], size[1]] };
}

/** Beam direction from an azimuth (radians, 0 = −Z) and an elevation. */
export function sourceDirection(radians: number, elevation = 0): Vec3 {
  const horizontal = Math.cos(elevation);
  return [Math.sin(radians) * horizontal, Math.sin(elevation), -Math.cos(radians) * horizontal];
}

/**
 * The optical elements and sources of a room in its current state. `signal` gives each entity's
 * signal (mirror angle, filter or projector command), `position` its current centre and `held`
 * the object in the gripper, which neither blocks nor reflects light.
 */
/** A gimbal mirror's plane: turned by `yaw` around Y, then pitched by `tilt` (face up when positive). */
export function gimbalFrame(yaw: number, tilt: number): MirrorFrame {
  const base = mirrorFrame('y', yaw);
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const mix = (a: ReadVec3, b: ReadVec3, ka: number, kb: number): Vec3 => [a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb];
  return { normal: mix(base.normal, base.vertical, c, s), horizontal: base.horizontal, vertical: mix(base.vertical, base.normal, c, -s) };
}

/** Mechanisms that emit, bend, filter or receive light: without any, a room has nothing to trace. */
const OPTICAL_TYPES: ReadonlySet<string> = new Set(['projector', 'mirror', 'lens', 'optical-filter', 'splitter', 'prism', 'aperture', 'receiver']);

/**
 * Whether `opticalScene` would list anything but blockers for these entities. A room without any
 * such body has no beam and no optic for the robot's projector, whatever moves in it.
 */
export const hasOptics = (entities: readonly Entity[]) => entities.some(entity => entity.mechanism !== undefined && OPTICAL_TYPES.has(entity.mechanism.type));

export function opticalScene(
  entities: readonly Entity[],
  signal: (id: string) => Signal,
  position: (entity: Entity) => ReadVec3,
  held?: Entity,
  /** Value at a named input of an entity (a gimbal mirror's `tilt`), if linked. */
  input: (id: string, port: string) => Signal = () => undefined,
  /** Turn about the vertical of a body that pivoted (a pushed block, ADR 0151), 0 otherwise. */
  turn: (entity: Entity) => number = () => 0,
) {
  const elements: OpticalElement[] = [];
  const sources: OpticalSource[] = [];
  for (const entity of entities) {
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'projector' && (!mechanism.controlled || signal(entity.id) === true)) {
      sources.push({
        entity, origin: [...position(entity)] as Vec3, direction: sourceDirection(mechanism.radians, mechanism.elevation),
        range: mechanism.range, rgb: SPECTRA.white,
      });
    }
    if (entity === held) continue;
    const centre = [...position(entity)] as Vec3;
    if (mechanism?.type === 'mirror') {
      const curvature = Math.abs(mechanism.curvature ?? 0) >= 0.05 ? mechanism.curvature! : 0;
      const angle = Number(signal(entity.id) ?? 0);
      const frame = mechanism.gimbal && mechanism.axis === 'y' ? gimbalFrame(angle, mirrorTilt(mechanism, input(entity.id, 'tilt'))) : mirrorFrame(mechanism.axis, angle);
      elements.push({ kind: 'mirror', entity, centre, size: entity.size, frame, curvature, reflectance: mechanism.reflectance ?? 0.9 });
    } else if (mechanism?.type === 'lens') {
      const cylindrical = mechanism.form === 'cylindrical';
      const focal: [number, number] = [
        cylindrical && mechanism.power === 'vertical' ? Infinity : mechanism.focal,
        cylindrical && mechanism.power === 'horizontal' ? Infinity : mechanism.focal,
      ];
      elements.push({ kind: 'lens', entity, centre, size: entity.size, frame: mirrorFrame(mechanism.axis, Number(signal(entity.id) ?? 0)), focal, round: !cylindrical, transmission: mechanism.transmission });
    } else if (mechanism?.type === 'optical-filter') {
      // A controlled filter out of the way lets light through untouched.
      if (mechanism.controlled && signal(entity.id) !== true) continue;
      const plane = thinPlane(entity.size);
      elements.push({ kind: 'filter', entity, centre, size: entity.size, transmit: mechanism.rgb ?? SPECTRA[mechanism.spectrum], frame: plane.frame, plate: plane.plate });
    } else if (mechanism?.type === 'splitter') {
      elements.push({ kind: 'splitter', entity, centre, size: entity.size, frame: mirrorFrame(mechanism.axis, Number(signal(entity.id) ?? 0)), reflect: mechanism.reflect });
    } else if (mechanism?.type === 'prism') {
      elements.push({ kind: 'prism', entity, centre, size: entity.size, frame: mirrorFrame(mechanism.axis, Number(signal(entity.id) ?? 0)), deviation: mechanism.deviation, dispersion: mechanism.dispersion });
    } else if (mechanism?.type === 'aperture') {
      const value = signal(entity.id);
      // v16: the share of its opening comes from its positions (signal graph), a tenth at least;
      // with neither a control nor positions it is fully open.
      const share = typeof value === 'number' ? Math.min(1, Math.max(0.1, value)) : 1;
      elements.push({ kind: 'aperture', entity, centre, size: entity.size, frame: mirrorFrame(mechanism.axis, 0), opening: mechanism.diameter * share, round: mechanism.shape === 'circle' });
    } else if (mechanism?.type === 'receiver') {
      elements.push({ kind: 'receiver', entity, centre, size: entity.size, spectrum: mechanism.spectrum, ...(mechanism.threshold !== undefined ? { threshold: mechanism.threshold } : {}) });
    } else if (stopsLight(entity) && mechanism?.type !== 'door' && (mechanism?.type !== 'slider' || mechanism.blocksLight)) {
      // Classic doors stay transparent to the beam (historical rule of the optics lab).
      const yaw = turn(entity);
      elements.push(yaw ? { kind: 'blocker', entity, centre, size: entity.size, yaw } : { kind: 'blocker', entity, centre, size: entity.size });
    }
  }
  return { elements, sources };
}
