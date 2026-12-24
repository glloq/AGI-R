import { kitBuilders } from './assets';
import type { Builder } from './parts';
import { kitRigs } from './rigs';

/** Folder of this build's objects, beside the engine's file (`tools/kit-objects.ts`). */
declare const __AGI_R_KIT__: string;

const loading = new Map<string, Promise<void>>();

async function loadObject(asset: string) {
  const { builder, rig } = await import(/* @vite-ignore */ `./${__AGI_R_KIT__}/${asset}.js`) as { builder: Builder; rig?: (typeof kitRigs)[string] };
  Object.assign(kitBuilders, { [asset]: builder });
  if (rig) kitRigs[asset] = rig;
}

/**
 * `decor-lots.ts` in the game's build (lot OPTIM-7, docs/153): one file per object of the kit, so a
 * level downloads the objects it shows, not the lots they are written in. The file is named after
 * the object: no table of the kit in the engine. Rejects if one is missing (`room-lots.ts` decides).
 */
export async function loadKitAssets(assets: Iterable<string>) {
  await Promise.all([...new Set(assets)].filter(asset => !Object.hasOwn(kitBuilders, asset)).map(asset => {
    let pending = loading.get(asset);
    if (!pending) {
      pending = loadObject(asset);
      pending.catch(() => loading.delete(asset));
      loading.set(asset, pending);
    }
    return pending;
  }));
}
