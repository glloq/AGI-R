/**
 * Ink classes of the merged static decor (lot RENDU-1, docs/status/2026-12-16-RENDU-1.md).
 *
 * The outline (rendering/outline.ts) draws one line around each assembly and none inside it: the
 * pixels of an assembly carry its number in the stencil buffer, and its hull is drawn only where
 * the number differs. The stencil number is a state of a draw call: props merged into one batch
 * share one number. Giving each decor assembly its own batches would cost two draw calls or more
 * per prop (body and hull, and the body again in each shadow map).
 *
 * Instead, the decor is split into a few classes, each merged with one number: two assemblies
 * near each other (whose pictures overlap from most points of view) are put in different classes,
 * so the line between them stays; two far apart may share one, and lose the line between them
 * only where one is seen right in front of the other across the room.
 */

/** A box in world space (metres). */
export interface InkBox {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

/** Assemblies closer than this (gap between their boxes, metres) never share a class. */
export const INK_NEAR = 1.2;
/**
 * Most classes of the decor: each costs its batches and one hull. One today: Complexe's hall stands
 * at 100 % of its « PC modeste » draw budget, two classes put it at 103 % (question 861 to greg).
 * With one, the fixed decor of a level is one ensemble in play: no line between two fixed props
 * seen one before the other (the Lab, which draws each prop alone, keeps it).
 */
export const INK_CLASSES = 1;

/**
 * Assembly of a class of the decor of one room. Never the same number in two rooms: a wall writes none, so a prop drawn
 * before the wall that hides it leaves its own there, and a prop of the same number in front of that wall lost its line.
 */
export const decorInk = (zone: number, index: number) => `decor:${zone}:${index}`;

const gap = (a: InkBox, b: InkBox) => {
  let squared = 0;
  for (let axis = 0; axis < 3; axis++) {
    const d = Math.max(a.min[axis]! - b.max[axis]!, b.min[axis]! - a.max[axis]!, 0);
    squared += d * d;
  }
  return Math.sqrt(squared);
};

/**
 * Splits `assemblies` (by key, each with its box) into at most `classes` classes, in order: an
 * assembly goes to the first class holding none of its near neighbours; when all of them hold
 * one, to the class where its nearest neighbour is farthest. Returns the keys of each class.
 */
export function inkClasses(assemblies: ReadonlyMap<string, InkBox>, classes = INK_CLASSES, near = INK_NEAR): string[][] {
  const out: { keys: string[]; boxes: InkBox[] }[] = [];
  for (const [key, box] of assemblies) {
    const nearest = out.map(group => Math.min(...group.boxes.map(other => gap(box, other))));
    let chosen = nearest.findIndex(distance => distance >= near);
    if (chosen < 0 && out.length < classes) chosen = out.push({ keys: [], boxes: [] }) - 1;
    if (chosen < 0) chosen = nearest.indexOf(Math.max(...nearest));
    out[chosen]!.keys.push(key);
    out[chosen]!.boxes.push(box);
  }
  return out.map(group => group.keys);
}

/** The box of an entity in the world, its horizontal size taken as the larger of its two (turns). */
export function inkBox(entity: { readonly position: readonly number[]; readonly size: readonly number[] }): InkBox {
  const half = Math.max(entity.size[0]!, entity.size[2]!) / 2;
  const [x, y, z] = entity.position as [number, number, number];
  const h = entity.size[1]! / 2;
  return { min: [x - half, y - h, z - half], max: [x + half, y + h, z + half] };
}

/** The union of two boxes. */
export function inkUnion(a: InkBox, b: InkBox): InkBox {
  return {
    min: [Math.min(a.min[0], b.min[0]), Math.min(a.min[1], b.min[1]), Math.min(a.min[2], b.min[2])],
    max: [Math.max(a.max[0], b.max[0]), Math.max(a.max[1], b.max[1]), Math.max(a.max[2], b.max[2])],
  };
}
