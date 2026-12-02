import * as T from 'three';
import type { Entity } from '../content/room';
import { followPlan, LIGHT_BUDGET, planLights, type LightPlan, type LightProfile } from '../content/light-budget';
import { gridRoom, roomGrid, type RoomGrid } from './room-mask';
import { lightDirection } from '../runtime/lighting';
import type { World } from '../runtime/world';
import type { LampShadowRule } from '../content/engine-settings';

type Profile = LightProfile;
export { LIGHT_BUDGET };

/** Who got a shadow slot in the current budget. */
export interface ShadowPlan {
  readonly sun: boolean;
  readonly robotLamp: boolean;
  /** Room lights casting a shadow (clue spots included). */
  readonly roomLights: number;
}

/**
 * `intensity` in room data is a human-scale power (1 soft, 5 strong). Three.js lights use
 * physical units (candela) with distance decay; these factors map one onto the other.
 */
const CANDELA_PER_POWER = { point: 9, spot: 16 } as const;
const DECAY = 1.2;

interface RoomLight {
  readonly entity: Entity;
  readonly light: T.PointLight | T.SpotLight;
  readonly intensity: number;
  readonly wantsShadow: boolean;
  /** A spot with a shadow carries a clue (shadow puzzles): always lit, always casting. */
  readonly clue: boolean;
  /** Lights the renderer counts together (kind and shadow): swaps happen inside a group. */
  readonly group: string;
  /** Room of the floor plan it hangs in (index + 1, 0 outside or without a plan). */
  readonly room: number;
  on?: boolean;
}

/**
 * Three.js lights for the room's `light` entities. Lights are created once; switching one on or
 * off only changes its intensity, so no shader is recompiled during play. The profile decides
 * which lights exist at all and which ones cast shadows (only spots may).
 */
export class RoomLights {
  private readonly lights: RoomLight[] = [];
  /** Lights left out by the budget: their fixture still glows, the logic is unaffected. */
  culled = 0;
  private readonly grid?: RoomGrid;
  /** The budget as applied by `setBudget` (document order), and where `follow` last chose. */
  private base?: Pick<LightPlan, 'enabled' | 'casting'>;
  private map = 512;
  private followed?: { room: number; x: number; z: number };

  constructor(private readonly scene: T.Scene, world: World) {
    const plan = world.room.floorPlan;
    if (plan?.rooms.length) this.grid = roomGrid(plan);
    for (const entity of world.room.entities) {
      const mechanism = entity.mechanism;
      if (mechanism?.type !== 'light') continue;
      const color = new T.Color(entity.color);
      let light: T.PointLight | T.SpotLight;
      if (mechanism.kind === 'spot') {
        const spot = new T.SpotLight(color, 0, mechanism.range, mechanism.angle, 0.35, DECAY);
        const [dx, dy, dz] = lightDirection(mechanism);
        spot.target.position.set(entity.position[0] + dx, entity.position[1] + dy, entity.position[2] + dz);
        spot.shadow.bias = -0.0005;
        spot.shadow.normalBias = 0.02;
        spot.shadow.camera.near = 0.05;
        scene.add(spot.target);
        light = spot;
      } else {
        const point = new T.PointLight(color, 0, mechanism.range, DECAY);
        // A point light's shadow is a cube (six views): rendered only when something moved.
        point.shadow.bias = -0.002;
        point.shadow.normalBias = 0.03;
        point.shadow.camera.near = 0.05;
        point.shadow.camera.far = mechanism.range;
        light = point;
      }
      // Ceiling panels and bulbs emit just below their housing.
      const drop = mechanism.style === 'ceiling' || mechanism.style === 'bulb' ? entity.size[1] / 2 + 0.02 : 0;
      light.position.set(entity.position[0], entity.position[1] - drop, entity.position[2]);
      light.visible = false;
      scene.add(light);
      this.lights.push({
        entity, light, intensity: mechanism.intensity * CANDELA_PER_POWER[mechanism.kind],
        wantsShadow: mechanism.shadows, clue: mechanism.kind === 'spot' && mechanism.shadows,
        group: `${mechanism.kind}|${mechanism.shadows}`, room: this.grid ? gridRoom(this.grid, entity.position[0], entity.position[2]) : 0,
      });
    }
  }

