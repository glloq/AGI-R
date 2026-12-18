import assert from 'node:assert/strict';
import { ZZFX_RATE as rate } from '../../src/audio/zzfx.ts';
const ms = t => Math.round(rate*t/1000);
function mix(parts) {
  const out = new Float32Array(Math.max(...parts.map(([at,x]) => at+x.length)));
  for (const [at,x] of parts) x.forEach((v,i) => { out[at+i] += v; });
  return out;
}
const rms = x => Math.sqrt(x.reduce((s,v) => s+v*v,0)/x.length);
function match(x) {
  const gain = .09/rms(x);
  const out = x.map(v => v*gain);
  assert(Math.abs(rms(out)-.09)<1e-6 && Math.max(...out.map(Math.abs)) < .98);
  return out;
}
function wave(input) {
  const data = Buffer.alloc(44 + input.length * 2);
  data.write('RIFF', 0); data.writeUInt32LE(data.length - 8, 4); data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24); data.writeUInt32LE(rate * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34);
  data.write('data', 36); data.writeUInt32LE(input.length * 2, 40);
  input.forEach((value, index) => {
    if (!Number.isFinite(value) || Math.abs(value) > 1) throw Error('Échantillon invalide.');
    data.writeInt16LE(Math.round(value * 32767), 44 + 2 * index);
  });
  return data;
}
export { ms, mix, rms, match, wave };
