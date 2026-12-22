type PartsModule = typeof import('./lot');

let module: PartsModule | undefined;
let loading: Promise<PartsModule> | undefined;

/** The drawing of the pieces of a production line, on demand like the slimes' (slime/loader.ts): a level without one never loads it. */
export function loadPartsLot(): Promise<PartsModule> {
  loading ??= import('./lot').then(loaded => (module = loaded));
  loading.catch(() => { loading = undefined; });
  return loading;
}

/** The module when loaded, for a view built synchronously. */
export const partsLot = () => module;
