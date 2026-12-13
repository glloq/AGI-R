import { el, field } from '../dom';
import { DEFAULT_TEMPO, MAX_TUNE_NOTES, TUNE_HARMONIES, TUNE_INSTRUMENTS, TUNE_SCALE_IDS, type Tune } from '../../content/tune';
import { midiTune, parseMidi } from './midi-import';
import { digitName, TUNE_BEATS, TUNE_HARMONY_LABELS, TUNE_INSTRUMENT_LABELS, TUNE_PRESETS, TUNE_SCALE_LABELS } from './tune-presets';

/** The tune of a speaker as the composer edits it: its digits and how they sound. */
export interface TuneDraft { readonly tones: string; readonly tune?: Tune | undefined }

const BEAT_LABELS: Record<number, string> = { 0.5: '½', 1: '1', 1.5: '1½', 2: '2', 2.5: '2½', 3: '3', 3.5: '3½', 4: '4' };
/** What the last MIDI import kept, shown while its digits stay unchanged (SO-U8a). */
let imported: { readonly tones: string; readonly text: string } | undefined;

/** A silence's lengths in turn; 0 takes it away. */
const REST_STEPS = [0.5, 1, 2, 0] as const;

/**
 * New digits with the lengths of the notes kept in step (SO-M2): a note added lasts one beat, a
 * note removed takes its length away. A setting left with nothing but defaults is dropped.
 */
export function withTones(draft: TuneDraft, tones: string): TuneDraft {
  const { beats, rests } = draft.tune ?? {};
  if (!beats && !rests) return { ...draft, tones };
  return {
    tones,
    tune: tidy({
      ...draft.tune,
      ...(beats ? { beats: [...tones].map((_, k) => beats[k] ?? 1) } : {}),
      // A silence stays only behind a note that stays, and never behind the last one added.
      ...(rests ? { rests: [...tones].map((_, k) => k < draft.tones.length ? rests[k] ?? 0 : 0) } : {}),
    }),
  };
}

/** Drops the fields equal to their default, and the whole setting when nothing is left. */
export function tidy(tune: Tune): Tune | undefined {
  const next: Record<string, unknown> = { ...tune };
  if (!tune.beats?.some(beat => beat !== 1)) delete next.beats;
  if (!tune.rests?.some(rest => rest > 0)) delete next.rests;
  if (tune.key === 0) delete next.key;
  if (tune.tempo === DEFAULT_TEMPO) delete next.tempo;
  if (!tune.echo) delete next.echo;
  if (tune.harmony === 'aucune') delete next.harmony;
  if (tune.scale === 'majeur') delete next.scale;
  if (tune.instrument === 'bip') delete next.instrument;
  return Object.keys(next).length ? next as Tune : undefined;
}

/**
 * The tune composer of a speaker (SO-M2): ready-made tunes, a keyboard of the ten digits named in
 * their scale (a click plays the note and adds it), the notes in a row whose click changes their
 * length, then instrument, scale, key, tempo, accompaniment and echo. The digits stay the tune:
 * the keypad puzzles still compare them.
 */
