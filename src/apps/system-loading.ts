import { families } from '../runtime/families';
import { visuals } from '../rendering/visuals';

/**
 * Everything on demand that these levels use, logic and drawing, in one go before the first room of a
 * visit (docs/153). A failure stops the start with its message: a level never opens without a system it needs to
 * be played (the `optional` ones are decoration: left out).
 */
export const loadLevelSystems = (rooms: readonly unknown[]) => Promise.all([families.load(rooms), visuals.load(rooms)]).then(() => undefined);
