import { expect, test, vi } from 'vitest';

// The renderer itself needs WebGL: only the requests it receives are checked here (NL-2).
const calls: string[][] = [];
vi.mock('../src/rendering/thumbnails', () => ({
  renderThumbnails: vi.fn(async (values: readonly string[]) => { calls.push([...values]); }),
  pictureOf: () => undefined,
}));

const { requestKitPictures } = await import('../src/apps/plan/kit-pictures');
const settle = () => new Promise(done => setTimeout(done, 20));

test('the pictures asked while the pickers are built go to the renderer in one batch', async () => {
  // A refresh of the plan's pickers asks image by image (`kitImage`).
  requestKitPictures(['door-a']);
  requestKitPictures(['door-b', 'lamp-a']);
  requestKitPictures(['door-a']);
  await settle();
  expect(calls).toEqual([['kit:door-a', 'kit:door-b', 'kit:lamp-a']]);
  // Later asks: a new batch with only what was never asked.
  requestKitPictures(['lamp-a', 'lamp-b']);
  await settle();
  expect(calls).toEqual([['kit:door-a', 'kit:door-b', 'kit:lamp-a'], ['kit:lamp-b']]);
});
