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
export const poster = (id: string) => byId.get(id);

/** URLs of the poster files (hashed by Vite), known only once this module is loaded. */
const files = import.meta.glob<string>('./images/poster-*.webp', { query: '?url', import: 'default', eager: true });
export const posterUrl = (id: string) => { const found = byId.get(id); return found ? files[`./images/${found.file}`] : undefined; };
