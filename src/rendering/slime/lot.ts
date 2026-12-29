import * as T from 'three';
import type { Entity } from '../../content/room';
import { GUN, type SlimeActor, type SlimeHop } from '../../runtime/slimes';
import { SlimeBatch, type SlimeRenderState } from './batch';
import { projectedSlimeDiameter, SLIME_JUMPS } from './motion';
import { SlimeCannons } from './cannons';
import { createSlimePose, updateSlimePose } from './pose';

/** Seconds of its jump for its squash and stretch: a flight longer than on flat ground stays at its end. */
function jumpClock({ kind, phase, ticks }: SlimeHop) {
  const { charge, height } = SLIME_JUMPS[kind];
  const air = 2 * Math.sqrt(2 * height / 9.81);
  return phase === 'charge' ? Math.min(charge, ticks / 30) : phase === 'air' ? charge + Math.min(air - 0.01, ticks / 30) : charge + air + ticks / 30;
}

/** The slimes of a room drawn together (docs/147): two draw calls for all those of one level of detail. */
export class SlimeLot {
  private readonly batch = new SlimeBatch(32);
  private readonly poses = new Map<string, SlimeRenderState>();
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
  pose(entity: Entity, object: T.Object3D, actor: SlimeActor | undefined, player: readonly [number, number, number], camera: T.PerspectiveCamera, height: number, editing: boolean) {
    let state = this.poses.get(entity.id);
    if (!state) this.poses.set(entity.id, state = createSlimePose(entity.id));
    const { x, y, z } = object.position;
    // An animation makes it grow or shrink (docs/238), on the ground all the same.
    const radius = entity.size[0] / 2 * object.scale.y;
    const yaw = actor?.yaw ?? ((entity.yaw ?? 0) * 90 + (entity.angle ?? 0)) * Math.PI / 180;
    // Its eyes lead its body: they turn first towards R-01 while it is awake.
    const awake = actor !== undefined && actor.steering.mode !== 'sleep';
    // On patrol or on its way home (SLIME-2): eyes open, straight ahead.
    const walks = actor !== undefined && actor.order !== 'asleep' && actor.way.speed > 0;
    const side = Math.atan2(player[0] - x, player[2] - z) - yaw;
    const before = [state.x, state.y, state.z, state.yaw, state.phase, state.gazeX, state.blink, state.color, state.radius, state.visible, state.lod, state.sy].join();
    updateSlimePose(state, {
      x, y: y + radius * 1.038 - entity.size[0] / 2, z, yaw, visible: object.visible,
      diameter: projectedSlimeDiameter(radius, -this.eye.copy(object.position).applyMatrix4(camera.matrixWorldInverse).z, height, camera.fov * Math.PI / 180),
      travel: actor?.travel ?? 0,
      ...(actor?.hop ? { jump: actor.hop.kind, jumpElapsed: jumpClock(actor.hop) } : {}),
      gazeX: awake ? Math.max(-0.3, Math.min(0.3, Math.atan2(Math.sin(side), Math.cos(side)) * 0.4)) : 0,
      blink: awake || walks || editing ? 1 : 0.35,
    }, radius);
    state.color = entity.color;
    state.radius = radius;
    if (actor) actor.travel = 0;
    this.drawn.push(state);
    let armed = false;
    if (entity.slime?.laser) {
      this.cannons ??= new SlimeCannons(this.batch.root);
      const gun = actor?.gun;
      // In the editor its sides stay open: the author sees what the slime carries.
      armed = this.cannons.pose(state, editing ? 1 : (gun?.open ?? 0) / GUN.open, (gun?.charge ?? 0) / GUN.charge);
    }
    return armed || before !== [state.x, state.y, state.z, state.yaw, state.phase, state.gazeX, state.blink, state.color, state.radius, state.visible, state.lod, state.sy].join();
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
