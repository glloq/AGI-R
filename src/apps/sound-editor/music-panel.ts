import { MUSIC_INSTRUMENTS, musicSeconds, type Music, type MusicInstrument } from '../../content/music';
import { RONDE_DE_NUIT } from '../../content/ronde-de-nuit';
import { readNotes } from '../../content/music-notes';
import { el, field } from '../dom';
import { musicBytes } from './music-cost';
import { busiest, musicOf, readMidi, type MidiFile } from './midi-file';
import { evolutionFields, layerFields, sameSteps, trackFlagField, type Progress } from './music-layers';
import { MUSIC_INSTRUMENT_LABELS, MUSIC_STYLES, MUSIC_STYLE_IDS, styled, styleOf, type MusicStyle } from './music-styles';

/** The file a music was imported from while the Lab stays open: its other parts can still be chosen. */
let imported: { readonly file: MidiFile; readonly kept: readonly number[]; readonly notes: string } | undefined;
const notesOf = (music: Music) => music.tracks.map(track => track.notes).join('|');
/** The last refusal, shown until the next import. */
let refusal = '';

const number = (value: number) => value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });

/** « 598 notes · 1 min 00 · 3 ko dans le niveau · 1,5 Mo de mémoire en jeu ». */
export function musicSummary(music: Music, light: boolean) {
  const seconds = Math.round(musicSeconds(music));
  const count = music.tracks.reduce((sum, track) => sum + readNotes(track.notes).length, 0);
  const memory = musicBytes(music, light) / 1048576;
  return `${count} note${count > 1 ? 's' : ''} · ${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} · ${number(JSON.stringify(music).length / 1024)} Kio dans le niveau · ${number(memory)} Mio de mémoire en jeu`;
}

/**
 * The music of a speaker (MUSIQUE-1, docs/136): a MIDI file or the ready-made piece, a style for
 * the whole, then each track's instrument and loudness. Without music, only the ways to add one.
 */
