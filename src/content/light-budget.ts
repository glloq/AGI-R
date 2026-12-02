import type { Entity } from './room';
import type { LampShadowRule } from './engine-settings';

export type LightProfile = 'eco' | 'normal' | 'fluid';

/**
 * Budgets of docs/03-performance.md: dynamic lights and shadow-casting lights per profile. The
 * robot head lamp is one dynamic light. Shadow slots go, in order, to the clue spots (always),
 * the room lights that ask for a shadow, the overhead sun, then the robot lamp (ADR 0016).
 */
export const LIGHT_BUDGET: Record<LightProfile, { dynamic: number; shadows: number; map: number }> = {
  // Eco keeps one room light beside the head lamp: a room lit by a single lamp stays playable.
  eco: { dynamic: 2, shadows: 1, map: 512 },
  normal: { dynamic: 3, shadows: 2, map: 1024 },
  fluid: { dynamic: 6, shadows: 3, map: 1024 },
};

export interface PlannedLight {
  /** A spot with a shadow: the room's shadow clue, always lit and casting. */
  readonly clue: boolean;
  /** The light asks for a shadow (granted by the budget unless it is the clue spot). */
  readonly wantsShadow: boolean;
}

/** What a profile gives each light (same order as the input) and who else gets a shadow. */
export interface LightPlan {
  readonly enabled: readonly boolean[];
  readonly casting: readonly boolean[];
  /** Lights left out by the budget: their fixture still glows, the logic is unaffected. */
  readonly culled: number;
  readonly sun: boolean;
  readonly robotLamp: boolean;
}

/**
 * Shares the profile's dynamic lights and shadow slots between the room lights, the sun and the
 * robot lamp. `lamp` is the level's rule for the head lamp's shadow (content/engine-settings.ts):
 * `always` gives it a slot on top of the budget (dark rooms, ADR 0045 § 2), `never` none.
 */
export function planLights(lights: readonly PlannedLight[], profile: LightProfile, sunOn: boolean, lamp: LampShadowRule = 'budget'): LightPlan {
  const budget = LIGHT_BUDGET[profile];
  const clues = lights.filter(item => item.clue).length;
  let dynamic = budget.dynamic - 1 - clues;
  let slots = budget.shadows - clues;
  let culled = 0;
  const enabled: boolean[] = [];
  const casting: boolean[] = [];
  for (const item of lights) {
    if (item.clue) {
      enabled.push(true);
      casting.push(true);
      continue;
    }
    const on = dynamic > 0;
    if (on) dynamic--;
    else culled++;
    const cast = on && item.wantsShadow && slots > 0;
    if (cast) slots--;
    enabled.push(on);
    casting.push(cast);
  }
  // Eco keeps the shadows the room's author asked for (clue spot, lights with `shadows`), not the
  // default ones nobody asked for: the sun's and the robot lamp's. A room without authored shadows
  // then renders no shadow map at all and its shaders carry no shadow code (docs/32 § 9, N1).
  const decorative = profile !== 'eco';
  const sun = decorative && sunOn && slots > 0;
  if (sun) slots--;
  return { enabled, casting, culled, sun, robotLamp: lamp === 'always' || (lamp === 'budget' && decorative && slots > 0) };
}

/**
 * The budget's lights follow the robot (or the editor's camera): within each group of lights the
 * renderer counts apart (point or spot, with or without a shadow), the same number stay lit and
 * cast as in `base`, given to the lights of lowest `priority` (its room first, then the nearest).
 * Counts per group never change, so swapping lights recompiles no shader; clue spots keep theirs.
 */
export function followPlan(lights: readonly (PlannedLight & { readonly group: string })[], base: Pick<LightPlan, 'enabled' | 'casting'>, priority: readonly number[]) {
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
  return { enabled, casting };
}

/** The lights of a room as the planner sees them, in document order. */
export function plannedLights(entities: readonly Entity[]) {
  return entities.flatMap(entity => {
    const mechanism = entity.mechanism;
    return mechanism?.type === 'light' ? [{ entity, clue: mechanism.kind === 'spot' && mechanism.shadows, wantsShadow: mechanism.shadows }] : [];
  });
}
