import { JACK_ANGLE_STEP, JACK_LOW, JACK_MOTIONS, JACK_PACES, steepestLean, type JackMotion, type Jacks as Settings } from '../content/jacks';
import type { Entity } from '../content/room';
import type { RobotModeId } from '../content/robot-modes';
import { decks, GRAVITY, type Deck } from './terrain';

/** Height of the deck's top over its place at rest, its lean (rise per metre along x and z), its slide (m) and its turn (rad). */
export interface JackPose extends Deck {
  sx: number;
  sz: number;
  yaw: number;
}
const AXES = ['y', 'gx', 'gz', 'sx', 'sz', 'yaw'] as const;
/** How fast the jacks catch up with what is asked (1/s), and the most they do a second, axis by axis. */
const FOLLOW = 14;
const FASTEST = { y: 0.45, gx: 2, gz: 2, sx: 0.3, sz: 0.3, yaw: 0.6 } as const;
/** R-01 stands on it this long before it starts, and has left it this long before it lies down again (s). */
const START = 1.2;
const LEAVE = 2.5;

interface Item {
  readonly body: Entity;
  readonly jacks: Settings;
  /** Height of the floor under it, and of its deck at work. */
  readonly base: number;
  readonly top: number;
  readonly pose: JackPose;
  readonly before: JackPose;
  phase: number;
  clock: number;
  up: boolean;
}
export interface JackHost {
  signal(id: string): unknown;
  /** The robot's setting: R-01 holds whatever the deck does (`settings.deckBalance`). */
  readonly steady: boolean;
  /** Where R-01 is and the normal of its ground: read as they change. */
  readonly player: readonly number[];
  readonly normal: readonly number[];
  /** The deck it stands on, its form and its heading. */
  robot(): { readonly deck: string | undefined; readonly mode: RobotModeId; readonly heading: number };
  carry(x: number, z: number, yaw: number): void;
  /** Its ground looked up again, the deck having moved. */
  ground(): void;
  throwUp(speed: number): void;
  /** Out of balance: the tank spins to `side`, the humanoid stumbles. */
  stumble(side: -1 | 1): void;
}
export interface JacksState {
  decks: Record<string, { pose: number[]; before: number[]; phase: number; clock: number; up: boolean }>;
  unsteady: number;
  lift: number;
}

/**
 * The lean (rad) past which each form of R-01 loses its balance, how much the speed of the lean counts
 * (s), and how long it holds on (s). The folded tank, low and wide, never tips.
 */
const BALANCE = { compact: 9, tall: 0.4, humanoid: 0.28, speed: 0.12, wait: 0.12 } as const;
/** A deck that rose this fast (m/s) and loses this much more than gravity gives in a tick throws R-01 up. */
const THROWN = { speed: 0.3, drop: 0.15 } as const;

/** A number between −1 and 1, always the same for `n`: the jolts are the same at each play. */
const dice = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return 2 * (x - Math.floor(x)) - 1; };

/** Where a motion takes the deck at `phase` (turns): lean from −1 to 1, then heave, slide and turn. */
function program(motion: JackMotion, phase: number, toward: number): readonly [gx: number, gz: number, heave: number, sx: number, sz: number, yaw: number] {
  const a = phase * 2 * Math.PI, { sin, cos } = Math;
  switch (motion) {
    case 'still': return [-sin(toward), cos(toward), 0, 0, 0, 0];
    case 'roll': return [sin(a), 0, 0, 0, 0, 0];
    case 'pitch': return [0, sin(a), 0, 0, 0, 0];
    case 'swirl': return [cos(a), sin(a), 0, 0, 0, 0];
    case 'jolts': {
      const n = Math.floor(phase * 2), side = dice(n) * Math.PI;
      return [cos(side), sin(side), dice(n + 0.5) * 0.06, 0, 0, 0];
    }
    default: {
      const free = motion === 'all' ? 1 : 0;
      return [0.6 * sin(a) + 0.4 * sin(1.7 * a + 1), 0.6 * sin(0.8 * a + 2) + 0.4 * sin(2.1 * a), 0.04 * sin(1.3 * a),
        free * 0.06 * sin(0.9 * a), free * 0.06 * sin(0.6 * a + 1), free * 0.14 * sin(0.7 * a)];
    }
  }
}

