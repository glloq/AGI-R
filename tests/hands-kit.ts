// R-01's hands in the tests (lot MAINS-6): a control answers an arm's length away, so a test that
// stood a little farther steps up to it, acts, and steps back where it was.
import type { World } from '../src/runtime/world';

/** How far R-01 steps from where a test put it (m). */
const STEP_UP = 0.75;

/** The nearest place, straight ahead of where R-01 stands, from which the control answers; undefined: none. */
function stepUp(world: World, id: string): [number, number] | undefined {
  const [x, y, z] = world.player;
  const answers = () => world.interactables().some(entity => entity.id === id);
  try {
    for (let far = 0.05; far <= STEP_UP + 1e-9; far += 0.05) for (let turn = 0; turn < 24; turn++) {
      const a = turn * Math.PI / 12, dx = Math.cos(a), dz = Math.sin(a);
      let free = true;
      for (let d = 0.05; d <= far + 1e-9 && free; d += 0.05) free = world.canSpawn([x + dx * d, y, z + dz * d]);
      if (!free) continue;
      world.player[0] = x + dx * far;
      world.player[2] = z + dz * far;
      if (answers()) return [world.player[0], world.player[2]];
    }
    return undefined;
  } finally {
    world.player[0] = x;
    world.player[2] = z;
  }
}

/** Runs `act` where the control `id` answers, then puts R-01 back. */
export function beside<T>(world: World, id: string, act: () => T): T {
  if (world.interactables().some(entity => entity.id === id)) return act();
  const place = stepUp(world, id);
  if (!place) return act();
  const [x, , z] = world.player;
  [world.player[0], world.player[2]] = place;
  try {
    return act();
  } finally {
    world.player[0] = x;
    world.player[2] = z;
  }
}
/** E on a control: steps up to it, acts, steps back. */
export const use = (world: World, id: string) => beside(world, id, () => world.interact(id));
/** An action on a control (its panel), the same way. */
export const act = (world: World, action: Parameters<World['apply']>[0] & { readonly entity: string }) => beside(world, action.entity, () => world.apply(action));
