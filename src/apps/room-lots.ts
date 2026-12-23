import { compactModel } from '../content/arcade-variants';
import { kitAssetFor } from '../content/asset-kit';
import { hasParts } from '../content/parts';
import type { Room } from '../content/room';
import { hasCapsule, loadCapsuleVisual } from '../rendering/capsule-loader';
import { hasFloorLines, loadFloorLines } from '../rendering/floor-lines-loader';
import { loadKitAssets } from '../rendering/kit/decor-lots';
import { loadPartsLot } from '../rendering/parts/loader';
import { hasRoomSight, loadRoomSight } from '../rendering/room-sight-loader';
import { hasSlime, loadSlimeLot } from '../rendering/slime/loader';

/**
 * The drawing modules these rooms use, before their view is built: arriving later, each one would
 * build again a part of the picture while the level is already played (docs/162). One that fails
 * to download never stops the level: its objects stay plain, or come with the view's own request.
 */
export async function loadRoomLots(rooms: readonly Room[]) {
  await Promise.allSettled([
    // The decor lots (ADR 0106).
    loadKitAssets(rooms.flatMap(room => room.entities.filter(item => !compactModel(item)).map(kitAssetFor))),
    // The floor lines (docs/54), the rooms in sight (docs/162), the workshop capsule (ADR 0148).
    rooms.some(hasFloorLines) && loadFloorLines(),
    rooms.some(hasRoomSight) && loadRoomSight(),
    rooms.some(hasCapsule) && loadCapsuleVisual(),
    rooms.some(hasSlime) && loadSlimeLot(),
    rooms.some(room => hasParts(room.entities)) && loadPartsLot(),
  ]);
}
