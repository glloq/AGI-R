import type { KitAssetId } from '../../content/asset-kit';
import { kitBuilders, type KitSpec } from './assets';
import { Mesher } from './mesher';
import { hiddenTriangles, type Soup } from './solids';

/** Hard per-asset budget: the kit must stay cheap enough for a 150-entity room on old iGPUs. */
export const KIT_TRIANGLE_BUDGET = 600;

/**
 * The two meshers of an asset as one rigid group. The light part may be drawn on its own, without
 * casting shadows (state indicators): it never hides a face of the body, which stays closed.
 */
export function kitSoups(body: Mesher, light: Mesher, group = 0): Soup[] {
  return [
    { group, part: 'body', positions: body.positions, colors: body.colors, prims: body.prims },
    { group, part: 'light', selfOnly: true, positions: light.positions, colors: light.colors, prims: light.prims },
  ];
}

/**
 * Builds an asset and drops the faces no camera can see: those entirely inside the other volumes
 * of the asset. `raw` keeps them (model audit).
 */
export function buildKitAsset(asset: KitAssetId, spec: KitSpec, raw = false) {
  const body = new Mesher();
  const light = new Mesher();
  kitBuilders[asset]({ body, light }, spec);
  if (!raw) {
    const hidden = hiddenTriangles(kitSoups(body, light));
    const offset = body.triangles;
    body.remove(hidden);
    light.remove(hidden, offset);
  }
  const triangles = body.triangles + light.triangles;
  if (triangles > KIT_TRIANGLE_BUDGET) throw new Error(`Asset ${asset} hors budget : ${triangles} triangles.`);
  return { body, light, triangles };
}
