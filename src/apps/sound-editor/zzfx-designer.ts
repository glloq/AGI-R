import { ZZFX_PARAMS, ZZFX_RATE, zzfxSamples, type ZzfxParam } from '../../audio/zzfx';
import { audioContext, wake } from '../../audio/context';
import { button, el, field } from '../dom';
import { icon } from '../icons';
import { envelopeEditor } from './zzfx-envelope';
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
}

interface DesignerOptions {
  readonly compact?: boolean;
  readonly quick?: boolean;
  readonly draft?: readonly (number | null)[];
  readonly onEdit?: () => void;
  readonly preview?: (params: (number | null)[], seed: number) => void;
}

const QUICK_CONTROLS: readonly ZzfxParam[] = ['shape', 'frequency', 'sustain', 'noise'];
const QUICK_STARTS = [
  ['bip', 'Bip', 'Signal court'], ['impact', 'Impact', 'Choc sec'],
  ['electrique', 'Électrique', 'Tension et vibration'], ['souffle', 'Souffle', 'Air et vapeur'],
] as const;

const CHARACTER: readonly ZzfxParam[] = ['shape', 'frequency', 'noise', 'filter'];

export const zzfxDesignerOriginal = (params: readonly (number | null)[] | undefined) => compactParams(fullParams(params ?? presetOf(PRESET_FAMILIES[0]!, 1)));