  /**
   * Applies a profile budget. Clue spots are always lit and always cast their shadow, whatever
   * the profile. Other lights share the dynamic lights left after the robot head lamp; culled
   * ones keep their glowing fixture. Shadow slots left after the clue spots go to the room lights
   * that ask for one, then the sun (when the room has it), then the robot lamp. Changing the
   * budget recompiles shaders once, on an explicit user action.
   */
  setBudget(profile: Profile, sunOn: boolean, lamp: LampShadowRule = 'budget'): ShadowPlan {
    const budget = LIGHT_BUDGET[profile];
    const plan = planLights(this.lights, profile, sunOn, lamp);
    this.culled = plan.culled;
    this.map = budget.map;
    this.base = plan;
    this.followed = undefined;
    this.lights.forEach((item, index) => {
      item.light.visible = plan.enabled[index]!;
      this.cast(item, plan.casting[index]!);
      item.on = undefined;
    });
    return { sun: plan.sun, robotLamp: plan.robotLamp, roomLights: plan.casting.filter(Boolean).length };
  }

  /** Gives a light its shadow (map sized by the profile) or takes it back (map freed). */
  private cast(item: RoomLight, cast: boolean) {
    item.light.castShadow = cast;
    // A point light renders six faces: half the texels per face keeps its cost near a spot's.
    const size = item.light instanceof T.PointLight ? this.map / 2 : this.map;
    if (cast) item.light.shadow.mapSize.set(size, size);
    item.light.shadow.map?.dispose();
    item.light.shadow.map = null;
  }

  /**
   * The budget follows `position` (the robot, or the editor's camera): after the author's own
   * lights, the plan's lit lamps of its room, then the nearest, take the lit and shadow slots of
   * their group (followPlan). Checked when it
   * changes room or moves half a metre; returns true when lights were swapped (no shader
   * recompiles: the counts per group stay the same).
   */
  follow(position: readonly number[]) {
    if (!this.base || this.lights.length < 2) return false;
    const [x, , z] = position as [number, number, number];
    const room = this.grid ? gridRoom(this.grid, x, z) : 0;
    if (this.followed && this.followed.room === room && Math.hypot(x - this.followed.x, z - this.followed.z) < 0.5) return false;
    this.followed = { room, x, z };
    // The author's lights keep their slots in document order (a puzzle may rely on them); the
    // lights generated by the plan share the rest: lit ones first, those of its room, the nearest.
    const priority = this.lights.map((item, index) => item.entity.structure !== 'light' ? index - 1e9
      : (item.on === false ? 1e5 : 0) + (room && item.room === room ? 0 : 1000) + Math.hypot(item.entity.position[0] - x, item.entity.position[2] - z));
    const next = followPlan(this.lights, this.base, priority);
    let changed = false;
    this.lights.forEach((item, index) => {
      if (item.light.visible !== next.enabled[index]) {
        item.light.visible = next.enabled[index]!;
        changed = true;
      }
      if (item.light.castShadow !== next.casting[index]) {
        this.cast(item, next.casting[index]!);
        changed = true;
      }
    });
    return changed;
  }

  /** Follows the world signals; returns true when a light changed (shadow maps need a refresh). */
  update(world: World, allOn = false) {
    let changed = false;
    for (const item of this.lights) {
      // `allOn`: the editor previews every light lit, whatever its wiring says.
      const on = allOn || world.active(item.entity.id);
      if (on === item.on) continue;
      item.on = on;
      item.light.intensity = on ? item.intensity : 0;
      changed = true;
    }
    // A lamp switched on or off: the slots are shared again at the next `follow`.
    if (changed) this.followed = undefined;
    return changed;
  }

  /**
   * Direction (unit vector) from `position` towards the closest lit room light within its range:
   * the robot's soft shadow stretches away from it in rooms without sun. Undefined in the dark.
   */
  towardsNearestLit(position: readonly number[]) {
    let best: { light: T.Light; distance: number } | undefined;
    for (const { light } of this.lights) {
      if (!light.visible || light.intensity <= 0) continue;
      const distance = Math.hypot(light.position.x - position[0]!, light.position.y - position[1]!, light.position.z - position[2]!);
      const range = (light as T.PointLight).distance || Infinity;
      if (distance <= range && (!best || distance < best.distance)) best = { light, distance };
    }
    if (!best) return undefined;
    const { x, y, z } = best.light.position;
    return new T.Vector3(x - position[0]!, y - position[1]!, z - position[2]!).normalize();
  }

  get count() {
    return this.lights.length;
  }

  dispose() {
    for (const { light } of this.lights) {
      light.shadow?.dispose();
      light.removeFromParent();
      if (light instanceof T.SpotLight) light.target.removeFromParent();
    }
  }
}
