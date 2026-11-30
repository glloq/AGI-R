import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { LoadQueue } from '../src/core/load-queue';
import { fetchAsset } from '../src/loading/bounded-fetch';
import manifest from '../src/content/robot-assets.json';

afterEach(() => vi.unstubAllGlobals());

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<void>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

it('respecte les budgets et sert d’abord les tâches prioritaires en attente', async () => {
  const queue = new LoadQueue(2, 10);
  const signal = new AbortController().signal;
  const gate = deferred();
  const order: string[] = [];
  const first = queue.enqueue(3, 8, signal, () => gate.promise);
  const low = queue.enqueue(3, 3, signal, async () => { order.push('low'); });
  const high = queue.enqueue(0, 3, signal, async () => { order.push('high'); });
  expect(queue.snapshot()).toMatchObject({ active: 1, reservedBytes: 8, pending: 2 });
  gate.resolve();
  await Promise.all([first, high, low]);
  expect(order).toEqual(['high', 'low']);
  await expect(queue.enqueue(0, 11, signal, async () => undefined)).rejects.toThrow('Budget');
});

it('annule un job en attente sans appeler son travail et libère un slot sur erreur', async () => {
  const queue = new LoadQueue(1, 10);
  const controller = new AbortController();
  const gate = deferred();
  const first = queue.enqueue(0, 10, new AbortController().signal, () => gate.promise);
  const work = vi.fn(async () => 'unused');
  const cancelled = queue.enqueue(0, 10, controller.signal, work);
  const observed = expect(cancelled).rejects.toThrow('annulé');
  controller.abort(new Error('annulé'));
  const firstError = expect(first).rejects.toThrow('échec');
  gate.reject(new Error('échec'));
  await Promise.all([observed, firstError]);
  await expect(queue.enqueue(0, 10, new AbortController().signal, async () => 'ok')).resolves.toBe('ok');
  expect(work).not.toHaveBeenCalled();
  expect(queue.snapshot()).toMatchObject({ cancelled: 1, failed: 1, peakActive: 1 });
});

it('vérifie la taille réelle du flux sans se fier à Content-Length', async () => {
  const signal = new AbortController().signal;
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new Uint8Array([1, 2, 3]))));
  await expect(fetchAsset('/asset', 2, signal)).rejects.toThrow('manifeste');
  await expect(fetchAsset('/asset', 4, signal)).rejects.toThrow('incomplète');
  expect(new Uint8Array(await fetchAsset('/asset', 3, signal))).toEqual(new Uint8Array([1, 2, 3]));
});

it('vérifie la taille inscrite au manifeste du R-01', () => {
  const asset = new URL(`../public/${manifest.detailed.path}`, import.meta.url);
  expect(readFileSync(asset).byteLength).toBe(manifest.detailed.bytes);
});
