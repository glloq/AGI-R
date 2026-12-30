import type { Material } from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

/**
 * The images of a GLB opened for editing (docs/225): which image each material shows, read from
 * the file itself (its original bytes, never re-encoded by a decoder), and how its UVs reach it.
 * Pure reading: the atelier keeps the images (`PictureKeeper`), so nothing here needs a browser.
 */
export interface GlbPicture {
  readonly bytes: Uint8Array;
  readonly label: string;
  /** Linear factor the file multiplies the image by. */
  readonly tint: readonly [number, number, number];
  /** The file lets the image's transparency show (cut out or blended). */
  readonly alpha: 'mask' | 'blend' | undefined;
}

export interface KeptPicture {
  /** Its id in the Lab's texture store. */
  readonly texture: string;
  /** Mean colour, sRGB 0xRRGGBB: the zone's colour wherever the image is not shown. */
  readonly color: number;
  /** Part of the image is empty: the zone is cut out along it. */
  readonly cutout: boolean;
}

export interface PictureKeeper {
  keep(picture: GlbPicture): Promise<KeptPicture>;
  /** Mean of the raw red, green and blue values, 0..1 (roughness and metalness images). */
  mean(bytes: Uint8Array): Promise<readonly [number, number, number]>;
  has(texture: string): Promise<boolean>;
  /** Keeps under its old id an image read back from a published model (written upside down there, a relief's green too). */
  restore(texture: string, bytes: Uint8Array, label: string, relief?: boolean): Promise<void>;
}

interface TextureInfo { index: number; texCoord?: number; extensions?: Record<string, { offset?: number[]; rotation?: number; scale?: number[]; texCoord?: number } | undefined> }
interface JsonMaterial {
  name?: string;
  alphaMode?: string;
  doubleSided?: boolean;
  pbrMetallicRoughness?: { baseColorTexture?: TextureInfo; baseColorFactor?: number[]; metallicRoughnessTexture?: TextureInfo; roughnessFactor?: number; metallicFactor?: number };
  normalTexture?: TextureInfo & { scale?: number };
  occlusionTexture?: TextureInfo;
  emissiveTexture?: TextureInfo;
  emissiveFactor?: number[];
}
interface Json {
  materials?: JsonMaterial[];
  textures?: { source?: number; sampler?: number; extensions?: Record<string, { source?: number } | undefined> }[];
  images?: { name?: string; bufferView?: number }[];
  samplers?: { wrapS?: number; wrapT?: number }[];
}

export interface MaterialPictures {
  /** The image shown, if any. */
  readonly shown: { readonly info: TextureInfo; readonly tint: readonly [number, number, number]; readonly glowing: boolean } | undefined;
  /** What lays the zone's UVs: its image, else its relief. */
  readonly main: TextureInfo | undefined;
  readonly alpha: GlbPicture['alpha'];
  /** Geometry attribute of its UVs. */
  readonly attribute: string;
  /** How the image goes on beyond its edges. */
  readonly wrap: 'tile' | 'mirror' | undefined;
  readonly shine: { readonly info: TextureInfo; readonly roughness: number; readonly metalness: number } | undefined;
  /** Relief (normal map), when the file lays it by the image's own UVs. */
  readonly relief: { readonly info: TextureInfo; readonly strength: number } | undefined;
  readonly emissiveImage: boolean;
  readonly doubleSided: boolean;
  /** Images of the file Meshs has no use for. */
  readonly dropped: readonly string[];
}

const jsonOf = (gltf: GLTF) => gltf.parser.json as Json;
const rgb = (factor: number[] | undefined): [number, number, number] => [factor?.[0] ?? 1, factor?.[1] ?? 1, factor?.[2] ?? 1];
const CLAMP = 33071;
const MIRROR = 33648;

function fileMaterial(gltf: GLTF, material: Material) {
  const index = gltf.parser.associations.get(material)?.materials;
  return index === undefined ? undefined : jsonOf(gltf).materials?.[index];
}