export function tuneComposer(
  draft: TuneDraft,
  change: (next: TuneDraft) => void,
  preview: (tones: string, tune: Tune | undefined, immediate: boolean) => void,
  keyed: <T extends HTMLElement>(control: T, key: string) => T,
) {
  const tune = draft.tune ?? {};
  const set = (patch: Partial<Tune>) => change({ tones: draft.tones, tune: tidy({ ...tune, ...patch }) });
  const setRest = (index: number, beats: number) => {
    const rests = [...draft.tones].map((_, k) => tune.rests?.[k] ?? 0);
    rests[index] = beats;
    set({ rests });
  };
  const box = el('div', { className: 'tune-composer' });
  box.dataset.tuneComposer = '';

  const preset = keyed(el('select', {}, el('option', { value: '' }, 'Choisir un modèle…'),
    ...TUNE_PRESETS.map(item => el('option', { value: item.id }, item.label))), 'tune-preset');
  preset.onchange = () => {
    const chosen = TUNE_PRESETS.find(item => item.id === preset.value);
    if (!chosen) return;
    change({ tones: chosen.tones, tune: chosen.tune });
    preview(chosen.tones, chosen.tune, true);
  };

  // A MIDI score read in the Lab only (SO-U8a): its melody becomes digits, lengths and silences.
  const file = keyed(el('input', { type: 'file', accept: '.mid,.midi,audio/midi,audio/x-midi' }), 'tune-midi');
  const report = el('p', { className: 'hint', ariaLive: 'polite' });
  report.dataset.tuneMidiReport = '';
  if (imported && imported.tones === draft.tones) report.textContent = imported.text;
  file.onchange = async () => {
    const chosen = file.files?.[0];
    if (!chosen) return;
    try {
      const result = midiTune(parseMidi(new Uint8Array(await chosen.arrayBuffer())), tune);
      const kept = result.tones.length;
      imported = {
        tones: result.tones,
        text: `${chosen.name} : ${kept} note${kept > 1 ? 's' : ''} gardée${kept > 1 ? 's' : ''}`
          + (result.found > kept ? ` sur ${result.found} (${MAX_TUNE_NOTES} au plus)` : '')
          + (result.moved ? `, ${result.moved} jouée${result.moved > 1 ? 's' : ''} sur la note de la gamme la plus proche` : '') + '.',
      };
      const next = { tones: result.tones, tune: tidy(result.tune) };
      change(next);
      preview(next.tones, next.tune, true);
    } catch (error) {
      imported = undefined;
      report.textContent = error instanceof Error ? error.message : 'MIDI illisible.';
    }
  };

  const keys = el('div', { className: 'tune-keys', role: 'group', ariaLabel: 'Clavier de la mélodie' });
  for (let digit = 0; digit <= 9; digit++) {
    const name = digitName(digit, tune.scale, tune.key);
    const key = keyed(el('button', { type: 'button', title: `Jouer et ajouter ${name} (${digit})` },
      el('b', {}, String(digit)), el('small', {}, name)), `tune-key-${digit}`);
    key.dataset.tuneKey = String(digit);
    key.disabled = draft.tones.length >= MAX_TUNE_NOTES;
    key.onclick = () => {
      preview(String(digit), { ...tune, beats: [1] }, true);
      change(withTones(draft, draft.tones + digit));
    };
    keys.append(key);
  }

  const notes = el('div', { className: 'tune-notes', role: 'group', ariaLabel: 'Notes de la mélodie' });
  [...draft.tones].forEach((char, index) => {
    const beat = tune.beats?.[index] ?? 1;
    const note = keyed(el('button', { type: 'button', title: 'Changer la durée de la note' },
      el('b', {}, digitName(Number(char), tune.scale, tune.key)), el('small', {}, BEAT_LABELS[beat] ?? String(beat))), `tune-note-${index}`);
    note.dataset.tuneNote = String(index);
    note.style.flexGrow = String(beat);
    note.onclick = () => {
      const at = TUNE_BEATS.indexOf(beat as (typeof TUNE_BEATS)[number]);
      const beats = [...draft.tones].map((_, k) => tune.beats?.[k] ?? 1);
      beats[index] = TUNE_BEATS[(at + 1) % TUNE_BEATS.length]!;
      set({ beats });
    };
    notes.append(note);
    const rest = tune.rests?.[index] ?? 0;
    if (rest > 0) {
      const silence = keyed(el('button', { type: 'button', title: 'Silence : changer sa durée (après 2 temps, il disparaît)' },
        el('b', {}, '𝄽'), el('small', {}, BEAT_LABELS[rest] ?? String(rest))), `tune-rest-${index}`);
      silence.dataset.tuneRest = String(index);
      silence.style.flexGrow = String(rest);
      silence.onclick = () => setRest(index, REST_STEPS[(REST_STEPS.indexOf(rest as (typeof REST_STEPS)[number]) + 1) % REST_STEPS.length]!);
      notes.append(silence);
    }
  });
  if (!draft.tones) notes.append(el('span', { className: 'hint' }, 'Aucune note : cliquez le clavier.'));
  const pause = keyed(el('button', { type: 'button', title: 'Ajouter un silence après la dernière note' }, '𝄽'), 'tune-pause');
  pause.disabled = !draft.tones;
  pause.onclick = () => setRest(draft.tones.length - 1, Math.min(4, (tune.rests?.[draft.tones.length - 1] ?? 0) + 0.5));
  const erase = keyed(el('button', { type: 'button', title: 'Retirer la dernière note' }, '⌫'), 'tune-erase');
  erase.disabled = !draft.tones;
  erase.onclick = () => change(withTones(draft, draft.tones.slice(0, -1)));

  const digits = keyed(el('input', { value: draft.tones, pattern: `[0-9]{0,${MAX_TUNE_NOTES}}`, maxLength: MAX_TUNE_NOTES, inputMode: 'numeric' }), 'tones');
  digits.onchange = () => {
    if (digits.reportValidity()) change(withTones(draft, digits.value));
  };

  const select = <T extends string>(key: string, values: readonly T[], labels: Record<T, string>, value: T, apply: (value: T) => void) => {
    const control = keyed(el('select', {}, ...values.map(item => el('option', { value: item }, labels[item]))), key);
    control.value = value;
    control.onchange = () => apply(control.value as T);
    return control;
  };
  const instrument = select('tune-instrument', TUNE_INSTRUMENTS, TUNE_INSTRUMENT_LABELS, tune.instrument ?? 'bip', value => set({ instrument: value }));
  const scale = select('tune-scale', TUNE_SCALE_IDS, TUNE_SCALE_LABELS, tune.scale ?? 'majeur', value => set({ scale: value }));
  const harmony = select('tune-harmony', TUNE_HARMONIES, TUNE_HARMONY_LABELS, tune.harmony ?? 'aucune', value => set({ harmony: value }));
  const number = (key: string, min: number, max: number, step: number, value: number, apply: (value: number) => void, type = 'number') => {
    const control = keyed(el('input', { type, min: String(min), max: String(max), step: String(step), value: String(value) }), key);
    control.onchange = () => {
      if (control.checkValidity() && Number.isFinite(control.valueAsNumber)) apply(Math.min(max, Math.max(min, control.valueAsNumber)));
    };
    return control;
  };
  const key = number('tune-key', -12, 12, 1, tune.key ?? 0, value => set({ key: Math.round(value) }));
  const tempo = number('tune-tempo', 40, 240, 5, tune.tempo ?? DEFAULT_TEMPO, value => set({ tempo: value }), 'range');
  const echo = number('tune-echo', 0, 0.8, 0.05, tune.echo ?? 0, value => set({ echo: value }), 'range');

  // Typed on the computer's keyboard while the composer has the focus: a digit plays and adds its
  // note, Backspace takes the last one away (the digits field keeps its own typing).
  box.addEventListener('keydown', event => {
    if (event.target === digits || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[0-9]$/.test(event.key) && draft.tones.length < MAX_TUNE_NOTES) {
      event.preventDefault();
      keys.querySelector<HTMLButtonElement>(`[data-tune-key="${event.key}"]`)?.click();
    } else if (event.key === 'Backspace' && draft.tones) {
      event.preventDefault();
      erase.click();
    }
  });
  box.append(
    field('Modèle', preset),
    field('Importer un MIDI', file), report,
    el('div', { className: 'tune-row' }, notes, pause, erase),
    keys,
    field('Chiffres (code des claviers)', digits),
    field('Instrument', instrument), field('Gamme', scale),
    field('Tonalité (demi-tons)', key), field(`Tempo (${tune.tempo ?? DEFAULT_TEMPO} / min)`, tempo),
    field('Accompagnement', harmony), field(`Écho (${Math.round((tune.echo ?? 0) * 100)} %)`, echo),
  );
  return box;
}
