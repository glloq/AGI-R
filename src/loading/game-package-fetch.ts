import { readGamePackage, readPackagedLevel } from '../content/game-package';
import { MAX_LEVEL_FILE_BYTES } from '../content/level-loader';

/** Largest manifest read (a campaign of 64 rooms and their routes stays far below). */
const MAX_MANIFEST_BYTES = 256 * 1024;

/** A file already requested (the game asks for its manifest before the engine is loaded, lot NB). */
export interface FetchedFile {
  readonly ok: boolean;
  readonly status: number;
  readonly bytes: Uint8Array;
}

/** Requests a file of the package: its bytes, or its status when the server refused it. */
export async function requestFile(url: URL, signal?: AbortSignal): Promise<FetchedFile> {
  const response = await fetch(url, { signal });
  if (!response.ok) return { ok: false, status: response.status, bytes: new Uint8Array() };
  return { ok: true, status: response.status, bytes: new Uint8Array(await response.arrayBuffer()) };
}

function checked(file: FetchedFile, limit: number, what: string) {
  if (!file.ok) throw new Error(`${what} introuvable (${file.status}).`);
  if (file.bytes.byteLength > limit) throw new Error(`${what} : trop lourd.`);
  return file.bytes;
}

async function fetchBytes(url: URL, limit: number, what: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${what} introuvable (${response.status}).`);
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > limit) throw new Error(`${what} : trop lourd.`);
  return checked({ ok: true, status: response.status, bytes: new Uint8Array(await response.arrayBuffer()) }, limit, what);
}

/** Gives the page a turn (a frame of the boot screen) between two long synchronous checks. */
const nextTask = () => new Promise<void>(resolve => setTimeout(resolve, 0));

/**
 * Fetches the game package at `base` (lot G3, ADR 0103): the manifest, then every level of the
 * campaign, downloaded in parallel and each checked once (size, current version, room id), one at
 * a time with a turn of the page between two (lot NB: the boot screen keeps drawing during the
 * checks). The rooms keep the order of the manifest. Throws with a message for the player
 * (« réexportez… » for the author). `manifest`: the manifest already requested by the page.
 */
export async function fetchGamePackage(base: URL, onLevel?: (loaded: number, total: number) => void, options: { signal?: AbortSignal; manifest?: Promise<FetchedFile> } = {}) {
  const { signal } = options;
  const manifestBytes = options.manifest
    ? checked(await options.manifest, MAX_MANIFEST_BYTES, 'Campagne')
    : await fetchBytes(new URL('campaign.json', base), MAX_MANIFEST_BYTES, 'Campagne', signal);
  const manifest = readGamePackage(JSON.parse(new TextDecoder().decode(manifestBytes)));
  const downloads = manifest.levels.map(entry => fetchBytes(new URL(entry.file, base), Math.min(entry.bytes, MAX_LEVEL_FILE_BYTES), `Niveau « ${entry.id} »`, signal));
  // A failed download is reported when its turn comes, never as an unhandled rejection.
  for (const download of downloads) download.catch(() => undefined);
  const rooms = [];
  for (const [index, entry] of manifest.levels.entries()) {
    const bytes = await downloads[index]!;
    signal?.throwIfAborted();
    await nextTask();
    rooms.push(readPackagedLevel(entry, bytes).room);
    onLevel?.(index + 1, manifest.levels.length);
  }
  return { manifest, rooms };
}
