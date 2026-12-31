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
 * the asset as the game draws it (scale of nodes and of referenced assets included): the largest
 * over its triangles, leaving aside the last 2 % of the surface. An imported model often has a few
 * slivers squeezed to nothing in the image; they must not decide its size (docs/225).
 */
export function pictureExtents(asset: MeshAsset, resolve?: AssetResolver) {
  const spans = new Map<AssetMaterial, { area: number; u: number; v: number }[]>();
  for (const item of flattenAsset(asset, resolve).meshes) {
    const { positions } = item.mesh;
    for (const face of item.mesh.faces) {
      const material = item.materials[face.material];
      if (!material || !(material.picture || material.relief) || !face.uvs) continue;
      let list = spans.get(material);
      if (!list) spans.set(material, list = []);
      for (let i = 1; i + 1 < face.verts.length; i++) {
        const span = uvSpan(positions, face.verts, face.uvs, i);
        if (span) list.push(span);
      }
    }
  }
  const extents = new Map<AssetMaterial, { u: number; v: number }>();
  for (const [material, list] of spans) extents.set(material, { u: largest(list, 'u'), v: largest(list, 'v') });
  return extents;
}

/** Metres per UV unit on the triangle (0, i, i + 1) of a face; nothing for a flat one. */
function uvSpan(positions: readonly number[], verts: readonly number[], uvs: readonly number[], i: number) {
  const edge = (k: number) => [0, 1, 2].map(axis => positions[verts[k]! * 3 + axis]! - positions[verts[0]! * 3 + axis]!);
  const a = edge(i);
  const b = edge(i + 1);
  const ua = uvs[i * 2]! - uvs[0]!;
  const va = uvs[i * 2 + 1]! - uvs[1]!;
  const ub = uvs[i * 2 + 2]! - uvs[0]!;
  const vb = uvs[i * 2 + 3]! - uvs[1]!;
  const turn = ua * vb - ub * va;
  const area = Math.hypot(a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!) / 2;
  if (Math.abs(turn) < 1e-12 || area < 1e-12) return undefined;
  const along = (p: number, q: number) => Math.hypot(...a.map((value, axis) => (value * p + b[axis]! * q) / turn));
  return { area, u: along(vb, -va), v: along(-ub, ua) };
}

function largest(list: readonly { area: number; u: number; v: number }[], side: 'u' | 'v') {
  const sorted = [...list].sort((a, b) => b[side] - a[side]);
  let aside = list.reduce((sum, item) => sum + item.area, 0) * 0.02;
  for (const item of sorted) { aside -= item.area; if (aside < 0) return item[side]; }
  return 0;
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
  for (const [material, extent] of pictureExtents(asset, resolve)) if (material.picture) needs.set(material, pictureSize(extent, material.picture?.density));
  return needs;
}

/** A stable key of what a picture draws (same key, same pixels). */
export const pictureKey = (material: AssetMaterial, size: { width: number; height: number }) =>
  `${JSON.stringify(material.picture)}|${material.color}|${size.width}x${size.height}`;

/** The same for its relief, whose strength is not in the image. */
export const reliefKey = (relief: NonNullable<AssetMaterial['relief']>, size: { width: number; height: number }) =>
  `relief|${relief.texture}|${relief.repeat ?? ''}|${size.width}x${size.height}`;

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