export function zzfxDesigner(initial: readonly (number | null)[] | undefined, initialSeed = 1, options: DesignerOptions = {}): ZzfxDesigner {
  const baseline = fullParams(initial ?? presetOf(PRESET_FAMILIES[0]!, 1));
  let values = options.draft ? fullParams(options.draft) : [...baseline];
  const seed = initialSeed;
  let draws = initialSeed;
  const locked = new Set<ZzfxParam>();
  const canvas = el('canvas', { width: 540, height: 120, role: 'img', ariaLabel: 'Forme d’onde et enveloppe du son ZzFX' });
  canvas.dataset.zzfxWave = '';
  const compactLayout = options.compact || options.quick;
  const envelope = compactLayout ? envelopeEditor(setValues, options.compact === true && !options.quick) : undefined;
  const duration = el('span', { className: 'zzfx-quick-duration' });
  const starts = new Map<string, HTMLButtonElement>();
  let activeStart = '';
  let shapeSelect: HTMLSelectElement | undefined;
  if (envelope) canvas.ariaLabel = 'Forme d’onde du son ZzFX';
  const facts = el('p', { className: 'sound-result-count', role: 'status' });
  const code = el('input', { type: 'text', ariaLabel: 'Code ZzFX', spellcheck: false });
  code.dataset.zzfxCode = '';
  const variants = el('div', { className: 'zzfx-variants' });
  variants.dataset.zzfxVariants = '';
  const inputs = new Map<ZzfxParam, { range: HTMLInputElement; number: HTMLInputElement; lock: HTMLInputElement }>();

  const samplesOf = (params: readonly number[]) => zzfxSamples(params, seed, ZZFX_RATE);
  const play = (params: readonly number[]) => {
    if (options.preview) { options.preview(compactParams(params), seed); return; }
    const context = audioContext();
    if (!context) return;
    wake(context);
    const data = samplesOf(params);
    const buffer = context.createBuffer(1, Math.max(1, data.length), ZZFX_RATE);
    buffer.getChannelData(0).set(data);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const level = context.createGain();
    level.gain.value = 0.6;
    source.connect(level).connect(context.destination);
    source.onended = () => { source.disconnect(); level.disconnect(); };
    source.start();
    canvas.dataset.zzfxPlayed = String(Number(canvas.dataset.zzfxPlayed ?? 0) + 1);
  };

  function render() {
    const samples = samplesOf(values);
    drawWave(canvas, samples, envelope ? undefined : values);
    envelope?.render(values);
    const compact = compactParams(values);
    const json = JSON.stringify({ zzfx: compact, seed }).length;
    duration.textContent = `${(samples.length / ZZFX_RATE).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;
    for (const [id, control] of starts) control.setAttribute('aria-pressed', String(id === activeStart));
    if (shapeSelect) shapeSelect.value = String(values[ZZFX_PARAMS.indexOf('shape')]);
    facts.textContent = `${(samples.length / ZZFX_RATE).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} s · ${kib(samples.length * 4)} en mémoire (${ZZFX_RATE / 1000} kHz, fabriqué une fois) · ${json} octets dans le niveau`;
    code.value = zzfxCode(compact);
    for (const [name, input] of inputs) {
      const value = values[ZZFX_PARAMS.indexOf(name)]!;
      input.range.value = String(value);
      input.number.value = String(value);
      if (name === 'shape') input.number.title = SHAPE_LABELS[value] ?? '';
    }
  }

  function setValues(next: ZzfxValues) {
    activeStart = '';
    values = next;
    render();
    options.onEdit?.();
  }

  // Parameters by group, each with its lock (A3: verrouillage individuel).
  const row = (name: ZzfxParam) => {
    const info = PARAM_INFO[name];
    const range = el('input', { type: 'range', min: String(info.min), max: String(info.max), step: String(info.step), ariaLabel: info.label });
    const number = el('input', { type: 'number', min: String(info.min), max: String(info.max), step: 'any', ariaLabel: `${info.label} (valeur)` });
    const lock = el('input', { type: 'checkbox', ariaLabel: `Verrouiller ${info.label}`, title: 'Verrouillé : les mutations ne le changent pas' });
    range.dataset.zzfxParam = name;
    lock.dataset.zzfxLock = name;
    const index = ZZFX_PARAMS.indexOf(name);
    const change = (value: number) => {
      if (!Number.isFinite(value)) return;
      const next = [...values];
      next[index] = Math.min(info.max, Math.max(info.min, value));
      setValues(next);
    };
    range.oninput = () => change(range.valueAsNumber);
    number.onchange = () => change(number.valueAsNumber);
    lock.onchange = () => { if (lock.checked) locked.add(name); else locked.delete(name); };
    inputs.set(name, { range, number, lock });
    const label = el('span', {}, info.unit ? `${info.label} (${info.unit})` : info.label);
    const locking = compactLayout ? [] : [el('label', { className: 'zzfx-lock' }, lock, '🔒')];
    if (name === 'shape') {
      const select = el('select', { ariaLabel: info.label }, ...SHAPE_LABELS.map((label, index) => el('option', { value: String(index) }, label)));
      shapeSelect = select;
      select.value = String(values[index]);
      select.onchange = () => change(Number(select.value));
      return el('div', { className: 'zzfx-param' }, label, select, ...locking);
    }
    return el('div', { className: 'zzfx-param' }, label, range, number, ...locking);
  };
  const makeGroups = () => GROUPS.flatMap(group => {
    const rows = ZZFX_PARAMS.filter(name => PARAM_INFO[name].group === group && (!compactLayout || !(options.quick ? QUICK_CONTROLS : CHARACTER).includes(name))).map(row);
    return rows.length ? [el('fieldset', { className: 'zzfx-group' }, el('legend', {}, group), ...rows)] : [];
  });
  const listen = button('Écouter', () => play(values));
  listen.dataset.zzfxListen = '';
  if (options.quick && envelope) {
    const presets = el('div', { className: 'zzfx-quick-presets', role: 'group', ariaLabel: 'Points de départ' });
    for (const [id, label, description] of QUICK_STARTS) {
      const family = PRESET_FAMILIES.find(item => item.id === id);
      if (!family) continue;
      const option = button('', () => {
        values = fullParams(presetOf(family, seed));
        activeStart = id;
        render();
      });
      option.ariaLabel = label;
      option.dataset.zzfxStarter = id;
      option.append(el('strong', {}, label), el('small', {}, description));
      starts.set(id, option);
      presets.append(option);
    }
    activeStart = 'bip';
    listen.classList.add('zzfx-quick-listen');
    const element = el('div', { className: 'zzfx-designer zzfx-designer-compact zzfx-designer-quick' },
      el('div', { className: 'zzfx-quick-group' }, el('h3', {}, 'Point de départ'), presets),
      el('div', { className: 'zzfx-quick-audition' }, listen, canvas, duration),
      el('div', { className: 'zzfx-quick-group' }, el('h3', {}, 'Réglages rapides'),
        el('div', { className: 'zzfx-quick-controls' }, ...QUICK_CONTROLS.map(row))),
      el('details', { className: 'zzfx-quick-expert' }, el('summary', {}, 'Réglages experts'), envelope.element, ...makeGroups(), facts));
    element.dataset.zzfxDesigner = '';
    render();
    return { element, params: () => compactParams(values), seed: () => seed };
  }
  if (envelope) {
    const before = button('Avant', () => play(baseline), 'Écouter le son avant réglage');
    before.dataset.zzfxCompare = 'before';
    before.ariaLabel = 'Écouter avant';
    const after = button('Après', () => play(values), 'Écouter le son avec les réglages en cours');
    after.dataset.zzfxCompare = 'after';
    after.ariaLabel = 'Écouter après';
    const element = el('div', { className: 'zzfx-designer zzfx-designer-compact' }, envelope.element, canvas,
      el('div', { className: 'sound-recipe-actions zzfx-compare', role: 'group', ariaLabel: 'Comparer avant et après' }, before, after),
      el('fieldset', { className: 'zzfx-group' }, el('legend', {}, 'Timbre'), ...CHARACTER.map(row)),  el('details', { className: 'sound-synth-advanced' }, el('summary', {}, 'Réglages experts'), facts, ...makeGroups()));
    element.dataset.zzfxDesigner = '';
    render();
    return { element, params: () => compactParams(values), seed: () => seed };
  }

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
    const action = button(MUTATIONS[strength].label, () => compare(strength), `Quatre variantes : mutation ${MUTATIONS[strength].label.toLowerCase()}`);
    action.dataset.zzfxMutate = strength;
    return action;
  });

  const favourites = el('select', { ariaLabel: 'Favoris' });
  const fillFavourites = () => favourites.replaceChildren(el('option', { value: '' }, 'Favoris…'),
    ...readFavourites().map((item, index) => el('option', { value: String(index) }, item.label)));
  fillFavourites();
  favourites.onchange = () => {
    const chosen = readFavourites()[Number(favourites.value)];
    if (chosen) { setValues(fullParams(chosen.params)); play(values); }
    favourites.value = '';
  };
  const addFavourite = button('Ajouter aux favoris', () => {
    const chosen = PRESET_FAMILIES.find(item => item.id === family.value);
    saveFavourite({ label: `${chosen?.label ?? 'Son'} ${new Date().toLocaleTimeString('fr-FR')}`, params: compactParams(values) });
    fillFavourites();
  });
  code.onchange = () => {
    const parsed = parseZzfxCode(code.value);
    if (parsed) { setValues(fullParams(parsed)); play(values); } else render();
  };

  // greg (2026-12-22): « Écouter » and the wave always in sight, the start on the left, every
  // setting on the right: nothing to scroll for on a 1366 × 768 screen.
  listen.textContent = 'Tester';
  listen.insertAdjacentHTML('afterbegin', icon('play'));
  listen.classList.add('zzfx-test');
  canvas.width = 960;
  canvas.height = 72;
  const section = (title: string, className: string, ...children: HTMLElement[]) => el('section', { className, ariaLabel: title }, el('h3', {}, title), ...children);
  const experts = section('Réglages experts', 'zzfx-experts', el('div', { className: 'zzfx-groups' }, ...makeGroups()));
  experts.dataset.zzfxExperts = '';
  const element = el('div', { className: 'zzfx-designer zzfx-designer-full' },
    el('div', { className: 'zzfx-strip' }, listen, canvas, facts),
    el('div', { className: 'zzfx-start' },
      section('Point de départ', 'zzfx-block', el('div', { className: 'zzfx-line' }, family, generate), el('div', { className: 'zzfx-line' }, favourites, addFavourite)),
      section('Variantes du son en cours', 'zzfx-block', el('div', { className: 'zzfx-line' }, ...mutations), variants),
      field('Code ZzFX (coller un son de ZzFX ici)', code)),
    experts);
  element.dataset.zzfxDesigner = '';
  render();
  return { element, params: () => compactParams(values), seed: () => seed };
}
