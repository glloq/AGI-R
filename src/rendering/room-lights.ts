import * as T from 'three';
import type { Entity } from '../content/room';
import { lightDirection } from '../runtime/lighting';
import type { World } from '../runtime/world';

type Profile = 'eco' | 'normal' | 'fluid';

/**
 * Budgets of docs/03-performance.md: dynamic lights and shadow-casting lights per profile. The
 * robot head lamp is one dynamic light; the overhead sun, when enabled, uses one shadow slot.
 */
export const LIGHT_BUDGET: Record<Profile, { dynamic: number; shadows: number; map: number }> = {
  eco: { dynamic: 1, shadows: 1, map: 512 },
  normal: { dynamic: 3, shadows: 1, map: 1024 },
  fluid: { dynamic: 6, shadows: 2, map: 1024 },
};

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

  constructor(private readonly scene: T.Scene, world: World, private readonly sunCastsShadow: boolean) {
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
        light = new T.PointLight(color, 0, mechanism.range, DECAY);
      }
      // Ceiling panels and bulbs emit just below their housing.
      const drop = mechanism.style === 'ceiling' || mechanism.style === 'bulb' ? entity.size[1] / 2 + 0.02 : 0;
      light.position.set(entity.position[0], entity.position[1] - drop, entity.position[2]);
      light.visible = false;
      scene.add(light);
      this.lights.push({ entity, light, intensity: mechanism.intensity * CANDELA_PER_POWER[mechanism.kind], wantsShadow: mechanism.kind === 'spot' && mechanism.shadows });
    }
  }

  /**
   * Applies a profile budget. The shadow spot (at most one per room) carries a clue: it is always
   * lit and always casts its shadow, whatever the profile. Decorative lights share what is left
   * after the robot head lamp; culled ones keep their glowing fixture. Changing the budget
   * recompiles shaders once, on an explicit user action. Returns whether the sun may cast shadows.
   */
  setBudget(profile: Profile) {
    const budget = LIGHT_BUDGET[profile];
    const functional = this.lights.filter(item => item.wantsShadow);
    let dynamic = budget.dynamic - 1 - functional.length;
    this.culled = 0;
    for (const item of this.lights) {
      const enabled = item.wantsShadow || dynamic > 0;
      if (!item.wantsShadow) {
        if (enabled) dynamic--;
        else this.culled++;
      }
      item.light.visible = enabled;
      item.light.castShadow = item.wantsShadow;
      if (item.wantsShadow) {
        item.light.shadow.mapSize.set(budget.map, budget.map);
        item.light.shadow.map?.dispose();
        item.light.shadow.map = null;
      }
      item.on = undefined;
    }
    return this.sunCastsShadow && budget.shadows > functional.length;
  }

  /** Follows the world signals; returns true when a light changed (shadow maps need a refresh). */
  update(world: World) {
    let changed = false;
    for (const item of this.lights) {
      const on = world.active(item.entity.id);
      if (on === item.on) continue;
      item.on = on;
      item.light.intensity = on ? item.intensity : 0;
      changed = true;
    }
    return changed;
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