export function musicPanel(
  music: Music | undefined,
  light: boolean,
  change: (next: Music | undefined) => void,
  listen: { readonly playing: boolean; toggle(music: Music): void; follow(music: Music): void; /** The player's progress it is heard at; undefined: every track. */ readonly stage: number | undefined; hearAt(stage: number | undefined): void; openObjectives?(): void },
  keyed: <T extends HTMLElement>(control: T, key: string) => T,
  /** The list of ready tunes, kept by the workshop from one drawing to the next. */
  tunes: HTMLElement,
  /** What the level offers a music that changes with the player (MUSIQUE-5). */
  progress: Progress,
  /** A switch of the level turns this track on and off (MUSIQUE-7). */
  useSwitch: (index: number, source: string) => void,
) {
  const box = el('div', { className: 'music-panel' });
  box.dataset.musicPanel = '';
  const report = el('p', { className: 'hint', role: 'status' }, refusal);
  report.dataset.musicReport = '';
  const file = keyed(el('input', { type: 'file', accept: '.mid,.midi,audio/midi,audio/x-midi' }), 'music-file');
  file.dataset.musicFile = '';
  file.onchange = async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    try {
      const read = readMidi(new Uint8Array(await chosen.arrayBuffer()));
      const kept = busiest(read);
      const next = sameSteps(musicOf(read, kept, (music && styleOf(music)) ?? 'atelier', chosen.name.replace(/\.midi?$/i, '')), music);
      imported = { file: read, kept, notes: notesOf(next) };
      refusal = '';
      const loop = !music || music.loop;
      if (!loop) delete next.loop;
      change(next);
      listen.follow(next);
    } catch (error) {
      refusal = error instanceof Error ? error.message : 'MIDI illisible.';
      report.textContent = refusal;
    }
  };

  if (!music) {
    const ready = keyed(el('button', { type: 'button' }, 'Mettre « La ronde de nuit »'), 'music-ready');
    ready.dataset.musicReady = '';
    ready.onclick = () => { refusal = ''; change(RONDE_DE_NUIT); };
    box.append(tunes, ready, field('Fichier MIDI (.mid)', file), report);
    return box;
  }

  const play = keyed(el('button', { type: 'button', ariaPressed: String(listen.playing) }, listen.playing ? 'Arrêter la musique' : 'Écouter la musique'), 'music-play');
  play.dataset.musicPlay = '';
  play.onclick = () => listen.toggle(music);
  const set = (next: Music) => { change(next); listen.follow(next); };

  const style = keyed(el('select', {}, ...MUSIC_STYLE_IDS.map(id => el('option', { value: id }, MUSIC_STYLES[id].label)), el('option', { value: '', disabled: true }, 'Personnalisé')), 'music-style');
  style.value = styleOf(music) ?? '';
  style.dataset.musicStyle = '';
  style.onchange = () => { if (style.value) set(styled(music, style.value as MusicStyle)); };

  const loop = keyed(el('select', {}, el('option', { value: 'loop' }, 'En boucle, en fond'), el('option', { value: 'once' }, 'Une fois, à chaque déclenchement')), 'music-loop');
  loop.value = music.loop ? 'loop' : 'once';
  loop.dataset.musicLoop = '';
  loop.onchange = () => {
    const next = { ...music };
    if (loop.value === 'loop') next.loop = true; else delete next.loop;
    set(next);
  };
  const how = el('p', { className: 'hint' }, music.loop
    ? 'Joue dès le début du niveau. Relié à un bouton, à une zone ou à une réaction dans Orchestrer, il ne joue que tant qu’il est allumé.'
    : 'Joue le morceau entier quand le haut-parleur est déclenché, ou quand le robot appuie sur E devant lui.');

  const slider = (key: string, min: number, max: number, step: number, value: number, apply: (value: number) => void) => {
    const control = keyed(el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) }), key);
    control.onchange = () => apply(control.valueAsNumber);
    return control;
  };
  const source = imported?.notes === notesOf(music) ? imported : undefined;
  const tracks = music.tracks.map((track, index) => {
    const patch = (next: Partial<typeof track>) => set({ ...music, tracks: music.tracks.map((item, k) => k === index ? { ...item, ...next } : item) });
    const name = track.name ?? `Piste ${index + 1}`;
    const heard = keyed(el('button', { type: 'button', ariaPressed: String(!track.muted), title: track.muted ? 'Piste coupée : la rejouer' : 'Couper cette piste' }, track.muted ? 'Coupée' : 'Jouée'), `music-mute-${index}`);
    heard.dataset.musicMute = String(index);
    heard.onclick = () => {
      const { muted, ...rest } = track;
      set({ ...music, tracks: music.tracks.map((item, k) => k === index ? muted ? rest : { ...rest, muted: true as const } : item) });
    };
    const instrument = keyed(el('select', { ariaLabel: `Instrument : ${name}` }, ...MUSIC_INSTRUMENTS.map(id => el('option', { value: id }, MUSIC_INSTRUMENT_LABELS[id]))), `music-instrument-${index}`);
    instrument.value = track.instrument;
    instrument.dataset.musicInstrument = String(index);
    instrument.onchange = () => patch({ instrument: instrument.value as MusicInstrument });
    const gain = slider(`music-gain-${index}`, 0, 1.5, 0.05, track.gain ?? 1, value => patch({ gain: value }));
    gain.ariaLabel = `Volume : ${name}`;
    const row = el('div', { className: 'music-track', role: 'group', ariaLabel: name }, el('b', {}, name), heard, instrument, gain, ...trackFlagField(music, index, progress, set, useSwitch, keyed), ...layerFields(music, index, progress, set, keyed));
    if (source && source.file.parts.length > music.tracks.length) {
      const part = keyed(el('select', { ariaLabel: `Piste du fichier : ${name}` }, ...source.file.parts.map((item, k) => el('option', { value: String(k) }, `${item.name || `Piste ${k + 1}`} (${item.notes.length} notes)`))), `music-part-${index}`);
      part.value = String(source.kept[index]);
      part.dataset.musicPart = String(index);
      part.onchange = () => {
        try {
          const chosen = Number(part.value);
          const [made] = musicOf(source.file, [chosen], styleOf(music) ?? 'atelier').tracks;
          const next = { ...music, tracks: music.tracks.map((item, k) => k === index ? { ...item, name: made!.name, instrument: made!.instrument, gain: made!.gain, notes: made!.notes } : item) };
          imported = { ...source, kept: source.kept.map((item, k) => k === index ? chosen : item), notes: notesOf(next) };
          set(next);
        } catch (error) { report.textContent = error instanceof Error ? error.message : 'Piste illisible.'; }
      };
      row.append(part);
    }
    return row;
  });

  const tempo = slider('music-tempo', 40, 240, 1, music.tempo, value => set({ ...music, tempo: value }));
  const echo = slider('music-echo', 0, 1, 0.05, music.echo ?? 1, value => set({ ...music, echo: value }));
  const remove = keyed(el('button', { type: 'button' }, 'Retirer la musique'), 'music-remove');
  remove.dataset.musicRemove = '';
  remove.onclick = () => { if (listen.playing) listen.toggle(music); change(undefined); };
  const summary = el('p', { className: 'hint' }, musicSummary(music, light));
  summary.dataset.musicSummary = '';
  box.append(
    el('p', { className: 'music-title' }, music.title ?? 'Musique sans titre'), play, summary, tunes,
    field('Style', style), field('Lecture', loop), how, evolutionFields(music, progress, set, listen, keyed),
    el('div', { className: 'music-tracks' }, ...tracks),
    field(`Tempo (${Math.round(music.tempo)} / min)`, tempo), field(`Écho (${Math.round((music.echo ?? 1) * 100)} %)`, echo),
    field('Remplacer par un fichier (.mid)', file), report, remove,
  );
  return box;
}
