/**
 * Short, stable fingerprint of a JSON value (FNV-1a over its text, 8 hex digits). Not a security
 * hash: it names a state or a document so that two of them can be told apart (replay exports,
 * invalidation of what was computed from a level).
 */
export function fingerprint(value: unknown) {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(value)) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
