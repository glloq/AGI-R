import type { KitAssetId } from '../../content/asset-kit';
import { kitBuilders, type KitSpec } from './assets';
import { Mesher } from './mesher';
import { hiddenTriangles, type Soup } from './solids';

/** Hard per-asset budget: the kit must stay cheap enough for a 150-entity room on old iGPUs. */
export const KIT_TRIANGLE_BUDGET = 600;
/**
 * An ensemble in one asset has its own: CLERK is a robot, its counter and its library, one per level as a rule (ADR 0269);
 * a wreck is R-01 whole, drawn with the still decor of its room: no draw call more (ADR 0335); a heap stands for thirty cartons.
 */
const ENSEMBLE_BUDGETS: Partial<Record<KitAssetId, number>> = {
  'clerk-station': 2000, 'old-robot': 2000, 'wreck-headless': 2000, 'wreck-tipped': 2000, 'wreck-crushed': 2000, 'wreck-scattered': 2000,
  'wreck-overturned': 2000, 'wreck-trackless': 2000, 'wreck-burnt': 2000, 'wreck-rusted': 2000, 'wreck-halved': 2000, 'wreck-raised': 2000, 'wreck-opened': 2000, 'wreck-side-hit': 2000, 'wreck-front-hit': 2000, 'wreck-heap': 2400, 'wreck-chassis': 900,
  'carton-heap': 1000, 'junk-heap': 1000,
};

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
 * of the asset. `raw` keeps them (model audit). The turning handle of a control (lot ACT-2) joins
 * the body, unless `split` keeps it apart for the view, which turns it alone (`turn`).
 */
export function buildKitAsset(asset: KitAssetId, spec: KitSpec, raw = false, split = false) {
  const body = new Mesher();
  const light = new Mesher();
  const turn = new Mesher();
  (kitBuilders[asset] ?? kitBuilders.block)({ body, light, turn }, spec);
  if (!raw) {
    const hidden = hiddenTriangles(kitSoups(body, light));
    const offset = body.triangles;
    body.remove(hidden);
    light.remove(hidden, offset);
  }
  if (!split && turn.triangles) {
    body.append(turn);
    turn.remove(new Uint8Array(turn.triangles).fill(1));
  }
  const triangles = body.triangles + light.triangles + turn.triangles;
  if (triangles > (ENSEMBLE_BUDGETS[asset] ?? KIT_TRIANGLE_BUDGET)) throw new Error(`Asset ${asset} hors budget : ${triangles} triangles.`);
  return { body, light, turn, triangles };
}
