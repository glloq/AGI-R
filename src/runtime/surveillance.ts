import type { Entity, Mechanism } from '../content/room';

type Position = [number, number, number];

type Camera = Extract<Mechanism, { type: 'security-camera' }>;
type Printer = Extract<Mechanism, { type: 'printer' }>;
type Signal = boolean | number;

/** Turn rate of a camera head that follows R-01 or goes back to its pitch, in rad/s. */
export const CAMERA_TRACK_RATE = 1.2;

export interface CameraState {
  /** Yaw of the head relative to the entity's front, in radians (within ±sweep). */
  aim: number;
  /** Pitch of the head below the horizontal, in radians. */
  pitch: number;
  /** Direction of the sweep in progress. */
  turn: -1 | 1;
}

export interface CameraContext {
  /** Value reaching an input port, undefined when nothing is linked to it. */
  input(id: string, port: string): Signal | undefined;
  /** Where the camera's lens is (its entity's current centre). */
  position(entity: Entity): Position;
  /** Points of R-01 a camera may see (body, eye). */
  targets(): readonly Position[];
  /** True when nothing solid stands between the two points. */
  clear(from: Position, to: Position, camera: Entity): boolean;
}

/** Yaw of an entity's front (+z turned by its quarter turns and free angle), in radians. */
export function frontYaw(entity: Pick<Entity, 'yaw' | 'angle'>) {
  return (entity.yaw ?? 0) * Math.PI / 2 + (entity.angle ?? 0) * Math.PI / 180;
}

/** Unit vector a head looks along: yaw 0 looks along +z, pitch > 0 looks down. */
export function lookDirection(yaw: number, pitch: number): Position {
  return [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
}

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const toward = (value: number, target: number, step: number) =>
  Math.abs(target - value) <= step ? target : value + Math.sign(target - value) * step;

/** Lowest and highest pitch a head may take while it follows R-01 (lot CM-1). */
export function tiltRange(config: Pick<Camera, 'pitch' | 'tilt'>): readonly [number, number] {
  if (config.tilt === undefined) return [0, 1.4];
  return [Math.max(0, config.pitch - config.tilt), Math.min(1.4, config.pitch + config.tilt)];
}

/** True when `point` lies in the cone of a camera at `eye` looking along (yaw, pitch). */
export function inView(eye: Position, yaw: number, pitch: number, config: Pick<Camera, 'range' | 'halfAngle'>, point: Position) {
  const d: Position = [point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]];
  const distance = Math.hypot(...d);
  if (distance === 0 || distance > config.range) return false;
  const look = lookDirection(yaw, pitch);
  return (look[0] * d[0] + look[1] * d[1] + look[2] * d[2]) / distance >= Math.cos(config.halfAngle);
}

/**
 * Surveillance cameras (docs/engine/29): each head sweeps there and back about its front at a
 * constant rate, follows R-01 while it sees it (`track`), and outputs whether it sees R-01. Three
 * numbers of state per camera, advanced on simulation time: deterministic and replayable.
 */
export class Cameras {
  private readonly cameras: { entity: Entity; config: Camera; state: CameraState }[];

  constructor(entities: readonly Entity[]) {
    this.cameras = entities.flatMap(entity => (entity.mechanism?.type === 'security-camera'
      ? [{ entity, config: entity.mechanism, state: { aim: 0, pitch: entity.mechanism.pitch, turn: 1 as const } }] : []));
  }

  get count() {
    return this.cameras.length;
  }

  get state(): Record<string, CameraState> {
    return Object.fromEntries(this.cameras.map(({ entity, state }) => [entity.id, { ...state }]));
  }

  restore(state: Record<string, CameraState> | undefined) {
    if (!state) return true;
    if (!Object.keys(state).every(id => this.cameras.some(camera => camera.entity.id === id))) return false;
    for (const camera of this.cameras) {
      const saved = state[camera.entity.id];
      if (saved) camera.state = { ...saved };
    }
    return true;
  }

  /** World yaw and pitch of camera `id`'s head (undefined for anything else). */
  pose(id: string) {
    const camera = this.cameras.find(item => item.entity.id === id);
    return camera && { yaw: frontYaw(camera.entity) + camera.config.yaw + camera.state.aim, aim: camera.state.aim, pitch: camera.state.pitch };
  }

