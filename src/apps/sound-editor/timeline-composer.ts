import { CUE_ASSETS, type SynthAsset } from '../../audio/cue-assets';
import { isVariant, type Cue, type VariantId } from '../../audio/cues';
import { SoundPlayer } from '../../audio/sound-player';
import { zzfxLength, ZZFX_RATE } from '../../audio/zzfx';
import { AUDIO_PROFILES } from '../../content/audio-profiles';
import { isEngineCue, MAX_PART_REPEAT, MAX_SOUND_HITS, MAX_SOUND_PARTS, soundDependencies, type SoundPart } from '../../content/sound-bank';
import type { Room } from '../../content/room';
import { button, el, field } from '../dom';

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
}

type Track = { ref: VariantId | Cue; delay: number; gain: number; pitch: number; repeat: number; every: number };
type Library = NonNullable<NonNullable<Room['settings']>['soundLibrary']>;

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
  const name = el('input', { type: 'text', maxLength: 60, required: true, value: own?.label ?? 'Son composé' });
  const replaces = el('select', {}, ...(Object.keys(host.labels) as Cue[]).map(cue => el('option', { value: cue, selected: cue === (own?.base ?? 'thud') }, host.labels[cue])));
  const lanes = el('div', { className: 'timeline-lanes' });
  const ruler = el('div', { className: 'timeline-ruler', ariaHidden: 'true' });
  const head = el('div', { className: 'timeline-head', ariaHidden: 'true' });
  const total = el('span', { className: 'timeline-total' });
  const warning = el('p', { className: 'sound-source-type', role: 'status' });
  const add = button('+ Piste', () => { tracks.push({ ref: 'click', delay: 0, gain: 1, pitch: 1, repeat: 1, every: 0.25 }); render(); });
  add.dataset.timelineAdd = '';
  let player: SoundPlayer | undefined;

  /** The sounds a track may play: the engine's, then the level's (not this one, nor a composite that plays it). */
  const choices = () => {
    const library = host.room()?.settings?.soundLibrary ?? {};
    const level = (Object.entries(library) as [VariantId, Library[VariantId]][]).filter(([id]) => id !== key && !(key && soundDependencies(library, [id]).has(key)));
    return [
      el('optgroup', { label: 'Sons du moteur' }, ...(Object.keys(host.labels) as Cue[]).map(cue => el('option', { value: cue }, host.labels[cue]))),
      ...(level.length ? [el('optgroup', { label: 'Sons du niveau' }, ...level.map(([id, variant]) => el('option', { value: id }, variant?.label ?? id)))] : []),
    ];
  };

  /** Seconds shown by the timeline: what the tracks last, rounded up, 2 s at least. */
  const span = () => Math.max(2, Math.ceil(partsSeconds(host.room(), tracks.map(compactPart)) * 2 + 0.5) / 2);

  function render() {
    const seconds = span();
    const room = host.room();
    const hits = tracks.reduce((sum, track) => sum + track.repeat, 0);
    total.textContent = `Durée ${fixed(partsSeconds(room, tracks.map(compactPart)))} · ${tracks.length} piste${tracks.length > 1 ? 's' : ''} · ${hits} son${hits > 1 ? 's' : ''} joué${hits > 1 ? 's' : ''}`;
    warning.textContent = hits > MAX_SOUND_HITS ? `Au plus ${MAX_SOUND_HITS} sons joués en tout : retirez des répétitions.` : '';
    add.disabled = tracks.length >= MAX_SOUND_PARTS;
    ruler.replaceChildren(...Array.from({ length: Math.round(seconds * 4) + 1 }, (_, index) => {
      const tick = el('span', { className: index % 4 ? 'timeline-tick' : 'timeline-tick timeline-second' }, index % 4 ? '' : `${index / 4} s`);
      tick.style.left = `${(index / 4 / seconds) * 100}%`;
      return tick;
    }));
    lanes.replaceChildren(...tracks.map((track, index) => lane(track, index, seconds, room)));
  }

  function lane(track: Track, index: number, seconds: number, room: Room | undefined) {
    const sound = el('select', {}, ...choices());
    sound.value = track.ref;
    sound.dataset.timelineSound = String(index);
    sound.setAttribute('aria-label', `Son de la piste ${index + 1}`);
    sound.onchange = () => { track.ref = sound.value as Track['ref']; render(); };
    const number = (label: string, value: number, min: number, max: number, step: number, set: (value: number) => void, data: string) => {
      const input = el('input', { type: 'number', min: String(min), max: String(max), step: String(step), value: String(value) });
      input.dataset[data] = String(index);
      input.onchange = () => { if (input.reportValidity()) { set(input.valueAsNumber); render(); } };
      return field(label, input);
    };
    const remove = button('✕', () => { tracks.splice(index, 1); if (!tracks.length) tracks.push({ ref: 'click', delay: 0, gain: 1, pitch: 1, repeat: 1, every: 0.25 }); render(); });
    remove.setAttribute('aria-label', `Retirer la piste ${index + 1}`);
    remove.title = 'Retirer la piste';
    const settings = el('div', { className: 'timeline-settings' }, sound,
      number('Vol. %', Math.round(track.gain * 100), 0, 100, 5, value => { track.gain = value / 100; }, 'timelineGain'),
      number('Haut.', track.pitch, 0.25, 4, 0.05, value => { track.pitch = value; }, 'timelinePitch'),
      number('Fois', track.repeat, 1, MAX_PART_REPEAT, 1, value => { track.repeat = value; }, 'timelineRepeat'),
      remove);
    const strip = el('div', { className: 'timeline-strip' });
    // A line every quarter of a second, as on the ruler.
    strip.style.backgroundImage = `repeating-linear-gradient(90deg, #26404f 0 1px, transparent 1px ${100 / (seconds * 4)}%)`;
    const length = soundSeconds(room, track.ref) / track.pitch;
    for (let hit = 0; hit < track.repeat; hit++) {
      const at = track.delay + hit * track.every;
      const block = el('div', { className: hit ? 'timeline-block timeline-repeat' : 'timeline-block', tabIndex: hit > 1 ? -1 : 0 },
        hit ? '' : (isVariant(track.ref) ? host.room()?.settings?.soundLibrary?.[track.ref]?.label ?? track.ref : host.labels[track.ref]));
      block.style.left = `${(at / seconds) * 100}%`;
      block.style.width = `max(6px, ${(Math.max(0.02, length) / seconds) * 100}%)`;
      block.style.opacity = String(0.35 + 0.65 * track.gain);
      block.dataset.timelineBlock = `${index}:${hit}`;
      // The first block moves the track; the second sets the time between repeats.
      block.title = hit ? `Répétition ${hit + 1} · glisser la 2e règle l’écart (${fixed(track.every)})` : `Départ ${fixed(track.delay)} · glisser pour déplacer (Alt : au centième)`;
      block.setAttribute('aria-label', hit ? `Écart des répétitions de la piste ${index + 1} : ${fixed(track.every)}` : `Départ de la piste ${index + 1} : ${fixed(track.delay)}`);
      if (hit < 2) {
        const move = (seconds: number) => {
          if (hit === 0) track.delay = Math.min(4, seconds);
          else track.every = Math.min(2, Math.max(0.02, seconds - track.delay));
        };
        block.onpointerdown = event => {
          event.preventDefault();
          block.setPointerCapture(event.pointerId);
          const box = strip.getBoundingClientRect();
          const grab = event.clientX - block.getBoundingClientRect().left;
          block.onpointermove = moved => {
            move(snap(((moved.clientX - grab - box.left) / box.width) * seconds, moved.altKey));
            block.style.left = `${((hit ? track.delay + track.every : track.delay) / seconds) * 100}%`;
            block.setAttribute('aria-label', fixed(hit ? track.every : track.delay));
          };
          block.onpointerup = () => { block.onpointermove = null; block.onpointerup = null; render(); };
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

  /** The sound as it would be saved, played by the game's player from the level's bank. */
  const listen = async () => {
    const room = host.room();
    if (!room) return;
    player?.dispose();
    const id: VariantId = 'son-apercu-compose';
    const bank = { ...room.settings?.soundLibrary, [id]: { label: '-', base: replaces.value as Cue, recipe: { pitch: 1, gain: 1 }, parts: tracks.map(compactPart) } };
    const made = new SoundPlayer(() => true, room.settings?.audio, bank as never, Math.random, { profile: AUDIO_PROFILES.standard, files: room.settings?.soundFiles });
    player = made;
    await made.prepare();
    if (player !== made || !made.play(id, performance.now(), host.level())) return;
    // The play head runs over the timeline as long as the sound lasts.
    const length = partsSeconds(room, tracks.map(compactPart));
    const seconds = span();
    const began = performance.now();
    head.hidden = false;
    const step = () => {
      const at = (performance.now() - began) / 1000;
      head.style.left = `calc(var(--timeline-settings) + (100% - var(--timeline-settings)) * ${Math.min(1, at / seconds)})`;
      if (at < length && player === made && dialog.open) requestAnimationFrame(step);
      else head.hidden = true;
    };
    step();
    dialog.dataset.timelinePlayed = String(Number(dialog.dataset.timelinePlayed ?? 0) + 1);
  };
  const play = button('Écouter', () => { void listen(); });
  play.dataset.timelineListen = '';

  const form = el('form', { className: 'timeline-form' },
    el('h2', {}, own ? `Son composé · ${own.label}` : 'Composer un son'),
    el('div', { className: 'sound-field-row' }, field('Nom du son', name), field('Joue à la place de', replaces)),
    el('p', { className: 'sound-source-type' }, 'Glissez chaque piste dans le temps ; la 2e case d’une piste répétée règle l’écart. Flèches : 1/100 s, Maj : 1/10 s.'),
    el('div', { className: 'timeline' }, el('div', { className: 'timeline-top' }, el('span', {}, 'Pistes'), ruler), lanes, head),
    el('div', { className: 'timeline-actions' }, add, play, total), warning,
    el('div', { className: 'sound-recipe-actions' }, button('Annuler', () => dialog.close()), el('button', { type: 'submit' }, 'Enregistrer dans le niveau')));
  form.dataset.timelineComposer = '';
  head.hidden = true;
  form.onsubmit = event => {
    event.preventDefault();
    const room = host.room();
    const label = name.value.trim();
    if (!room || !label || tracks.reduce((sum, track) => sum + track.repeat, 0) > MAX_SOUND_HITS) return;
    const id: VariantId = key ?? `son-${crypto.randomUUID()}`;
    const before = room.settings?.soundLibrary?.[id];
    const soundLibrary = { ...room.settings?.soundLibrary, [id]: { ...before, label, base: replaces.value as Cue, recipe: before?.recipe ?? { pitch: 1, gain: 1 }, parts: tracks.map(compactPart) } };
    if (host.commit({ ...room, settings: { ...room.settings, soundLibrary } })) dialog.close();
  };
  dialog.onclose = () => { player?.dispose(); player = undefined; };
  render();
  dialog.replaceChildren(form);
  dialog.showModal();
}
