import { ZZFX_PARAMS, ZZFX_RATE, zzfxSamples, type ZzfxParam } from '../../audio/zzfx';
import { audioContext, wake } from '../../audio/context';
import { button, el, field } from '../dom';
import {
  compactParams, fullParams, mutate, MUTATIONS, PARAM_INFO, parseZzfxCode, presetOf, PRESET_FAMILIES, readFavourites,
  saveFavourite, SHAPE_LABELS, zzfxCode, type MutationStrength, type ZzfxValues,
} from './zzfx-presets';

/**
 * The ZzFX designer of the atelier Sons (chantier audio v2, A3, mode expert): presets by family,
 * light to strong mutations that leave the locked parameters alone, four variants side by side,
 * immediate listening, favourites, and the waveform with its envelope. Lab only: the game gets the
 * compact parameters and makes the samples itself (`audio/zzfx.ts`).
 */
const GROUPS = ['Volume', 'Hauteur', 'Enveloppe', 'Forme', 'Modulation', 'Effets'] as const;
const kib = (bytes: number) => `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Kio`;

/** Draws the samples (min and max per column) and the envelope of `params` on `canvas`. */
export function drawWave(canvas: HTMLCanvasElement, samples: Float32Array, params?: readonly number[]) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const middle = height / 2;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0f1a22';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#2d4454';
  ctx.beginPath();
  ctx.moveTo(0, middle);
  ctx.lineTo(width, middle);
  ctx.stroke();
  if (!samples.length) return;
  const per = samples.length / width;
  ctx.fillStyle = '#7ce4bc';
  for (let x = 0; x < width; x++) {
    let low = 0;
    let high = 0;
    const end = Math.min(samples.length, Math.floor((x + 1) * per));
    for (let index = Math.floor(x * per); index < end; index++) {
      const value = samples[index]!;
      if (value < low) low = value;
      if (value > high) high = value;
    }
    const top = middle - Math.min(1, high) * middle;
    const bottom = middle - Math.max(-1, low) * middle;
    ctx.fillRect(x, top, 1, Math.max(1, bottom - top));
  }
  if (!params) return;
  // The envelope: attack, decay to the held volume, hold, release (ZzFX's order of segments).
  const [volume = 1, , , attack = 0, sustain = 0, release = 0.1] = params;
  const decay = params[18] ?? 0;
  const held = params[17] ?? 1;
  const total = samples.length / ZZFX_RATE;
  const peak = Math.min(1, volume);
  const at = (seconds: number) => Math.min(width, seconds / total * width);
  const y = (level: number) => middle - level * middle;
  ctx.strokeStyle = '#efbe78';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, y(0));
  ctx.lineTo(at(attack), y(peak));
  ctx.lineTo(at(attack + decay), y(peak * held));
  ctx.lineTo(at(attack + decay + sustain), y(peak * held));
  ctx.lineTo(at(attack + decay + sustain + release), y(0));
  ctx.stroke();
  ctx.lineWidth = 1;
}

export interface ZzfxDesigner {
  readonly element: HTMLElement;
  /** The compact parameters a level keeps. */
  params(): (number | null)[];
  seed(): number;
  load(params: readonly (number | null)[], seed: number): void;
  dispose(): void;
}

