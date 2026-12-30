import * as T from 'three';
import type { Life } from '../../content/character-life';
import type { Entity } from '../../content/room';
import { aimTicks, GUN, type SlimeActor, type SlimeHop } from '../../runtime/slimes';
import { SlimeBatch, type SlimeRenderState } from './batch';
import { projectedSlimeDiameter, SLIME_JUMPS } from './motion';
import { SlimeCannons } from './cannons';
import { driveSlime, slimeJoint, turnSlime, type SlimeShares } from './joints';
import { createSlimePose, updateSlimePose } from './pose';

/** Seconds of its jump for its squash and stretch: a flight longer than on flat ground stays at its end. */
function jumpClock({ kind, phase, ticks }: SlimeHop) {
  const { charge, height } = SLIME_JUMPS[kind];
  const air = 2 * Math.sqrt(2 * height / 9.81);
  return phase === 'charge' ? Math.min(charge, ticks / 30) : phase === 'air' ? charge + Math.min(air - 0.01, ticks / 30) : charge + air + ticks / 30;
}

/** How open its eyes are: it blinks at these instants of a round (s). */
const BLINKS = [0.8, 4.1, 7.7, 8.1], ROUND = 11, BLINK = 0.18;
function lids(seconds: number) {
  const t = seconds % ROUND, at = BLINKS.find(start => t >= start && t < start + BLINK);
  return at === undefined ? 1 : Math.abs((t - at) / BLINK * 2 - 1);
}

/** All that shows of one, to tell whether its picture changed. */
const pictureOf = (state: SlimeRenderState) => [state.x, state.y, state.z, state.yaw, state.lean, state.pitch, state.phase, state.turned, state.gazeX, state.gazeY, state.blink, state.color, state.radius, state.visible, state.lod, state.sx, state.sy].join();

/** The slimes of a room drawn together (docs/147): two draw calls for all those of one level of detail. */
export class SlimeLot {
  private readonly batch = new SlimeBatch(32);
  private readonly poses = new Map<string, SlimeRenderState>();
  /** Where the eyes of one with a pace of its own are, and since when. */
  private readonly looks = new Map<string, { at: number; side: number }>();
  private readonly drawn: SlimeRenderState[] = [];
  private readonly eye = new T.Vector3();
  /** Drawn only once a slime of the room has them (SLIME-4). */
  private cannons: SlimeCannons | undefined;

  constructor(scene: T.Scene) {
    scene.add(this.batch.root);
  }

  /** Before the slimes of a picture are posed. */
  begin() {
    this.drawn.length = 0;
    this.cannons?.begin();
  }

  /** Where one is and what it does; returns whether its picture changed. */
  pose(entity: Entity, object: T.Object3D, actor: SlimeActor | undefined, player: readonly [number, number, number], camera: T.PerspectiveCamera, height: number, editing: boolean, shares?: SlimeShares, limits?: Entity['limits'], life?: Life, seconds = 0, goal: readonly number[] = player) {
    let state = this.poses.get(entity.id);
    if (!state) this.poses.set(entity.id, state = createSlimePose(entity.id));
    const { x, y, z } = object.position;
    // An animation makes it grow or shrink (docs/238), on the ground all the same.
    const radius = entity.size[0] / 2 * object.scale.y;
    const front = ((entity.yaw ?? 0) * 90 + (entity.angle ?? 0)) * Math.PI / 180, yaw = actor?.yaw ?? front;
    // Its eyes lead its body: they turn first towards R-01 while it is awake.
    const awake = actor !== undefined && actor.steering.mode !== 'sleep';
    // On patrol or on its way home (SLIME-2): eyes open, straight ahead.
    const walks = actor !== undefined && actor.order !== 'asleep' && actor.way.speed > 0;
    const side = Math.atan2(goal[0]! - x, goal[2]! - z) - yaw, reach = (life?.reach ?? 45) / 150;
    let gaze = awake || (life?.watch !== undefined && walks) ? Math.max(-reach, Math.min(reach, Math.atan2(Math.sin(side), Math.cos(side)) * 0.4)) : 0;
    if (life?.turn !== undefined) {
      const look = this.looks.get(entity.id) ?? { at: seconds, side: gaze };
      look.side += (gaze - look.side) * (1 - Math.exp(-Math.max(0, seconds - look.at) * 5 * life.turn));
      look.at = seconds;
      this.looks.set(entity.id, look);
      gaze = Math.abs(gaze - look.side) < 0.002 ? gaze : look.side;
    }
    const before = pictureOf(state);
    const diameter = projectedSlimeDiameter(radius, -this.eye.copy(object.position).applyMatrix4(camera.matrixWorldInverse).z, height, camera.fov * Math.PI / 180);
    updateSlimePose(state, {
      x, y: y + radius * 1.038 - entity.size[0] / 2, z, yaw, visible: object.visible,
      diameter,
      travel: actor?.travel ?? 0,
      ...(actor?.hop ? { jump: actor.hop.kind, jumpElapsed: jumpClock(actor.hop) } : {}),
      gazeX: gaze,
      blink: (awake || walks || editing ? 1 : 0.35) * (life?.blink && !editing ? lids(seconds + radius * 7) : 1),
    }, radius);
    if (life?.breath && !editing && !actor?.hop) {
      // Slower asleep. It stays on the ground: it swells upwards.
      const air = Math.sin(seconds * 2 * Math.PI / (awake || walks ? 2.4 : 4)) * 0.03 * life.breath;
      state.sy += air;
      state.sx -= air / 2;
      state.y += radius * 1.038 * air;
    }
    state.pitch = state.turned = 0;
    if (shares?.size) driveSlime(state, shares, limits, radius, diameter >= 36);
    turnSlime(state, object, front, radius);
    state.color = entity.color;
    state.radius = radius;
    if (actor) actor.travel = 0;
    this.drawn.push(state);
    let armed = false;
    if (entity.slime?.laser) {
      this.cannons ??= new SlimeCannons(this.batch.root);
      const gun = actor?.gun, out = shares && slimeJoint(shares, limits, 'canons');
      // In the editor its sides stay open: the author sees what the slime carries.
      armed = this.cannons.pose(state, out !== undefined ? out / 100 : (editing ? 1 : (gun?.open ?? 0) / GUN.open), actor && gun ? gun.charge / aimTicks(actor) : 0);
    }
    return armed || before !== pictureOf(state);
  }

  end(outline: boolean) {
    this.batch.setOutline(outline);
    this.batch.update(this.drawn);
    this.cannons?.end();
  }

  dispose() {
    this.cannons?.dispose();
    this.batch.dispose();
  }
}