  /**
   * Advances every camera by one tick: a camera that saw R-01 at the last tick turns towards it
   * (`track`), any other sweeps; then it looks. Returns each camera's output and whether a head moved.
   */
  advance(seconds: number, seen: (id: string) => boolean, context: CameraContext) {
    const outputs: (readonly [string, boolean])[] = [];
    let moved = false;
    const targets = context.targets();
    for (const { entity, config, state } of this.cameras) {
      if (context.input(entity.id, 'in') === false) {
        outputs.push([entity.id, false]);
        continue;
      }
      const eye = context.position(entity);
      const base = frontYaw(entity) + config.yaw;
      const before = [state.aim, state.pitch];
      const step = CAMERA_TRACK_RATE * seconds;
      const target = config.track && seen(entity.id) ? targets[0] : undefined;
      if (target) {
        const dx = target[0] - eye[0];
        const dz = target[2] - eye[2];
        const bearing = Math.max(-config.sweep, Math.min(config.sweep, wrap(Math.atan2(dx, dz) - base)));
        // Lot CM-1: `tilt` bounds how far it looks up or down from its pitch while it follows.
        const [low, high] = tiltRange(config);
        const elevation = Math.max(low, Math.min(high, Math.atan2(eye[1] - target[1], Math.hypot(dx, dz))));
        state.aim = toward(state.aim, bearing, step);
        state.pitch = toward(state.pitch, elevation, step);
      } else {
        if (config.sweep > 0) {
          // Four sweeps per period: from the middle to one end, back, to the other end, back.
          let aim = state.aim + state.turn * 4 * config.sweep / config.period * seconds;
          if (Math.abs(aim) > config.sweep) {
            state.turn = state.turn === 1 ? -1 : 1;
            aim = Math.sign(aim) * (2 * config.sweep - Math.abs(aim));
          }
          state.aim = Math.max(-config.sweep, Math.min(config.sweep, aim));
        }
        state.pitch = toward(state.pitch, config.pitch, step);
      }
      if (state.aim !== before[0] || state.pitch !== before[1]) moved = true;
      const yaw = base + state.aim;
      const sees = targets.some(point => inView(eye, yaw, state.pitch, config, point) && context.clear(eye, point, entity));
      outputs.push([entity.id, sees]);
    }
    return { outputs, moved };
  }
}

export interface PrinterState {
  /** Input at the last tick (a page starts on a rising edge). */
  last: boolean;
  /** Seconds printed so far, −1 before the page starts. */
  elapsed: number;
  printed: boolean;
}

/**
 * Printers (docs/engine/29): on the rising edge of its input, a printer prints its sheet in
 * `seconds`, once. Its sheet (a marking) is hidden until the page is out.
 */
export class Printers {
  private readonly printers: { entity: Entity; config: Printer; state: PrinterState }[];

  constructor(entities: readonly Entity[]) {
    this.printers = entities.flatMap(entity => (entity.mechanism?.type === 'printer'
      ? [{ entity, config: entity.mechanism, state: { last: false, elapsed: -1, printed: false } }] : []));
  }

  get count() {
    return this.printers.length;
  }

  /** Ids of the sheets the printers hold back. */
  get sheets() {
    return this.printers.map(({ config }) => config.sheet);
  }

  get state(): Record<string, PrinterState> {
    return Object.fromEntries(this.printers.map(({ entity, state }) => [entity.id, { ...state }]));
  }

  restore(state: Record<string, PrinterState> | undefined) {
    if (!state) return true;
    if (!Object.keys(state).every(id => this.printers.some(printer => printer.entity.id === id))) return false;
    for (const printer of this.printers) {
      const saved = state[printer.entity.id];
      if (saved) printer.state = { ...saved };
    }
    return true;
  }

  /** How far printer `id`'s page is out: 0 before it starts, 1 once printed. */
  progress(id: string) {
    const printer = this.printers.find(item => item.entity.id === id);
    if (!printer || printer.state.elapsed < 0) return 0;
    return printer.state.printed ? 1 : Math.min(1, printer.state.elapsed / printer.config.seconds);
  }

  /** Printer whose sheet is `id`, if any. */
  printerOf(sheet: string) {
    return this.printers.find(({ config }) => config.sheet === sheet)?.entity;
  }

  /**
   * Advances every printer by one tick. Returns the outputs that change (printer and sheet both
   * turn on when the page is out) and whether a page moved.
   */
  advance(seconds: number, input: (id: string, port: string) => Signal | undefined) {
    const outputs: (readonly [string, boolean])[] = [];
    let moved = false;
    for (const { entity, config, state } of this.printers) {
      const on = input(entity.id, 'in') === true;
      if (on && !state.last && state.elapsed < 0) state.elapsed = 0;
      state.last = on;
      if (state.elapsed < 0 || state.printed) continue;
      state.elapsed += seconds;
      moved = true;
      if (state.elapsed + 1e-9 >= config.seconds) {
        state.printed = true;
        outputs.push([entity.id, true], [config.sheet, true]);
      }
    }
    return { outputs, moved };
  }
}
