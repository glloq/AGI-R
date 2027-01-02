import { floorPlanSchema, type FloorPlan } from './room';

/** False in what is published. The browser tests read plans outside Vite, where `env` does not exist. */
const CHECKED = Boolean(import.meta.env && import.meta.env.DEV);
const read = new WeakMap<object, { readonly plan: FloorPlan; readonly text?: string }>();

/**
 * A plan read through its schema once (RESSOURCES-1). The tools of Construire ask for the plan of the
 * document several times by pointer move, and a document is never changed in place: each edit makes another
 * one. What is given is shared: read, never written. The tests and the dev server check both: what is
 * given is frozen, and a plan changed since it was read is refused.
 */
export function parsedPlan(input: unknown): FloorPlan {
  if (!input || typeof input !== 'object') return floorPlanSchema.parse(input);
  const text = CHECKED ? JSON.stringify(input) : undefined;
  const known = read.get(input);
  if (known) {
    if (CHECKED && known.text !== text) throw new Error('Plan modifié sur place : en créer un autre (src/content/parsed-plan.ts).');
    return known.plan;
  }
  const plan = floorPlanSchema.parse(input);
  if (CHECKED) freeze(plan);
  read.set(input, { plan, ...(text !== undefined ? { text } : {}) });
  // Read again, it is itself.
  if (!read.has(plan)) read.set(plan, { plan, ...(text !== undefined ? { text: JSON.stringify(plan) } : {}) });
  return plan;
}

function freeze(value: unknown) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
  Object.freeze(value);
  Object.values(value).forEach(freeze);
}
