import { groupPositions, groupProblem } from './timeline-group';
import { syllableTiming, type Syllable } from './catalogue/syllables';
import { CUE_ASSETS, type SynthAsset } from '../../audio/cue-assets';
import { type Cue, type VariantId } from '../../audio/cues';
import { SoundPlayer } from '../../audio/sound-player';
import { zzfxLength, zzfxSamples, ZZFX_RATE } from '../../audio/zzfx';
import { AUDIO_PROFILES } from '../../content/audio-profiles';
import { isEngineCue, MAX_PART_REPEAT, MAX_SOUND_HITS, MAX_SOUND_PARTS, soundBankIssues, soundDependencies, type SoundEdges, type SoundPart } from '../../content/sound-bank';
import { MAX_SOUND_VARIANTS, type Room } from '../../content/room';
import { button, el, field } from '../dom';
import { icon } from '../icons';
import { threeColumns } from '../panel-columns';
import { COMPOSER_DRAG, composerCatalogue, composerGroups, type CueSection } from './composer-catalogue';
import { zzfxDesigner, zzfxDesignerOriginal } from './zzfx-designer';

/**
 * The compositor of the atelier Sons (greg, 2026-12-13): a timeline where tracks of sounds, from
 * the engine (cues), the ZzFX designer or imported files, are dragged in time, with their loudness,
 * pitch and repeats, to make one sound or a pattern. Saved as a composite of the bank (`parts`), so
 * the game plays it as any other sound, from the samples it already has: nothing is mixed down.
 */
export interface TimelineHost {
  readonly dialog: HTMLDialogElement;
  readonly room: () => Room | undefined;
  readonly commit: (room: Room) => boolean;
  /** The atelier's listening level, 0 to 1. */
  readonly level: () => number;
  /** Names of the engine's cues. */
  readonly labels: Readonly<Record<Cue, string>>;
  readonly sections: readonly CueSection[];
}

type Library = NonNullable<NonNullable<Room['settings']>['soundLibrary']>;
type Variant = NonNullable<Library[VariantId]>;
type Track = SoundEdges & { ref: VariantId | Cue; delay: number; gain: number; pitch: number; repeat: number; every: number };
type Clip = Track & { lane: number };
type Params = (number | null)[];
type LocalDraft = { basis: string; name: string; cue: Cue; rows: number[]; tracks: Clip[]; variants: Library; pending: (Params | null)[] };
const DRAFT_LIMIT = 24_000;
const validParams = (value: unknown) => Array.isArray(value) && value.length <= 24 && value.every(n => n === null || Number.isFinite(n));
function readDraft(storageKey: string): LocalDraft | undefined {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw || raw.length > DRAFT_LIMIT) return;
    const value = JSON.parse(raw) as LocalDraft;
    if (typeof value.basis !== 'string' || typeof value.name !== 'string' || value.name.length > 60 || !isEngineCue(value.cue) ||
        !Array.isArray(value.rows) || !value.rows.length || value.rows.length > MAX_SOUND_PARTS || !value.rows.every(Number.isSafeInteger) ||
        !Array.isArray(value.tracks) || value.tracks.length > MAX_SOUND_PARTS ||
        !value.tracks.every(track => track && typeof track.ref === 'string' && value.rows.includes(track.lane) &&
          [track.delay, track.repeat, track.every, track.gain, track.pitch].every(Number.isFinite) &&
          Number.isInteger(track.repeat) && track.repeat >= 1 && track.repeat <= MAX_PART_REPEAT &&
          track.delay >= 0 && track.delay <= MAX_START && track.pitch > 0) ||
        !value.variants || typeof value.variants !== 'object' || Array.isArray(value.variants) ||
        Object.entries(value.variants).some(([ref, variant]) => !ref.startsWith('son-') || !variant ||
          typeof variant.label !== 'string' || !isEngineCue(variant.base) || !validParams(variant.zzfx) ||
          !variant.recipe || typeof variant.recipe !== 'object') ||
        !Array.isArray(value.pending) || value.pending.length !== value.tracks.length ||
        !value.pending.every(params => params === null || validParams(params))) return;
    return value;
  } catch { return undefined; }
}

const MAX_START = 4;
const readings = (clips: readonly Pick<Track, 'repeat'>[]) => clips.reduce((sum, clip) => sum + clip.repeat, 0);
const blockLimit = `Limite de ${MAX_SOUND_PARTS} blocs. Retirez un bloc ou utilisez « Remplacer le son ».`;
const hitLimit = `Limite de ${MAX_SOUND_HITS} lectures. Réduisez « Fois » sur un bloc.`;
const repeatLimit = `Maximum ${MAX_PART_REPEAT} lectures par bloc. Choisissez un nombre entier de 1 à ${MAX_PART_REPEAT}.`;
const startLimit = `Placez le départ dans les ${MAX_START} premières secondes. Les répétitions peuvent aller au-delà.`;
const collisionHelp = 'Chevauchement avec un autre bloc. Décalez le départ ou changez de piste.';
const libraryLimit = `Bibliothèque pleine. Libérez une place parmi les ${MAX_SOUND_VARIANTS} sons du niveau.`;
function explain(issue: string) {
  switch (issue) {
    case 'Chevauchement': return collisionHelp;
    case 'Départ hors limites': return startLimit;
    case 'Hors des pistes': return 'Hors des pistes. Choisissez une piste existante ou ajoutez-en une.';
    case 'Blocs pleins': return blockLimit;
    case 'Lectures épuisées': return hitLimit;
    case 'Bibliothèque pleine': return libraryLimit;
    default: return issue;
  }
}

// Count the final set, including the composition itself, excluding discarded drafts.
export function syllableBudget(next: readonly Pick<Track, 'ref' | 'repeat'>[], library?: Library, key?: VariantId) {
  if (next.length > MAX_SOUND_PARTS) return 'Deux blocs libres sont nécessaires. Retirez des blocs avant d’insérer une syllabe.';
  if (readings(next) > MAX_SOUND_HITS) return hitLimit;
  const retained = new Set(Object.keys(library ?? {}));
  for (const track of next) if (!isEngineCue(track.ref)) retained.add(track.ref);
  if (key) retained.add(key);
  return retained.size + (key ? 0 : 1) > MAX_SOUND_VARIANTS ? libraryLimit : '';
}

const defaultTrack = (ref: Track['ref'], delay = 0, lane = 0): Clip => ({ ref, delay, lane, gain: 1, pitch: 1, repeat: 1, every: 0.25 });

/** Seconds a layered synth sound lasts. */
const layersSeconds = (layers: SynthAsset, speed = 1) => layers.reduce((most, layer) => Math.max(most, (layer.delay ?? 0) + layer.seconds), 0) / speed;

/** How long a sound of the engine or of the level lasts (for its block on the timeline). */
export function soundSeconds(room: Room | undefined, ref: string, depth = 0, pitch = 1): number {
  if (isEngineCue(ref)) {
    const own = room?.settings?.audio?.[ref];
    return layersSeconds(own?.layers ?? CUE_ASSETS[ref], own?.speed);
  }
  const variant = room?.settings?.soundLibrary?.[ref as VariantId];
  if (!variant || depth > 3) return 0.2;
  const speed = variant.recipe.speed ?? 1;
  const tone = pitch * (variant.recipe.pitch ?? 1);
  if (variant.zzfx) return zzfxLength(variant.zzfx) / (ZZFX_RATE * speed * tone);
  if (variant.sample) return (room?.settings?.soundFiles?.[variant.sample]?.seconds ?? 0.5) / (speed * tone);
  if (variant.parts) return partsSeconds(room, variant.parts, depth + 1, tone) / speed;
  return layersSeconds(variant.recipe.layers ?? CUE_ASSETS[variant.base], speed);
}

/** How long the tracks last together: the end of the last play of the longest. */
const trimmed = (length: number, part: SoundEdges) => length * (1 - Math.abs(part.trim ?? 0));

export function partsSeconds(room: Room | undefined, parts: readonly SoundPart[], depth = 0, pitch = 1) {
  return parts.reduce((most, part) => Math.max(most, (part.delay ?? 0) + ((part.repeat ?? 1) - 1) * (part.every ?? 0.25) + trimmed(soundSeconds(room, part.ref, depth, pitch * (part.pitch ?? 1)), part)), 0);
}

/** A track as the level keeps it: what equals the default is left out. */
export function compactPart(track: Track): SoundPart {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    ref: track.ref,
    ...(track.delay > 0 ? { delay: round(track.delay) } : {}),
    ...(track.gain !== 1 ? { gain: round(track.gain) } : {}),
    ...(track.pitch !== 1 ? { pitch: round(track.pitch) } : {}),
    ...(track.trim ? { trim: track.trim } : {}),
    ...(track.fadeIn ? { fadeIn: track.fadeIn } : {}),
    ...(track.fadeOut ? { fadeOut: track.fadeOut } : {}),
    ...(track.repeat > 1 ? { repeat: track.repeat, every: round(track.every) } : {}),
  };
}

/** Intersections of audible intervals, not of the empty gaps between repeats. */
export function clipsOverlap(a: Pick<Track, 'delay' | 'repeat' | 'every'>, aLength: number, b: typeof a, bLength: number) {
  for (let i = 0; i < a.repeat; i++) for (let j = 0; j < b.repeat; j++) {
    const first = a.delay + i * a.every;
    const second = b.delay + j * b.every;
    if (first < second + bLength - 1e-6 && second < first + aLength - 1e-6) return true;
  }
  return false;
}

/** Keeps attacks at and after the requested mark, on the same spacing and relative delays. */
export function partsFrom(parts: readonly SoundPart[], time: number): SoundPart[] {
  return parts.flatMap(part => {
    const delay = part.delay ?? 0;
    const every = part.every ?? 0.25;
    const skipped = Math.max(0, Math.ceil((time - delay - 1e-8) / every));
    const repeat = (part.repeat ?? 1) - skipped;
    return repeat <= 0 ? [] : [{ ...part, delay: Math.max(0, delay + skipped * every - time), repeat }];
  });
}

const GRID = 0.01;
// The format accepts a first hit at 4 s; later hits are stored as native repeats.
const ZOOM_SPANS = [2, 5, 10, 20, 30] as const;

