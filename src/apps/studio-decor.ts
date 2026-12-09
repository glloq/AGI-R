import { loadAllKitAssets } from '../rendering/kit/decor-lots';

let loading: Promise<void> | undefined;

/**
 * Every decor lot of the kit, once (ADR 0106): the Studio's catalogue, its tests and its exports
 * offer every object. The game loads only those its rooms use (`player.ts`).
 */
export const loadStudioDecor = () => loading ??= loadAllKitAssets();

/** Every family of mechanisms (lot OP-1, docs/61): a room of the Studio and the Lab can use them all. */
export { loadAllFamilies as loadStudioFamilies } from '../runtime/families';
