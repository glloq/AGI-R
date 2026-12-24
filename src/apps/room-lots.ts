import { compactModel } from '../content/arcade-variants';
import { kitAssetFor } from '../content/asset-kit';
import type { Room } from '../content/room';
import { loadKitAssets } from '../rendering/kit/decor-lots';

/**
 * What draws the objects of these rooms (ADR 0106, docs/153), before their view is built: arriving
 * later, each one would build again a part of the picture while the level is already played. Plain
 * decor that fails to download never stops the level: it stays a box of its size. `strict` (the
 * game): an object with a mechanism must be there, the start says so otherwise. The other drawings
 * of a level come with its systems (`system-loading.ts`).
 */
export async function loadRoomLots(rooms: readonly Room[], strict = false) {
  const drawn = rooms.flatMap(room => room.entities.filter(item => !compactModel(item)));
  const [played, decor] = [drawn.filter(item => item.mechanism), drawn.filter(item => !item.mechanism)];
  const mechanisms = loadKitAssets(played.map(kitAssetFor));
  await Promise.all([strict ? mechanisms : mechanisms.catch(() => undefined), loadKitAssets(decor.map(kitAssetFor)).catch(() => undefined)]);
}
