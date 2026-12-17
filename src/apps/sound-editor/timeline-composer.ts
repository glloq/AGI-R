import { CUE_ASSETS, type SynthAsset } from '../../audio/cue-assets';
import { isVariant, type Cue, type VariantId } from '../../audio/cues';
import { SoundPlayer } from '../../audio/sound-player';
import { zzfxLength, ZZFX_RATE } from '../../audio/zzfx';
import { AUDIO_PROFILES } from '../../content/audio-profiles';
import { isEngineCue, MAX_PART_REPEAT, MAX_SOUND_HITS, MAX_SOUND_PARTS, soundDependencies, type SoundPart } from '../../content/sound-bank';
import type { Room } from '../../content/room';
import { button, el, field } from '../dom';
import { zzfxDesigner, type ZzfxDesigner } from './zzfx-designer';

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
  /** The engine's sounds by usage (objects, robot, announcements), for the library column (SONS-3). */
  readonly sections?: readonly { readonly label: string; readonly cues: readonly Cue[] }[];
  /** Opens with the ZzFX column unfolded (« Nouveau son ZzFX »). */
  readonly expert?: boolean;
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
/** What a sound of the library carries when dragged onto the timeline (SONS-3). */
const DRAG_TYPE = 'application/x-agi-sound';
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
  // SONS-3 (note 70): every change can be taken back (button or Ctrl+Z), up to 40 steps.
  const history: string[] = [];
  const remember = () => {
    history.push(JSON.stringify(tracks));
    if (history.length > 40) history.shift();
  };
  const undo = button('↶ Retour', () => {
    const last = history.pop();
    if (!last) return;
    tracks.splice(0, tracks.length, ...(JSON.parse(last) as Track[]));
    render();
  });
  undo.dataset.timelineUndo = '';
  undo.title = 'Annuler la dernière modification (Ctrl+Z)';
  const fresh = (ref: Track['ref'] = 'click', delay = 0): Track => ({ ref, delay, gain: 1, pitch: 1, repeat: 1, every: 0.25 });
  const add = button('+ Piste', () => { remember(); tracks.push(fresh()); render(); });
  add.dataset.timelineAdd = '';
  // The length shown (s): what the tracks last at least; more leaves room to place a sound later.
  const length = el('input', { type: 'number', min: '1', max: '8', step: '0.5', value: '2' });
  length.dataset.timelineSpan = '';
  length.onchange = () => { if (length.reportValidity()) render(); };
  // One line for every track (the blocks only), or a line per track with its settings.
  const folded = el('input', { type: 'checkbox' });
  folded.dataset.timelineFolded = '';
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
  const span = () => Math.max(Number.isFinite(length.valueAsNumber) ? length.valueAsNumber : 2, Math.ceil(partsSeconds(host.room(), tracks.map(compactPart)) * 2 + 0.5) / 2);

  function render() {
    const seconds = span();
    const room = host.room();
    const hits = tracks.reduce((sum, track) => sum + track.repeat, 0);
    total.textContent = `Durée ${fixed(partsSeconds(room, tracks.map(compactPart)))} · ${tracks.length} piste${tracks.length > 1 ? 's' : ''} · ${hits} son${hits > 1 ? 's' : ''} joué${hits > 1 ? 's' : ''}`;
    warning.textContent = hits > MAX_SOUND_HITS ? `Au plus ${MAX_SOUND_HITS} sons joués en tout : retirez des répétitions.` : '';
    add.disabled = tracks.length >= MAX_SOUND_PARTS;
    undo.disabled = !history.length;
    form.classList.toggle('timeline-folded', folded.checked);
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
    sound.onchange = () => { remember(); track.ref = sound.value as Track['ref']; render(); };
    const number = (label: string, value: number, min: number, max: number, step: number, set: (value: number) => void, data: string) => {
      const input = el('input', { type: 'number', min: String(min), max: String(max), step: String(step), value: String(value) });
      input.dataset[data] = String(index);
      input.onchange = () => { if (input.reportValidity()) { remember(); set(input.valueAsNumber); render(); } };
      return field(label, input);
    };
    const remove = button('✕', () => { remember(); tracks.splice(index, 1); if (!tracks.length) tracks.push(fresh()); render(); });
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
          remember();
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
          if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
          remember();
          move(event.key === 'ArrowRight' ? now + step : Math.max(0, now - step));
          event.preventDefault();
          render();
          lanes.querySelector<HTMLElement>(`[data-timeline-block="${index}:${hit}"]`)?.focus();
        };
      }
      strip.append(block);
    }
    const row = el('div', { className: 'timeline-lane' }, settings, strip);
    row.dataset.timelineLane = String(index);
    // A sound of the library dropped on a track: that track plays it now.
    row.ondragover = event => { if (event.dataTransfer?.types.includes(DRAG_TYPE)) event.preventDefault(); };
    row.ondrop = event => {
      const ref = event.dataTransfer?.getData(DRAG_TYPE);
      if (!ref) return;
      event.preventDefault();
      event.stopPropagation();
      remember();
      track.ref = ref as Track['ref'];
      render();
    };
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

  /** One sound alone, as the game plays it (the library's ▶). */
  const preview = async (ref: Track['ref']) => {
    const room = host.room();
    if (!room) return;
    player?.dispose();
    const made = new SoundPlayer(() => true, room.settings?.audio, room.settings?.soundLibrary as never, Math.random, { profile: AUDIO_PROFILES.standard, files: room.settings?.soundFiles });
    player = made;
    await made.prepare();
    if (player === made) made.play(ref, performance.now(), host.level());
  };

  // SONS-3 (note 70): the library on the left, by usage; a sound is dragged onto the timeline (a
  // new track where it is dropped, or onto a track to change its sound), or added with « + ».
  const library = el('aside', { className: 'timeline-library', ariaLabel: 'Sons à placer' });
  function showLibrary() {
    const room = host.room();
    const own = Object.entries(room?.settings?.soundLibrary ?? {}) as [VariantId, Library[VariantId]][];
    const usable = own.filter(([id]) => id !== key && !(key && soundDependencies(room?.settings?.soundLibrary ?? {}, [id]).has(key)));
    const item = (ref: Track['ref'], label: string) => {
      const name = el('span', { className: 'timeline-library-name', draggable: true, title: 'Glisser sur la ligne de temps' }, label);
      name.ondragstart = event => { event.dataTransfer?.setData(DRAG_TYPE, ref); if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy'; };
      const hear = button('▶', () => { void preview(ref); });
      hear.setAttribute('aria-label', `Écouter ${label}`);
      const put = button('+', () => { remember(); tracks.push(fresh(ref)); render(); });
      put.setAttribute('aria-label', `Ajouter ${label} en piste`);
      put.dataset.timelinePick = ref;
      const row = el('div', { className: 'timeline-library-row' }, name, hear, put);
      row.dataset.timelineLibrary = ref;
      return row;
    };
    const group = (label: string, rows: HTMLElement[], open = true) => el('details', { open }, el('summary', {}, label), ...rows);
    const sections = host.sections ?? [{ label: 'Sons du moteur', cues: Object.keys(host.labels) as Cue[] }];
    const kinds: [string, (variant: Library[VariantId]) => boolean][] = [
      ['ZzFX du niveau', variant => !!variant?.zzfx], ['Importés', variant => !!variant?.sample], ['Composés', variant => !!variant?.parts],
      ['Variantes du niveau', variant => !variant?.zzfx && !variant?.sample && !variant?.parts],
    ];
    library.replaceChildren(el('h3', {}, 'Sons'),
      ...sections.map(section => group(section.label, section.cues.map(cue => item(cue, host.labels[cue])))),
      ...kinds.flatMap(([label, test]) => {
        const rows = usable.filter(([, variant]) => test(variant)).map(([id, variant]) => item(id, variant?.label ?? id));
        return rows.length ? [group(label, rows)] : [];
      }));
  }

  // SONS-3: ZzFX in expert mode on the right; « Ajouter en piste » keeps it in the level and places it.
  const expert = el('details', { className: 'timeline-expert', open: !!host.expert }, el('summary', {}, 'ZzFX (expert)'));
  let designer: ZzfxDesigner | undefined;
  const zzfxName = el('input', { type: 'text', maxLength: 60, value: 'Son ZzFX' });
  zzfxName.setAttribute('aria-label', 'Nom du son ZzFX');
  const zzfxAdd = button('Ajouter en piste', () => {
    const room = host.room();
    const label = zzfxName.value.trim();
    if (!room || !designer || !label) return;
    const id: VariantId = `son-${crypto.randomUUID()}`;
    const soundLibrary = { ...room.settings?.soundLibrary, [id]: { label, base: 'click' as Cue, recipe: { pitch: 1, gain: 1 }, zzfx: designer.params(), ...(designer.seed() !== 1 ? { seed: designer.seed() } : {}) } };
    if (!host.commit({ ...room, settings: { ...room.settings, soundLibrary } })) return;
    remember();
    tracks.push(fresh(id));
    showLibrary();
    render();
  });
  zzfxAdd.dataset.timelineZzfxAdd = '';
  const openExpert = () => {
    if (!expert.open || designer) return;
    designer = zzfxDesigner(undefined, 1);
    expert.append(field('Nom du son', zzfxName), designer.element, zzfxAdd);
  };
  expert.ontoggle = openExpert;

  const form = el('form', { className: 'timeline-form' },
    el('h2', {}, own ? `Son composé · ${own.label}` : 'Composer un son'),
    el('div', { className: 'sound-field-row' }, field('Nom du son', name), field('Joue à la place de', replaces)),
    el('p', { className: 'sound-source-type' }, 'Glissez chaque piste dans le temps ; la 2e case d’une piste répétée règle l’écart. Flèches : 1/100 s, Maj : 1/10 s.'),
    el('div', { className: 'timeline-columns' }, library,
      el('div', { className: 'timeline-centre' },
        el('div', { className: 'timeline' }, el('div', { className: 'timeline-top' }, el('span', {}, 'Pistes'), ruler), lanes, head),
        el('div', { className: 'timeline-actions' }, add, undo, play, field('Durée (s)', length), el('label', { className: 'timeline-fold' }, folded, ' Vue repliée'), total), warning),
      expert),
    el('div', { className: 'sound-recipe-actions' }, button('Annuler', () => dialog.close()), el('button', { type: 'submit' }, 'Enregistrer dans le niveau')));
  form.dataset.timelineComposer = '';
  head.hidden = true;
  folded.onchange = () => render();
  form.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !(event.target instanceof HTMLInputElement && event.target.type === 'text')) {
      event.preventDefault();
      undo.click();
    }
  });
  // A sound dropped on the timeline, off any track: a new track that starts where it fell.
  lanes.ondragover = event => { if (event.dataTransfer?.types.includes(DRAG_TYPE)) event.preventDefault(); };
  lanes.ondrop = event => {
    const ref = event.dataTransfer?.getData(DRAG_TYPE);
    if (!ref || tracks.length >= MAX_SOUND_PARTS) return;
    event.preventDefault();
    const strip = lanes.querySelector<HTMLElement>('.timeline-strip');
    const box = strip?.getBoundingClientRect();
    const at = box && box.width ? snap(((event.clientX - box.left) / box.width) * span(), event.altKey) : 0;
    remember();
    tracks.push(fresh(ref as Track['ref'], Math.min(4, at)));
    render();
  };
  showLibrary();
  openExpert();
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