/** The platforms on jacks of a level (lot VERINS-1, docs/195): their decks lean under R-01, tick by tick. */
export class JackDecks {
  private readonly items = new Map<string, Item>();
  /** Seconds R-01 has been leaning past what its form holds, and how fast the deck under it rose at the last tick (m/s). */
  private unsteady = 0;
  private lift = 0;

  constructor(bodies: readonly Entity[], private readonly host: JackHost) {
    for (const body of bodies) {
      if (!body.jacks) continue;
      const top = body.position[1] + body.size[1] / 2, base = top - body.size[1];
      const y = body.jacks.mode === 'always' ? top : Math.min(top, base + JACK_LOW);
      const pose = { y, gx: 0, gz: 0, sx: 0, sz: 0, yaw: 0 };
      this.items.set(body.id, { body, jacks: body.jacks, base, top, pose, before: { ...pose }, phase: 0, clock: 0, up: body.jacks.mode === 'always' });
      // The ground tests read the pose itself: nothing to copy at each tick.
      decks.set(body, pose);
    }
  }

  pose(id: string): Readonly<JackPose> | undefined {
    return this.items.get(id)?.pose;
  }

  /** What the last tick changed under a point: how high the deck went (m), and how much its lean turned (rad). */
  private change(id: string, x: number, z: number) {
    const { body, pose, before } = this.items.get(id)!;
    const dx = x - body.position[0], dz = z - body.position[2];
    return {
      rise: pose.y - before.y + (pose.gx - before.gx) * dx + (pose.gz - before.gz) * dz,
      turn: Math.hypot(Math.atan(pose.gx) - Math.atan(before.gx), Math.atan(pose.gz) - Math.atan(before.gz)),
      sx: pose.sx - before.sx, sz: pose.sz - before.sz, yaw: pose.yaw - before.yaw,
    };
  }

  /** One tick: the decks move, then R-01 with the one it stands on. True when something moved. */
  step(seconds: number) {
    const { deck } = this.host.robot();
    const moved = this.move(seconds, deck);
    if (deck !== undefined && this.items.has(deck)) this.ride(deck, seconds);
    else this.unsteady = this.lift = 0;
    return moved;
  }

  /**
   * R-01 on a deck that moves: taken along by its slide and its turn, thrown up when the deck drops
   * away faster than it can fall, and out of balance when the lean and its speed pass what its form
   * holds (`BALANCE`): it stumbles or spins, and slides down.
   */
  private ride(id: string, seconds: number) {
    const { host } = this, { body } = this.items.get(id)!;
    const x = host.player[0]!, z = host.player[2]!;
    const { rise, turn, sx, sz, yaw } = this.change(id, x, z);
    if (sx || sz || yaw) host.carry(x + sx + (z - body.position[2]) * yaw, z + sz - (x - body.position[0]) * yaw, yaw);
    const before = this.lift;
    this.lift = rise / seconds;
    if (!host.steady && before > THROWN.speed && before - this.lift > GRAVITY * seconds + THROWN.drop) {
      this.lift = 0;
      return host.throwUp(before);
    }
    host.ground();
    if (host.steady) return;
    const { mode, heading } = host.robot(), [nx, ny, nz] = host.normal as [number, number, number];
    const off = Math.acos(Math.min(1, ny)) + BALANCE.speed * turn / seconds > BALANCE[mode];
    this.unsteady = off ? this.unsteady + seconds : Math.max(0, this.unsteady - seconds);
    if (this.unsteady < BALANCE.wait) return;
    this.unsteady = 0;
    // It spins to the side that goes down.
    host.stumble(nx * Math.cos(heading) - nz * Math.sin(heading) > 0 ? -1 : 1);
  }

