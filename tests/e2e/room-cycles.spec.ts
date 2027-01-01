// Changing room frees what the room created (docs/engine/14): once the caches are filled, the
// WebGL objects alive are the same at each return to the first scene. Played in « Qualité »,
// where the reflection environment must be built once per visit and shared (docs/engine/11 § 8).
// The long version, with the heap and the long tasks, is tools/engine-audit/room-cycles.mjs.
import { expect, test, type Page } from '@playwright/test';
import { setProfile } from './helpers';
import { hooks } from './ui';

/** The scene changed with the « Charger » window kept open, as before OUTILS-2: the view behind
 * stays the same from one trip to the next (the open window hides it the same way each time). */
async function chooseScene(page: Page, scene: string) {
  const dialog = page.locator(hooks.dialog.charger);
  if (!await dialog.isVisible()) await page.locator(hooks.open.charger).click();
  await dialog.locator('[data-scene]').evaluate((select, value) => {
    (select as HTMLSelectElement).value = value;
    select.dispatchEvent(new Event('change'));
  }, scene);
}

type Live = Record<'textures' | 'buffers' | 'programs' | 'shaders' | 'framebuffers' | 'renderbuffers' | 'vertexArrays', number>;

const live = (page: Page) => page.evaluate(() => ({ ...(window as unknown as { __live: Live }).__live }));

/** The scene is there, its shaders warmed, and nothing is created or freed any more. */
async function settled(page: Page, scene: string) {
  await page.waitForFunction(key => new URLSearchParams(location.search).get('scene') === key, scene, { timeout: 60_000 });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
  let previous = '';
  await expect.poll(async () => {
    const now = JSON.stringify(await live(page));
    const same = now === previous;
    previous = now;
    return same;
  }, { intervals: [1000], timeout: 30_000 }).toBe(true);
  return live(page);
}

test('Qualité : deux allers-retours de salles sans objet graphique de plus, reflets construits une fois', async ({ page }) => {
  test.setTimeout(process.env.CI ? 900_000 : 240_000);
  await page.addInitScript(() => {
    const counts = { textures: 0, buffers: 0, programs: 0, shaders: 0, framebuffers: 0, renderbuffers: 0, vertexArrays: 0 };
    Object.defineProperty(window, '__live', { value: counts });
    const gl = WebGL2RenderingContext.prototype as unknown as Record<string, (...rest: unknown[]) => unknown>;
    for (const [kind, key] of [['Texture', 'textures'], ['Buffer', 'buffers'], ['Program', 'programs'], ['Shader', 'shaders'], ['Framebuffer', 'framebuffers'], ['Renderbuffer', 'renderbuffers'], ['VertexArray', 'vertexArrays']] as const) {
      const create = gl[`create${kind}`]!;
      const remove = gl[`delete${kind}`]!;
      gl[`create${kind}`] = function (this: unknown, ...rest) { counts[key]++; return create.apply(this, rest); };
      // Deleting null or the same object twice frees nothing: each real object counts once.
      const gone = new WeakSet<object>();
      gl[`delete${kind}`] = function (this: unknown, object) {
        if (object && !gone.has(object)) {
          gone.add(object);
          counts[key]--;
        }
        return remove.call(this, object);
      };
    }
  });
  await page.goto('./?page=studio&scene=complexe');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
  await setProfile(page, 'fluid');
  // The first « Qualité » view of the visit builds the environment (a time in milliseconds).
  await expect(canvas).toHaveAttribute('data-environment-ms', /^\d+$/);

  // Measured in « camisole », after leaving Complexe: what Complexe made must be gone. In Complexe
  // itself the count also holds what the camera happened to see while the room appeared (three.js
  // sends a mesh to the GPU at its first draw in view), which changes with the timing of the frames.
  await chooseScene(page, 'camisole');
  await settled(page, 'camisole');
  // Every later view takes the environment of the renderer.
  await expect(canvas).toHaveAttribute('data-environment-ms', 'shared');
  const trip = async () => {
    await chooseScene(page, 'complexe');
    await settled(page, 'complexe');
    await expect(canvas).toHaveAttribute('data-environment-ms', 'shared');
    await chooseScene(page, 'camisole');
    return settled(page, 'camisole');
  };
  // The first trip fills the caches kept for the visit (programs of the second scene); the
  // measure starts after it.
  await trip();
  const first = await trip();
  // A warmed program keeps no shader of its own: none waits for the garbage collector
  // (docs/engine/11 § 18).
  expect(first.shaders).toBe(0);
  const second = await trip();
  const third = await trip();
  // Textures, render targets and shaders come back exactly. Buffers, vertex arrays and programs
  // waver from one trip to the next with what the camera happened to draw while Complexe appeared
  // (CI, 2026-12-17: 337 to 371 buffers, 97 to 113 arrays, 44 to 46 programs, up and down). A leak
  // keeps what Complexe made, some 300 buffers a trip: it grows past the noise, trip after trip.
  const noise: Partial<Live> = { buffers: 60, vertexArrays: 30, programs: 2 };
  for (const key of Object.keys(first) as (keyof Live)[]) {
    const ceiling = Math.max(first[key], second[key]) + (noise[key] ?? 0);
    expect(third[key], `${key} : ${first[key]}, ${second[key]}, ${third[key]}`).toBeLessThanOrEqual(ceiling);
    if (!noise[key]) expect(second[key], key).toBe(first[key]);
  }
  // Three trips measured in a row: no steady growth.
  expect(third.buffers - first.buffers, 'buffers après trois allers-retours').toBeLessThan(150);
});
