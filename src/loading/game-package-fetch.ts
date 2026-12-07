import { readGamePackage, readPackagedLevel } from '../content/game-package';
import { MAX_LEVEL_FILE_BYTES } from '../content/level-loader';

/** Largest manifest read (a campaign of 64 rooms and their routes stays far below). */
const MAX_MANIFEST_BYTES = 256 * 1024;

async function fetchBytes(url: URL, limit: number, what: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${what} introuvable (${response.status}).`);
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > limit) throw new Error(`${what} : trop lourd.`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > limit) throw new Error(`${what} : trop lourd.`);
  return bytes;
}

/**
 * Fetches the game package at `base` (lot G3, ADR 0103): the manifest, then every level of the
 * campaign in parallel, each checked once (size, current version, room id). The rooms keep the
 * order of the manifest. Throws with a message for the player (« réexportez… » for the author).
 */
export async function fetchGamePackage(base: URL, onLevel?: (loaded: number, total: number) => void) {
  const manifestBytes = await fetchBytes(new URL('campaign.json', base), MAX_MANIFEST_BYTES, 'Campagne');
  const manifest = readGamePackage(JSON.parse(new TextDecoder().decode(manifestBytes)));
  let loaded = 0;
  const levels = await Promise.all(manifest.levels.map(async entry => {
    const bytes = await fetchBytes(new URL(entry.file, base), Math.min(entry.bytes, MAX_LEVEL_FILE_BYTES), `Niveau « ${entry.id} »`);
    const level = readPackagedLevel(entry, bytes);
    onLevel?.(++loaded, manifest.levels.length);
    return level;
  }));
  return { manifest, rooms: levels.map(level => level.room) };
}