export function materialPictures(gltf: GLTF, material: Material): MaterialPictures | undefined {
  const source = fileMaterial(gltf, material);
  if (!source) return undefined;
  const pbr = source.pbrMetallicRoughness ?? {};
  const shown = pbr.baseColorTexture ? { info: pbr.baseColorTexture, tint: rgb(pbr.baseColorFactor), glowing: false }
    // A screen lit by its image alone: that image is what one sees.
    : source.emissiveTexture ? { info: source.emissiveTexture, tint: rgb(source.emissiveFactor), glowing: true } : undefined;
  // One set of UVs per zone: a relief laid otherwise than the image would slide on it.
  const normal = source.normalTexture;
  const laid = (info: TextureInfo) => JSON.stringify([info.extensions?.KHR_texture_transform?.texCoord ?? info.texCoord ?? 0, info.extensions?.KHR_texture_transform?.offset ?? [0, 0], info.extensions?.KHR_texture_transform?.scale ?? [1, 1], info.extensions?.KHR_texture_transform?.rotation ?? 0]);
  const relief = normal && (!shown || laid(shown.info) === laid(normal)) ? { info: normal, strength: Math.min(4, Math.max(0, normal.scale ?? 1)) } : undefined;
  const main = shown?.info ?? relief?.info;
  const sampler = main ? jsonOf(gltf).samplers?.[jsonOf(gltf).textures?.[main.index]?.sampler ?? -1] : undefined;
  const modes = [sampler?.wrapS, sampler?.wrapT];
  return {
    shown, relief, main,
    alpha: source.alphaMode === 'MASK' ? 'mask' : source.alphaMode === 'BLEND' ? 'blend' : undefined,
    attribute: (set => (set ? `uv${set}` : 'uv'))(main?.extensions?.KHR_texture_transform?.texCoord ?? main?.texCoord ?? 0),
    wrap: modes.includes(MIRROR) ? 'mirror' : modes.every(mode => mode === CLAMP) ? undefined : 'tile',
    shine: pbr.metallicRoughnessTexture ? { info: pbr.metallicRoughnessTexture, roughness: pbr.roughnessFactor ?? 1, metalness: pbr.metallicFactor ?? 1 } : undefined,
    emissiveImage: !!source.emissiveTexture,
    doubleSided: !!source.doubleSided,
    dropped: [
      ...(normal && !relief ? ['relief posé autrement que l’image'] : []), ...(source.occlusionTexture ? ['ombres (occlusion)'] : []),
      ...(source.emissiveTexture && !shown?.glowing ? ['lumière (emission)'] : []),
    ],
  };
}

/** The bytes and name of the image a texture shows, as stored in the file. */
export async function imageBytes(gltf: GLTF, info: TextureInfo): Promise<{ bytes: Uint8Array; name: string } | undefined> {
  const json = jsonOf(gltf);
  const texture = json.textures?.[info.index];
  const index = texture?.extensions?.EXT_texture_webp?.source ?? texture?.source;
  const image = index === undefined ? undefined : json.images?.[index];
  if (image?.bufferView === undefined) return undefined;
  const view = await gltf.parser.getDependency('bufferView', image.bufferView) as ArrayBuffer;
  return { bytes: new Uint8Array(view), name: image.name ?? '' };
}

/**
 * UVs as Meshs keeps them: the file's own offset, rotation and scale (`KHR_texture_transform`)
 * applied, and V counted from the bottom of the image (glTF counts it from the top).
 */
export function labUvs(uvs: ArrayLike<number>, info?: TextureInfo): number[] {
  const transform = info?.extensions?.KHR_texture_transform;
  const [ox = 0, oy = 0] = transform?.offset ?? [];
  const [sx = 1, sy = 1] = transform?.scale ?? [];
  const c = Math.cos(transform?.rotation ?? 0);
  const s = Math.sin(transform?.rotation ?? 0);
  const out: number[] = [];
  for (let i = 0; i + 1 < uvs.length; i += 2) {
    const u = uvs[i]! * sx;
    const v = uvs[i + 1]! * sy;
    out.push(ox + c * u + s * v, 1 - (oy - s * u + c * v));
  }
  return out;
}

/** Image shown by the only material of that name, for a published model opened again elsewhere. */
export async function namedImage(gltf: GLTF, name: string, relief = false) {
  const found = (jsonOf(gltf).materials ?? []).filter(material => material.name === name);
  const info = found.length === 1 ? (relief ? found[0]!.normalTexture : found[0]!.pbrMetallicRoughness?.baseColorTexture) : undefined;
  return info ? imageBytes(gltf, info) : undefined;
}
