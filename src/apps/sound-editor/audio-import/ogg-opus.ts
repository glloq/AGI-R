/**
 * A minimal Ogg Opus writer (chantier audio v2, A4; RFC 7845), Lab only: the packets WebCodecs'
 * `AudioEncoder` gives, laid in Ogg pages the browsers decode (`decodeAudioData`). Mono, one
 * logical stream, the identification and comment headers, then up to 255 segments per page.
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index << 24;
    for (let bit = 0; bit < 8; bit++) value = value & 0x80000000 ? (value << 1) ^ 0x04c11db7 : value << 1;
    table[index] = value >>> 0;
  }
  return table;
})();

/** Ogg's CRC-32 (polynomial 0x04c11db7, no reflection, start 0). */
export function oggCrc(bytes: Uint8Array) {
  let crc = 0;
  for (const byte of bytes) crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 24) ^ byte) & 0xff]!) >>> 0;
  return crc >>> 0;
}

export interface OpusPacket { readonly data: Uint8Array; /** Samples at 48 kHz. */ readonly samples: number }

const ascii = (text: string) => new TextEncoder().encode(text);

/** The identification header: `preSkip` samples to drop at the start, the input rate (information only). */
export function opusHead(preSkip: number, inputRate: number) {
  const head = new Uint8Array(19);
  head.set(ascii('OpusHead'));
  const view = new DataView(head.buffer);
  head[8] = 1;
  head[9] = 1;
  view.setUint16(10, preSkip, true);
  view.setUint32(12, inputRate, true);
  view.setInt16(16, 0, true);
  head[18] = 0;
  return head;
}

function opusTags() {
  const vendor = ascii('AGI-R');
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  tags.set(ascii('OpusTags'));
  new DataView(tags.buffer).setUint32(8, vendor.length, true);
  tags.set(vendor, 12);
  return tags;
}

function page(packets: readonly Uint8Array[], granule: bigint, serial: number, sequence: number, flags: number) {
  const segments: number[] = [];
  for (const packet of packets) {
    let left = packet.length;
    while (left >= 255) { segments.push(255); left -= 255; }
    segments.push(left);
  }
  const body = packets.reduce((sum, packet) => sum + packet.length, 0);
  const out = new Uint8Array(27 + segments.length + body);
  const view = new DataView(out.buffer);
  out.set(ascii('OggS'));
  out[4] = 0;
  out[5] = flags;
  view.setBigInt64(6, granule, true);
  view.setUint32(14, serial, true);
  view.setUint32(18, sequence, true);
  out[26] = segments.length;
  out.set(segments, 27);
  let at = 27 + segments.length;
  for (const packet of packets) { out.set(packet, at); at += packet.length; }
  view.setUint32(22, oggCrc(out), true);
  return out;
}

/** Segments a packet takes in a page's table. */
const segmentsOf = (packet: Uint8Array) => Math.floor(packet.length / 255) + 1;

/**
 * The Ogg Opus file of `packets`. `samples`: the input's length at 48 kHz, so the decoder cuts the
 * encoder's padding at the end (the last granule position).
 */
export function oggOpus(packets: readonly OpusPacket[], preSkip: number, inputRate: number, samples: number, serial = 0x41474952) {
  const pages: Uint8Array[] = [page([opusHead(preSkip, inputRate)], 0n, serial, 0, 0x02), page([opusTags()], 0n, serial, 1, 0)];
  let sequence = 2;
  let granule = 0;
  let batch: Uint8Array[] = [];
  let used = 0;
  const end = preSkip + samples;
  const flush = (last: boolean) => {
    if (!batch.length) return;
    pages.push(page(batch, BigInt(last ? end : Math.min(granule, end)), serial, sequence++, last ? 0x04 : 0));
    batch = [];
    used = 0;
  };
  packets.forEach((packet, index) => {
    if (used + segmentsOf(packet.data) > 255) flush(false);
    batch.push(packet.data);
    used += segmentsOf(packet.data);
    granule += packet.samples;
    if (index === packets.length - 1) flush(true);
  });
  const total = pages.reduce((sum, item) => sum + item.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const item of pages) { out.set(item, at); at += item.length; }
  return out;
}
