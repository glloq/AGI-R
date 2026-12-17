import { CUE_ASSETS, type SynthAsset } from '../../audio/cue-assets';
import { type Cue, type VariantId } from '../../audio/cues';
import { SoundPlayer } from '../../audio/sound-player';
import { zzfxLength, ZZFX_RATE } from '../../audio/zzfx';
import { AUDIO_PROFILES } from '../../content/audio-profiles';
import { isEngineCue, MAX_PART_REPEAT, MAX_SOUND_HITS, MAX_SOUND_PARTS, soundDependencies, type SoundPart } from '../../content/sound-bank';
import { MAX_SOUND_VARIANTS, type Room } from '../../content/room';
import { button, el, field } from '../dom';
import { icon } from '../icons';
import { threeColumns } from '../panel-columns';
import { COMPOSER_DRAG, composerCatalogue, composerGroups, type CueSection } from './composer-catalogue';
import { zzfxDesigner } from './zzfx-designer';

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
type Track = { ref: VariantId | Cue; delay: number; gain: number; pitch: number; repeat: number; every: number };
const defaultTrack = (ref: Track['ref'] = 'click', delay = 0): Track => ({ ref, delay, gain: 1, pitch: 1, repeat: 1, every: 0.25 });

/** Seconds a layered synth sound lasts. */
const layersSeconds = (layers: SynthAsset, speed = 1) => layers.reduce((most, layer) => Math.max(most, (layer.delay ?? 0) + layer.seconds), 0) / speed;

/** How long a sound of the engine or of the level lasts (for its block on the timeline). */
export function soundSeconds(room: Room | undefined, ref: string, depth = 0): number {
  if (isEngineCue(ref)) {
    const own = room?.settings?.audio?.[ref];
    return layersSeconds(own?.layers ?? CUE_ASSETS[ref], own?.speed);
  }
  const variant = room?.settings?.soundLibrary?.[ref as VariantId];
  if (!variant || depth > 3) return 0.2;
  const speed = variant.recipe.speed ?? 1;
  if (variant.zzfx) return zzfxLength(variant.zzfx) / ZZFX_RATE;
  if (variant.sample) return room?.settings?.soundFiles?.[variant.sample]?.seconds ?? 0.5;
  if (variant.parts) return partsSeconds(room, variant.parts, depth + 1) / speed;
  return layersSeconds(variant.recipe.layers ?? CUE_ASSETS[variant.base], speed);
}

/** How long the tracks last together: the end of the last play of the longest. */
export function partsSeconds(room: Room | undefined, parts: readonly SoundPart[], depth = 0) {
  return parts.reduce((most, part) => Math.max(most, (part.delay ?? 0) + ((part.repeat ?? 1) - 1) * (part.every ?? 0.25) + soundSeconds(room, part.ref, depth) / (part.pitch ?? 1)), 0);
}

/** A track as the level keeps it: what equals the default is left out. */
export function compactPart(track: Track): SoundPart {
  const round = (value: number) => Math.round(value * 1000) / 1000;
  return {
    ref: track.ref,
    ...(track.delay > 0 ? { delay: round(track.delay) } : {}),
    ...(track.gain !== 1 ? { gain: round(track.gain) } : {}),
    ...(track.pitch !== 1 ? { pitch: round(track.pitch) } : {}),
    ...(track.repeat > 1 ? { repeat: track.repeat, every: round(track.every) } : {}),
  };
}

const GRID = 0.01;
const snap = (seconds: number, fine: boolean) => Math.max(0, Math.round(seconds / (fine ? GRID : 0.05)) * (fine ? GRID : 0.05));
const fixed = (seconds: number) => `${seconds.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`;

