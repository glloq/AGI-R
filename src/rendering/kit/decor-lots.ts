import type { KitAssetId } from '../../content/asset-kit';
import { kitBuilders } from './assets';
import { DECOR_LOTS } from './decor-index';
import type { Builder } from './parts';
import { kitRigs } from './rigs';

/**
 * Decor lots loaded on demand (lot P2, ADR 0106). Until its lot is loaded, a decor object is drawn
 * as a box of its size and colour (`assets.ts`): the game loads the lots of a room before showing
 * it, the Studio loads them all when it starts.
 */
const loaders: Readonly<Record<number, () => Promise<Readonly<Record<string, Builder>>>>> = {
  1: () => import('./assets-decor-1').then(module => module.decorLot1Builders),
  2: () => import('./assets-decor-2').then(module => module.decorLot2Builders),
  3: () => import('./assets-decor-3').then(module => module.decorLot3Builders),
  4: () => import('./assets-decor-4').then(module => module.decorLot4Builders),
  5: () => import('./assets-decor-5').then(module => module.decorLot5Builders),
  6: () => import('./assets-decor-6').then(module => module.decorLot6Builders),
  7: () => import('./assets-decor-7').then(module => module.decorLot7Builders),
  8: () => import('./assets-decor-8').then(module => module.decorLot8Builders),
  9: () => import('./assets-decor-9').then(module => module.decorLot9Builders),
  10: () => import('./assets-decor-10').then(module => module.decorLot10Builders),
  11: () => import('./assets-decor-11').then(module => module.decorLot11Builders),
  12: () => import('./assets-decor-12').then(module => module.decorLot12Builders),
  13: () => import('./assets-decor-13').then(module => module.decorLot13Builders),
  14: () => import('./assets-decor-14').then(module => module.decorLot14Builders),
  15: () => import('./assets-decor-15').then(module => module.decorLot15Builders),
  16: () => import('./assets-decor-16').then(module => module.decorLot16Builders),
  17: () => import('./assets-decor-17').then(module => module.decorLot17Builders),
  18: () => import('./assets-decor-18').then(module => module.decorLot18Builders),
  19: () => import('./assets-decor-19').then(module => module.decorLot19Builders),
  20: () => import('./assets-decor-20').then(module => module.decorLot20Builders),
  21: () => import('./assets-decor-21').then(module => module.decorLot21Builders),
  22: () => import('./assets-decor-22').then(module => module.decorLot22Builders),
  23: () => import('./assets-decor-23').then(module => module.decorLot23Builders),
  24: () => import('./assets-decor-24').then(module => module.decorLot24Builders),
  25: () => import('./assets-decor-25').then(module => module.decorLot25Builders),
  26: () => import('./assets-decor-26').then(module => module.decorLot26Builders),
  27: () => import('./assets-decor-27').then(module => module.decorLot27Builders),
  29: () => import('./assets-decor-29').then(module => module.decorLot29Builders),
  30: () => import('./assets-decor-30').then(module => module.decorLot30Builders),
  31: () => import('./assets-decor-31').then(module => module.decorLot31Builders),
  32: () => import('./assets-decor-32').then(module => module.decorLot32Builders),
  33: () => import('./assets-decor-33').then(module => module.decorLot33Builders),
  // The mobile robots (lot ROBOTS-1) come with what moves their wheels, legs and propellers.
  34: () => import('./assets-decor-34').then(module => {
    Object.assign(kitRigs, module.decorLot34Rigs);
    return module.decorLot34Builders;
  }),
  35: () => import('./assets-decor-35').then(module => module.decorLot35Builders),
  37: () => import('./assets-decor-37').then(module => {
    Object.assign(kitRigs, module.decorLot37Rigs);
    return module.decorLot37Builders;
  }),
  36: () => import('./assets-decor-36').then(module => module.decorLot36Builders),
  38: () => import('./assets-decor-38').then(module => module.decorLot38Builders),
  39: () => import('./assets-decor-39').then(module => {
    Object.assign(kitRigs, module.decorLot39Rigs);
    return module.decorLot39Builders;
  }),
  40: () => import('./assets-decor-40').then(module => {
    Object.assign(kitRigs, module.decorLot40Rigs);
    return module.decorLot40Builders;
  }),
  41: () => import('./assets-decor-41').then(module => {
    Object.assign(kitRigs, module.decorLot41Rigs);
    return module.decorLot41Builders;
  }),
  42: () => import('./assets-decor-42').then(module => {
    Object.assign(kitRigs, module.decorLot42Rigs);
    return module.decorLot42Builders;
  }),
  43: () => import('./assets-decor-43').then(module => {
    Object.assign(kitRigs, module.decorLot43Rigs);
    return module.decorLot43Builders;
  }),
  44: () => import('./assets-decor-44').then(module => module.decorLot44Builders),
};

const lotOf = new Map<string, number>(Object.entries(DECOR_LOTS).flatMap(([lot, ids]) => ids.map(id => [id, Number(lot)] as const)));
const loading = new Map<number, Promise<void>>();

function loadLot(lot: number) {
  let pending = loading.get(lot);
  if (!pending) {
    pending = loaders[lot]!().then(builders => { Object.assign(kitBuilders, builders); });
    // A failed download can be tried again (next room, next start).
    pending.catch(() => loading.delete(lot));
    loading.set(lot, pending);
  }
  return pending;
}

/** The decor lot of a kit object, or undefined for an object always in the kit. */
export const decorLotOf = (asset: KitAssetId | string) => lotOf.get(asset);

/** Loads the lots of these kit objects (objects always in the kit need none). */
export async function loadKitAssets(assets: Iterable<KitAssetId | string>) {
  const lots = new Set<number>();
  for (const asset of assets) {
    const lot = lotOf.get(asset);
    if (lot !== undefined) lots.add(lot);
  }
  await Promise.all([...lots].map(loadLot));
}

/** Every decor lot (the Studio, whose catalogue offers them all). */
export const loadAllKitAssets = () => Promise.all(Object.keys(loaders).map(lot => loadLot(Number(lot)))).then(() => undefined);
