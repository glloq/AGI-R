/**
 * Visual secrets made of two images (authoring tool, never runtime logic).
 *
 * The engine only shows pictures: a photo of image A projected on image B multiplies their
 * brightness (light × albedo), exactly like two transparencies stacked. These helpers draw such
 * pairs as plain pixel grids, written to PNG for the bundled library or by the Studio generator.
 *
 * - `share`: random 2×2 sub-cells (Naor–Shamir). Each image alone is noise; superimposed, the
 *   cells of the secret turn black while the others stay half lit.
 * - `moire`: two line gratings; inside the secret the lines of B are shifted half a period. On
 *   alignment the secret turns dark; a scale or angle mismatch shows moiré fringes. B alone
 *   lets the outline be guessed when looked at closely: use `share` to really hide it.
 *
 * Self-contained on purpose (no imports): `tools/generate-visual-secrets.mjs` runs it in Node.
 */

export type VisualSecretKind = 'share' | 'moire';

/** 5×7 glyphs of the secrets (digits, capital letters and a few signs). */
const FONT: Readonly<Record<string, readonly string[]>> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['10010', '10010', '10010', '11111', '00010', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '10001', '11001', '10101', '10011', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
};

export const SECRET_CHARACTERS = Object.keys(FONT).join('');
export const MAX_SECRET_LENGTH = 4;

/** Normalises a secret (upper case, trimmed) or explains why it cannot be drawn. */
export function checkSecret(secret: string): string {
  const text = secret.trim().toUpperCase();
  if (!text) throw new Error('Le secret est vide.');
  if (text.length > MAX_SECRET_LENGTH) throw new Error(`Au plus ${MAX_SECRET_LENGTH} caractères.`);
  const unknown = [...text].find(character => !Object.hasOwn(FONT, character));
  if (unknown) throw new Error(`Caractère non pris en charge : « ${unknown} » (chiffres, lettres A–Z, - + ?).`);
  return text;
}

/** The secret as a grid of cells (true = ink), with a one-cell margin and one cell between glyphs. */
export function secretMask(secret: string) {
  const text = checkSecret(secret);
  const columns = text.length * 6 + 1;
  const rows = 9;
  const ink = new Uint8Array(columns * rows);
  [...text].forEach((character, index) => {
    FONT[character]!.forEach((line, y) => {
      for (let x = 0; x < 5; x++) if (line[x] === '1') ink[(y + 1) * columns + 1 + index * 6 + x] = 1;
    });
  });
  return { columns, rows, ink };
}

/** A grey-level picture: 0 = black, 255 = white, row by row from the top. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8Array;
}

export interface SharePair {
  readonly a: Picture;
  readonly b: Picture;
  /** Sub-cells across the width: the alignment precision the player needs. */
  readonly cellsAcross: number;
}

