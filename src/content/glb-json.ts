/**
 * Byte-level reading and rewriting of the JSON chunk of a GLB 2.0 file, without Three.js: the
 * binary chunk (geometry, textures, animations) is copied untouched, so writing the AGI-R
 * manifest into the extras loses nothing of what Blender exported.
 */
const MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;

export type GltfJson = Record<string, unknown> & {
  scene?: number;
  scenes?: { nodes?: number[]; extras?: Record<string, unknown> }[];
  nodes?: { name?: string; children?: number[]; extras?: Record<string, unknown>; mesh?: number }[];
  animations?: { name?: string }[];
};

export function readGlbJson(bytes: ArrayBuffer | Uint8Array): GltfJson {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const data = new DataView(view.buffer, view.byteOffset, view.byteLength);
  if (view.byteLength < 20 || data.getUint32(0, true) !== MAGIC || data.getUint32(4, true) !== 2) throw new Error('En-tête GLB 2.0 invalide.');
  const length = data.getUint32(12, true);
  if (data.getUint32(16, true) !== JSON_CHUNK || 20 + length > view.byteLength) throw new Error('Bloc JSON du GLB invalide.');
  const json: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(view.subarray(20, 20 + length)));
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('Bloc JSON du GLB invalide.');
  return json as GltfJson;
}

/** The same GLB with another JSON chunk (padded with spaces to 4 bytes, as the format asks). */
export function writeGlbJson(bytes: ArrayBuffer | Uint8Array, json: GltfJson): Uint8Array<ArrayBuffer> {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const data = new DataView(view.buffer, view.byteOffset, view.byteLength);
  readGlbJson(view);
  const oldLength = data.getUint32(12, true);
  const rest = view.subarray(20 + oldLength);
  const encoded = new TextEncoder().encode(JSON.stringify(json));
  const padded = Math.ceil(encoded.byteLength / 4) * 4;
  const output = new Uint8Array(20 + padded + rest.byteLength);
  const out = new DataView(output.buffer);
  out.setUint32(0, MAGIC, true);
  out.setUint32(4, 2, true);
  out.setUint32(8, output.byteLength, true);
  out.setUint32(12, padded, true);
  out.setUint32(16, JSON_CHUNK, true);
  output.set(encoded, 20);
  output.fill(0x20, 20 + encoded.byteLength, 20 + padded);
  output.set(rest, 20 + padded);
  return output;
}

/** Root nodes of the default scene. */
export function rootNodes(json: GltfJson) {
  const scene = json.scenes?.[json.scene ?? 0];
  return scene?.nodes ?? [];
}