export function repeatToFit(delay: number, every: number, length: number, horizon: number, budget: number): number {
  return Math.max(0, Math.min(MAX_PART_REPEAT, budget, 1 + Math.floor((horizon - delay - length + 1e-6) / every)));
}
const snap = (seconds: number, fine: boolean) => Math.max(0, Math.round(seconds / (fine ? GRID : 0.05)) * (fine ? GRID : 0.05));
// Keep the anchor itself (for drawing) and its forward-rounded start (for repeatable export).
export function alignClipStart(raw: number, grid: number, ends: readonly number[], proximity: number, bypass: boolean) {
  if (bypass || raw > MAX_START || raw < 0) return { at: snap(raw, bypass), anchor: undefined };
  let best: number | undefined;
  let gap = proximity;
  for (const mark of [...ends, Math.round(raw / grid) * grid]) {
    const next = Math.abs(mark - raw);
    if (mark < 0 || mark > MAX_START || next >= gap) continue;
    best = mark; gap = next;
  }
  return best === undefined ? { at: snap(raw, false), anchor: undefined }
    : { at: Math.ceil(best * 1000 - 1e-7) / 1000, anchor: best };
}
const rulerStep = (seconds: number) => seconds > 20 ? 1 : seconds > 5 ? 0.5 : 0.25;
const fixed = (seconds: number) => `${seconds.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;

/** Opens the compositor on a new sound, or on the composite `key`. */
export function openTimeline(host: TimelineHost, key?: VariantId, speech = false) {
  const { dialog } = host;
  const start = host.room();
  const own = key ? start?.settings?.soundLibrary?.[key] : undefined;
  const cleanTracks: Clip[] = (own?.parts ?? []).map((part, index) => ({
    lane: part.lane ?? index, ref: part.ref, delay: part.delay ?? 0, gain: part.gain ?? 1, pitch: part.pitch ?? 1, trim: part.trim, fadeIn: part.fadeIn, fadeOut: part.fadeOut, repeat: part.repeat ?? 1, every: part.every ?? 0.25,
  }));
  const basis = JSON.stringify(own ?? null);
  const storageKey = start ? `agi-r:zzfx-draft:v1:${encodeURIComponent(start.id)}:${key ?? 'new'}` : undefined;
  const stored = storageKey ? readDraft(storageKey) : undefined;
  const recover = stored?.basis === basis && stored.tracks.every(track => isEngineCue(track.ref) ||
    !!start?.settings?.soundLibrary?.[track.ref] || !!stored.variants[track.ref]) ? stored : undefined;
  const tracks = recover?.tracks ?? cleanTracks;
  const cleanName = own?.label ?? 'Son composé';
  const dirtyState = el('span', { className: 'compo-dirty-state', role: 'status', hidden: true }, 'Modifications non enregistrées');
  const name = el('input', { type: 'text', maxLength: 60, required: true, value: recover?.name ?? cleanName, ariaLabel: 'Nom du son' });
  const volume = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(host.level() * 100)), ariaLabel: 'Volume d’écoute' });
  const volumeControl = el('label', { className: 'compo-volume', title: 'Volume d’écoute (sans effet sur la composition)' }, volume);
  volumeControl.insertAdjacentHTML('afterbegin', icon('sound'));
  const replaces = el('select', {}, ...(Object.keys(host.labels) as Cue[]).map(cue => el('option', { value: cue, selected: cue === (recover?.cue ?? own?.base ?? 'thud') }, host.labels[cue])));
  const lanes = el('div', { className: 'timeline-lanes' });
  const ruler = el('div', { className: 'timeline-ruler', ariaHidden: 'true' });
  const seek = el('input', { className: 'timeline-seek', type: 'range', min: '0', max: '2', step: '0.01', value: '0', ariaLabel: 'Point de départ de lecture',
    title: 'Départ d’écoute : les blocs commencés avant ce point ne sont pas rejoués.' });
  seek.dataset.timelineSeek = '';
  const marker = el('div', { className: 'timeline-start-marker', ariaHidden: 'true' });
  let cueFrom = 0;
  let transport: AudioContext | undefined;
  let resumeFrame: (() => void) | undefined;
  const head = el('div', { className: 'timeline-head', ariaHidden: 'true' });
  const total = el('span', { className: 'timeline-total', role: 'status', ariaAtomic: 'true' });
  const budget = el('details', { className: 'compo-budget' }, el('summary', {}, total),
    el('p', { className: 'hint' }, `Un bloc réglé sur 4 fois compte pour 1 bloc et 4 lectures. Maximum ${MAX_PART_REPEAT} lectures par bloc. La fin du montage inclut les silences et les répétitions. Le zoom change seulement la durée affichée.`));
  const warning = el('p', { className: 'sound-source-type', role: 'status', ariaLabel: 'Messages du compositeur' });
  let player: SoundPlayer | undefined;
  let frame = 0;
  const cleanRows = cleanTracks.length ? [...new Set(cleanTracks.map(track => track.lane))] : [0];
  const rows = new Set(recover?.rows ?? cleanRows);
  const mutedLanes = new Set<number>();
  let soloLane: number | undefined;
  const hasSolo = () => soloLane !== undefined && tracks.some(track => track.lane === soloLane);
  const isAudible = (lane: number) => !mutedLanes.has(lane) && (!hasSolo() || soloLane === lane);
  const grouped = new Set<Clip>();
  const groupHelp = 'Ctrl + clic ou Ctrl + Espace sur chaque départ · flèches ou glisser pour déplacer · Échap pour désélectionner';
  function paintGroup() {
    for (const clip of grouped) if (!tracks.includes(clip)) grouped.delete(clip);
    lanes.querySelectorAll<HTMLElement>('[data-timeline-block]').forEach(block => {
      const clip = tracks[Number(block.dataset.timelineBlock!.split(':')[0])];
      const member = !!clip && grouped.has(clip);
      block.toggleAttribute('data-grouped', member);
      block.setAttribute('aria-description', (member ? 'Dans la sélection. ' : '') + groupHelp);
    });
    groupCount.textContent = grouped.size === 1 ? '1 bloc · Ctrl + clic ou Ctrl + Espace pour étendre'
      : `${grouped.size} blocs · flèches pour déplacer · Échap pour désélectionner`;
    groupCount.hidden = !grouped.size;
  }
  const groupCount = el('span', { className: 'timeline-total', role: 'status', hidden: true });
  function toggleGroup(clip: Clip) {
    if (!grouped.delete(clip)) grouped.add(clip);
    paintGroup();
  }
  let selected = tracks.length ? 0 : -1;
  let activeEmpty: number | undefined = tracks.length ? undefined : 0;
  type EdgeTool = 'trim' | 'fade';
  type EditValues = Partial<Pick<Clip, 'trim' | 'fadeIn' | 'fadeOut' | 'delay' | 'every' | 'lane' | 'repeat'>>;
  type HistoryStep = (redo: boolean) => boolean;
  const history: HistoryStep[] = [];
  const future: HistoryStep[] = [];
  let tool: EdgeTool | undefined;
  function logEdit(step: HistoryStep) {
    if (history.length >= 24) history.shift();
    history.push(step);
    future.length = 0;
  }
  const rememberEdit = (track: Clip, before: EditValues, after: EditValues) => {
    const keys = Object.keys(before) as (keyof EditValues)[];
    if (keys.every(key => before[key] === after[key])) return;
    logEdit(redo => {
      const expected = redo ? before : after;
      const next = redo ? after : before;
      const index = tracks.indexOf(track);
      if (index < 0 || keys.some(key => track[key] !== expected[key]) || overlaps({ ...track, ...next }, track)) return false;
      Object.assign(track, next);
      selected = index; activeEmpty = undefined;
      return true;
    });
  };
  const structure = () => ({ clips: [...tracks], rows: [...rows], selected, activeEmpty });
  function rememberStructure(before: ReturnType<typeof structure>) {
    grouped.clear();
    const after = structure();
    logEdit(redo => {
      const expected = redo ? before : after;
      const next = redo ? after : before;
      if (expected.clips.length !== tracks.length || expected.clips.some((clip, i) => clip !== tracks[i]) ||
          expected.rows.length !== rows.size || expected.rows.some(id => !rows.has(id))) return false;
      const room = withDrafts(host.room());
      if (readings(next.clips) > MAX_SOUND_HITS ||
          next.clips.some((clip, i) => next.clips.slice(0, i).some(other => other.lane === clip.lane &&
            clipsOverlap(clip, clipSeconds(room, clip), other, clipSeconds(room, other))))) return false;
      tracks.splice(0, tracks.length, ...next.clips);
      rows.clear(); next.rows.forEach(id => rows.add(id));
      for (const id of mutedLanes) if (!rows.has(id)) mutedLanes.delete(id);
      if (soloLane !== undefined && !rows.has(soloLane)) soloLane = undefined;
      selected = next.selected; activeEmpty = next.activeEmpty;
      return true;
    });
  }
  function undoEdit(redo: boolean) {
    const from = redo ? future : history;
    const step = from.at(-1);
    if (!step) return;
    if (!step(redo)) { warning.textContent = 'Ce geste ne peut plus être repris après les modifications suivantes.'; return; }
    from.pop();
    (redo ? history : future).push(step);
    setTool(undefined); render();
    warning.textContent = redo ? 'Dernier geste rétabli.' : 'Dernier geste annulé.';
    (selected < 0 ? toolbar : lanes.querySelector<HTMLElement>(`[data-timeline-block="${selected}:0"]`))?.focus();
  }
  const editableEdges = (ref: Track['ref']) => {
    if (isEngineCue(ref)) return true;
    const source = libraryOf(host.room())[ref];
    return !!source && !source.parts;
  };
  const editors = new WeakMap<Clip, { element: HTMLElement; changed: () => boolean; params: () => Params }>();
  const pendingDrafts = new WeakMap<Clip, Params>();
  recover?.pending.forEach((params, index) => { if (params && tracks[index]) pendingDrafts.set(tracks[index]!, params); });
  const drafts: Library = Object.assign(Object.create(null), recover?.variants);
  const initial = JSON.stringify({ basis, name: cleanName, cue: own?.base ?? 'thud', rows: [...cleanRows].sort((a, b) => a - b), tracks: cleanTracks, variants: {}, pending: cleanTracks.map(() => null) });
  function snapshot(): LocalDraft {
    return { basis, name: name.value, cue: replaces.value as Cue, rows: rowIds(), tracks,
      variants: Object.fromEntries(tracks.flatMap(({ ref }) => !isEngineCue(ref) && drafts[ref] ? [[ref, drafts[ref]]] : [])),
      pending: tracks.map(track => {
        const editor = editors.get(track);
        return editor ? editor.changed() ? editor.params() : null : pendingDrafts.get(track) ?? null;
      }),
    };
  }
  const dirty = () => JSON.stringify(snapshot()) !== initial;
  const updateDirty = () => { dirtyState.hidden = !dirty(); };
  function discardLocal() {
    if (!storageKey) return;
    try { localStorage.removeItem(storageKey); } catch { /* browser denied storage */ }
  }
  // Keep only small SVG paths. The actual PCM is discarded after deriving peaks.
  const wavePaths = new Map<string, string>();
  function waveform(ref: Track['ref'], trim = 0) {
    const variant = !isEngineCue(ref) ? libraryOf(host.room())[ref] : undefined;
    if (!variant?.zzfx || variant.parts) return;
    const key = JSON.stringify([variant.zzfx, variant.seed, trim]);
    let path = wavePaths.get(key);
    if (path === undefined) {
      const samples = zzfxSamples(variant.zzfx, variant.seed ?? 1);
      const first = Math.round(samples.length * Math.max(0, trim));
      const last = samples.length - Math.round(samples.length * Math.max(0, -trim));
      const bars = Array.from({ length: 28 }, (_, bar) => {
        let peak = 0;
        const from = Math.floor(first + (last - first) * bar / 28);
        const to = Math.floor(first + (last - first) * (bar + 1) / 28);
        for (let n = from; n < to; n++) peak = Math.max(peak, Math.abs(samples[n]!));
        return peak;
      });
      const loudest = Math.max(...bars, 0.001);
      path = bars.map((peak, i) => {
        const half = Math.max(0.35, 7 * peak / loudest);
        return `M${i + 0.5} ${(8 - half).toFixed(2)}V${(8 + half).toFixed(2)}`;
      }).join('');
      if (wavePaths.size >= 24) wavePaths.clear();
      wavePaths.set(key, path);
    }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('compo-wave');
    svg.setAttribute('viewBox', '0 0 28 16');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const ink = document.createElementNS(svg.namespaceURI, 'path');
    ink.setAttribute('d', path);
    svg.append(ink);
    return svg;
  }
  const libraryOf = (room: Room | undefined): Library => ({ ...room?.settings?.soundLibrary, ...drafts });
  const withDrafts = (room: Room | undefined): Room | undefined => room
    ? { ...room, settings: { ...room.settings, soundLibrary: libraryOf(room) } }
    : undefined;
  const toolButton = (key: 'trim' | 'fade', title: string) => {
    const control = button(title, () => {
      setTool(tool === key ? undefined : key);
      if (tool) warning.textContent = 'Glissez une poignée ou cliquez d’un côté du bloc. Le centre reste déplaçable. Maj + ← ou → : appliquer au clavier.';
    });
    control.dataset.timelineTool = key;
    control.setAttribute('aria-pressed', 'false');
    return control;
  };
  const trimButton = toolButton('trim', 'Rogner');
  const fadeButton = toolButton('fade', 'Fondu');
  function setTool(next: typeof tool) {
    tool = next;
    lanes.dataset.tool = tool ?? '';
    trimButton.setAttribute('aria-pressed', String(tool === 'trim'));
    fadeButton.setAttribute('aria-pressed', String(tool === 'fade'));
    if (!tool) warning.textContent = '';
  }
  const clipSeconds = (room: Room | undefined, clip: Clip) => trimmed(soundSeconds(room, clip.ref, 0, clip.pitch), clip);
  const groups = composerGroups(start, host.labels, host.sections, key);
  const refs = new Map(groups.flatMap(group => group.entries.map(entry => [entry.ref, entry.label] as const)));
  const settings = el('div', { className: 'compo-selection' });
  const rowIds = () => [...rows].sort((a, b) => a - b);
  const laneNumber = (id: number) => rowIds().indexOf(id) + 1;
  const overlaps = (candidate: Clip, prior?: Clip) => {
    const room = withDrafts(host.room());
    return tracks.some(other => other !== prior && other.lane === candidate.lane &&
      clipsOverlap(candidate, clipSeconds(room, candidate), other, clipSeconds(room, other)));
  };
  function snappedPlacement(raw: number, id: number, seconds: number, width: number, bypass: boolean, room: Room | undefined, source?: Clip) {
    const ends = tracks.flatMap(clip => {
      if (clip === source || (source && grouped.has(source) && grouped.has(clip)) || clip.lane !== id || bypass) return [];
      const length = clipSeconds(room, clip);
      return Array.from({ length: clip.repeat }, (_, hit) => clip.delay + hit * clip.every + length);
    });
    return alignClipStart(raw, rulerStep(seconds), ends, 8 * seconds / width, bypass);
  }
  const collision = () => { warning.textContent = collisionHelp; };
  const nextRow = () => Math.max(-1, ...rows) + 1;
  const emptyRow = () => rowIds().find(id => !tracks.some(track => track.lane === id));
  const selectEmpty = (id: number) => { activeEmpty = id; selected = -1; };
  const addTrack = () => {
    if (rows.size >= MAX_SOUND_PARTS) return;
    const before = structure();
    const id = nextRow();
    rows.add(id);
    selectEmpty(id);
    rememberStructure(before);
    render();
    lanes.querySelector<HTMLElement>(`[data-timeline-empty-choice="${id}"]`)?.focus();
  };
  const dragLabel = el('span');
  const dragGhost = el('div', { className: 'timeline-drop-ghost', ariaHidden: 'true' }, dragLabel);
  const snapGuide = el('i', { className: 'timeline-snap-guide', ariaHidden: 'true' });
  const groupGhosts: HTMLElement[] = [];
  function clearDropGhost() {
    dragGhost.remove(); snapGuide.remove();
    for (const ghost of groupGhosts.splice(0)) ghost.remove();
  }
  type Moves = ReturnType<typeof groupPositions<Clip>>;
  function issueFor(moves: Moves, redo = true) {
    const room = withDrafts(host.room());
    return groupProblem(tracks, rowIds(), moves, MAX_START,
      (a, b) => clipsOverlap(a, clipSeconds(room, a), b, clipSeconds(room, b)), redo);
  }
  function shiftGroup(moves: Moves, source: Clip) {
    if (moves.every(({ before, after }) => before.lane === after.lane && before.delay === after.delay)) return;
    const apply = (redo: boolean) => {
      const issue = issueFor(moves, redo);
      if (issue) { warning.textContent = explain(issue) + ' Groupe inchangé.'; return false; }
      grouped.clear();
      for (const { clip, before, after } of moves) {
        Object.assign(clip, redo ? after : before);
        grouped.add(clip);
      }
      selected = tracks.indexOf(source);
      activeEmpty = undefined;
      return true;
    };
    if (!apply(true)) return;
    logEdit(apply);
    render();
    lanes.querySelector<HTMLElement>(`[data-timeline-block="${selected}:0"]`)?.focus();
  }
  function previewGroup(moves: Moves, source: Clip, seconds: number, issue: string) {
    const room = withDrafts(host.room());
    for (const { clip, after } of moves) {
      const strip = lanes.querySelector<HTMLElement>(`[data-timeline-lane="${after.lane}"] .timeline-strip`);
      if (!strip) continue;
      for (let hit = clip === source ? 1 : 0; hit < clip.repeat; hit++) {
        const ghost = el('div', { className: 'timeline-drop-ghost', ariaHidden: 'true' });
        ghost.toggleAttribute('data-invalid', !!issue);
        const left = Math.max(0, Math.min(98, (after.delay + hit * clip.every) / seconds * 100));
        ghost.style.left = left + '%';
        ghost.style.width = Math.min(100 - left, clipSeconds(room, clip) / seconds * 100) + '%';
        strip.append(ghost);
        groupGhosts.push(ghost);
      }
    }
  }
  function showDropGhost(strip: HTMLElement, seconds: number, rowNo: number, at: number, length: number, issue: string, anchor?: number) {
    const left = Math.min(98, at / seconds * 100);
    dragGhost.style.left = `${left}%`;
    dragGhost.style.width = `${Math.max(0, Math.min(100 - left, length / seconds * 100))}%`;
    dragGhost.classList.toggle('is-right', left > 58);
    dragGhost.toggleAttribute('data-invalid', !!issue);
    dragLabel.textContent = `Piste ${rowNo} · ${fixed(at)}${issue ? ` · ${issue}` : ''}`;
    if (dragGhost.parentElement !== strip) strip.append(dragGhost);
    if (anchor !== undefined && !issue) {
      snapGuide.style.left = `${anchor / seconds * 100}%`;
      if (snapGuide.parentElement !== strip) strip.append(snapGuide);
    } else snapGuide.remove();
  }
  let catalogueDrag: { ref: Track['ref']; seconds: number } | undefined;
  function beginCatalogueDrag(ref: Track['ref']) {
    const current = withDrafts(host.room());
    catalogueDrag = { ref, seconds: catalogueLength(ref, current) };
  }
  function endCatalogueDrag() {
    catalogueDrag = undefined;
    clearDropGhost();
  }
  const bankCapacity = (ref: Track['ref'], room = host.room()) => {
    if (isEngineCue(ref) || room?.settings?.soundLibrary?.[ref] || !catalogueApi.recipe(ref)) return true;
    const used = new Set(tracks.map(clip => clip.ref).filter(item => !isEngineCue(item) && drafts[item]));
    used.add(ref);
    return Object.keys(room?.settings?.soundLibrary ?? {}).length + used.size + (key ? 0 : 1) <= MAX_SOUND_VARIANTS;
  };
  function dropProblem(ref: Track['ref'], lane: number, at: number, length: number, room: Room | undefined) {
    if (at > MAX_START) return 'Départ hors limites';
    if (tracks.length >= MAX_SOUND_PARTS) return 'Blocs pleins';
    if (readings(tracks) >= MAX_SOUND_HITS) return 'Lectures épuisées';
    if (!bankCapacity(ref)) return 'Bibliothèque pleine';
    if (tracks.some(clip => clip.lane === lane && clipsOverlap({ delay: at, repeat: 1, every: .25 }, length, clip, clipSeconds(room, clip)))) return 'Chevauchement';
    return '';
  }
  const insert = (ref: Track['ref'], id = activeEmpty ?? emptyRow() ?? nextRow(), at = 0, gain = 1) => {
    if (tracks.length >= MAX_SOUND_PARTS || (!rows.has(id) && rows.size >= MAX_SOUND_PARTS)) {
      warning.textContent = tracks.length >= MAX_SOUND_PARTS ? blockLimit : 'Choisissez une piste existante.';
      return false;
    }
    if (readings(tracks) >= MAX_SOUND_HITS) {
      warning.textContent = hitLimit;
      return false;
    }
    const clip = defaultTrack(ref, at, id);
    clip.gain = gain;
    if (overlaps(clip)) { collision(); return false; }
    const before = structure();
    rows.add(id);
    selected = tracks.length;
    activeEmpty = undefined;
    tracks.push(clip);
    rememberStructure(before);
    rememberSound(ref);
    render();
    return true;
  };
  function insertCatalogue(ref: Track['ref'], lane?: number, at?: number, gain?: number) {
    if (!bankCapacity(ref)) { warning.textContent = libraryLimit; return false; }
    if (isEngineCue(ref) || libraryOf(host.room())[ref]) return insert(ref, lane, at, gain);
    const recipe = catalogueApi.makeVariant(ref);
    if (!recipe) return false;
    drafts[ref] = recipe;
    if (insert(ref, lane, at, gain)) return true;
    delete drafts[ref];
    return false;
  }
  const duplicate = button('Dupliquer', () => {
    const source = tracks[selected];
    if (!source) return;
    if (editors.get(source)?.changed()) { warning.textContent = 'Appliquez ou annulez les réglages ZzFX avant de dupliquer ce bloc.'; return; }
    if (tracks.length >= MAX_SOUND_PARTS) { warning.textContent = blockLimit; return; }
    if (readings(tracks) + source.repeat > MAX_SOUND_HITS) { warning.textContent = hitLimit; return; }
    const end = source.delay + (source.repeat - 1) * source.every + clipSeconds(withDrafts(host.room()), source);
    const copy: Clip = { ...source, delay: Math.ceil((end - 1e-8) / GRID) * GRID };
    if (copy.delay > MAX_START || overlaps(copy)) {
      const lane = emptyRow() ?? (rows.size < MAX_SOUND_PARTS ? nextRow() : undefined);
      if (lane === undefined) { warning.textContent = 'Pas de place pour dupliquer ce bloc.'; return; }
      copy.lane = lane;
      copy.delay = source.delay;
    }
    const before = structure();
    rows.add(copy.lane);
    selected = tracks.push(copy) - 1;
    activeEmpty = undefined;
    rememberStructure(before);
    render();
    warning.textContent = `Bloc dupliqué · piste ${laneNumber(copy.lane)} à ${fixed(copy.delay)}.`;
    lanes.querySelector<HTMLElement>(`[data-timeline-block="${selected}:0"]`)?.focus();
  }, 'Copier le bloc et ses réglages');
  duplicate.insertAdjacentHTML('afterbegin', icon('plus'));
  const add = button('Piste', addTrack);
  add.dataset.timelineAdd = '';
  add.ariaLabel = 'Ajouter une piste vide';
  add.insertAdjacentHTML('afterbegin', icon('plus'));
  const create = button('Nouveau ZzFX', () => createZzfx());
  create.insertAdjacentHTML('afterbegin', icon('plus'));
  const choices = () => [
    ...groups.map(group => el('optgroup', { label: group.label }, ...group.entries.map(entry => el('option', { value: entry.ref }, entry.label)))),
    ...Object.entries(drafts).flatMap(([ref, draft]) => draft ? [el('option', { value: ref }, draft.label)] : []),
  ];
  let replacing: Clip | undefined;
  const instruction = el('p', { className: 'hint', role: 'status' });
  const cancelReplacement = button('Annuler le remplacement', () => endReplacement());
  function endReplacement(restoreFocus = true) {
    if (!replacing) return;
    replacing = undefined;
    instruction.remove();
    cancelReplacement.remove();
    create.hidden = false;
    catalogueApi.setReplacing(false);
    warning.textContent = '';
    if (restoreFocus) settings.querySelector<HTMLButtonElement>('[data-replace-sound]')?.focus();
  }
  function canReplace(track: Clip) {
    if (!editors.get(track)?.changed() && !pendingDrafts.has(track)) return true;
    warning.textContent = 'Appliquez ou annulez les réglages ZzFX avant de remplacer le son.';
    return false;
  }
  function switchSound(track: Clip, ref: Track['ref']) {
    const index = tracks.indexOf(track);
    const room = host.room();
    if (!room || index < 0 || !canReplace(track)) return false;
    const library = libraryOf(room);
    if (!isEngineCue(ref) && !library[ref]) {
      const recipe = catalogueApi.makeVariant(ref);
      if (!recipe) return false;
      library[ref] = recipe;
    }
    const candidate = { ...track, ref };
    const next = tracks.map(other => other === track ? candidate : other);
    const id: VariantId = key ?? `son-${crypto.randomUUID()}`;
    const bank: Library = { ...room.settings?.soundLibrary,
      [id]: { label: name.value, base: replaces.value as Cue, recipe: { pitch: 1, gain: 1 }, parts: next.map(compactPart) } };
    for (const clip of next) if (!isEngineCue(clip.ref)) bank[clip.ref] = library[clip.ref];
    const current = { ...room, settings: { ...room.settings, soundLibrary: library } };
    const length = clipSeconds(current, candidate);
    const problem = Object.keys(bank).length > MAX_SOUND_VARIANTS ? libraryLimit
      : !isEngineCue(ref) && library[ref]?.parts && (track.trim || track.fadeIn || track.fadeOut)
        ? 'Annulez la coupe et les fondus avant de choisir une composition.'
      : tracks.some(other => other !== track && other.lane === track.lane &&
        clipsOverlap(candidate, length, other, clipSeconds(current, other)))
        ? collisionHelp
      : soundBankIssues(bank)[0]?.message;
    if (problem) {
      warning.textContent = `${problem} Son inchangé.`;
      return false;
    }
    if (!isEngineCue(ref) && !room.settings?.soundLibrary?.[ref]) drafts[ref] = library[ref];
    stop();
    editors.delete(track);
    track.ref = ref;
    selected = index;
    activeEmpty = undefined;
    return true;
  }
  function replaceSound(track: Clip, ref: Track['ref']) {
    const before = track.ref;
    if (before === ref) { endReplacement(); return; }
    if (!switchSound(track, ref)) return;
    logEdit(redo => track.ref === (redo ? before : ref) && switchSound(track, redo ? ref : before));
    endReplacement();
    render();
    lanes.querySelector<HTMLElement>(`[data-timeline-block="${selected}:0"]`)?.focus();
    warning.textContent = 'Son remplacé. Annuler avec Ctrl+Z.';
  }
  function syllable([ipa, onset, vowel]: Syllable, preview: boolean) {
    const room = host.room();
    if (!room || replacing) return;
    const first: VariantId = `son-ucs-z-fr-${onset}`;
    const second: VariantId = `son-ucs-z-fr-${vowel}`;
    const library = libraryOf(room);
    const pair: Library = {};
    for (const ref of [first, second]) {
      const source = library[ref] ?? catalogueApi.makeVariant(ref);
      if (!source?.zzfx || ref === key) {
        warning.textContent = 'Recette Parlé indisponible ou remplacée dans ce niveau.';
        return;
      }
      pair[ref] = source;
    }
    const current = { ...room, settings: { ...room.settings, soundLibrary: { ...library, ...pair } } };
    const timing = syllableTiming(soundSeconds(current, first));
    if (preview) {
      void audition(undefined, { label: ipa, base: 'chime', recipe: { gain: 1, pitch: 1 },
        parts: [{ ref: first }, { ref: second, ...timing }] }, undefined, pair);
      return;
    }
    const lane = activeEmpty ?? tracks[selected]?.lane ?? emptyRow() ?? nextRow();
    if (!rows.has(lane) && rows.size >= MAX_SOUND_PARTS) { warning.textContent = 'Aucune piste libre.'; return; }
    const end = Math.max(0, ...tracks.filter(track => track.lane === lane).map(track =>
      track.delay + (track.repeat - 1) * track.every + clipSeconds(current, track)));
    const at = Math.ceil(end * 1000) / 1000;
    const attack = defaultTrack(first, at, lane);
    const nucleus = defaultTrack(second, Math.round((at + timing.delay) * 1000) / 1000, lane);
    nucleus.gain = timing.gain;
    const next = [...tracks, attack, nucleus];
    const problem = syllableBudget(next, room.settings?.soundLibrary, key) ||
      (nucleus.delay > MAX_START ? startLimit
      : next.some((clip, i) => i >= tracks.length && next.slice(0, i).some(other => other.lane === lane &&
        clipsOverlap(clip, clipSeconds(current, clip), other, clipSeconds(current, other)))) ? collisionHelp : '');
    if (problem) { warning.textContent = problem; return; }
    const before = structure();
    stop();
    for (const ref of [first, second]) if (!room.settings?.soundLibrary?.[ref]) drafts[ref] = pair[ref];
    rows.add(lane);
    activeEmpty = undefined;
    selected = tracks.length;
    tracks.push(attack, nucleus);
    rememberStructure(before);
    render();
  }
  const catalogueApi = composerCatalogue(groups, {
    syllable,
    add: ref => { if (replacing) replaceSound(replacing, ref); else insertCatalogue(ref); },
    preview: ref => {
      const recipe = refs.has(ref) ? undefined : catalogueApi.makeVariant(ref);
      if (recipe) void audition(undefined, recipe);
      else void audition(ref);
    },
    dragStart: beginCatalogueDrag, dragEnd: endCatalogueDrag,
  });
  if (speech) catalogueApi.showSpeech();
  const { pane: catalogue, remember: rememberSound } = catalogueApi;
  function catalogueLength(ref: Track['ref'], current: Room | undefined) {
    return isEngineCue(ref) || current?.settings?.soundLibrary?.[ref]
      ? soundSeconds(current, ref)
      : catalogueApi.recipe(ref)?.seconds ?? soundSeconds(current, ref);
  }

  catalogue.querySelector('h3')?.after(create);
  let zoom = 0;
  let visibleSeconds = 2;
  // Never hide the tail of a composition when zooming in. The extent is not saved.
  const span = () => Math.max(ZOOM_SPANS[zoom]!, Math.ceil(partsSeconds(withDrafts(host.room()), tracks.map(compactPart)) * 2 - 1e-6) / 2);

  const setZoom = (change: number) => {
    zoom = Math.min(ZOOM_SPANS.length - 1, Math.max(0, zoom + change));
    renderTimeline();
  };
  const zoomIn = button('+', () => setZoom(-1), 'Zoom avant');
  const zoomOut = button('−', () => setZoom(1), 'Zoom arrière');
  zoomIn.ariaLabel = 'Zoom avant';
  zoomOut.ariaLabel = 'Zoom arrière';
  const extent = el('output', { className: 'timeline-extent', ariaLabel: 'Durée affichée' });
  const repeatFill = button('Répéter', () => {
    const track = tracks[selected];
    if (!track) return;
    const length = clipSeconds(withDrafts(host.room()), track);
    const every = Math.max(track.every, Math.ceil(length * 1000) / 1000);
    if (track.repeat > 1 && every !== track.every) { warning.textContent = 'Espacez les répétitions existantes avant de remplir la piste.'; return; }
    if (every > 2) { warning.textContent = 'Ce bloc est trop long pour être répété sans chevauchement (intervalle maximal : 2 s).'; return; }
    const available = MAX_SOUND_HITS - readings(tracks) + track.repeat;
    const maximum = repeatToFit(track.delay, every, length, span(), available);
    let repeat = maximum;
    while (repeat > track.repeat && overlaps({ ...track, repeat, every }, track)) repeat--;
    const reason = repeat < maximum ? collisionHelp : Math.max(repeat, track.repeat) >= available ? hitLimit
      : Math.max(repeat, track.repeat) === MAX_PART_REPEAT ? repeatLimit : 'Dézoomez pour afficher plus de temps avant de répéter.';
    if (repeat <= track.repeat) { warning.textContent = reason; return; }
    rememberEdit(track, { repeat: track.repeat, every: track.every }, { repeat, every });
    track.repeat = repeat;
    track.every = every;
    render();
    if (repeat < maximum || repeat === MAX_PART_REPEAT || repeat === available) warning.textContent = `${repeat} passages. ${reason}`;
  }, 'Répéter le bloc sélectionné jusqu’à la fin de la zone affichée, sans chevauchement');
  repeatFill.dataset.timelineFill = '';
  repeatFill.insertAdjacentHTML('afterbegin', icon('loop'));
  trimButton.insertAdjacentHTML('afterbegin', icon('knife'));
  fadeButton.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19 20 5v14z"/></svg>');

  function renderTimeline() {
    const seconds = visibleSeconds = span();
    extent.textContent = fixed(seconds);
    cueFrom = Math.min(cueFrom, seconds);
    seek.max = String(seconds);
    seek.value = String(cueFrom);
    showStart();
    zoomIn.disabled = zoom === 0;
    zoomOut.disabled = zoom === ZOOM_SPANS.length - 1;
    const room = withDrafts(host.room());
    const hits = readings(tracks);
    total.textContent = `${tracks.length}/${MAX_SOUND_PARTS} blocs · ${hits}/${MAX_SOUND_HITS} lectures · Fin ${fixed(partsSeconds(room, tracks.map(compactPart)))} · ${rows.size} piste${rows.size > 1 ? 's' : ''}`;
    warning.textContent = hits > MAX_SOUND_HITS ? hitLimit : '';
    add.disabled = rows.size >= MAX_SOUND_PARTS;
    play.disabled = !tracks.length;
    const minorStep = rulerStep(seconds);
    ruler.replaceChildren(...Array.from({ length: Math.floor(seconds / minorStep) + 1 }, (_, index) => {
      const at = index * minorStep;
      const labelled = index % 4 === 0;
      const tick = el('span', { className: labelled ? 'timeline-tick timeline-second' : 'timeline-tick' }, labelled ? `${at} s` : '');
      tick.style.left = `${(at / seconds) * 100}%`;
      return tick;
    }));
    lanes.replaceChildren(...rowIds().map(id => lane(id, seconds, room, minorStep)));
    paintGroup();
    lanes.querySelectorAll<HTMLElement>('[data-timeline-block]').forEach(block => block.toggleAttribute('data-selected', block.dataset.timelineBlock?.split(':')[0] === String(selected)));
  }

  function render() {
    stop();
    renderTimeline();
    renderSelection();
  }

  function createZzfx(requestedLane?: number) {
    const room = host.room();
    if (!room) return;
    const returnFocus = document.activeElement;
    const laneId = requestedLane ?? activeEmpty ?? emptyRow() ?? nextRow();
    const canInsert = readings(tracks) < MAX_SOUND_HITS && tracks.length < MAX_SOUND_PARTS && (rows.has(laneId) || rows.size < MAX_SOUND_PARTS);
    const target = rows.has(laneId) ? `Piste ${laneNumber(laneId)}` : `Nouvelle piste ${rows.size + 1}`;
    const ids = Object.keys(room.settings?.soundLibrary ?? {});
    const next = ids.reduce((max, id) => Math.max(max, Number(/^son-zzfx-(\d+)-/.exec(id)?.[1] ?? 0)), 0) + 1;
    const used = new Set(Object.values(room.settings?.soundLibrary ?? {}).flatMap(item => item ? [item.label.toLocaleLowerCase('fr-FR')] : []));
    let number = next;
    while (used.has(`zzfx ${String(number).padStart(2, '0')}`)) number++;
    const draftName = el('input', { type: 'text', ariaLabel: 'Nom du nouveau son', maxLength: 60, required: true,
      value: `ZzFX ${String(number).padStart(2, '0')}` });
    const mini = el('dialog', { className: 'sound-recipe compo-create-zzfx', ariaLabel: 'Nouveau son ZzFX' });
    const result = el('p', { role: 'status', className: 'sound-source-type' });
    const variant = (zzfx: (number | null)[], seed: number, label = draftName.value.trim()): Variant => ({
      label, base: 'click', recipe: { gain: 1, pitch: 1 }, zzfx, seed,
    });
    const designer = zzfxDesigner(undefined, 1, { quick: true, preview: (params, seed) => { void audition(undefined, variant(params, seed)); } });
    const submit = el('button', { type: 'submit' }, canInsert ? 'Enregistrer et ajouter' : 'Enregistrer le son');
    const addToTrack = el('input', { type: 'checkbox', checked: canInsert });
    const destination = canInsert
      ? el('label', { className: 'compo-create-destination' }, addToTrack, `Ajouter à la piste ${rows.has(laneId) ? laneNumber(laneId) : rows.size + 1}`)
      : el('span', { className: 'compo-create-note' }, `${readings(tracks) >= MAX_SOUND_HITS ? hitLimit : blockLimit} Enregistrement en bibliothèque uniquement.`);
    addToTrack.onchange = () => { submit.textContent = addToTrack.checked ? 'Enregistrer et ajouter' : 'Enregistrer le son'; };
    let insertedIndex = -1;
    const miniForm = el('form', {},
      el('header', { className: 'compo-create-header' },
        el('div', {}, el('span', { className: 'compo-create-kicker' }, 'ATELIER ZzFX'), el('h2', {}, 'Nouveau son')),
        el('label', { className: 'compo-create-name' }, el('span', {}, 'Nom du son'), draftName)),
      el('div', { className: 'compo-create-body' }, designer.element),
      el('footer', {}, result, destination, button('Annuler', () => mini.close()), submit));
    miniForm.onsubmit = event => {
      event.preventDefault();
      const current = host.room();
      const label = draftName.value.trim();
      if (!current || !label) { draftName.focus(); return; }
      const id: VariantId = `son-zzfx-${number}-${crypto.randomUUID().slice(0, 12)}`;
      const soundLibrary: Library = { ...current.settings?.soundLibrary, [id]: variant(designer.params(), designer.seed(), label) };
      const extra = (!key ? 1 : 0) + new Set(tracks.filter(track => !isEngineCue(track.ref) && drafts[track.ref]).map(track => track.ref)).size;
      if (Object.keys(soundLibrary).length + extra > MAX_SOUND_VARIANTS) {
        result.textContent = 'La bibliothèque est pleine ou doit garder une place pour le montage.';
        return;
      }
      const saved = { ...current, settings: { ...current.settings, soundLibrary } };
      if (!host.commit(saved)) { result.textContent = 'Impossible d’enregistrer ce son dans le niveau.'; return; }
      groups.splice(0, groups.length, ...composerGroups(saved, host.labels, host.sections, key));
      refs.set(id, label);
      catalogue.querySelector('input')?.dispatchEvent(new Event('input'));
      const added = canInsert && addToTrack.checked && insert(id, laneId);
      if (added) {
        insertedIndex = selected;
        warning.textContent = `« ${label} » enregistré et ajouté · ${target}.`;
      } else {
        renderTimeline(); // Refresh the native sound selectors without altering another selection.
        warning.textContent = `« ${label} » enregistré dans la bibliothèque.`;
      }
      mini.close();
    };
    mini.onclose = () => {
      stop();
      mini.remove();
      if (!dialog.open) return;
      const inserted = insertedIndex >= 0
        ? lanes.querySelector<HTMLElement>(`[data-timeline-block="${insertedIndex}:0"]`)
        : undefined;
      (inserted ?? (returnFocus instanceof HTMLElement && returnFocus.isConnected ? returnFocus : create)).focus();
    };
    mini.append(miniForm);
    dialog.append(mini);
    stop();
    mini.showModal();
    draftName.select();
  }

  function renderSelection() {
    endReplacement(false);
    updateDirty();
    const track = tracks[selected];
    repeatFill.disabled = duplicate.disabled = !track;
    // A syllable has two blocks on one row. Keep « Fois » bound to the focused block
    // without replacing the strip (which may have pointer capture).
    if (track) {
      const row = lanes.querySelector<HTMLElement>(`[data-timeline-lane="${track.lane}"]`);
      const strip = row?.querySelector<HTMLElement>('.timeline-strip');
      if (strip && !row?.querySelector(`[data-timeline-repeat="${selected}"]`)) {
        row?.querySelector('.timeline-settings')?.replaceWith(laneControls(track.lane, selected, strip));
      }
    }
    lanes.querySelectorAll<HTMLElement>('[data-timeline-lane]').forEach(row => row.toggleAttribute('data-selected', Number(row.dataset.timelineLane) === (track?.lane ?? activeEmpty)));
    lanes.querySelectorAll<HTMLElement>('[data-timeline-block]').forEach(block => block.toggleAttribute('data-selected', block.dataset.timelineBlock?.split(':')[0] === String(selected)));
    if (!track) { settings.replaceChildren(el('p', { className: 'hint' }, 'Choisissez un son dans le catalogue ou créez un nouveau ZzFX.')); return; }
    const delay = el('input', { type: 'number', min: '0', max: String(MAX_START), step: '.001',
      value: String(Math.round(track.delay * 1000) / 1000), required: true });
    delay.dataset.clipDelay = '';
    delay.onchange = () => {
      const proposed = delay.valueAsNumber;
      const previous = track.delay;
      if (!delay.checkValidity()) {
        warning.textContent = delay.validity.stepMismatch ? 'Précisez le départ au millième de seconde.' : startLimit;
        delay.value = String(Math.round(previous * 1000) / 1000);
        return;
      }
      if (overlaps({ ...track, delay: proposed }, track)) { delay.value = String(previous); collision(); return; }
      if (proposed === previous) return;
      rememberEdit(track, { delay: previous }, { delay: proposed });
      track.delay = proposed;
      render();
      settings.querySelector<HTMLElement>('[data-clip-delay]')?.focus();
    };
    const pitch = el('input', { type: 'number', min: '0.25', max: '4', step: 'any', value: String(track.pitch), required: true });
    pitch.dataset.timelinePitch = String(selected);
    pitch.onchange = () => {
      if (!pitch.reportValidity()) { pitch.value = String(track.pitch); return; }
      if (overlaps({ ...track, pitch: pitch.valueAsNumber }, track)) { pitch.value = String(track.pitch); collision(); return; }
      track.pitch = pitch.valueAsNumber;
      render();
      settings.querySelector('input')?.focus();
    };
    const variant = !isEngineCue(track.ref) ? libraryOf(host.room())[track.ref] : undefined;
    settings.replaceChildren(el('p', { className: 'compo-selected-name' }, variant?.label ?? refs.get(track.ref) ?? track.ref),
      el('p', { className: 'hint' }, `Piste ${laneNumber(track.lane)} · départ ${fixed(track.delay)}`), field('Départ (s)', delay), field('Hauteur (×)', pitch));
    const replace = button('Remplacer le son', () => {
      if (!canReplace(track)) return;
      replacing = track;
      work.querySelector<HTMLButtonElement>('[data-cols-toggle="left"][aria-expanded="false"]')?.click();
      instruction.textContent = `Piste ${laneNumber(track.lane)} · ${fixed(track.delay)} — Cliquez sur un nom pour remplacer le son. ▶ pour écouter.`;
      create.hidden = true;
      create.after(instruction, cancelReplacement);
      catalogueApi.setReplacing(true);
    });
    replace.dataset.replaceSound = '';
    settings.querySelector('.compo-selected-name')?.after(replace);
    if (track.trim || track.fadeIn || track.fadeOut) settings.append(button('Annuler coupe et fondus', () => {
      const restored = { ...track, trim: undefined, fadeIn: undefined, fadeOut: undefined };
      if (overlaps(restored, track)) { collision(); return; }
      Object.assign(track, restored); render();
    }));
    if (variant?.zzfx) {
      const current = editors.get(track) ?? editZzfx(track, variant);
      settings.append(current.element);
    } else {
      settings.append(el('div', { className: 'compo-inspector-note' },
        el('h4', {}, 'Synthèse ZzFX'),
        el('p', { className: 'hint' }, 'Sélectionnez un bloc ZzFX pour modifier sa forme d’onde, son enveloppe et son timbre.')));
    }
  }

  function editZzfx(track: Clip, source: Variant) {
    const make = (zzfx: (number | null)[], seed: number): Variant => ({ ...source, zzfx, seed });
    const designer = zzfxDesigner(source.zzfx, source.seed ?? 1, {
      compact: true, draft: pendingDrafts.get(track), onEdit: updateDirty, preview: (params, seed) => { void audition(undefined, make(params, seed), track); },
    });
    const initial = JSON.stringify(zzfxDesignerOriginal(source.zzfx));
    const changed = () => JSON.stringify(designer.params()) !== initial;
    const apply = button('Appliquer à ce bloc', () => {
      if (!changed()) { warning.textContent = 'Aucun réglage ZzFX modifié.'; return; }
      const prior = track.ref;
      const reuse = !isEngineCue(prior) && !prior.startsWith('son-ucs-') && drafts[prior] && tracks.filter(other => other.ref === prior).length === 1;
      const id: VariantId = reuse ? prior as VariantId : `son-${crypto.randomUUID()}`;
      const before = drafts[id];
      drafts[id] = { ...make(designer.params(), designer.seed()), label: reuse ? source.label : `${source.label.slice(0, 51)} · réglé` };
      if (overlaps({ ...track, ref: id }, track)) {
        if (before) drafts[id] = before; else delete drafts[id];
        collision();
        return;
      }
      track.ref = id;
      editors.delete(track);
      stop();
      render();
      settings.querySelector<HTMLElement>('[data-compo-apply]')?.focus();
    });
    apply.dataset.compoApply = '';
    const resetParams = button('Annuler les réglages', () => {
      stop();
      editors.delete(track);
      renderSelection();
      settings.querySelector<HTMLElement>('[data-zzfx-compare=after]')?.focus();
    });
    const panel = el('div', { className: 'compo-zzfx-panel' },
      el('h4', {}, 'Synthèse ZzFX'), designer.element,
      el('div', { className: 'compo-zzfx-actions' }, apply, resetParams),
      el('p', { className: 'hint' }, 'Appliquer modifie le bloc, pas le son du catalogue.'));
    pendingDrafts.delete(track);
    const editor = { element: panel, changed, params: designer.params };
    editors.set(track, editor);
    return editor;
  }

  function lane(id: number, seconds: number, room: Room | undefined, minorStep: number) {
    const indices = tracks.flatMap((clip, index) => clip.lane === id ? [index] : []);
    const index = indices.includes(selected) ? selected : indices[0]!;
    const track = tracks[index];
    const rowNo = laneNumber(id);
    const strip = el('div', { className: 'timeline-strip' });
    const controls = laneControls(id, index, strip);
    strip.title = 'Déposer un son du catalogue dans un espace libre, avant 4 s.';
    if (seconds > MAX_START) strip.style.setProperty('--compo-start-limit', `${MAX_START / seconds * 100}%`);
    const dropTime = (event: DragEvent, current = room) => {
      const bounds = strip.getBoundingClientRect();
      return bounds.width ? snappedPlacement((event.clientX - bounds.left) / bounds.width * seconds, id, seconds, bounds.width, event.altKey, current) : undefined;
    };
    strip.ondragover = event => {
      if (!event.dataTransfer?.types.includes(COMPOSER_DRAG)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy'; // receive the drop so keyboard and pointer users get the same explanation
      const placed = dropTime(event);
      if (!placed || !catalogueDrag) return;
      const { at, anchor } = placed;
      const { ref, seconds: length } = catalogueDrag;
      const issue = dropProblem(ref, id, at, length, room);
      showDropGhost(strip, seconds, rowNo, at, length, issue, anchor);
    };
    strip.ondragleave = event => {
      if (event.relatedTarget instanceof Node && strip.contains(event.relatedTarget)) return;
      if (dragGhost.parentElement === strip) clearDropGhost();
    };
    strip.ondrop = event => {
      const ref = event.dataTransfer?.getData(COMPOSER_DRAG) as Track['ref'] | undefined;
      if (!ref || (!refs.has(ref) && !catalogueApi.recipe(ref))) return;
      event.preventDefault();
      const current = withDrafts(host.room());
      const length = catalogueDrag?.ref === ref ? catalogueDrag.seconds : catalogueLength(ref, current);
      endCatalogueDrag();
      const at = dropTime(event, current)?.at;
      if (at === undefined) return;
      const issue = dropProblem(ref, id, at, length, current);
      if (issue) { warning.textContent = issue === 'Chevauchement' ? 'Ce bloc en chevauche un autre. Décalez le dépôt ou changez de piste.' : explain(issue); return; }
      insertCatalogue(ref, id, at, track?.gain ?? 1);
    };
    strip.style.setProperty('--compo-grid-step', `${100 * minorStep / seconds}%`);
    for (const clipIndex of indices) blocks(tracks[clipIndex]!, clipIndex, seconds, rowNo, room, strip);
    const row = el('div', { className: 'timeline-lane' }, controls, strip);
    row.dataset.timelineLane = String(id);
    row.toggleAttribute('data-audition-muted', !isAudible(id));
    return row;
  }

  function laneControls(id: number, index: number, strip: HTMLElement) {
    const track = tracks[index];
    const rowNo = laneNumber(id);
    const sound = el('select', {}, ...(track ? [] : [el('option', { value: '', disabled: true }, 'Choisir un son…')]), ...choices());
    sound.value = track?.ref ?? '';
    if (track) sound.dataset.timelineSound = String(index);
    else {
      sound.dataset.timelineEmptyChoice = String(id);
      sound.onfocus = () => { selectEmpty(id); renderSelection(); };
    }
    sound.setAttribute('aria-label', track ? `Son du bloc sélectionné, piste ${rowNo}` : `Choisir un son pour la piste ${rowNo}`);
    sound.onchange = () => {
      const ref = sound.value as Track['ref'];
      if (!track) {
        if (insert(ref, id)) lanes.querySelector<HTMLElement>(`[data-timeline-sound="${selected}"]`)?.focus();
        else sound.value = '';
        return;
      }
      replaceSound(track, ref);
      sound.value = track.ref;
    };
    const repeat = el('input', { type: 'number', required: true, min: '1', max: String(MAX_PART_REPEAT), step: '1', value: String(track?.repeat ?? 1) });
    repeat.dataset.timelineRepeat = String(index);
    repeat.onchange = () => {
      if (!track) return;
      if (!repeat.checkValidity()) { repeat.value = String(track.repeat); warning.textContent = repeatLimit; return; }
      if (overlaps({ ...track, repeat: repeat.valueAsNumber }, track)) { repeat.value = String(track.repeat); collision(); return; }
      const next = repeat.valueAsNumber;
      if (readings(tracks) - track.repeat + next > MAX_SOUND_HITS) {
        repeat.value = String(track.repeat); warning.textContent = hitLimit; return;
      }
      rememberEdit(track, { repeat: track.repeat }, { repeat: next });
      track.repeat = next; selected = index; render();
      lanes.querySelector<HTMLElement>(`[data-timeline-repeat="${index}"]`)?.focus();
    };
    const remove = button('✕', () => {
      const before = structure();
      if (track) {
        tracks.splice(index, 1);
        const remaining = tracks.findIndex(clip => clip.lane === id);
        if (remaining < 0) selectEmpty(id);
        else { selected = remaining; activeEmpty = undefined; }
      } else {
        rows.delete(id);
        mutedLanes.delete(id); if (soloLane === id) soloLane = undefined;
        if (!rows.size) rows.add(0);
        const next = emptyRow();
        if (next !== undefined) selectEmpty(next);
        else { selected = 0; activeEmpty = undefined; }
      }
      rememberStructure(before);
      render();
    });
    remove.ariaLabel = track ? `Retirer le bloc sélectionné de la piste ${rowNo}` : `Supprimer la piste vide ${rowNo}`;
    remove.title = remove.ariaLabel;
    const gain = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round((track?.gain ?? 1) * 100)), disabled: !track,
      ariaLabel: `Volume de la piste ${rowNo}` });
    gain.dataset.timelineGain = String(index);
    const trackLabel = el('strong', { className: 'compo-track-label' }, `Piste ${String(rowNo).padStart(2, '0')}`);
    const mixButton = (kind: 'mute' | 'solo', active: boolean, text: string, label: string, toggle: () => void) => {
      const control = button(text, () => {
        toggle(); render();
        lanes.querySelector<HTMLElement>(`[data-mix-${kind}="${id}"]`)?.focus();
      }, `${label} · préécoute uniquement`);
      control.setAttribute(`data-mix-${kind}`, String(id));
      control.ariaLabel = label;
      control.setAttribute('aria-pressed', String(active));
      control.disabled = !track;
      return control;
    };
    const mute = mixButton('mute', mutedLanes.has(id), 'M', `Muet piste ${rowNo}`, () => {
      if (mutedLanes.has(id)) mutedLanes.delete(id); else mutedLanes.add(id);
    });
    const solo = mixButton('solo', hasSolo() && soloLane === id, 'S', `Solo piste ${rowNo}`, () => {
      soloLane = soloLane === id ? undefined : id;
    });
    const controls = el('div', { className: 'timeline-settings' }, trackLabel, remove, sound, ...(track ? [field('Fois', repeat)] : []),
      el('div', { className: 'timeline-mix' }, mute, solo), gain);
    if (!track) {
      const newSound = button('Créer un ZzFX', () => createZzfx(id));
      newSound.ariaLabel = `Créer un ZzFX pour la piste ${rowNo}`;
      strip.append(el('div', { className: 'timeline-empty-actions' },
        button('Déposer ou choisir un son', () => sound.focus()), newSound));
      strip.classList.add('timeline-empty');
    }
    gain.oninput = () => {
      stop();
      for (const clip of tracks) if (clip.lane === id) clip.gain = gain.valueAsNumber / 100;
      updateDirty();
      strip.querySelectorAll<HTMLElement>('.timeline-block').forEach(block => { block.style.opacity = String(0.35 + 0.65 * gain.valueAsNumber / 100); });
    };
    return controls;
  }

  function blocks(track: Clip, index: number, seconds: number, rowNo: number, room: Room | undefined, strip: HTMLElement) {
    const length = clipSeconds(room, track);
    const editable = editableEdges(track.ref);
    const wave = waveform(track.ref, track.trim);
    const shape = (ratio: number, side: 'start' | 'end', kind: 'trim' | 'fade') => {
      const edge = el('span', { className: `compo-edge compo-edge-${side} compo-edge-${kind}`, ariaHidden: 'true' });
      edge.style.width = `${ratio * 100}%`;
      return edge;
    };
    for (let hit = 0; hit < track.repeat; hit++) {
      const at = track.delay + hit * track.every;
      const block = el('div', { className: hit ? 'timeline-block timeline-repeat' : 'timeline-block', tabIndex: hit > 1 ? -1 : 0 });
      block.style.left = `${(at / seconds) * 100}%`;
      block.style.width = `max(6px, ${(Math.max(0.02, length) / seconds) * 100}%)`;
      block.dataset.timelineBlock = `${index}:${hit}`;
      block.toggleAttribute('data-edge-edit', editable);
      if (wave) block.append(wave.cloneNode(true));
      if (track.trim) block.append(shape(Math.min(0.16, Math.abs(track.trim)), track.trim > 0 ? 'start' : 'end', 'trim'));
      if (track.fadeIn) block.append(shape(track.fadeIn, 'start', 'fade'));
      if (track.fadeOut) block.append(shape(track.fadeOut, 'end', 'fade'));
      const edgeRatio = (kind: EdgeTool, ratio: number) =>
        Math.round(Math.max(0, Math.min(kind === 'trim' ? 0.49 : 0.5, ratio)) * 100) / 100;
      const editEdge = (kind: EdgeTool, start: boolean, value: number, focus?: string) => {
        if (!editable) { warning.textContent = 'Ce bloc contient une autre composition. Ouvrez-la pour modifier ses sons.'; return; }
        const ratio = edgeRatio(kind, value);
        const key = kind === 'trim' ? 'trim' : start ? 'fadeIn' : 'fadeOut';
        const changes = { [key]: ratio ? (kind === 'trim' && !start ? -ratio : ratio) : undefined };
        if (overlaps({ ...track, ...changes }, track)) { collision(); return; }
        rememberEdit(track, { [key]: track[key] }, changes);
        Object.assign(track, changes);
        const operation = kind === 'trim' ? 'Rognage' : 'Fondu';
        setTool(undefined); selected = index; activeEmpty = undefined; render();
        warning.textContent = `${operation} ${start ? 'au début' : 'à la fin'} : ${Math.round(ratio * 100)} %.`;
        const replacement = lanes.querySelector<HTMLElement>(`[data-timeline-block="${index}:${hit}"]`);
        (focus ? replacement?.querySelector<HTMLElement>(`[data-edge-grip="${focus}"]`) : replacement)?.focus();
      };
      const editAt = (kind: EdgeTool, position: number) => editEdge(kind, position <= 0.5, Math.min(position, 1 - position));
      if (editable && !hit) for (const kind of ['fade', 'trim'] as const) for (const side of ['start', 'end'] as const) {
        const start = side === 'start';
        const id = `${kind}-${side}`;
        const what = `${kind === 'trim' ? 'Rognage' : 'Fondu'} ${start ? 'au début' : 'à la fin'}`;
        const grip = el('button', { type: 'button', ariaLabel: what, title: `${what} · glisser ou utiliser ← et → (Maj : 10 %)`,
          className: 'compo-edge-grip' });
        grip.dataset.edgeGrip = id;
        const previous = () => kind === 'fade' ? (start ? track.fadeIn : track.fadeOut) ?? 0 : Math.max(0, (start ? 1 : -1) * (track.trim ?? 0));
        grip.onclick = event => event.stopPropagation();
        grip.onpointerdown = event => {
          if (event.button !== 0) return;
          event.preventDefault(); event.stopPropagation();
          grip.focus();
          grip.setPointerCapture(event.pointerId);
          const origin = event.clientX;
          const width = kind === 'trim' ? length / (1 - Math.abs(track.trim ?? 0)) : length;
          const pixels = Math.max(18, width / seconds * strip.getBoundingClientRect().width);
          const initial = previous();
          const ratioAt = (x: number) => edgeRatio(kind, initial + (x - origin) / pixels * (start ? 1 : -1));
          const update = (x: number) => {
            const ratio = ratioAt(x);
            if (ratio) {
              ghost.style.width = `${ratio * 100}%`;
              if (!ghost.isConnected) block.append(ghost);
            } else ghost.remove();
            warning.textContent = `${what} : ${Math.round(ratio * 100)} %.`;
          };
          const ghost = shape(0, side, kind);
          ghost.classList.add('compo-edge-ghost');
          // Keep the committed marker hidden only while previewing its replacement.
          block.dataset.editingEdge = id;
          const clear = () => {
            grip.onpointermove = grip.onpointerup = grip.onpointercancel = grip.onlostpointercapture = null;
            ghost.remove(); delete block.dataset.editingEdge;
          };
          grip.onpointermove = moved => update(moved.clientX);
          grip.onpointercancel = grip.onlostpointercapture = () => { clear(); warning.textContent = ''; };
          grip.onpointerup = up => {
            clear();
            if (Math.abs(up.clientX - origin) >= 2 && ratioAt(up.clientX) !== initial) editEdge(kind, start, ratioAt(up.clientX), id);
            else warning.textContent = `${what} : faites glisser la poignée.`;
          };
        };
        grip.onkeydown = event => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home') return;
          event.preventDefault(); event.stopPropagation();
          const direction = (event.key === 'ArrowRight' ? 1 : -1) * (start ? 1 : -1);
          editEdge(kind, start, event.key === 'Home' ? 0 : previous() + direction * (event.shiftKey ? 0.1 : 0.02), id);
        };
        block.append(grip);
      }
      block.style.opacity = String(0.35 + 0.65 * track.gain);
      // The first block moves the track; the second sets the time between repeats.
      block.title = hit ? `Répétition ${hit + 1} · glisser la 2e règle l’écart (${fixed(track.every)})` : `Départ ${fixed(track.delay)} · glisser pour déplacer · ↑/↓ change de piste · Alt : libre au centième · ${groupHelp}`;
      block.setAttribute('aria-label', hit ? `Écart des répétitions de la piste ${rowNo} : ${fixed(track.every)}` : `Départ de la piste ${rowNo} : ${fixed(track.delay)}`);
      block.onfocus = () => { if (selected !== index) { selected = index; activeEmpty = undefined; renderSelection(); } };
      block.onclick = () => block.focus();
      if (hit < 2) {
        const move = (seconds: number) => {
          if (hit === 0) track.delay = Math.min(MAX_START, seconds);
          else track.every = Math.min(2, Math.max(0.02, seconds - track.delay));
        };
        block.onpointerdown = event => {
          if (event.button !== 0) return;
          event.preventDefault();
          const armed = tool;
          if (!hit && !armed && (event.ctrlKey || event.metaKey)) {
            const previous = tracks[selected];
            if (!grouped.size && previous && previous !== track &&
                document.activeElement?.matches('[data-timeline-block]')) grouped.add(previous);
            block.focus();
            toggleGroup(track);
            return;
          }
          if (!grouped.has(track)) { grouped.clear(); paintGroup(); }
          const movingGroup = !hit && grouped.size > 1 && grouped.has(track);
          block.focus();
          const initial = { lane: track.lane, delay: track.delay, every: track.every };
          let dragged = false;
          const grab = event.clientX - block.getBoundingClientRect().left;
          block.setPointerCapture(event.pointerId);
          const targetAt = (pointer: PointerEvent) => {
            const other = hit ? strip : Array.from(lanes.querySelectorAll<HTMLElement>('.timeline-strip')).find(candidate => {
              const bounds = candidate.getBoundingClientRect();
              return pointer.clientY >= bounds.top && pointer.clientY < bounds.bottom &&
                pointer.clientX >= bounds.left && pointer.clientX <= bounds.right;
            });
            if (!other) return undefined;
            const lane = Number(other.closest<HTMLElement>('[data-timeline-lane]')?.dataset.timelineLane);
            const rect = other.getBoundingClientRect();
            if (!rows.has(lane) || !rect.width) return undefined;
            const raw = ((pointer.clientX - grab - rect.left) / rect.width) * seconds;
            const { at, anchor } = hit ? { at: snap(raw, pointer.altKey), anchor: undefined }
              : snappedPlacement(raw, lane, seconds, rect.width, pointer.altKey, room, track);
            const candidate: Clip = hit ? { ...track, every: Math.min(2, Math.max(.02, at - initial.delay)) }
              : { ...track, lane, delay: Math.min(MAX_START, at) };
            const moves = movingGroup ? groupPositions([...grouped], rowIds(), at - track.delay,
              laneNumber(lane) - laneNumber(track.lane)) : undefined;
            const issue = !hit && (raw < -1e-6 || raw > MAX_START + 1e-6) ? 'Départ hors limites' : moves ? issueFor(moves)
              : overlaps(candidate, track) ? 'Chevauchement' : '';
            return { other, candidate, anchor, issue, moves };
          };
          block.onpointermove = moved => {
            dragged ||= Math.abs(moved.clientX - event.clientX) >= 4 || (!hit && Math.abs(moved.clientY - event.clientY) >= 4);
            if (!dragged) return;
            const target = targetAt(moved);
            if (movingGroup || !target) clearDropGhost();
            if (!target) {
              if (movingGroup) showDropGhost(strip, seconds, rowNo, track.delay, length, 'Hors des pistes');
              return;
            }
            const { other, candidate, anchor, issue, moves } = target;
            showDropGhost(other, seconds, laneNumber(candidate.lane), candidate.delay + hit * candidate.every, length, issue, anchor);
            if (moves) previewGroup(moves, track, seconds, issue);
          };
          const clear = () => {
            block.onpointermove = block.onpointerup = block.onpointercancel = block.onlostpointercapture = null;
            clearDropGhost();
          };
          block.onpointerup = up => {
            clear();
            if (armed && !dragged) { editAt(armed, grab / block.getBoundingClientRect().width); return; }
            if (!dragged) { grouped.clear(); paintGroup(); return; }
            const target = targetAt(up);
            if (!target) { warning.textContent = 'Déposez le bloc sur une piste.'; return; }
            if (target.moves) {
              if (target.issue) warning.textContent = explain(target.issue) + ' Groupe inchangé.';
              else shiftGroup(target.moves, track);
              return;
            }
            if (target.issue) { warning.textContent = explain(target.issue); return; }
            const { lane, delay, every } = target.candidate;
            rememberEdit(track, initial, { lane, delay, every });
            Object.assign(track, { lane, delay, every });
            render();
            lanes.querySelector<HTMLElement>(`[data-timeline-block="${index}:${hit}"]`)?.focus();
          };
          block.onpointercancel = block.onlostpointercapture = clear;
        };
        block.onkeydown = event => {
          if (tool) {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setTool(undefined); }
            else if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault(); editAt(tool, event.key === 'ArrowLeft' ? 0.25 : 0.75);
            }
            return;
          }
          const step = event.shiftKey ? 0.1 : GRID;
          if (event.target !== block) return;
          if (!hit && (event.ctrlKey || event.metaKey) && event.key === ' ') {
            event.preventDefault();
            if (!event.repeat) toggleGroup(track);
            return;
          }
          if (event.key === 'Escape' && grouped.size) {
            event.preventDefault(); event.stopPropagation(); grouped.clear(); paintGroup(); return;
          }
          if (!hit && grouped.size > 1 && grouped.has(track) && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) {
            event.preventDefault();
            const delta = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
            const vertical = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
            shiftGroup(groupPositions([...grouped], rowIds(), delta, vertical), track);
            return;
          }
          const now = hit ? track.delay + track.every : track.delay;
          const initial = { lane: track.lane, delay: track.delay, every: track.every };
          if (!hit && ((event.key === 'ArrowRight' && now + step > MAX_START + 1e-6) ||
              (event.key === 'ArrowLeft' && now - step < -1e-6))) {
            event.preventDefault(); warning.textContent = startLimit; return;
          }
          if (event.key === 'ArrowRight') move(now + step);
          else if (event.key === 'ArrowLeft') move(Math.max(0, now - step));
          else if (!hit && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
            const ids = rowIds();
            const target = ids[ids.indexOf(track.lane) + (event.key === 'ArrowUp' ? -1 : 1)];
            if (target === undefined) { event.preventDefault(); warning.textContent = explain('Hors des pistes'); return; }
            track.lane = target;
          } else return;
          event.preventDefault();
          const blocked = overlaps(track, track);
          if (blocked) Object.assign(track, initial);
          else rememberEdit(track, initial, { lane: track.lane, delay: track.delay, every: track.every });
          render();
          if (blocked) collision();
          lanes.querySelector<HTMLElement>(`[data-timeline-block="${index}:${hit}"]`)?.focus();
        };
      }
      if (hit > 1) block.onpointerdown = event => {
        if (event.button !== 0 || !tool) return;
        event.preventDefault();
        const box = block.getBoundingClientRect();
        editAt(tool, (event.clientX - box.left) / box.width);
      };
      strip.append(block);
    }
  }

  function showStart() {
    seek.setAttribute('aria-valuetext', fixed(cueFrom));
    marker.style.left = `${cueFrom / visibleSeconds * 100}%`;
  }

  function transportButton(state: 'idle' | 'loading' | 'playing' | 'paused') {
    play.dataset.transport = state;
    play.ariaLabel = {
      idle: 'Écouter la composition', loading: 'Annuler la préparation', playing: 'Mettre en pause', paused: 'Reprendre la lecture',
    }[state];
    play.title = play.ariaLabel;
    play.innerHTML = icon(state === 'playing' ? 'pause' : state === 'loading' ? 'stop' : 'play');
  }

  function stop() {
    cancelAnimationFrame(frame);
    player?.dispose();
    player = undefined;
    const context = transport;
    transport = undefined;
    resumeFrame = undefined;
    if (context && context.state !== 'closed') void context.close().catch(() => undefined);
    head.hidden = true;
    transportButton('idle');
  }

  /** Both isolated sounds and compositions use the very same player as the game. */
  async function audition(ref?: Track['ref'], trial?: Variant, trialClip?: Clip, ingredients?: Library) {
    const room = host.room();
    if (!room) return;
    stop();
    const library = libraryOf(room);
    const id: VariantId = `son-${crypto.randomUUID()}`;
    const montage = ref === undefined && trial === undefined;
    const allParts = (montage ? tracks.filter(track => isAudible(track.lane)) : tracks).map(compactPart);
    if (montage && !allParts.length) { warning.textContent = 'Aucune piste audible. Vérifiez Muet et Solo.'; return; }
    if (montage && allParts.reduce((sum, part) => sum + (part.repeat ?? 1), 0) > MAX_SOUND_HITS) return;
    const mark = montage ? cueFrom : 0;
    const parts = montage && mark > 0 ? partsFrom(allParts, mark) : allParts;
    if (montage && !parts.length) { warning.textContent = 'Aucun départ de bloc après ce repère.'; return; }
    let clock: AudioContext | undefined;
    if (montage) {
      try { clock = new AudioContext(); } catch { warning.textContent = 'La préécoute est indisponible sur ce navigateur.'; return; }
      transport = clock;
      transportButton('loading');
    }
    const deps = soundDependencies(library, trial ? [] : ref ? [ref] : parts.map(part => part.ref));
    const needed: NonNullable<NonNullable<Room['settings']>['soundLibrary']> = {};
    for (const dep of deps) { const variant = library?.[dep]; if (variant) needed[dep] = variant; }
    const sampleId: VariantId = `${id}-sample`;
    const bank = trial ? trialClip ? {
      [sampleId]: trial,
      [id]: { label: '-', base: trial.base, recipe: { gain: 1, pitch: 1 }, parts: [
        compactPart({ ...trialClip, ref: sampleId, delay: 0, repeat: 1 }),
      ] },
    } : { ...ingredients, [id]: trial } : ref ? needed : { ...needed, [id]: { label: '-', base: replaces.value as Cue, recipe: own?.recipe ?? { pitch: 1, gain: 1 }, parts } };
    const made = new SoundPlayer(() => true, room.settings?.audio, bank, Math.random, { profile: AUDIO_PROFILES.standard, files: room.settings?.soundFiles, transportContext: clock });
    player = made;
    try {
      await Promise.all([clock?.resume(), made.prepare()]);
    } catch {
      if (player === made) { stop(); warning.textContent = 'Ce son ne peut pas être préparé pour l’écoute.'; }
      return;
    }
    if (player !== made || !dialog.open) return;
    if (readings(tracks) <= MAX_SOUND_HITS) warning.textContent = '';
    if (!made.play(ref ?? id, performance.now(), volume.valueAsNumber / 100) || made.dropped > 0) {
      stop();
      warning.textContent = 'Le lecteur ne peut pas jouer cette sélection dans le budget de voix actuel.';
      return;
    }
    if (trialClip || ingredients) dialog.dataset.timelineTrialPlayed = String(Number(dialog.dataset.timelineTrialPlayed ?? 0) + 1);
    const began = (clock?.currentTime ?? 0) + 0.005;
    head.hidden = !montage;
    const step = () => {
      if (player !== made || !dialog.open) return;
      if (made.effectsPlaying === 0) { stop(); return; }
      if (clock) {
        const at = mark + Math.max(0, clock.currentTime - began) * (own?.recipe.speed ?? 1);
        head.style.left = `${Math.min(100, at / visibleSeconds * 100)}%`;
      }
      frame = requestAnimationFrame(step);
    };
    if (clock) {
      resumeFrame = step;
      transportButton('playing');
      dialog.dataset.timelinePlayed = String(Number(dialog.dataset.timelinePlayed ?? 0) + 1);
    }
    step();
  }

  async function toggleTransport() {
    const clock = transport;
    if (play.dataset.transport === 'loading') { stop(); return; }
    if (!clock) { void audition(); return; }
    const resume = play.dataset.transport === 'paused';
    play.disabled = true;
    try {
      await (resume ? clock.resume() : clock.suspend());
      if (transport !== clock) return;
      if (resume) resumeFrame?.(); else cancelAnimationFrame(frame);
      if (transport === clock) transportButton(resume ? 'playing' : 'paused');
    } catch { if (transport === clock) stop(); }
    finally { play.disabled = false; }
  }

  const play = button('', () => { void toggleTransport(); });
  play.dataset.timelineListen = '';
  const reset = button('', () => { stop(); cueFrom = 0; seek.value = '0'; showStart(); }, 'Revenir au début');
  reset.ariaLabel = 'Revenir au début';
  reset.innerHTML = icon('toStart');
  seek.oninput = () => { stop(); cueFrom = seek.valueAsNumber; showStart(); };
  replaces.onchange = () => { stop(); updateDirty(); };
  name.oninput = updateDirty;
  stop();
  delete dialog.dataset.timelineTrialPlayed;

  const inspector = el('section', { className: 'compo-inspector', ariaLabel: 'Inspecteur du compositeur' },
    el('h3', {}, 'Inspecteur'), settings,
    el('details', {}, el('summary', {}, 'Déplacement groupé'), el('p', { className: 'hint' }, groupHelp),
      el('p', { className: 'hint' }, 'Tab parcourt les commandes. Sélectionnez les premiers blocs des répétitions. Ctrl + Z annule le déplacement entier.')), el('details', {}, el('summary', {}, 'Affectation'), field('Joue à la place de', replaces)));
  const timeline = el('div', { className: 'timeline' }, el('div', { className: 'timeline-top' }, el('span', {}, 'Pistes'), el('div', { className: 'timeline-timebar' }, ruler, seek)), lanes, el('div', { className: 'compo-playhead-rail', ariaHidden: 'true' }, marker, head));
  const toolbar = el('div', { className: 'timeline-actions', tabIndex: -1 },
    el('div', { className: 'compo-tools', role: 'group', ariaLabel: 'Lecture de la composition' }, play, reset),
    el('div', { className: 'compo-tools compo-edit-tools', role: 'group', ariaLabel: 'Outils de montage' }, add, duplicate, repeatFill, trimButton, fadeButton),
    el('div', { className: 'compo-tools timeline-zoom', role: 'group', ariaLabel: 'Zoom de la timeline' }, zoomOut, extent, zoomIn));
  const center = el('div', { className: 'compo-center' },
    toolbar, el('div', { className: 'compo-scroll' }, timeline), el('footer', { className: 'compo-status' }, budget, groupCount, warning));
  const work = el('div', { className: 'compo-work' });
  const initiallyCollapsed = matchMedia('(max-width: 860px)').matches;
  threeColumns(work, catalogue, center, inspector, {
    key: 'compo-son',
    left: { label: 'Catalogue', min: 160, max: 320, initiallyCollapsed },
    right: { label: 'Inspecteur', min: 165, max: 320, initiallyCollapsed },
  });
  const close = button('', requestClose, 'Fermer le compositeur');
  close.dataset.modalCross = '';
  close.className = 'compo-close';
  close.ariaLabel = 'Fermer le compositeur';
  close.insertAdjacentHTML('afterbegin', icon('close'));
  const title = el('h2', { id: 'compo-title' }, 'Atelier ZzFX');
  const label = el('label', { className: 'compo-name' }, el('span', {}, 'Composition'), name, dirtyState);
  const form = el('form', { className: 'timeline-form' },
    el('header', { className: 'compo-header' }, title, label,
      el('button', { type: 'submit', className: 'compo-save', ariaLabel: 'Enregistrer dans le niveau' }, 'Enregistrer'), volumeControl, close), work);
  form.dataset.timelineComposer = '';
  form.onkeydown = event => {
    const target = event.target;
    if (!(event.ctrlKey || event.metaKey) || event.altKey || !['y', 'z'].includes(event.key.toLowerCase()) ||
        !(target instanceof HTMLElement) || target.closest('input[type="text"], input[type="search"], input[type="number"], textarea, [contenteditable], .compo-create-zzfx')) return;
    const redo = event.shiftKey || event.key.toLowerCase() === 'y';
    if (!(redo ? future : history).length) return;
    event.preventDefault(); undoEdit(redo);
  };
  head.hidden = true;
  form.onsubmit = event => {
    event.preventDefault();
    const room = host.room();
    const label = name.value.trim();
    const pending = tracks.findIndex(track => editors.get(track)?.changed() || pendingDrafts.has(track));
    if (pending >= 0) {
      selected = pending;
      renderSelection();
      warning.textContent = 'Appliquez ou annulez les réglages ZzFX du bloc avant d’enregistrer.';
      return;
    }
    if (!tracks.length) { warning.textContent = 'Ajoutez au moins un son avant d’enregistrer la composition.'; return; }
    if (!room || !label) return;
    if (readings(tracks) > MAX_SOUND_HITS) { warning.textContent = hitLimit; return; }
    const id: VariantId = key ?? `son-${crypto.randomUUID()}`;
    const before = room.settings?.soundLibrary?.[id];
    const occupied = rowIds().filter(row => tracks.some(track => track.lane === row));
    const soundLibrary: Library = { ...room.settings?.soundLibrary, [id]: { ...before, label, base: replaces.value as Cue, recipe: before?.recipe ?? { pitch: 1, gain: 1 }, parts: tracks.map((track, index) => ({ ...compactPart(track), ...(occupied.indexOf(track.lane) !== index ? { lane: occupied.indexOf(track.lane) } : {}) })) } };
    for (const { ref } of tracks) {
      if (!isEngineCue(ref) && drafts[ref]) soundLibrary[ref] = drafts[ref];
    }
    if (Object.keys(soundLibrary).length > MAX_SOUND_VARIANTS) {
      warning.textContent = `Au plus ${MAX_SOUND_VARIANTS} sons dans le niveau. Ce montage avec ses copies ne tient pas dans la bibliothèque.`;
      return;
    }
    if (host.commit({ ...room, settings: { ...room.settings, soundLibrary } })) { discardLocal(); dialog.close(); }
    else warning.textContent = 'Le niveau n’a pas pu être enregistré. Vous pouvez garder un brouillon.';
  };
  function requestClose() {
    if (!dirty()) { dialog.close(); return; }
    stop();
    const confirm = el('dialog', { className: 'sound-recipe compo-leave', ariaLabel: 'Composition non enregistrée' });
    const error = el('p', { className: 'sound-source-type', role: 'status' });
    const back = button('Continuer à éditer', () => confirm.close());
    const save = button('Enregistrer', () => { confirm.close(); form.requestSubmit(); });
    const keep = button('Garder en brouillon', () => {
      const data = JSON.stringify(snapshot());
      try {
        if (!storageKey || data.length > DRAFT_LIMIT) throw new Error();
        localStorage.setItem(storageKey, data);
      } catch {
        error.textContent = 'Le navigateur n’a pas pu garder ce brouillon. La composition reste ouverte.';
        return;
      }
      confirm.close(); dialog.close();
    });
    const abandon = button('Abandonner', () => { discardLocal(); confirm.close(); dialog.close(); });
    confirm.append(el('h3', {}, 'Composition non enregistrée'),
      el('p', {}, 'Enregistrez dans le niveau ou gardez le travail dans ce navigateur pour le reprendre plus tard.'), error,
      el('div', { className: 'compo-leave-actions' }, back, save, keep, abandon));
    dialog.append(confirm);
    confirm.onclose = () => { confirm.remove(); if (dialog.open && !dialog.contains(document.activeElement)) close.focus(); };
    confirm.showModal();
    back.focus();
  }
  const cancel = (event: Event) => {
    if (event.target !== dialog) return;
    event.preventDefault();
    if (replacing) endReplacement(); else requestClose();
  };
  dialog.addEventListener('cancel', cancel);
  const previousLabel = dialog.getAttribute('aria-label');
  const previousLabelledby = dialog.getAttribute('aria-labelledby');
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.onclose = () => {
    dialog.removeEventListener('cancel', cancel);
    endCatalogueDrag();
    stop();
    if (previousLabelledby !== null) dialog.setAttribute('aria-labelledby', previousLabelledby);
    else dialog.removeAttribute('aria-labelledby');
    if (previousLabel !== null) dialog.setAttribute('aria-label', previousLabel);
  };
  render();
  if (recover) warning.textContent = 'Brouillon local repris. Rien n’a été ajouté au niveau.';
  else if (stored) warning.textContent = 'Le niveau a changé depuis ce brouillon. Il n’a pas été appliqué.';
  dialog.replaceChildren(form);
  dialog.showModal();
}
