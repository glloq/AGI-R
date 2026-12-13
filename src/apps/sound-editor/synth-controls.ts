import { CUE_ASSETS, dbToGain, gainToDb, type Decay, type SynthAsset } from '../../audio/cue-assets';
import type { Cue } from '../../audio/cues';
import { MAX_SOUND_LAYERS } from '../../content/sound-cues';
import { button, el, field } from '../dom';

type Layer = SynthAsset[number];
const colors = ['#7ce4bc', '#efbe78', '#b9a2ff', '#ed95b1', '#8fd3ff', '#d6e58a'] as const;
const secondsLabel = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });
const waves = { sine: 'Sinus', triangle: 'Triangle', square: 'Carré', sawtooth: 'Scie' } as const;
const filters = { lowpass: 'Passe-bas', highpass: 'Passe-haut', bandpass: 'Passe-bande' } as const;
const decays = { exp: 'Rapide', linear: 'Régulière', hold: 'Tenue' } as const satisfies Record<Decay, string>;
/** Gains are shown in dB; −60 dB and below is silence (a gain of 0). */
const SILENT_DB = -60;
const isTone = (layer: Layer) => 'wave' in layer;

/** The layer's loudness at `age` seconds into it, as the player shapes it (sound-player `envelope`). */
export function layerAmplitude(layer: Layer, age: number, peak: number) {
  if (age < 0 || age >= layer.seconds || peak === 0) return 0;
  const attack = Math.min(layer.attack ?? (isTone(layer) ? 0.008 : 0), layer.seconds * 0.9);
  if (age < attack) return peak * age / attack;
  const decay = layer.decay ?? (isTone(layer) ? 'exp' : 'linear');
  if (decay === 'exp') return peak * (0.0001 / peak) ** ((age - attack) / (layer.seconds - attack));
  const from = decay === 'hold' ? Math.max(attack, layer.seconds - Math.min(0.06, layer.seconds / 3)) : attack;
  return age < from ? peak : peak * (layer.seconds - age) / (layer.seconds - from);
}

