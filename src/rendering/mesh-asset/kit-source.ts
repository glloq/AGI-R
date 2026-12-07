import type { KitAssetId } from '../../content/asset-kit';
import { kitAssets } from '../../content/kit-catalog';
import { buildKitAsset } from '../kit/build';
import { fromSoups } from '../../geometry/soup';

/**
 * A kit asset as an editable mesh (docs/53 § 5.1, « Kit AGI-R »): the game's own builder at the
 * asset's reference size, hidden faces already removed, welded and turned back into quads. The
 * body takes material 0; indicator parts (lamps, screens) material 1, so they can stay emissive.
 */
export function editableFromKit(asset: KitAssetId, color = '#8fa3ad') {
  const info = kitAssets[asset];
  if (!info) throw new Error(`Élément du kit inconnu : ${asset}`);
  const { body, light } = buildKitAsset(asset, { size: [...info.size] as [number, number, number], color });
  const mesh = fromSoups([
    { positions: body.positions, colors: body.colors, material: 0 },
    { positions: light.positions, colors: light.colors, material: 1 },
  ]);
  return { mesh, label: info.label, size: info.size, indicator: light.triangles > 0 };
}
