import * as T from 'three';
import type { Entity } from '../content/room';
import { LIGHT_BUDGET, planLights, type LightProfile } from '../content/light-budget';
import { lightDirection } from '../runtime/lighting';
import type { World } from '../runtime/world';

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

  constructor(private readonly scene: T.Scene, world: World) {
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
  setBudget(profile: Profile, sunOn: boolean): ShadowPlan {
    const budget = LIGHT_BUDGET[profile];
    const plan = planLights(this.lights, profile, sunOn);
    this.culled = plan.culled;
    this.lights.forEach((item, index) => {
      const cast = plan.casting[index]!;
      item.light.visible = plan.enabled[index]!;
      item.light.castShadow = cast;
      if (cast) {
        // A point light renders six faces: half the texels per face keeps its cost near a spot's.
        const size = item.light instanceof T.PointLight ? budget.map / 2 : budget.map;
        item.light.shadow.mapSize.set(size, size);
        item.light.shadow.map?.dispose();
        item.light.shadow.map = null;
      }
      item.on = undefined;
    });
    return { sun: plan.sun, robotLamp: plan.robotLamp, roomLights: plan.casting.filter(Boolean).length };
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
