/**
 * The smallest ZIP the game package needs (ADR 0104): files stored without compression (the
 * levels are small JSON, their images already compressed), one archive any system unpacks. No
 * dependency. Writing is deterministic (fixed date); reading accepts stored entries only and checks
 * every size, offset and CRC before a byte is used.
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Most entries and largest archive read (a game ready to host: its engine, a manifest and 64 levels at most). */
export const ZIP_LIMITS = { entries: 1024, bytes: 256 * 1024 * 1024 } as const;
/** 1980-01-01 00:00, the earliest DOS date: same files, same archive. */
const DOS_TIME = 0;
const DOS_DATE = (0 << 9) | (1 << 5) | 1;
const NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,199}$/;

/** Writes the files, in the order given, as a ZIP archive (stored, UTF-8 names). */
export function writeZip(files: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [name, bytes] of files) {
    if (!NAME.test(name) || name.includes('..')) throw new Error(`Nom de fichier refusé dans l’archive : ${name}`);
    const encoded = encoder.encode(name);
    const crc = crc32(bytes);
    const local = new Uint8Array(30 + encoded.length + bytes.length);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint16(6, 0x0800, true); // UTF-8 names
    view.setUint16(8, 0, true); // stored
    view.setUint16(10, DOS_TIME, true);
    view.setUint16(12, DOS_DATE, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, bytes.length, true);
    view.setUint32(22, bytes.length, true);
    view.setUint16(26, encoded.length, true);
    local.set(encoded, 30);
    local.set(bytes, 30 + encoded.length);
    const central = new Uint8Array(46 + encoded.length);
    const entry = new DataView(central.buffer);
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(8, 0x0800, true);
    entry.setUint16(10, 0, true);
    entry.setUint16(12, DOS_TIME, true);
    entry.setUint16(14, DOS_DATE, true);
    entry.setUint32(16, crc, true);
    entry.setUint32(20, bytes.length, true);
    entry.setUint32(24, bytes.length, true);
    entry.setUint16(28, encoded.length, true);
    entry.setUint32(42, offset, true);
    central.set(encoded, 46);
    locals.push(local);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const view = new DataView(end.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(8, files.size, true);
  view.setUint16(10, files.size, true);
  view.setUint32(12, centralSize, true);
  view.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + end.length);
  let at = 0;
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Reads a ZIP archive of stored files (what `writeZip` writes, or any archive « without compression »). */
export function readZip(bytes: Uint8Array): Map<string, Uint8Array> {
  const invalid = (what: string) => new Error(`Archive .zip invalide : ${what}.`);
  if (bytes.byteLength > ZIP_LIMITS.bytes) throw invalid('trop lourde');
  if (bytes.byteLength < 22) throw invalid('trop courte');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end record: last 22 bytes, or before a comment of 65 535 bytes at most.
  let end = -1;
  for (let at = bytes.byteLength - 22; at >= Math.max(0, bytes.byteLength - 22 - 0xffff); at--) {
    if (view.getUint32(at, true) === 0x06054b50) {
      end = at;
      break;
    }
  }
  if (end < 0) throw invalid('fin introuvable');
  const count = view.getUint16(end + 10, true);
  const centralSize = view.getUint32(end + 12, true);
  const centralOffset = view.getUint32(end + 16, true);
  if (count > ZIP_LIMITS.entries) throw invalid('trop de fichiers');
  if (centralOffset + centralSize > end) throw invalid('répertoire hors du fichier');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const files = new Map<string, Uint8Array>();
  let at = centralOffset;
  for (let index = 0; index < count; index++) {
    if (at + 46 > end || view.getUint32(at, true) !== 0x02014b50) throw invalid('répertoire');
    const flags = view.getUint16(at + 8, true);
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 20, true);
    const stored = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    if (at + 46 + nameLength > end) throw invalid('nom hors du fichier');
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extra + comment;
    if (name.endsWith('/')) continue;
    if (flags & 1) throw invalid(`${name} chiffré`);
    if (method !== 0 || size !== stored) throw invalid(`${name} compressé : enregistrez l’archive « sans compression »`);
    if (!NAME.test(name) || name.includes('..')) throw invalid(`nom refusé ${name}`);
    if (local + 30 > centralOffset || view.getUint32(local, true) !== 0x04034b50) throw invalid(`${name} : en-tête local`);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + size > centralOffset) throw invalid(`${name} hors du fichier`);
    const content = bytes.slice(start, start + size);
    if (crc32(content) !== crc) throw invalid(`${name} : somme de contrôle`);
    if (files.has(name)) throw invalid(`${name} en double`);
    files.set(name, content);
  }
  return files;
}
