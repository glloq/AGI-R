import { compactModel } from '../content/arcade-variants';
import { kitAssetFor } from '../content/asset-kit';
import type { Room } from '../content/room';
import { loadKitAssets } from '../rendering/kit/decor-lots';

/**
 * The decor lots these rooms use (ADR 0106), before their view is built: arriving later, each one
 * would build again a part of the picture while the level is already played. One that fails to
 * download never stops the level: its objects stay boxes of their size. The other drawings of a
 * level come with its systems (`system-loading.ts`).
 */
export const loadRoomLots = (rooms: readonly Room[]) =>
  loadKitAssets(rooms.flatMap(room => room.entities.filter(item => !compactModel(item)).map(kitAssetFor))).catch(() => undefined);
