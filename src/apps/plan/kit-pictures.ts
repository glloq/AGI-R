/**
 * Pictures of kit models for the plan's pickers (doors, lamps): rendered once per visit by the
 * catalogue's renderer, reused from its cache. An `<img data-kit-picture="model">` on screen gets
 * its picture as soon as it is ready (pickers are rebuilt often: no listener to keep).
 */
/** Pictures by catalogue value (`kit:…`, `prefab:…`, `shape:…`). */
const pictures = new Map<string, string>();
const asked = new Set<string>();
let queue: Promise<void> = Promise.resolve();

/** The picture of a model, if rendered already. */
export function kitPicture(model: string): string {
  return pictures.get(`kit:${model}`) ?? '';
}

/** An image of a kit model: its picture now or as soon as it is rendered. */
export function kitImage(model: string): HTMLImageElement {
  return catalogImage(`kit:${model}`);
}

/**
 * An image of any catalogue value the renderer draws (`kit:`, `prefab:`, and the Meshs library's
 * `shape:` primitives, docs/128): its picture now or as soon as it is rendered.
 */
export function catalogImage(value: string): HTMLImageElement {
  const image = document.createElement('img');
  image.alt = '';
  image.dataset.catalogPicture = value;
  if (value.startsWith('kit:')) image.dataset.kitPicture = value.slice(4);
  const known = pictures.get(value);
  if (known) image.src = known;
  else requestCatalogPictures([value]);
  return image;
}

/** Models asked for and not yet handed to the renderer: one batch for all the pickers of a refresh. */
const pending = new Set<string>();

/** Renders the pictures of these kit models (see `requestCatalogPictures`). */
export function requestKitPictures(models: readonly string[]) {
  requestCatalogPictures(models.map(model => `kit:${model}`));
}

/**
 * Renders the pictures of these values (those not asked for yet). The values asked for while a
 * refresh builds its pickers go in one batch: one temporary WebGL context and one kit for all of
 * them, so a shader program is linked once and shared. One call per image used to open a context,
 * link its program and release both for each picture (NL-2: 12 programs linked at the Lab's first
 * opening for 1 distinct).
 */
export function requestCatalogPictures(values: readonly string[]) {
  const missing = values.filter(value => !asked.has(value));
  if (!missing.length) return;
  const scheduled = pending.size > 0;
  for (const value of missing) {
    asked.add(value);
    pending.add(value);
  }
  if (scheduled) return;
  queue = queue.then(async () => {
    const { renderThumbnails, pictureOf } = await import('../../rendering/thumbnails');
    const batch = [...pending];
    pending.clear();
    const show = (value: string, url: string) => {
      pictures.set(value, url);
      for (const image of document.querySelectorAll<HTMLImageElement>(`img[data-catalog-picture="${CSS.escape(value)}"]`)) image.src = url;
    };
    // Pictures the catalogue already rendered are reused (the renderer skips them silently).
    for (const value of batch) {
      const known = pictureOf(value);
      if (known) show(value, known);
    }
    await renderThumbnails(batch, show, new AbortController().signal);
  }).catch(() => undefined);
}
