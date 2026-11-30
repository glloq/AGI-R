import { LoadQueue } from '../core/load-queue';
import { loadingSlot } from '../loading/browser';
import { fetchAsset } from '../loading/bounded-fetch';
import manifest from '../content/robot-assets.json';
import type { Group } from 'three';
import { disposeModel, validateGlb } from './glb-core';

/**
 * Startup-safe robot loading: the GLTF loader is imported only when the detailed model is requested.
 */
const queue = new LoadQueue(1, 8 * 1024 * 1024);
const byteLimit = manifest.detailed.bytes;
let entry: {
  controller: AbortController;
  promise: Promise<Group>;
  readers: number;
  ready: boolean;
} | undefined;
let bytesRead = 0;
let fetchMs = 0;
let decodeMs = 0;

export function robotLoadReport() {
  return { ...queue.snapshot(), bytesRead, fetchMs, decodeMs };
}

export async function loadRobotModel(signal: AbortSignal, economy: () => boolean) {
  signal.throwIfAborted();
  if (!entry || entry.controller.signal.aborted) {
    const controller = new AbortController();
    const assetSignal = controller.signal;
    const promise = queue.enqueue(1, byteLimit, assetSignal, async () => {
      if (!await loadingSlot(assetSignal, economy())) throw assetSignal.reason;
      const begin = performance.now();
      const bytes = await fetchAsset(import.meta.env.BASE_URL + manifest.detailed.path, byteLimit, assetSignal);
      bytesRead += bytes.byteLength;
      fetchMs += performance.now() - begin;
      if (!await loadingSlot(assetSignal, economy())) throw assetSignal.reason;
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      if (assetSignal.aborted) throw assetSignal.reason;
      const decodeBegin = performance.now();
      validateGlb(bytes);
      const { scene } = await new GLTFLoader().parseAsync(bytes, '');
      decodeMs += performance.now() - decodeBegin;
      if (assetSignal.aborted) {
        disposeModel(scene);
        throw assetSignal.reason;
      }
      return scene;
    });
    const created = { controller, promise, readers: 0, ready: false };
    entry = created;
    void promise.then(() => { created.ready = true; }, () => {
      if (entry === created) entry = undefined;
    });
  }

  const current = entry;
  current.readers++;
  const release = () => {
    current.readers--;
    if (current.readers === 0 && !current.ready) current.controller.abort();
  };
  try {
    return await new Promise<Group>((resolve, reject) => {
      const abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      void current.promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
    });
  } finally {
    release();
  }
}

