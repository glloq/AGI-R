import { loadAllKitAssets } from '../rendering/kit/decor-lots';
import { loadAllFamilies } from '../runtime/families';
import { loadSoundPlayer } from '../audio/sound-loader';

let loading: Promise<void> | undefined;

/**
 * Every decor lot of the kit, once (ADR 0106): the Studio's catalogue, its tests and its exports
 * offer every object. The game loads only those its rooms use (`player.ts`).
 */
export const loadStudioDecor = () => loading ??= loadAllKitAssets();

/**
 * Every family of mechanisms (lot OP-1, docs/61): a room of the Studio and the Lab can use them all;
 * with the sound player (OPTIM-2), so that a Lab session sounds from its first frame.
 */
export const loadStudioFamilies = () => Promise.all([loadAllFamilies(), loadSoundPlayer()]).then(() => undefined);
