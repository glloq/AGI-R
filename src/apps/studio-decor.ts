import { loadAllKitAssets } from '../rendering/kit/decor-lots';

let loading: Promise<void> | undefined;

/**
 * Every decor lot of the kit, once (ADR 0106): the Studio's catalogue, its tests and its exports
 * offer every object. The game loads only those its rooms use (`player.ts`).
 */
export const loadStudioDecor = () => loading ??= loadAllKitAssets();