  private move(seconds: number, ridden: string | undefined) {
    let moved = false;
    for (const item of this.items.values()) {
      this.command(item, seconds, item.body.id === ridden);
      const { jacks, body, pose, before } = item;
      const dials = jacks.dials;
      const dial = (id: string | undefined) => { const value = id === undefined ? undefined : this.host.signal(id); return typeof value === 'number' && value >= 1 ? value : undefined; };
      const chosen = dial(dials?.motion), angle = dial(dials?.angle), pace = dial(dials?.pace);
      let motion = chosen === undefined ? jacks.motion : JACK_MOTIONS[Math.min(JACK_MOTIONS.length, Math.round(chosen)) - 1]!;
      // Three jacks hold a deck by its height and its lean alone.
      if (motion === 'all' && jacks.count === 3) motion = 'waves';
      const period = pace === undefined ? jacks.period : JACK_PACES[Math.min(JACK_PACES.length, Math.round(pace)) - 1]!;
      let goal: readonly number[] = [Math.min(item.top, item.base + JACK_LOW), 0, 0, 0, 0, 0];
      if (item.up) {
        // It rises flat first, then leans.
        const raised = item.top - pose.y < 0.12;
        if (raised) item.phase += seconds / period;
        const [gx, gz, heave, sx, sz, yaw] = program(motion, item.phase, ((jacks.toward ?? 0) - 90 * (body.yaw ?? 0)) * Math.PI / 180);
        const steep = Math.tan((angle === undefined ? jacks.angle : Math.min(35, angle * JACK_ANGLE_STEP)) * Math.PI / 180) * (raised ? 1 : 0);
        const share = Math.min(steep, steepestLean(body.size[0], body.size[2], item.top + Math.min(0, heave) - item.base, gx, gz) / Math.max(1, Math.hypot(gx, gz)));
        goal = [item.top + (raised ? heave : 0), gx * share, gz * share, sx, sz, yaw];
      } else item.phase = 0;
      AXES.forEach((axis, index) => {
        before[axis] = pose[axis];
        const gap = goal[index]! - pose[axis];
        if (Math.abs(gap) < 1e-5) pose[axis] = goal[index]!;
        else {
          const most = FASTEST[axis] * seconds;
          pose[axis] += Math.max(-most, Math.min(most, gap * Math.min(1, FOLLOW * seconds)));
        }
        if (pose[axis] !== before[axis]) moved = true;
      });
    }
    return moved;
  }

  private command(item: Item, seconds: number, rides: boolean) {
    const { mode, on } = item.jacks;
    if (mode === 'always') item.up = true;
    else if (mode === 'signal') item.up = on !== undefined && this.host.signal(on) === true;
    else {
      item.clock = rides === item.up ? 0 : item.clock + seconds;
      if (item.clock >= (item.up ? LEAVE : START)) {
        item.up = rides;
        item.clock = 0;
      }
    }
  }

  snapshot(): JacksState {
    return {
      decks: Object.fromEntries([...this.items].map(([id, { pose, before, phase, clock, up }]) =>
        [id, { pose: AXES.map(axis => pose[axis]), before: AXES.map(axis => before[axis]), phase, clock, up }])),
      unsteady: this.unsteady, lift: this.lift,
    };
  }

  restore(state: JacksState) {
    this.unsteady = state.unsteady;
    this.lift = state.lift;
    for (const [id, { pose, before, phase, clock, up }] of Object.entries(state.decks)) {
      const item = this.items.get(id);
      if (!item) return false;
      AXES.forEach((axis, index) => { item.pose[axis] = pose[index]!; item.before[axis] = before[index]!; });
      Object.assign(item, { phase, clock, up });
    }
    return true;
  }
}
