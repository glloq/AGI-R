import * as z from 'zod/mini';
import manifest from './images/posters.json';
import { POSTER_ID } from './surface-materials';

/**
 * Affiches du jeu (docs/59 § 7 ter): illustrations bundled with the game, next to the image
 * library but loaded on demand — this module and its files never weigh on the game's first load.
 * Each file was reduced to 512 px at most on its longer side and written in WebP (quality 85),
 * the original PNGs staying in the repository's history (tools/optimize-posters.py).
 */
export const POSTER_LIBRARY_VERSION = 1;

const posterSchema = z.strictObject({
  id: z.string().check(z.regex(POSTER_ID), z.maxLength(48)),
  label: z.string().check(z.minLength(1), z.maxLength(80)),
  file: z.string().check(z.regex(/^poster-[a-z0-9-]+\.webp$/)),
  width: z.number().check(z.int(), z.positive(), z.lte(512)),
  height: z.number().check(z.int(), z.positive(), z.lte(512)),
});
export type Poster = z.infer<typeof posterSchema>;

export const posters: readonly Poster[] = z.strictObject({
  version: z.literal(POSTER_LIBRARY_VERSION),
  posters: z.array(posterSchema),
}).check(z.refine(library => new Set(library.posters.map(poster => poster.id)).size === library.posters.length, 'Identifiant d’affiche dupliqué.')).parse(manifest).posters;

const byId = new Map(posters.map(poster => [poster.id, poster]));
/** Longest side of the small copy of a poster: what the atlas of the walls shows of it (decal.ts). */
export const POSTER_SMALL = 244;
/** A poster, or its small copy (`images/small-avif/`, and `images/small/` for `poster-webp.ts`; same name). */
export function poster(id: string, small = false): Poster | undefined {
  const found = byId.get(id);
  if (!found || !small) return found;
  const scale = POSTER_SMALL / Math.max(found.width, found.height);
  return { ...found, width: Math.round(found.width * scale), height: Math.round(found.height * scale) };
}

/** URLs of the poster files (hashed by Vite), known only once this module is loaded. */
const files = import.meta.glob<string>('./images/poster-*.webp', { query: '?url', import: 'default', eager: true });
const smallFiles = import.meta.glob<string>('./images/small-avif/poster-*.avif', { query: '?url&no-inline', import: 'default', eager: true });
/** The small copies are AVIF, nearly half the weight of WebP (docs/153, OPTIM-7); a browser that cannot read them asks `poster-webp.ts`. */
export const posterUrl = (id: string, small = false) => {
  const found = byId.get(id);
  return found && (small ? smallFiles[`./images/small-avif/${found.file.replace(/webp$/, 'avif')}`] : files[`./images/${found.file}`]);
};