export function synthControls(cue: Cue, saved: SynthAsset | undefined, masterGain: () => number, speed: () => number, audition: (layer: Layer, index: number) => void) {
  const factory = CUE_ASSETS[cue];
  let layers = [...(saved ?? factory)];
  const canvas = el('canvas', { width: 540, height: 150, role: 'img', ariaLabel: 'Enveloppe d’amplitude des couches dans le temps' });
  const duration = el('span', { className: 'sound-result-count' });
  const legend = el('div', { className: 'sound-synth-legend' });
  const area = el('div', { className: 'sound-synth-layers' });
  const addTone = button('Ajouter un oscillateur', () => {
    layers.push({ wave: 'sine', from: 440, to: 440, seconds: 0.3, gain: 0.15 });
    render(layers.length - 1);
  });
  const addNoise = button('Ajouter du bruit', () => {
    layers.push({ cutoff: 800, seconds: 0.15, gain: 0.15, filter: 'lowpass' });
    render(layers.length - 1);
  });

  function curve() {
    const ctx = canvas.getContext('2d');
    const end = Math.max(...layers.map(layer => (layer.delay ?? 0) + layer.seconds));
    const { width, height } = canvas;
    const scaledEnd = end / speed();
    duration.textContent = `${secondsLabel.format(scaledEnd)} s`;
    if (!ctx) return;
    const plotWidth = width - 62;
    const plotHeight = height - 31;
    const left = 42;
    const top = 7;
    const bottom = top + plotHeight;
    const master = masterGain();
    const scale = Math.max(1, Math.ceil(layers.reduce((sum, layer) => sum + layer.gain * master, 0) * 2) / 2);
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = '#406173';
    ctx.fillStyle = '#adbdcb';
    ctx.font = '11px system-ui';
    ctx.lineWidth = 1;
    ctx.textAlign = 'center';
    ctx.beginPath();
    for (let quarter = 0; quarter <= 4; quarter++) {
      const x = left + plotWidth * quarter / 4;
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.fillText(`${secondsLabel.format(scaledEnd * quarter / 4)} s`, x, height - 6);
    }
    ctx.textAlign = 'right';
    for (const amplitude of [0, 0.5, 1]) {
      const y = bottom - amplitude * plotHeight;
      ctx.moveTo(left, y);
      ctx.lineTo(left + plotWidth, y);
      ctx.fillText(`${Math.round(amplitude * scale * 100)} %`, left - 3, y + 4);
    }
    ctx.stroke();

    const samples = 220;
    const total = new Float32Array(samples);
    const amplitudeAt = (layer: Layer, time: number) => layerAmplitude(layer, time - (layer.delay ?? 0), layer.gain * master);
    const trace = (color: string, valueAt: (i: number, fraction: number) => number) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = 0; i < samples; i++) {
        const fraction = i / (samples - 1);
        const x = left + fraction * plotWidth;
        const y = bottom - Math.min(1, valueAt(i, fraction) / scale) * plotHeight;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    layers.forEach((layer, index) => {
      trace(colors[index]!, (i, fraction) => {
        const value = amplitudeAt(layer, fraction * end);
        total[i] = total[i]! + value;
        return value;
      });
    });
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 3]);
    trace('#e6f4f9', i => total[i]!);
    ctx.setLineDash([]);
  }

  function render(openIndex = 0) {
    legend.replaceChildren(...layers.map((_, index) =>
      el('span', { style: `--trace-color: ${colors[index]}` }, `Couche ${index + 1}`)),
    el('span', { className: 'sound-synth-total' }, 'Enveloppe cumulée'));
    area.replaceChildren(...layers.map((layer, index) => {
      const update = (patch: Partial<Record<string, unknown>>) => {
        const next: Record<string, unknown> = { ...layers[index]!, ...patch };
        // An emptied optional field leaves the layer (the data keeps only what differs).
        for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
        layers[index] = next as unknown as Layer;
        curve();
      };
      const number = (label: string, value: number, min: number, max: number, step: number, change: (value: number) => void) => {
        const input = el('input', { type: 'number', required: true, min: String(min), max: String(max), step: String(step), value: String(value) });
        input.oninput = () => { if (input.validity.valid) change(input.valueAsNumber); };
        return field(label, input);
      };
      const optional = (label: string, value: number | undefined, min: number, max: number, step: number, placeholder: string, change: (value: number | undefined) => void) => {
        const input = el('input', { type: 'number', min: String(min), max: String(max), step: String(step), placeholder, value: value === undefined ? '' : String(value) });
        input.oninput = () => { if (input.validity.valid) change(input.value === '' ? undefined : input.valueAsNumber); };
        return field(label, input);
      };
      const select = <T extends string>(label: string, choices: Readonly<Record<T, string>>, value: T, change: (value: T) => void) => {
        const input = el('select', {}, ...(Object.entries(choices) as [T, string][]).map(([choice, name]) => el('option', { value: choice }, name)));
        input.value = value;
        input.onchange = () => change(input.value as T);
        return field(label, input);
      };
      const specific = 'wave' in layer ? [
        select('Forme d’onde', waves, layer.wave, wave => update({ wave })),
        number('Départ (Hz)', layer.from, 20, 8000, 1, from => update({ from })),
        number('Arrivée (Hz)', layer.to, 20, 8000, 1, to => update({ to })),
        number('Attaque (s)', layer.attack ?? 0.008, 0.001, 0.2, 0.001, attack => update({ attack })),
      ] : [
        select('Filtre', filters, layer.filter ?? (layer.cutoff < 1000 ? 'lowpass' : 'highpass'), filter => { update({ filter }); render(index); }),
        number(layer.filter === 'bandpass' ? 'Centre (Hz)' : 'Coupure (Hz)', layer.cutoff, 20, 8000, 1, cutoff => update({ cutoff })),
        optional('Résonance (Q)', layer.q, 0.1, 30, 0.1, 'Par défaut', q => update({ q })),
        optional('Attaque (s)', layer.attack, 0.001, 0.2, 0.001, 'Aucune', attack => update({ attack })),
      ];
      const gainDb = el('input', { type: 'number', required: true, min: String(SILENT_DB), max: '0', step: 'any',
        value: String(Math.max(SILENT_DB, Math.round(gainToDb(layer.gain) * 10) / 10)) });
      gainDb.oninput = () => { if (gainDb.validity.valid) update({ gain: gainDb.valueAsNumber <= SILENT_DB ? 0 : dbToGain(gainDb.valueAsNumber) }); };
      const solo = button('Écouter cette couche', () => audition(layers[index]!, index));
      const duplicate = button('Dupliquer la couche', () => {
        layers.splice(index + 1, 0, { ...layers[index]! });
        render(index + 1);
      });
      duplicate.disabled = layers.length >= MAX_SOUND_LAYERS;
      const remove = button('Retirer la couche', () => { layers.splice(index, 1); render(Math.max(0, index - 1)); });
      remove.disabled = layers.length === 1;
      return el('details', { open: index === openIndex },
        el('summary', {}, `Couche ${index + 1} · ${'wave' in layer ? 'Oscillateur' : 'Bruit filtré'}`),
        el('div', { className: 'sound-layer-fields' }, ...specific,
          number('Durée (s)', layer.seconds, 0.02, 2, 0.01, seconds => update({ seconds })),
          number('Départ (s)', layer.delay ?? 0, 0, 1, 0.01, delay => update({ delay })),
          select('Décroissance', decays, layer.decay ?? (isTone(layer) ? 'exp' : 'linear'), decay => update({ decay: decay === (isTone(layer) ? 'exp' : 'linear') ? undefined : decay })),
          field('Gain (dB, −60 = muet)', gainDb),
          el('div', { className: 'sound-recipe-actions' }, solo, duplicate, remove)),
      );
    }));
    addTone.disabled = addNoise.disabled = layers.length >= MAX_SOUND_LAYERS;
    curve();
  }

  render();
  return {
    graph: el('section', { className: 'sound-synth' },
      el('header', {}, el('strong', {}, 'Enveloppe d’amplitude'), duration), canvas, legend),
    controls: el('div', { className: 'sound-synth' }, area,
      el('div', { className: 'sound-recipe-actions' }, addTone, addNoise)),
    layers: () => JSON.stringify(layers) === JSON.stringify(factory) ? undefined : layers,
    curve,
    reset() { layers = [...factory]; render(); },
  };
}
