import type { Entity } from './room';
import type { LampShadowRule } from './engine-settings';
import { fullLook, GRAPHICS_PROFILES, type GraphicsProfile } from '../core/graphics-profiles';

export type LightProfile = GraphicsProfile;

/**
 * Budgets of docs/03-performance.md: dynamic lights and shadow-casting lights per profile. The
 * robot head lamp is one dynamic light. Shadow slots go, in order, to the clue spots (always),
 * the room lights that ask for a shadow, the overhead sun, then the robot lamp (ADR 0016).
 */
export const LIGHT_BUDGET: Readonly<Record<LightProfile, { readonly dynamic: number; readonly shadows: number; readonly map: number }>> = GRAPHICS_PROFILES;

/**
 * Lamps the fixed path lights at once, in every profile: the size of its uniform arrays, so
 * that switching or swapping one never compiles a shader.
 */
export const FIXED_LIGHTS = 16;

export interface PlannedLight {
  /** A spot with a shadow: the room's shadow clue, always lit and casting. */
  readonly clue: boolean;
  /** The light asks for a shadow (granted by the budget unless it is the clue spot). */
  readonly wantsShadow: boolean;
  /** A point lamp (a room's lamp): without a shadow, it is lit at the vertices in every profile (LUMIERE-3). */
  readonly point?: boolean;
}

/** What a profile gives each light (same order as the input) and who else gets a shadow. */
export interface LightPlan {
  readonly enabled: readonly boolean[];
  readonly casting: readonly boolean[];
  /**
   * Lights lit by the fixed path (docs/engine/22): diffuse light without highlight nor shadow,
   * outside the dynamic budget. Never a light that is `enabled`.
   */
  readonly fixed: readonly boolean[];
  /** Lights left out by the budget: their fixture still glows, the logic is unaffected. */
  readonly culled: number;
  readonly sun: boolean;
  readonly robotLamp: boolean;
}

/**
 * Shares the profile's dynamic lights and shadow slots between the room lights, the sun and the
 * robot lamp. `lamp` is the level's rule for the head lamp's shadow (content/engine-settings.ts):
 * `always` gives it a slot on top of the budget (dark rooms, ADR 0045 § 2), `never` none.
 *
 * `fixedPath` (docs/engine/22): the lamps without a dynamic slot are lit at the vertices, up to
 * `FIXED_LIGHTS`, and in Éco and Normal a lamp without a shadow takes no dynamic slot. Without
 * it (the editor's view, whose objects are not merged nor cut into a grid), every lamp competes
 * for the dynamic budget and the others keep their fixture only.
 */
export function planLights(lights: readonly PlannedLight[], profile: LightProfile, sunOn: boolean, lamp: LampShadowRule = 'budget', fixedPath = true): LightPlan {
  const budget = LIGHT_BUDGET[profile];
  const clues = lights.filter(item => item.clue).length;
  let dynamic = budget.dynamic - 1 - clues;
  let slots = budget.shadows - clues;
  let culled = 0;
  let fixedLeft = fixedPath ? FIXED_LIGHTS : 0;
  const enabled: boolean[] = [];
  const casting: boolean[] = [];
  const fixed: boolean[] = [];
  for (const item of lights) {
    if (item.clue) {
      enabled.push(true);
      casting.push(true);
      fixed.push(false);
      continue;
    }
    // A lamp without a shadow never moves a shadow: Éco lights it by the fixed path (ADR 0045 § 4).
    // Normal and Qualité keep its highlights, within their dynamic budget (docs/61 § GR-2).
    // A room's point lamp is soft (light-shape.ts `lampFalloff`): it shows the same at the vertices,
    // and all the lamps of a room are drawn alike.
    const on = dynamic > 0 && (item.wantsShadow || !fixedPath || (fullLook(profile) && !item.point));
    if (on) dynamic--;
    // Any lamp without a dynamic slot is lit by the fixed path rather than left out.
    const still = !on && fixedLeft > 0;
    if (still) fixedLeft--;
    if (!on && !still) culled++;
    const cast = on && item.wantsShadow && slots > 0;
    if (cast) slots--;
    enabled.push(on);
    casting.push(cast);
    fixed.push(still);
  }
  // Eco keeps the shadows the room's author asked for (clue spot, lights with `shadows`), not the
  // default ones nobody asked for: the sun's and the robot lamp's. A room without authored shadows
  // then renders no shadow map at all and its shaders carry no shadow code (docs/32 § 9, N1).
  const decorative = profile !== 'eco';
  const sun = decorative && sunOn && slots > 0;
  if (sun) slots--;
  return { enabled, casting, fixed, culled, sun, robotLamp: lamp === 'always' || (lamp === 'budget' && decorative && slots > 0) };
}

/**
 * The budget's lights follow the robot (or the editor's camera): within each group of lights the
 * renderer counts apart (point or spot, with or without a shadow), the same number stay lit and
 * cast as in `base`, given to the lights of lowest `priority` (its room first, then the nearest).
 * Counts per group never change, so swapping lights recompiles no shader; clue spots keep theirs.
 */
export function followPlan(lights: readonly (PlannedLight & { readonly group: string })[], base: Pick<LightPlan, 'enabled' | 'casting' | 'fixed'>, priority: readonly number[]) {
  const enabled = [...base.enabled];
  const casting = [...base.casting];
  const groups = new Map<string, number[]>();
  lights.forEach((item, index) => {
    if (item.clue) return;
    const members = groups.get(item.group) ?? [];
    members.push(index);
    groups.set(item.group, members);
  });
  for (const members of groups.values()) {
    const lit = members.filter(index => base.enabled[index]).length;
    const cast = members.filter(index => base.casting[index]).length;
    const order = [...members].sort((a, b) => priority[a]! - priority[b]! || a - b);
    order.forEach((index, rank) => {
      enabled[index] = rank < lit;
      casting[index] = rank < cast;
    });
  }
  // The fixed path has one array for every kind of lamp: its places go to the lamps of lowest
  // priority among those left without a dynamic slot, whatever their group.
  let places = base.fixed.filter(Boolean).length;
  const fixed = lights.map(() => false);
  lights.map((_, index) => index).filter(index => !lights[index]!.clue && !enabled[index])
    .sort((a, b) => priority[a]! - priority[b]! || a - b)
    .forEach(index => { fixed[index] = places-- > 0; });
  return { enabled, casting, fixed };
}

/** The lights of a room as the planner sees them, in document order (a capsule's soft light too, ADR 0148). */
export function plannedLights(entities: readonly Entity[]) {
  return entities.flatMap(entity => {
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'capsule') return mechanism.light ? [{ entity, clue: false, wantsShadow: false, point: true }] : [];
    return mechanism?.type === 'light' ? [{ entity, clue: mechanism.kind === 'spot' && mechanism.shadows, wantsShadow: mechanism.shadows, point: mechanism.kind === 'point' }] : [];
  });
}
