import * as z from 'zod/mini';
import manifest from './images/library.json';
import { IMAGE_ID } from './surface-materials';

/**
 * Images bundled with the game: versioned manifest, stable ids (`img-…`), PNG files next to it.
 * Rooms refer to them by id like imported textures; the files load only when a room shows one.
 * A `recipe` says how an image was made (visual secrets: tools/generate-visual-secrets.mjs).
 */
export const IMAGE_LIBRARY_VERSION = 1;

const imageSchema = z.strictObject({
  id: z.string().check(z.regex(IMAGE_ID), z.maxLength(48)),
  label: z.string().check(z.minLength(1), z.maxLength(80)),
  file: z.string().check(z.regex(/^[a-z0-9-]+\.png$/)),
  width: z.number().check(z.int(), z.positive(), z.lte(2048)),
  height: z.number().check(z.int(), z.positive(), z.lte(2048)),
  recipe: z.optional(z.strictObject({
    secret: z.string().check(z.minLength(1), z.maxLength(4)),
    kind: z.enum(['share', 'moire']),
    seed: z.string().check(z.minLength(1), z.maxLength(80)),
    part: z.enum(['a', 'b']),
    scale: z.number().check(z.int(), z.positive(), z.lte(64)),
  })),
});

export type BundledImage = z.infer<typeof imageSchema>;

const librarySchema = z.strictObject({
  version: z.literal(IMAGE_LIBRARY_VERSION),
  images: z.array(imageSchema),
}).check(z.refine(library => new Set(library.images.map(image => image.id)).size === library.images.length, 'Identifiant d’image dupliqué.'));

export const bundledImages: readonly BundledImage[] = librarySchema.parse(manifest).images;
const byId = new Map(bundledImages.map(image => [image.id, image]));

export function bundledImage(id: string) {
  return byId.get(id);
}
