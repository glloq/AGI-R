import { CanvasTexture, MirroredRepeatWrapping, NoColorSpace, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';
import { pictureBytes, pictureExtents, pictureKey, pictureSize, reliefKey, textLayout } from '../../content/mesh-asset-pictures';
import type { AssetMaterial, AssetResolver, MeshAsset } from '../../content/mesh-asset';
import type { PictureMaps } from '../../rendering/mesh-asset/three-asset';
import { textureImage } from '../../loading/texture-store';
import { shrink } from '../../loading/game-images';
import { POSTER_ID } from '../../content/surface-materials';

/**
 * Panneaux image ou texte (lot MR-6, docs/59 § 10): the pictures drawn at the size the game shows
 * them. An image of the texture store is reduced by halves (the game-image tool, ADR 0099) to the
 * panel's measured size × density, never enlarged, and written as WebP in the GLB; a text is drawn
 * at that size and written as PNG (sharp edges). The view shows exactly what the game will get.
 */
const hex = (value: number) => `#${value.toString(16).padStart(6, '0')}`;

/** Decoded images of the texture store, kept while the atelier is open (originals, not resized). */
const sources = new Map<string, Promise<HTMLCanvasElement | undefined>>();
/** Pixel sizes of the decoded images: the cost and the view size a picture from them. */
const sourceSizes = new Map<string, readonly [number, number]>();
const sourceOf = (id: string) => {
  let found = sources.get(id);
  if (!found) {
    found = (POSTER_ID.test(id) ? import('../../loading/pictures').then(module => module.pictureImage(id)) : textureImage(id)).then(canvas => { if (canvas) sourceSizes.set(id, [canvas.width, canvas.height]); return canvas; }, () => undefined);
    sources.set(id, found);
  }
  return found;
};

/** Size of a stored image once decoded here, else undefined. */
export const sourceSize = (id: string) => sourceSizes.get(id);

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** The text of a panel, as large as it fits, centred, in `ink` on the zone's colour. */
export function drawText(material: AssetMaterial, size: { width: number; height: number }) {
  const picture = material.picture;
  const canvas = canvasOf(size.width, size.height);
  const context = canvas.getContext('2d')!;
  context.fillStyle = hex(material.color);
  context.fillRect(0, 0, size.width, size.height);
  if (picture?.kind !== 'text') return canvas;
  const font = (pixels: number) => `600 ${pixels}px system-ui, "Segoe UI", Arial, sans-serif`;
  const layout = textLayout(picture.text, size.width, size.height, (line, pixels) => { context.font = font(pixels); return context.measureText(line).width; });
  context.font = font(layout.size);
  context.fillStyle = hex(picture.ink);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const step = layout.size * 1.2;
  const top = size.height / 2 - ((layout.lines.length - 1) * step) / 2;
  layout.lines.forEach((line, index) => context.fillText(line, size.width / 2, top + index * step));
  return canvas;
}

/** The picture of one material at the game's size (`whole`: an image as imported), or undefined (image missing from this browser). */
export async function drawPicture(material: AssetMaterial, extent: { u: number; v: number } | undefined, whole = false) {
  const picture = material.picture;
  if (!picture) return undefined;
  if (picture.kind === 'text') {
    const size = pictureSize(extent, picture.density);
    return { canvas: drawText(material, size), mime: 'image/png' as const };
  }
  const source = await sourceOf(picture.texture);
  if (!source) return undefined;
  if (whole) return { canvas: source, mime: 'image/png' as const };
  const size = pictureSize(extent, picture.density, [source.width, source.height]);
  const canvas = source.width === size.width && source.height === size.height ? source : shrink(source, size.width, size.height);
  return { canvas, mime: 'image/webp' as const };
}

/** The relief of one material, reduced like a picture. */
async function drawRelief(relief: NonNullable<AssetMaterial['relief']>, extent: { u: number; v: number } | undefined, whole = false) {
  const source = await sourceOf(relief.texture);
  if (!source) return undefined;
  const size = pictureSize(extent, relief.density, [source.width, source.height]);
  return { canvas: whole || source.width === size.width && source.height === size.height ? source : shrink(source, size.width, size.height), mime: whole ? 'image/png' as const : 'image/webp' as const };
}

function textureOf(drawn: { canvas: HTMLCanvasElement; mime: 'image/png' | 'image/webp' }, material: AssetMaterial, part?: 'relief') {
  const texture = new CanvasTexture(drawn.canvas);
  texture.colorSpace = part ? NoColorSpace : SRGBColorSpace;
  // GLTFExporter writes the image in this format (EXT_texture_webp for WebP).
  texture.userData.mimeType = drawn.mime;
  texture.anisotropy = 4;
  const repeat = part ? material.relief?.repeat : material.picture?.kind === 'image' ? material.picture.repeat : undefined;
  if (repeat) texture.wrapS = texture.wrapT = repeat === 'mirror' ? MirroredRepeatWrapping : RepeatWrapping;
  return texture;
}

/** The pictures of an asset for publishing; `dispose` once the GLB is written. */
export async function preparePictures(asset: MeshAsset, resolve?: AssetResolver, whole = false) {
  const extents = pictureExtents(asset, resolve);
  const made = new Map<AssetMaterial, Texture>();
  const reliefs = new Map<AssetMaterial, Texture>();
  const missing: string[] = [];
  for (const [material, extent] of extents) {
    if (material.picture) {
      const drawn = await drawPicture(material, extent, whole);
      if (drawn) made.set(material, textureOf(drawn, material)); else missing.push(material.label);
    }
    if (material.relief) {
      const drawn = await drawRelief(material.relief, extent, whole);
      if (drawn) reliefs.set(material, textureOf(drawn, material, 'relief')); else missing.push(`${material.label} (relief)`);
    }
  }
  const maps: PictureMaps = (material, part) => (part ? reliefs : made).get(material);
  const sizes = [...made.values(), ...reliefs.values()].map(texture => ({ width: (texture.image as HTMLCanvasElement).width, height: (texture.image as HTMLCanvasElement).height }));
  return { maps, sizes, missing, dispose: () => { for (const texture of [...made.values(), ...reliefs.values()]) texture.dispose(); } };
}

/** What the asset's pictures cost (pixels drawn, memory once uploaded), measured as published. */
let lastCost: { asset: MeshAsset; known: number; cost: { bytes: number; sizes: { width: number; height: number }[] } } | undefined;

export function pictureCost(asset: MeshAsset, resolve?: AssetResolver) {
  if (!asset.materials.some(material => material.picture || material.relief) && !asset.nodes.some(node => node.asset)) return { bytes: 0, sizes: [] };
  if (lastCost?.asset === asset && lastCost.known === sourceSizes.size) return lastCost.cost;
  let bytes = 0;
  const sizes: { width: number; height: number }[] = [];
  for (const [material, extent] of pictureExtents(asset, resolve)) {
    const { picture, relief } = material;
    for (const size of [
      ...(picture ? [pictureSize(extent, picture.density, picture.kind === 'image' ? sourceSize(picture.texture) : undefined)] : []),
      ...(relief ? [pictureSize(extent, relief.density, sourceSize(relief.texture))] : []),
    ]) {
      sizes.push(size);
      bytes += pictureBytes(size);
    }
  }
  lastCost = { asset, known: sourceSizes.size, cost: { bytes, sizes } };
  return lastCost.cost;
}

/**
 * The view's pictures: drawn once per key (what they show and at which size), asynchronously;
 * `ready` is called when a new one can be drawn. Pictures not used by the last asset are freed.
 */
export class PictureCache {
  private readonly drawn = new Map<string, Texture | 'pending' | 'missing'>();
  private memo: { asset: MeshAsset; extents: Map<AssetMaterial, { u: number; v: number }> } | undefined;

  /** Pictures kept at most (a texture is freed when the view no longer uses it: its key changed). */
  static readonly KEPT = 24;

  constructor(private readonly ready: () => void) {}

  provider(asset: MeshAsset, resolve?: AssetResolver): PictureMaps | undefined {
    if (!asset.materials.some(material => material.picture || material.relief) && !asset.nodes.some(node => node.asset)) return undefined;
    return (material, part) => {
      const relief = part && material.relief;
      if (!(part ? relief : material.picture)) return undefined;
      if (this.memo?.asset !== asset) this.memo = { asset, extents: pictureExtents(asset, resolve) };
      const extent = this.memo.extents.get(material);
      const id = relief ? relief.texture : material.picture?.kind === 'image' ? material.picture.texture : undefined;
      const source = id ? sourceSize(id) : undefined;
      const size = pictureSize(extent, relief ? relief.density : material.picture?.density, source);
      const key = relief ? reliefKey(relief, size) : pictureKey(material, size);
      const found = this.drawn.get(key);
      if (found === 'pending' || found === 'missing') return undefined;
      if (found) return found;
      this.drawn.set(key, 'pending');
      void (relief ? drawRelief(relief, extent) : drawPicture(material, extent)).then(drawn => {
        if (!source && id && sourceSize(id)) {
          // The key holds the image's own size, known now: drawn again under its real key.
          this.drawn.delete(key);
          this.ready();
          return;
        }
        this.drawn.set(key, drawn ? textureOf(drawn, material, part) : 'missing');
        // A text typed letter by letter leaves pictures behind: the oldest are freed.
        while (this.drawn.size > PictureCache.KEPT) {
          const [oldest, value] = this.drawn.entries().next().value!;
          if (typeof value === 'object') value.dispose();
          this.drawn.delete(oldest);
        }
        this.ready();
      });
      return undefined;
    };
  }

  dispose() {
    for (const value of this.drawn.values()) if (typeof value === 'object') value.dispose();
    this.drawn.clear();
  }
}

