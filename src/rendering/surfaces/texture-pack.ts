import { CanvasTexture, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, Texture, type Object3D } from 'three';
import { validateGlb } from '../glb-core';
import { TEXTURE_ID } from '../../content/surface-materials';
import { MAX_TEXTURES, MAX_TEXTURE_SIZE, textureLabel } from '../../content/texture-import';

export const TEXTURE_PACK_VERSION = 1;

/** A picture to export: the stored id stays attached to the plane that shows it. */
export interface PackTexture {
  readonly id: string;
  readonly label: string;
  readonly image: HTMLCanvasElement;
}

/**
 * Texture pack for Blender: one 1 m plane per texture (laid out in a row, upright, facing +Z),
 * its picture as base colour. Root extras carry the stable id: repaint the image in Blender and
 * re-import, every room using that id picks up the new picture.
 */
export async function exportTexturePack(textures: readonly PackTexture[]) {
  if (!textures.length) throw new Error('Aucune texture importée à exporter.');
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const owned: { dispose(): void }[] = [];
  const nodes: Object3D[] = [];
  try {
    textures.forEach((texture, index) => {
      const map = new CanvasTexture(texture.image);
      map.colorSpace = SRGBColorSpace;
      const aspect = texture.image.width / texture.image.height;
      const geometry = new PlaneGeometry(aspect >= 1 ? 1 : aspect, aspect >= 1 ? 1 / aspect : 1);
      const material = new MeshStandardMaterial({ map, roughness: 0.9 });
      material.name = texture.label;
      owned.push(map, geometry, material);
      const mesh = new Mesh(geometry, material);
      mesh.name = `${texture.id} ${texture.label}`;
      mesh.position.set(index * 1.25, 0.5, 0);
      mesh.userData = { agirTexture: texture.id, agirTextureVersion: TEXTURE_PACK_VERSION, agirLabel: texture.label };
      nodes.push(mesh);
    });
    const result = await new GLTFExporter().parseAsync(nodes, { binary: true, onlyVisible: false });
    if (!(result instanceof ArrayBuffer)) throw new Error('Échec de l’export binaire GLB.');
    return result;
  } finally {
    for (const resource of owned) resource.dispose();
  }
}

/** A picture read from a pack, re-encoded as PNG: ready for the texture store. */
export interface ImportedTexture {
  readonly id?: string;
  readonly label: string;
  readonly png: Blob;
}

function toCanvas(image: unknown) {
  const source = image as CanvasImageSource & { width: number; height: number };
  if (!source || !(source.width > 0) || !(source.height > 0)) throw new Error('Texture sans image.');
  if (source.width > MAX_TEXTURE_SIZE || source.height > MAX_TEXTURE_SIZE) throw new Error(`Texture supérieure à ${MAX_TEXTURE_SIZE} pixels de côté.`);
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d')?.drawImage(source, 0, 0);
  return canvas;
}

/**
 * Reads a texture pack edited in Blender. Planes keep their `agirTexture` id; a textured mesh
 * added without one becomes a new texture (id from its content). Unknown data is ignored.
 */
export async function parseTexturePack(bytes: ArrayBuffer): Promise<ImportedTexture[]> {
  validateGlb(bytes);
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  const found: { id?: string; label: string; image: unknown }[] = [];
  const seen = new Set<string>();
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const material = Array.isArray(node.material) ? node.material[0] : node.material;
    const map: unknown = material?.map;
    if (!(map instanceof Texture)) return;
    // Blender may wrap a multi-primitive mesh in a group: the extras then sit on an ancestor.
    let holder: Object3D | null = node;
    while (holder && holder.userData.agirTexture === undefined) holder = holder.parent;
    const extras = (holder ?? node).userData as { agirTexture?: unknown; agirLabel?: unknown };
    const id = extras.agirTexture;
    if (id !== undefined && (typeof id !== 'string' || !TEXTURE_ID.test(id))) throw new Error(`Identifiant de texture invalide : ${String(id)}`);
    if (id !== undefined) {
      if (seen.has(id)) throw new Error(`Texture dupliquée dans le pack : ${id}`);
      seen.add(id);
    }
    const label = typeof extras.agirLabel === 'string' ? extras.agirLabel : (holder ?? node).name;
    found.push({ id: id as string | undefined, label: textureLabel(label), image: map.image });
  });
  if (!found.length) throw new Error('Aucune texture trouvée dans ce pack.');
  if (found.length > MAX_TEXTURES) throw new Error(`Au plus ${MAX_TEXTURES} textures par pack.`);
  const result: ImportedTexture[] = [];
  for (const item of found) {
    const canvas = toCanvas(item.image);
    const png = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Encodage PNG impossible.')), 'image/png'));
    result.push({ id: item.id, label: item.label, png });
  }
  return result;
}
