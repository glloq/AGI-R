import { flattenAsset, type AssetMaterial, type AssetResolver, type MeshAsset } from './mesh-asset';
import type { EditableMesh } from '../geometry/mesh';

/**
 * Panneaux image ou texte of the Meshs atelier (lot MR-6, docs/59 § 10). A zone (material) can
 * carry a picture: an image of the Lab's texture store or a short text. Nothing is stored at full
 * size: the picture is drawn at the size the panel shows in the game, from the panel's measured
 * size in the asset and a density (pixels per metre), then written into the published GLB (WebP
 * for an image, PNG for a text). Pure rules here; the drawing lives in the Lab.
 */
export const pictureDensities = {
  light: { label: 'Économe', perMetre: 128 },
  normal: { label: 'Normale', perMetre: 256 },
  fine: { label: 'Fine', perMetre: 512 },
} as const;
export type PictureDensity = keyof typeof pictureDensities;
export const DEFAULT_DENSITY: PictureDensity = 'normal';

/** Sides of a drawn picture, in pixels: a 1 024 px side is the game files' largest (ADR 0099). */
export const PICTURE_LIMITS = { min: 16, max: 1024, text: 120 } as const;

/** Bytes a drawn picture costs once uploaded: RGBA8 and its mipmaps (×4/3). */
export const pictureBytes = (size: { width: number; height: number }) => Math.round(size.width * size.height * 4 * (4 / 3));

/**
 * A flat panel facing +Z, `width` × `height` metres, standing on its lower edge: one quad whose
 * UVs cover the picture once (0..1), on the asset's material `material`.
 */
export function panelMesh(width: number, height: number, material = 0): EditableMesh {
  const x = width / 2;
  return {
    positions: [-x, 0, 0, x, 0, 0, x, height, 0, -x, height, 0],
    faces: [{ id: 0, verts: [0, 1, 2, 3], material, uvs: [0, 0, 1, 0, 1, 1, 0, 1] }],
    nextFace: 1,
  };
}

/** Panel proportions for an image: one metre on its longer side. */
export function panelFor(width: number, height: number) {
  const ratio = width > 0 && height > 0 ? width / height : 1;
  return ratio >= 1 ? { width: 1, height: Math.round((1 / ratio) * 1000) / 1000 } : { width: Math.round(ratio * 1000) / 1000, height: 1 };
}

const clampSide = (value: number) => Math.min(PICTURE_LIMITS.max, Math.max(PICTURE_LIMITS.min, Math.round(value)));

/**
 * Metres covered by one UV unit, along U and along V, on the faces of each picture material of
 * the asset as the game draws it (scale of nodes and of referenced assets included). An edge
 * mostly along U measures U; mostly along V, V. Faces without UVs are not measured.
 */
export function pictureExtents(asset: MeshAsset, resolve?: AssetResolver) {
  const extents = new Map<AssetMaterial, { u: number; v: number }>();
  for (const item of flattenAsset(asset, resolve).meshes) {
    const { positions } = item.mesh;
    for (const face of item.mesh.faces) {
      const material = item.materials[face.material];
      if (!material?.picture || !face.uvs) continue;
      const extent = extents.get(material) ?? { u: 0, v: 0 };
      for (let i = 0; i < face.verts.length; i++) {
        const j = (i + 1) % face.verts.length;
        const a = face.verts[i]! * 3;
        const b = face.verts[j]! * 3;
        const length = Math.hypot(positions[b]! - positions[a]!, positions[b + 1]! - positions[a + 1]!, positions[b + 2]! - positions[a + 2]!);
        const du = Math.abs(face.uvs[j * 2]! - face.uvs[i * 2]!);
        const dv = Math.abs(face.uvs[j * 2 + 1]! - face.uvs[i * 2 + 1]!);
        if (du > dv && du > 1e-6) extent.u = Math.max(extent.u, length / du);
        else if (dv > 1e-6) extent.v = Math.max(extent.v, length / dv);
      }
      extents.set(material, extent);
    }
  }
  return extents;
}

/**
 * Pixel size of a picture: its measured extent × the density, each side between 16 and 1 024 px
 * (proportions kept when the larger side is clamped). An image is never enlarged beyond its own
 * pixels (`source`). A material without a measured extent gets the smallest square.
 */
export function pictureSize(extent: { u: number; v: number } | undefined, density: PictureDensity = DEFAULT_DENSITY, source?: readonly [number, number]) {
  const perMetre = pictureDensities[density].perMetre;
  let width = (extent?.u || extent?.v || 0) * perMetre;
  let height = (extent?.v || extent?.u || 0) * perMetre;
  if (!width || !height) return { width: PICTURE_LIMITS.min * 4, height: PICTURE_LIMITS.min * 4 };
  const caps = [PICTURE_LIMITS.max / Math.max(width, height)];
  if (source) caps.push(source[0] / width, source[1] / height);
  const scale = Math.min(1, ...caps);
  width *= scale;
  height *= scale;
  return { width: clampSide(width), height: clampSide(height) };
}

/** The pictures of an asset, sized for the game: one entry per picture material. */
export function pictureNeeds(asset: MeshAsset, resolve?: AssetResolver) {
  const needs = new Map<AssetMaterial, { width: number; height: number }>();
  for (const [material, extent] of pictureExtents(asset, resolve)) needs.set(material, pictureSize(extent, material.picture?.density));
  return needs;
}

/** A stable key of what a picture draws (same key, same pixels). */
export const pictureKey = (material: AssetMaterial, size: { width: number; height: number }) =>
  `${JSON.stringify(material.picture)}|${material.color}|${size.width}x${size.height}`;

/**
 * Lines and font size of a text panel: the largest size (in pixels) at which the text, wrapped on
 * words, fits 86 % of the picture's width and height. `measure(text, size)` gives a line's width.
 */
export function textLayout(text: string, width: number, height: number, measure: (line: string, size: number) => number) {
  const words = (paragraph: string) => paragraph.split(/\s+/).filter(Boolean);
  const wrap = (size: number) => {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
      let line = '';
      for (const word of words(paragraph)) {
        const tried = line ? `${line} ${word}` : word;
        if (line && measure(tried, size) > width * 0.86) { lines.push(line); line = word; } else line = tried;
      }
      lines.push(line);
    }
    return lines;
  };
  const fits = (size: number) => {
    const lines = wrap(size);
    return lines.length * size * 1.2 <= height * 0.86 && lines.every(line => measure(line, size) <= width * 0.86);
  };
  let low = 4;
  let high = Math.max(low, Math.floor(height * 0.86));
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid; else high = mid - 1;
  }
  return { size: low, lines: wrap(low) };
}