/** Opens the compositor on a new sound, or on the composite `key`. */
export function openTimeline(host: TimelineHost, key?: VariantId) {
  const { dialog } = host;
  const start = host.room();
  const own = key ? start?.settings?.soundLibrary?.[key] : undefined;
  const tracks: Track[] = (own?.parts ?? [{ ref: 'click' as Cue }]).map(part => ({
    ref: part.ref, delay: part.delay ?? 0, gain: part.gain ?? 1, pitch: part.pitch ?? 1, repeat: part.repeat ?? 1, every: part.every ?? 0.25,
  }));
  const name = el('input', { type: 'text', maxLength: 60, required: true, value: own?.label ?? 'Son composé', ariaLabel: 'Nom du son' });
  const volume = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(host.level() * 100)), ariaLabel: 'Volume d’écoute' });
  const volumeControl = el('label', { className: 'compo-volume', title: 'Volume d’écoute (sans effet sur la composition)' }, volume);
  volumeControl.insertAdjacentHTML('afterbegin', icon('sound'));
  const replaces = el('select', {}, ...(Object.keys(host.labels) as Cue[]).map(cue => el('option', { value: cue, selected: cue === (own?.base ?? 'thud') }, host.labels[cue])));
  const lanes = el('div', { className: 'timeline-lanes' });
  const ruler = el('div', { className: 'timeline-ruler', ariaHidden: 'true' });
  const head = el('div', { className: 'timeline-head', ariaHidden: 'true' });
  const total = el('span', { className: 'timeline-total' });
  const warning = el('p', { className: 'sound-source-type', role: 'status' });
  let player: SoundPlayer | undefined;
  let frame = 0;
  let selected = 0;
  let edited: (() => boolean) | undefined;
  const drafts: Library = {};
  const libraryOf = (room: Room | undefined): Library => ({ ...room?.settings?.soundLibrary, ...drafts });
  const withDrafts = (room: Room | undefined): Room | undefined => room
    ? { ...room, settings: { ...room.settings, soundLibrary: libraryOf(room) } }
    : undefined;
  const groups = composerGroups(start, host.labels, host.sections, key);
  const refs = new Map(groups.flatMap(group => group.entries.map(entry => [entry.ref, entry.label] as const)));
  const settings = el('div', { className: 'compo-selection' });
  const addTrack = (ref: Track['ref'] = 'click', delay = 0) => {
    if (tracks.length >= MAX_SOUND_PARTS) { warning.textContent = `Au plus ${MAX_SOUND_PARTS} pistes.`; return; }
    selected = tracks.length;
    tracks.push(defaultTrack(ref, delay));
    render();
  };
  const add = button('+ Piste', () => addTrack());
  add.dataset.timelineAdd = '';
  const choices = () => [
    ...groups.map(group => el('optgroup', { label: group.label }, ...group.entries.map(entry => el('option', { value: entry.ref }, entry.label)))),
    ...Object.entries(drafts).flatMap(([ref, draft]) => draft ? [el('option', { value: ref }, draft.label)] : []),
  ];
  const catalogue = composerCatalogue(groups, { add: ref => addTrack(ref), preview: ref => { void audition(ref); } });

  /** Seconds shown by the timeline: what the tracks last, rounded up, 2 s at least. */
  const span = () => Math.max(2, Math.ceil(partsSeconds(withDrafts(host.room()), tracks.map(compactPart)) * 2 + 0.5) / 2);

  function render() {
    const seconds = span();
    const room = withDrafts(host.room());
    const hits = tracks.reduce((sum, track) => sum + track.repeat, 0);
    total.textContent = `Durée ${fixed(partsSeconds(room, tracks.map(compactPart)))} · ${tracks.length} piste${tracks.length > 1 ? 's' : ''} · ${hits} son${hits > 1 ? 's' : ''} joué${hits > 1 ? 's' : ''}`;
    warning.textContent = hits > MAX_SOUND_HITS ? `Au plus ${MAX_SOUND_HITS} sons joués en tout : retirez des répétitions.` : '';
    add.disabled = tracks.length >= MAX_SOUND_PARTS;
    const minorStep = Math.max(0.25, 2 ** Math.ceil(Math.log2(seconds / 120)));
    ruler.replaceChildren(...Array.from({ length: Math.floor(seconds / minorStep) + 1 }, (_, index) => {
      const at = index * minorStep;
      const labelled = index % 4 === 0;
      const tick = el('span', { className: labelled ? 'timeline-tick timeline-second' : 'timeline-tick' }, labelled ? `${at} s` : '');
      tick.style.left = `${(at / seconds) * 100}%`;
      return tick;
    }));
    lanes.replaceChildren(...tracks.map((track, index) => lane(track, index, seconds, room)));
    renderSelection();
  }

  function renderSelection() {
    edited = undefined;
    const track = tracks[selected];
    lanes.querySelectorAll<HTMLElement>('[data-timeline-lane]').forEach((row, index) => row.toggleAttribute('data-selected', index === selected));
    if (!track) { settings.replaceChildren(el('p', { className: 'hint' }, 'Sélectionnez un bloc.')); return; }
    const pitch = el('input', { type: 'number', min: '0.25', max: '4', step: 'any', value: String(track.pitch), required: true });
    pitch.dataset.timelinePitch = String(selected);
    pitch.onchange = () => {
      if (!pitch.reportValidity()) { pitch.value = String(track.pitch); return; }
      track.pitch = pitch.valueAsNumber;
      render();
      settings.querySelector('input')?.focus();
    };
    const variant = !isEngineCue(track.ref) ? libraryOf(host.room())[track.ref] : undefined;
    settings.replaceChildren(el('p', { className: 'compo-selected-name' }, variant?.label ?? refs.get(track.ref) ?? track.ref),
      el('p', { className: 'hint' }, `Piste ${selected + 1} · départ ${fixed(track.delay)}`), field('Hauteur (×)', pitch));
    if (variant?.zzfx) settings.append(button('Régler le son ZzFX', () => editZzfx(track, variant)));
  }

  function editZzfx(track: Track, source: Variant) {
    const make = (zzfx: (number | null)[], seed: number): Variant => ({ ...source, zzfx, seed });
    const designer = zzfxDesigner(source.zzfx, source.seed ?? 1, {
      compact: true, preview: (params, seed) => { void audition(undefined, make(params, seed)); },
    });
    const initial = JSON.stringify(designer.params());
    edited = () => JSON.stringify(designer.params()) !== initial;
    const apply = button('Appliquer à ce bloc', () => {
      if (!isEngineCue(track.ref) && drafts[track.ref] && tracks.filter(other => other.ref === track.ref).length === 1) {
        drafts[track.ref] = make(designer.params(), designer.seed());
      } else {
        const id: VariantId = `son-${crypto.randomUUID()}`;
        drafts[id] = { ...make(designer.params(), designer.seed()), label: `${source.label.slice(0, 51)} · réglé` };
        track.ref = id;
      }
      stop();
      render();
      settings.querySelector('button')?.focus();
    });
    settings.replaceChildren(
      el('p', { className: 'hint' }, 'Appliquer à ce bloc crée une copie. Le son original ne change pas.'),
      el('div', { className: 'compo-zzfx-actions' }, apply, button('Retour', () => { stop(); renderSelection(); })),
      designer.element);
  }

  function lane(track: Track, index: number, seconds: number, room: Room | undefined) {
    const sound = el('select', {}, ...choices());
    sound.value = track.ref;
    sound.dataset.timelineSound = String(index);
    sound.setAttribute('aria-label', `Son de la piste ${index + 1}`);
    sound.onchange = () => { track.ref = sound.value as Track['ref']; selected = index; render(); lanes.querySelector<HTMLElement>(`[data-timeline-sound="${index}"]`)?.focus(); };
    const number = (label: string, value: number, min: number, max: number, step: number, set: (value: number) => void, data: string) => {
      const input = el('input', { type: 'number', required: true, min: String(min), max: String(max), step: String(step), value: String(value) });
      input.dataset[data] = String(index);
      input.onchange = () => { if (input.reportValidity()) { set(input.valueAsNumber); render(); lanes.querySelector<HTMLElement>(`[data-timeline-repeat="${index}"]`)?.focus(); } };
      return field(label, input);
    };
    const remove = button('✕', () => { tracks.splice(index, 1); if (!tracks.length) tracks.push(defaultTrack()); selected = Math.min(index, tracks.length - 1); render(); });
    remove.setAttribute('aria-label', `Retirer la piste ${index + 1}`);
    remove.title = 'Retirer la piste';
    const gain = el('input', { type: 'range', min: '0', max: '100', step: '1', value: String(Math.round(track.gain * 100)),
      ariaLabel: `Volume de la piste ${index + 1}` });
    gain.dataset.timelineGain = String(index);
    const settings = el('div', { className: 'timeline-settings' }, sound,
      number('Fois', track.repeat, 1, MAX_PART_REPEAT, 1, value => { track.repeat = value; selected = index; }, 'timelineRepeat'),
      remove, gain);
    const strip = el('div', { className: 'timeline-strip' });
    gain.oninput = () => {
      track.gain = gain.valueAsNumber / 100;
      strip.style.setProperty('--compo-clip-opacity', String(0.35 + 0.65 * track.gain));
    };
    strip.style.setProperty('--compo-clip-opacity', String(0.35 + 0.65 * track.gain));
    strip.title = 'Déposer un son du catalogue pour remplacer celui de cette piste.';
    strip.ondragover = event => {
      if (!event.dataTransfer?.types.includes(COMPOSER_DRAG)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    };
    strip.ondrop = event => {
      const ref = event.dataTransfer?.getData(COMPOSER_DRAG) as Track['ref'] | undefined;
      if (!ref || !refs.has(ref)) return;
      event.preventDefault();
      const bounds = strip.getBoundingClientRect();
      if (!bounds.width) return;
      // One part per row in the existing model: dropping on a row sets its sound.
      selected = index;
      track.ref = ref;
      track.delay = Math.min(4, snap((event.clientX - bounds.left) / bounds.width * seconds, event.altKey));
      render();
    };
    // A line every quarter of a second, as on the ruler.
    strip.style.backgroundImage = `repeating-linear-gradient(90deg, #26404f 0 1px, transparent 1px ${100 / (seconds * 4)}%)`;
    const length = soundSeconds(room, track.ref) / track.pitch;
    for (let hit = 0; hit < track.repeat; hit++) {
      const at = track.delay + hit * track.every;
      const block = el('div', { className: hit ? 'timeline-block timeline-repeat' : 'timeline-block', tabIndex: hit > 1 ? -1 : 0 });
      block.style.left = `${(at / seconds) * 100}%`;
      block.style.width = `max(6px, ${(Math.max(0.02, length) / seconds) * 100}%)`;
      block.dataset.timelineBlock = `${index}:${hit}`;
      // The first block moves the track; the second sets the time between repeats.
      block.title = hit ? `Répétition ${hit + 1} · glisser la 2e règle l’écart (${fixed(track.every)})` : `Départ ${fixed(track.delay)} · glisser pour déplacer (Alt : au centième)`;
      block.setAttribute('aria-label', hit ? `Écart des répétitions de la piste ${index + 1} : ${fixed(track.every)}` : `Départ de la piste ${index + 1} : ${fixed(track.delay)}`);
      block.onfocus = () => { if (selected !== index) { selected = index; renderSelection(); } };
      if (hit < 2) {
        const move = (seconds: number) => {
          if (hit === 0) track.delay = Math.min(4, seconds);
          else track.every = Math.min(2, Math.max(0.02, seconds - track.delay));
        };
        block.onpointerdown = event => {
          if (event.button !== 0) return;
          event.preventDefault();
          block.focus();
          const initial = { delay: track.delay, every: track.every };
          block.setPointerCapture(event.pointerId);
          const box = strip.getBoundingClientRect();
          const grab = event.clientX - block.getBoundingClientRect().left;
          block.onpointermove = moved => {
            move(snap(((moved.clientX - grab - box.left) / box.width) * seconds, moved.altKey));
            block.style.left = `${((hit ? track.delay + track.every : track.delay) / seconds) * 100}%`;
            block.setAttribute('aria-label', fixed(hit ? track.every : track.delay));
          };
          const finish = (cancel = false) => {
            block.onpointermove = block.onpointerup = block.onpointercancel = null;
            if (cancel) Object.assign(track, initial);
            render();
            lanes.querySelector<HTMLElement>(`[data-timeline-block="${index}:${hit}"]`)?.focus();
          };
          block.onpointerup = () => finish();
          block.onpointercancel = () => finish(true);
        };
        block.onkeydown = event => {
          const step = event.shiftKey ? 0.1 : GRID;
          const now = hit ? track.delay + track.every : track.delay;
          if (event.key === 'ArrowRight') move(now + step);
          else if (event.key === 'ArrowLeft') move(Math.max(0, now - step));
          else return;
          event.preventDefault();
          render();
          lanes.querySelector<HTMLElement>(`[data-timeline-block="${index}:${hit}"]`)?.focus();
        };
      }
      strip.append(block);
    }
    const row = el('div', { className: 'timeline-lane' }, settings, strip);
    row.dataset.timelineLane = String(index);
    return row;
  }

  function stop() {
    cancelAnimationFrame(frame);
    player?.dispose();
    player = undefined;
    head.hidden = true;
    play.ariaLabel = 'Écouter la composition';
    play.title = play.ariaLabel;
    play.innerHTML = icon('play');
  }

  /** Both isolated sounds and compositions use the very same player as the game. */
  async function audition(ref?: Track['ref'], trial?: Variant) {
    const room = host.room();
    if (!room) return;
    stop();
    const library = libraryOf(room);
    const id: VariantId = `son-${crypto.randomUUID()}`;
    const parts = tracks.map(compactPart);
    const montage = ref === undefined && trial === undefined;
    if (montage && parts.reduce((sum, part) => sum + (part.repeat ?? 1), 0) > MAX_SOUND_HITS) return;
    const deps = soundDependencies(library, ref ? [ref] : parts.map(part => part.ref));
    const needed: NonNullable<NonNullable<Room['settings']>['soundLibrary']> = {};
    for (const dep of deps) { const variant = library?.[dep]; if (variant) needed[dep] = variant; }
    const bank = trial ? { [id]: trial } : ref ? needed : { ...needed, [id]: { label: '-', base: replaces.value as Cue, recipe: own?.recipe ?? { pitch: 1, gain: 1 }, parts } };
    const made = new SoundPlayer(() => true, room.settings?.audio, bank, Math.random, { profile: AUDIO_PROFILES.standard, files: room.settings?.soundFiles });
    player = made;
    if (montage) {
      play.ariaLabel = 'Arrêter la lecture';
      play.title = play.ariaLabel;
      play.innerHTML = icon('stop');
    }
    try {
      await made.prepare();
    } catch {
      if (player === made) { stop(); warning.textContent = 'Ce son ne peut pas être préparé pour l’écoute.'; }
      return;
    }
    if (player !== made || !dialog.open) return;
    if (tracks.reduce((sum, track) => sum + track.repeat, 0) <= MAX_SOUND_HITS) warning.textContent = '';
    if (!made.play(ref ?? id, performance.now(), volume.valueAsNumber / 100) || made.dropped > 0) {
      stop();
      warning.textContent = 'Le lecteur ne peut pas jouer cette sélection dans le budget de voix actuel.';
      return;
    }
    const seconds = span();
    const began = performance.now();
    head.hidden = !montage;
    const step = () => {
      if (player !== made || !dialog.open) return;
      const at = (performance.now() - began) / 1000;
      if (made.effectsPlaying === 0) { stop(); return; }
      if (montage) head.style.left = `${Math.min(100, at * (own?.recipe.speed ?? 1) / seconds * 100)}%`;
      frame = requestAnimationFrame(step);
    };
    step();
    if (montage) dialog.dataset.timelinePlayed = String(Number(dialog.dataset.timelinePlayed ?? 0) + 1);
  }
  const play = button('', () => { if (play.ariaLabel === 'Arrêter la lecture') stop(); else void audition(); });
  play.dataset.timelineListen = '';
  stop();

  const inspector = el('section', { className: 'compo-inspector', ariaLabel: 'Inspecteur du compositeur' },
    el('h3', {}, 'Inspecteur'), settings, el('details', {}, el('summary', {}, 'Affectation'), field('Joue à la place de', replaces)));
  const timeline = el('div', { className: 'timeline' }, el('div', { className: 'timeline-top' }, el('span', {}, 'Pistes'), ruler), lanes, el('div', { className: 'compo-playhead-rail', ariaHidden: 'true' }, head));
  const center = el('div', { className: 'compo-center' },
    el('div', { className: 'timeline-actions' }, play, add, total), el('div', { className: 'compo-scroll' }, timeline), warning);
  const work = el('div', { className: 'compo-work' });
  const initiallyCollapsed = matchMedia('(max-width: 860px)').matches;
  threeColumns(work, catalogue, center, inspector, {
    key: 'compo-son',
    left: { label: 'Catalogue', min: 160, max: 320, initiallyCollapsed },
    right: { label: 'Inspecteur', min: 165, max: 320, initiallyCollapsed },
  });
  const close = button('', () => dialog.close(), 'Fermer le compositeur');
  close.dataset.modalCross = '';
  close.className = 'compo-close';
  close.ariaLabel = 'Fermer le compositeur';
  close.insertAdjacentHTML('afterbegin', icon('close'));
  const form = el('form', { className: 'timeline-form' },
    el('header', { className: 'compo-header' }, name,
      el('button', { type: 'submit' }, 'Enregistrer dans le niveau'), volumeControl, close), work);
  form.dataset.timelineComposer = '';
  head.hidden = true;
  form.onsubmit = event => {
    event.preventDefault();
    const room = host.room();
    const label = name.value.trim();
    if (edited?.()) { warning.textContent = 'Appliquez le réglage ZzFX au bloc ou revenez en arrière avant d’enregistrer.'; return; }
    if (!room || !label || tracks.reduce((sum, track) => sum + track.repeat, 0) > MAX_SOUND_HITS) return;
    const id: VariantId = key ?? `son-${crypto.randomUUID()}`;
    const before = room.settings?.soundLibrary?.[id];
    const soundLibrary: Library = { ...room.settings?.soundLibrary, [id]: { ...before, label, base: replaces.value as Cue, recipe: before?.recipe ?? { pitch: 1, gain: 1 }, parts: tracks.map(compactPart) } };
    for (const { ref } of tracks) {
      if (!isEngineCue(ref) && drafts[ref]) soundLibrary[ref] = drafts[ref];
    }
    if (Object.keys(soundLibrary).length > MAX_SOUND_VARIANTS) {
      warning.textContent = `Au plus ${MAX_SOUND_VARIANTS} sons dans le niveau. Ce montage avec ses copies ne tient pas dans la bibliothèque.`;
      return;
    }
    if (host.commit({ ...room, settings: { ...room.settings, soundLibrary } })) dialog.close();
  };
  dialog.onclose = stop;
  render();
  dialog.replaceChildren(form);
  dialog.showModal();
}
