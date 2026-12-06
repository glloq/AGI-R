import { bundledImages } from '../content/image-library';

/** Pictures to choose from in the Studio: the bundled library first, then imported textures. */
export async function listPictures(): Promise<{ id: string; label: string }[]> {
  const { listTextures } = await import('./texture-store');
  const stored = (await listTextures()).map(texture => ({ id: texture.id, label: texture.label }));
  return [...bundledImages.map(image => ({ id: image.id, label: image.label })), ...stored];
}
