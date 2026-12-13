import { el, field } from '../dom';
import { DEFAULT_TEMPO, MAX_TUNE_NOTES, TUNE_HARMONIES, TUNE_INSTRUMENTS, TUNE_SCALE_IDS, type Tune } from '../../content/tune';
import { digitName, TUNE_BEATS, TUNE_HARMONY_LABELS, TUNE_INSTRUMENT_LABELS, TUNE_PRESETS, TUNE_SCALE_LABELS } from './tune-presets';

/** The tune of a speaker as the composer edits it: its digits and how they sound. */
export interface TuneDraft { readonly tones: string; readonly tune?: Tune | undefined }

const BEAT_LABELS: Record<number, string> = { 0.5: '½', 1: '1', 1.5: '1½', 2: '2' };

/**
 * New digits with the lengths of the notes kept in step (SO-M2): a note added lasts one beat, a
 * note removed takes its length away. A setting left with nothing but defaults is dropped.
 */
export function withTones(draft: TuneDraft, tones: string): TuneDraft {
  const beats = draft.tune?.beats;
  if (!beats) return { ...draft, tones };
  const kept = [...tones].map((_, k) => beats[k] ?? 1);
  return { tones, tune: tidy({ ...draft.tune, beats: kept }) };
}

/** Drops the fields equal to their default, and the whole setting when nothing is left. */
export function tidy(tune: Tune): Tune | undefined {
  const next: Record<string, unknown> = { ...tune };
  if (!tune.beats?.some(beat => beat !== 1)) delete next.beats;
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
  });
  if (!draft.tones) notes.append(el('span', { className: 'hint' }, 'Aucune note : cliquez le clavier.'));
  const erase = keyed(el('button', { type: 'button', title: 'Retirer la dernière note' }, '⌫'), 'tune-erase');
  erase.disabled = !draft.tones;
  erase.onclick = () => change(withTones(draft, draft.tones.slice(0, -1)));

  const digits = keyed(el('input', { value: draft.tones, pattern: '[0-9]{0,12}', maxLength: 12, inputMode: 'numeric' }), 'tones');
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

  box.append(
    field('Modèle', preset),
    el('div', { className: 'tune-row' }, notes, erase),
    keys,
    field('Chiffres (code des claviers)', digits),
    field('Instrument', instrument), field('Gamme', scale),
    field('Tonalité (demi-tons)', key), field(`Tempo (${tune.tempo ?? DEFAULT_TEMPO} / min)`, tempo),
    field('Accompagnement', harmony), field(`Écho (${Math.round((tune.echo ?? 0) * 100)} %)`, echo),
  );
  return box;
}
