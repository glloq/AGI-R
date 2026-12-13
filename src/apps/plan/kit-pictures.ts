/**
 * Pictures of kit models for the plan's pickers (doors, lamps): rendered once per visit by the
 * catalogue's renderer, reused from its cache. An `<img data-kit-picture="model">` on screen gets
 * its picture as soon as it is ready (pickers are rebuilt often: no listener to keep).
 */
const pictures = new Map<string, string>();
const asked = new Set<string>();
let queue: Promise<void> = Promise.resolve();

/** The picture of a model, if rendered already. */
export function kitPicture(model: string): string {
  return pictures.get(model) ?? '';
}

/** An image of a kit model: its picture now or as soon as it is rendered. */
export function kitImage(model: string): HTMLImageElement {
  const image = document.createElement('img');
  image.alt = '';
  image.dataset.kitPicture = model;
  const known = pictures.get(model);
  if (known) image.src = known;
  else requestKitPictures([model]);
  return image;
}

/** Models asked for and not yet handed to the renderer: one batch for all the pickers of a refresh. */
const pending = new Set<string>();

/**
 * Renders the pictures of these models (those not asked for yet). The models asked for while a
 * refresh builds its pickers go in one batch: one temporary WebGL context and one kit for all of
 * them, so a shader program is linked once and shared. One call per image used to open a context,
 * link its program and release both for each picture (NL-2: 12 programs linked at the Lab's first
 * opening for 1 distinct).
 */
export function requestKitPictures(models: readonly string[]) {
  const missing = models.filter(model => !asked.has(model));
  if (!missing.length) return;
  const scheduled = pending.size > 0;
  for (const model of missing) {
    asked.add(model);
    pending.add(model);
  }
  if (scheduled) return;
  queue = queue.then(async () => {
    const { renderThumbnails, pictureOf } = await import('../../rendering/thumbnails');
    const batch = [...pending];
    pending.clear();
    const show = (value: string, url: string) => {
      const model = value.slice(4);
      pictures.set(model, url);
      for (const image of document.querySelectorAll<HTMLImageElement>(`img[data-kit-picture="${CSS.escape(model)}"]`)) image.src = url;
    };
    // Pictures the catalogue already rendered are reused (the renderer skips them silently).
    const values = batch.map(model => `kit:${model}`);
    for (const value of values) {
      const known = pictureOf(value);
      if (known) show(value, known);
    }
    await renderThumbnails(values, show, new AbortController().signal);
  }).catch(() => undefined);
}
