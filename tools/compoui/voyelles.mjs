// Offline controlled comparisons. Never mutate the bank or import this from the player.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { speech } from '../../src/apps/sound-editor/catalogue/speech.ts';
import { syllableTiming } from '../../src/apps/sound-editor/catalogue/syllables.ts';
import { ZZFX_RATE as rate, zzfxSamples } from '../../src/audio/zzfx.ts';

const recipe = id => speech.find(entry => entry.id === 'fr-' + id);
const targets = [['i', 'i'], ['y', 'u'], ['u', 'ou']];
const sets = [
  { name: 'Lab' },
  { name: 'Filtre', index: 20, values: [-1450, -700, -320] },
  { name: 'Courbure', index: 7, values: [1.4, .55, .85] },
];
const rms = x => Math.sqrt(x.reduce((sum, v) => sum + v*v, 0) / x.length);
const scale = (x, level) => {
  const gain = level / rms(x);
  return x.map(v => v * gain);
};

// Energy fraction above threshold, Hann window centred on the segment.
function highBand(x, threshold = 1800, n = 1024) {
  const frame = x.slice(Math.floor((x.length - n) / 2), Math.floor((x.length + n) / 2))
    .map((v, i) => v * (.5 - .5 * Math.cos(2 * Math.PI * i / n)));
  let total = 0, high = 0;
  for (let k = 0; k <= n / 2; k++) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) {
      const phase = 2 * Math.PI * k * i / n;
      re += frame[i] * Math.cos(phase);
      im -= frame[i] * Math.sin(phase);
    }
    const power = (re*re + im*im) * (k === 0 || k === n/2 ? 1 : 2);
    total += power;
    if (k * rate / n >= threshold) high += power;
  }
  return 10 * Math.log10(high / total);
}

export function listeningTest(dir, wave) {
  const p = recipe('p');
  const onset = zzfxSamples(p.zzfx, p.seed);
  const { delay, gain } = syllableTiming(onset.length / rate);
  const offset = Math.round(delay * rate);
  const level = .12;
  // Same relative /p/ level as the original /pi/, and exactly the same attack in every trial.
  const i = recipe('i');
  const attack = scale(onset, level * rms(onset) / (gain * rms(zzfxSamples(i.zzfx, i.seed))));
  const trials = [];
  for (const set of sets) {
    const bands = [];
    for (const [index, [ipa, id]] of targets.entries()) {
      const { zzfx, seed } = recipe(id);
      const params = [...zzfx];
      if (set.values) params[set.index] = set.values[index];
      const nucleus = scale(zzfxSamples(params, seed), level);
      bands.push(highBand(nucleus));
      const pair = new Float32Array(offset + nucleus.length);
      pair.set(attack);
      pair.set(nucleus, offset);
      for (const [prefix, pcm] of [['', nucleus], ['p', pair]]) {
        const peak = Math.max(...pcm.map(Math.abs));
        assert(peak > .1 && peak < 1 && rms(pcm) > .1);
        trials.push({ target: prefix + ipa, method: set.name, seed, curve: params[7], filter: params[20],
          rms: rms(pcm).toFixed(6), peak: peak.toFixed(4), highDb: bands.at(-1).toFixed(2),
          data: wave(pcm).toString('base64') });
      }
    }
    console.log(set.name, 'i y u, bande haute (dB)', bands.map(v => v.toFixed(2)), 'écart i/y', (bands[0]-bands[1]).toFixed(2));
  }
  let state = 107;
  for (let n = trials.length - 1; n > 0; n--) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    const j = Math.floor((n + 1) * state / 2**32);
    [trials[n], trials[j]] = [trials[j], trials[n]];
  }
  const key = [];
  const clips = trials.map(({ data, ...row }, index) => {
    const file = 'essai-' + String(index + 1).padStart(2, '0') + '.wav';
    writeFileSync(join(dir, file), Buffer.from(data, 'base64'));
    key.push({ file, ...row });
    return { data, target: row.target, method: row.method };
  });
  // Reference /p/ is shared. Only the filter changes within each other pair.
  const a = recipe('a');
  const tail = scale(zzfxSamples(a.zzfx, a.seed), level);
  const attacks = [];
  for (const [id, target, candidate] of [
    ['s', 'sa', 3500], ['ch', 'ʃa', 1200], ['p', 'pa', null], ['t', 'ta', 3300], ['k', 'ka', 1700],
  ]) {
    const source = recipe(id);
    for (const filter of [source.zzfx[20], candidate]) {
      if (filter === null) continue;
      const params = [...source.zzfx];
      params[20] = filter;
      const head = scale(zzfxSamples(params, source.seed), .09);
      const start = Math.round(rate * syllableTiming(head.length / rate).delay);
      const pcm = new Float32Array(start + tail.length);
      pcm.set(head);
      pcm.set(tail, start);
      const method = filter === candidate ? 'Filtre' : 'Lab';
      const percent = (100 * 10 ** (highBand(head, 5000, 256) / 10)).toFixed(2);
      console.log(target, method, filter, start, 'échantillons avant /a/, au-dessus de 5 kHz (%)', percent);
      attacks.push({ target, method, filter, data: wave(pcm).toString('base64') });
    }
  }
  const template = readFileSync(new URL('ecoute.html', import.meta.url), 'utf8');
  writeFileSync(join(dir, 'voyelles-cle.json'), JSON.stringify(key, null, 2));
  writeFileSync(join(dir, 'AGI-R-ecoute.html'), template.replace('/*TRIALS*/[]', JSON.stringify(clips))
    .replace('/*ATTACKS*/[]', JSON.stringify(attacks)));
  console.log('Ouvrir', join(dir, 'AGI-R-ecoute.html'));
}