export function zzfxDesigner(initial: readonly (number | null)[] | undefined, initialSeed = 1, options: { enabled?:()=>boolean; gain?:()=>number } = {}): ZzfxDesigner {
  let values: ZzfxValues = fullParams(initial ?? presetOf(PRESET_FAMILIES[0]!, 1));
  let seed = initialSeed;
  let frame:ReturnType<typeof setTimeout>|undefined;
  let voice:AudioBufferSourceNode|undefined;
  const stop=()=>{try{voice?.stop();}catch{/* ended */}voice=undefined;};
  let draws = initialSeed;
  const locked = new Set<ZzfxParam>();
  const canvas = el('canvas', { width: 540, height: 120, role: 'img', ariaLabel: 'Forme d’onde et enveloppe du son ZzFX' });
  canvas.dataset.zzfxWave = '';
  const facts = el('p', { className: 'sound-result-count', role: 'status' });
  const code = el('input', { type: 'text', ariaLabel: 'Code ZzFX', spellcheck: false });
  code.dataset.zzfxCode = '';
  const variants = el('div', { className: 'zzfx-variants' });
  variants.dataset.zzfxVariants = '';
  const inputs = new Map<ZzfxParam, { range: HTMLInputElement; number: HTMLInputElement; lock: HTMLInputElement; label:HTMLSpanElement }>();

  const samplesOf = (params: readonly number[]) => zzfxSamples(params, seed, ZZFX_RATE);
  const play = (params: readonly number[]) => {
    if(options.enabled&&!options.enabled())return;
    stop();
    const context = audioContext();
    if (!context) return;
    wake(context);
    const data = samplesOf(params);
    const buffer = context.createBuffer(1, Math.max(1, data.length), ZZFX_RATE);
    buffer.getChannelData(0).set(data);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const level = context.createGain();
    level.gain.value = 0.6*(options.gain?.()??1);
    source.connect(level).connect(context.destination);
    voice=source;
    source.onended = () => { if(voice===source)voice=undefined;source.disconnect(); level.disconnect(); };
    source.start();
    canvas.dataset.zzfxPlayed = String(Number(canvas.dataset.zzfxPlayed ?? 0) + 1);
  };

  function render() {
    if(frame!==undefined){clearTimeout(frame);frame=undefined;}
    const samples = samplesOf(values);
    drawWave(canvas, samples, values);
    const compact = compactParams(values);
    const json = JSON.stringify({ zzfx: compact, seed }).length;
    let peak=0;for(const sample of samples)peak=Math.max(peak,Math.abs(sample));
    facts.textContent = `${(samples.length / ZZFX_RATE).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} s · ${kib(samples.length * 4)} PCM · ${json} octets dans le niveau · ${peak>0?(20*Math.log10(peak)).toFixed(1)+' dBFS':'silence'}${peak>1?' · risque de saturation':''}`;
    facts.classList.toggle('zzfx-peak-warning',peak>1);
    code.value = zzfxCode(compact);
    for (const [name, input] of inputs) {
      const value = values[ZZFX_PARAMS.indexOf(name)]!;
      input.range.value = String(value);
      input.number.value = String(value);
      if (name === 'shape') {input.number.title = SHAPE_LABELS[value] ?? '';input.label.textContent='Forme · '+(SHAPE_LABELS[value]??value);}
    }
  }

  function setValues(next: ZzfxValues, deferred=false) {
    values = next;
    if(deferred){if(frame===undefined)frame=setTimeout(()=>{frame=undefined;render();},50);}
    else render();
  }

  // Parameters by group, each with its lock (A3: verrouillage individuel).
  const essential=new Set<ZzfxParam>(['volume','frequency','shape','attack','sustain','release']);
  const rowsFor=(params: readonly ZzfxParam[])=>params.map(name => {
      const info = PARAM_INFO[name];
      const range = el('input', { type: 'range', min: String(info.min), max: String(info.max), step: String(info.step), ariaLabel: info.label });
      const number = el('input', { type: 'number', min: String(info.min), max: String(info.max), step: 'any', ariaLabel: `${info.label} (valeur)` });
      const lock = el('input', { type: 'checkbox', ariaLabel: `Verrouiller ${info.label}`, title: 'Verrouillé : les mutations ne le changent pas' });
      range.dataset.zzfxParam = name;
      lock.dataset.zzfxLock = name;
      const index = ZZFX_PARAMS.indexOf(name);
      const change = (value: number, deferred=false) => {
        if (!Number.isFinite(value)) return;
        const next = [...values];
        next[index] = Math.min(info.max, Math.max(info.min, value));
        setValues(next,deferred);
      };
      range.oninput = () => {number.value=range.value;change(range.valueAsNumber,true);};
      number.onchange = () => change(number.valueAsNumber);
      lock.onchange = () => { if (lock.checked) locked.add(name); else locked.delete(name); };
      const label=el('span',{},info.unit ? `${info.label} (${info.unit})` : info.label);
      inputs.set(name, { range, number, lock,label });
      return el('div', { className: 'zzfx-param' }, label, range, number, el('label', { className: 'zzfx-lock' }, lock, '🔒'));
    });
  const essentials=el('fieldset',{className:'zzfx-group zzfx-essential'},el('legend',{},'Réglages essentiels'),...rowsFor(ZZFX_PARAMS.filter(name=>essential.has(name))));
  const groups = GROUPS.map(group => el('fieldset', { className: 'zzfx-group' }, el('legend', {}, group), ...rowsFor(ZZFX_PARAMS.filter(name=>PARAM_INFO[name].group===group&&!essential.has(name))))).filter(group=>group.children.length>1);

  const family = el('select', { ariaLabel: 'Famille de sons' }, ...PRESET_FAMILIES.map(item => el('option', { value: item.id }, item.label)));
  family.dataset.zzfxFamily = '';
  const generate = button('Générer', () => {
    const chosen = PRESET_FAMILIES.find(item => item.id === family.value) ?? PRESET_FAMILIES[0]!;
    draws++;
    // Locked parameters keep their value in a new preset too.
    const drawn = presetOf(chosen, draws * 7919);
    setValues(drawn.map((value, index) => locked.has(ZZFX_PARAMS[index]!) ? values[index]! : value));
    play(values);
  });
  generate.dataset.zzfxGenerate = '';

  /** Four variants of the current sound, side by side, each heard and kept with one click. */
  const compare = (strength: MutationStrength) => {
    const base = values;
    const cards = [0, 1, 2, 3].map(slot => {
      draws++;
      const candidate = mutate(base, strength, locked, draws * 104729 + slot);
      const thumb = el('canvas', { width: 120, height: 40, role: 'img', ariaLabel: `Variante ${slot + 1}` });
      drawWave(thumb, samplesOf(candidate));
      const listen = button('Écouter', () => play(candidate));
      const keep = button('Garder', () => { setValues(candidate); play(candidate); variants.replaceChildren(); });
      keep.dataset.zzfxKeep = String(slot);
      return el('div', { className: 'zzfx-variant' }, thumb, el('div', {}, listen, keep));
    });
    variants.replaceChildren(el('p', { className: 'sound-result-count' }, `Mutation ${MUTATIONS[strength].label.toLowerCase()} : écouter, puis garder celle qui convient.`), ...cards);
  };
  const mutations = (Object.keys(MUTATIONS) as MutationStrength[]).map(strength => {
    const action = button(`Mutation ${MUTATIONS[strength].label.toLowerCase()}`, () => compare(strength));
    action.dataset.zzfxMutate = strength;
    return action;
  });

  const favourites = el('select', { ariaLabel: 'Favoris' });
  const fillFavourites = () => favourites.replaceChildren(el('option', { value: '' }, 'Favoris…'),
    ...readFavourites().map((item, index) => el('option', { value: String(index) }, item.label)));
  fillFavourites();
  favourites.onchange = () => {
    if(!favourites.value)return;
    const chosen = readFavourites()[Number(favourites.value)];
    if (chosen) { seed=Number.isInteger(chosen.seed)&&chosen.seed!>=0&&chosen.seed!<=0xffffffff?chosen.seed!:1;draws=seed;setValues(fullParams(chosen.params)); play(values); }
    favourites.value = '';
  };
  const addFavourite = button('Ajouter aux favoris', () => {
    const chosen = PRESET_FAMILIES.find(item => item.id === family.value);
    saveFavourite({ label: `${chosen?.label ?? 'Son'} ${new Date().toLocaleTimeString('fr-FR')}`, params: compactParams(values), seed });
    fillFavourites();
  });
  code.onchange = () => {
    const parsed = parseZzfxCode(code.value);
    if (parsed) { setValues(fullParams(parsed)); play(values); } else render();
  };

  const listen = button('Écouter', () => play(values));
  listen.dataset.zzfxListen = '';
  const element = el('div', { className: 'zzfx-designer' },
    el('div', { className: 'sound-recipe-actions' }, family, generate, listen, button('Arrêter',stop), ...mutations),
    canvas, facts, essentials, variants,
    el('div', { className: 'sound-recipe-actions' }, favourites, addFavourite),
    field('Code ZzFX (coller un son de ZzFX ici)', code),
    el('details', { className: 'sound-synth-advanced' }, el('summary', {}, 'Paramètres (mode expert)'), ...groups));
  element.dataset.zzfxDesigner = '';
  render();
  return { element, params: () => compactParams(values), seed: () => seed,
    load:(params,newSeed)=>{stop();seed=newSeed;draws=newSeed;variants.replaceChildren();setValues(fullParams(params));},
    dispose:()=>{stop();if(frame!==undefined)clearTimeout(frame);frame=undefined;},
  };
}
