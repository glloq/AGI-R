import { Mesh, Texture, type Object3D } from 'three';

/** Lightweight GLB helpers: no loader or exporter, safe to import on startup paths. */
const MAX_BYTES = 25 * 1024 * 1024;

export function validateGlb(bytes: ArrayBuffer) {
  if (bytes.byteLength < 20 || bytes.byteLength > MAX_BYTES) throw new Error('Taille GLB invalide (maximum 25 Mio).');
  const header = new DataView(bytes);
  const size = header.getUint32(12, true);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(8, true) !== bytes.byteLength || header.getUint32(16, true) !== 0x4e4f534a ||
      size > bytes.byteLength - 20) throw new Error('En-tête GLB 2.0 invalide.');
  const json: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(bytes, 20, size)));
  const pending = [json];
  while (pending.length) {
    const value = pending.pop();
    if (!value || typeof value !== 'object') continue;
    for (const [key, child] of Object.entries(value)) {
      if (key === 'uri') throw new Error('Les données GLB doivent être intégrées dans le fichier.');
      pending.push(child);
    }
  }
}

export function disposeModel(scene: Object3D) {
  const resources = new Set<{ dispose(): void }>();
  const images = new Set<ImageBitmap>();
  scene.traverse(object => {
    if (!(object instanceof Mesh)) return;
    resources.add(object.geometry);
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      resources.add(material);
      for (const value of Object.values(material)) {
        if (!(value instanceof Texture)) continue;
        resources.add(value);
        if (typeof ImageBitmap !== 'undefined' && value.image instanceof ImageBitmap) images.add(value.image);
      }
    }
  });
  for (const resource of resources) resource.dispose();
  for (const image of images) image.close();
}
