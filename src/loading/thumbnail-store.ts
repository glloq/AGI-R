import { runAssets } from './asset-db';

/**
 * The catalogue pictures of one build, kept between visits (lot OP-11, docs/61 § 16): drawing them
 * took a WebGL context of its own, two dozen shader programs and some 0.7 s of the Lab's opening at
 * every visit. One record, replaced when the build changes: a picture never outlives the kit that
 * drew it. Storage refused or full: the pictures are drawn again, nothing else changes.
 */
const KEY = 'pictures';

interface StoredPictures {
  readonly build: string;
  readonly pictures: Readonly<Record<string, string>>;
}

export async function readThumbnails(build: string): Promise<Map<string, string>> {
  if (typeof indexedDB === 'undefined') return new Map();
  try {
    const stored = await runAssets<StoredPictures | undefined>('thumbnails', 'readonly', store => store.get(KEY));
    return stored?.build === build ? new Map(Object.entries(stored.pictures)) : new Map();
  } catch {
    return new Map();
  }
}

export async function writeThumbnails(build: string, pictures: ReadonlyMap<string, string>) {
  if (typeof indexedDB === 'undefined') return;
  try {
    await runAssets('thumbnails', 'readwrite', store => store.put({ build, pictures: Object.fromEntries(pictures) } satisfies StoredPictures, KEY));
  } catch {
    // Quota or private browsing: the next visit draws them again.
  }
}
