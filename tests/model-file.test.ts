import { afterEach, expect, test, vi } from 'vitest';
import { modelCache } from '../src/apps/active-models';
import { GRABBER_ARM_MODEL } from '../src/content/bundled-models';
import { camisoleRoom } from '../src/content/maps/camisole';
import { fetchModelFile } from '../src/loading/model-file';
import type { ImportedModels } from '../src/rendering/imported-model';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const answers = (...list: (Response | Error)[]) => {
  const fetched = vi.fn(async () => {
    const next = list.length > 1 ? list.shift()! : list[0]!;
    if (next instanceof Error) throw next;
    return next;
  });
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

test('un modèle est redemandé quand le réseau ou le serveur échoue, pas quand il n’existe pas', async () => {
  let fetched = answers(new TypeError('coupé'), new Response('', { status: 503 }), new Response('ok'));
  expect(await (await fetchModelFile('r.glb', [0, 0]))?.text()).toBe('ok');
  expect(fetched).toHaveBeenCalledTimes(3);
  fetched = answers(new Response('', { status: 404 }));
  expect(await fetchModelFile('r.glb', [0, 0])).toBeUndefined();
  expect(fetched).toHaveBeenCalledTimes(1);
  answers(new TypeError('coupé'));
  await expect(fetchModelFile('r.glb', [0])).rejects.toThrow('coupé');
});

test('le bras perdu en route ne prive pas le niveau de ses autres formes, et il est redemandé ensuite', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const fetched = answers(new TypeError('coupé'));
  const abort = new AbortController();
  const models = modelCache(abort.signal);
  const room = camisoleRoom();
  const dress = async () => {
    let arrival: Promise<unknown> | undefined;
    const applyModels = vi.fn((library: ImportedModels) => Number(library.has(GRABBER_ARM_MODEL)));
    models.dress({ applyModels, awaitArrival: promise => { arrival = promise; } }, room, () => true);
    await arrival;
    // What the first image waits for is settled once the room is dressed.
    expect(applyModels).toHaveBeenCalledTimes(1);
    return applyModels.mock.calls[0]![0];
  };
  const library = await dress();
  expect(library.has(GRABBER_ARM_MODEL)).toBe(false);
  expect(library.instantiate(room.entities.find(entity => entity.id === 'plateau')!)).toBeDefined();
  const asked = fetched.mock.calls.length;
  await dress();
  expect(fetched.mock.calls.length).toBeGreaterThan(asked);
  abort.abort();
});