/** Deterministic PRNG seeded from text: the same secret and seed always give the same pair. */
function random(seed: string) {
  let state = 2166136261;
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The six 2×2 patterns with two black sub-cells (bits: top-left, top-right, bottom-left, bottom-right). */
const PATTERNS = [0b0011, 0b0101, 0b1001, 0b0110, 0b1010, 0b1100] as const;

/**
 * Draws the two images of a secret. `scale` is the size of one sub-cell in pixels; the cells of
 * the secret are 2×2 sub-cells (`share`) or 4×4 (`moire`, lines one sub-cell wide).
 */
export function visualSharePair(secret: string, kind: VisualSecretKind, seed = secret, scale = 16): SharePair {
  const mask = secretMask(secret);
  const per = kind === 'share' ? 2 : 4;
  const across = mask.columns * per;
  const down = mask.rows * per;
  const width = across * scale;
  const height = down * scale;
  const a = new Uint8Array(width * height).fill(255);
  const b = new Uint8Array(width * height).fill(255);
  const paint = (target: Uint8Array, sx: number, sy: number) => {
    for (let y = sy * scale; y < (sy + 1) * scale; y++) target.fill(0, y * width + sx * scale, y * width + (sx + 1) * scale);
  };
  const next = random(`${kind}|${seed}|${checkSecret(secret)}`);
  for (let cy = 0; cy < mask.rows; cy++) {
    for (let cx = 0; cx < mask.columns; cx++) {
      const ink = mask.ink[cy * mask.columns + cx] === 1;
      if (kind === 'share') {
        const pattern = PATTERNS[Math.floor(next() * PATTERNS.length)]!;
        const other = ink ? pattern ^ 0b1111 : pattern;
        for (let bit = 0; bit < 4; bit++) {
          const sx = cx * 2 + (bit & 1);
          const sy = cy * 2 + (bit >> 1);
          if (pattern & (1 << bit)) paint(a, sx, sy);
          if (other & (1 << bit)) paint(b, sx, sy);
        }
      } else {
        for (let sy = cy * 4; sy < cy * 4 + 4; sy++) {
          for (let sx = cx * 4; sx < cx * 4 + 4; sx++) {
            if (sx % 2 === 0) paint(a, sx, sy);
            if ((sx + (ink ? 1 : 0)) % 2 === 0) paint(b, sx, sy);
          }
        }
      }
    }
  }
  return { a: { width, height, pixels: a }, b: { width, height, pixels: b }, cellsAcross: across };
}

/** Light reflected where A is projected on B, aligned: the product of the two (stacked transparencies). */
export function superimpose(a: Picture, b: Picture): Picture {
  if (a.width !== b.width || a.height !== b.height) throw new Error('Images de tailles différentes.');
  return { width: a.width, height: a.height, pixels: a.pixels.map((value, index) => Math.round(value * b.pixels[index]! / 255)) };
}

/** Mean brightness (0–1) of the cells of the secret and of the others: the contrast the player reads. */
export function secretContrast(secret: string, picture: Picture) {
  const mask = secretMask(secret);
  const cellWidth = picture.width / mask.columns;
  const cellHeight = picture.height / mask.rows;
  const sums = [0, 0];
  const counts = [0, 0];
  for (let y = 0; y < picture.height; y++) {
    for (let x = 0; x < picture.width; x++) {
      const ink = mask.ink[Math.floor(y / cellHeight) * mask.columns + Math.floor(x / cellWidth)]!;
      sums[ink]! += picture.pixels[y * picture.width + x]! / 255;
      counts[ink]!++;
    }
  }
  return { secret: sums[1]! / Math.max(1, counts[1]!), background: sums[0]! / Math.max(1, counts[0]!) };
}

// --- PNG (grey level, 8 bits), for the bundled library and tests. Deflate is supplied by the caller.

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Encodes a picture as a grey-level PNG. `deflate` must produce a zlib stream (RFC 1950). */
export function encodePng(picture: Picture, deflate: (data: Uint8Array) => Uint8Array): Uint8Array {
  const raw = new Uint8Array((picture.width + 1) * picture.height);
  for (let y = 0; y < picture.height; y++) {
    raw[y * (picture.width + 1)] = 0;
    raw.set(picture.pixels.subarray(y * picture.width, (y + 1) * picture.width), y * (picture.width + 1) + 1);
  }
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
    return out;
  };
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, picture.width);
  view.setUint32(4, picture.height);
  header.set([8, 0, 0, 0, 0], 8);
  const parts = [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflate(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** Decodes a PNG written by `encodePng` (grey level, 8 bits, filter 0). */
export function decodePng(bytes: Uint8Array, inflate: (data: Uint8Array) => Uint8Array): Picture {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let width = 0;
  let height = 0;
  const data: Uint8Array[] = [];
  while (offset < bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(...bytes.subarray(offset + 4, offset + 8));
    const body = bytes.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = view.getUint32(offset + 8);
      height = view.getUint32(offset + 12);
      if (body[8] !== 8 || body[9] !== 0) throw new Error('PNG non pris en charge.');
    } else if (type === 'IDAT') data.push(body);
    offset += 12 + length;
  }
  const joined = new Uint8Array(data.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of data) {
    joined.set(part, at);
    at += part.length;
  }
  const raw = inflate(joined);
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    if (raw[y * (width + 1)] !== 0) throw new Error('Filtre PNG non pris en charge.');
    pixels.set(raw.subarray(y * (width + 1) + 1, (y + 1) * (width + 1)), y * width);
  }
  return { width, height, pixels };
}
