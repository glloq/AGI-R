import { families, givesLaser } from '../runtime/families';
import { visuals } from '../rendering/visuals';

/**
 * Everything on demand that these levels use, logic and drawing, in one go before the first room of a
 * visit (docs/153). A failure stops the start with its message: a level never opens without a system it needs to
 * be played (the `optional` ones are decoration: left out). `campaign`: the capabilities it gives in every room.
 */
export const loadLevelSystems = (rooms: readonly unknown[], campaign?: unknown) => Promise.all([
  families.load(rooms), visuals.load(rooms), givesLaser(campaign) && families.loadOne('laser'),
]).then(() => undefined);
