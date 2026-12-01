import type { KitAssetId } from '../../content/asset-kit';
import { kitBuilders, type KitSpec } from './assets';
import { Mesher } from './mesher';

/** Hard per-asset budget: the kit must stay cheap enough for a 150-entity room on old iGPUs. */
export const KIT_TRIANGLE_BUDGET = 600;

export function buildKitAsset(asset: KitAssetId, spec: KitSpec, optimize = true) {
  const body = new Mesher();
  const light = new Mesher();
  kitBuilders[asset]({ body, light }, { ...spec, simplifyDetails: optimize });
  if (optimize) {
    body.removeHiddenFaces();
    light.removeHiddenFaces();
  }
  const triangles = body.triangles + light.triangles;
  if (triangles > KIT_TRIANGLE_BUDGET) throw new Error(`Asset ${asset} hors budget : ${triangles} triangles.`);
  return { body, light, triangles };
}
