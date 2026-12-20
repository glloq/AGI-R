import { button, el, field } from '../../dom';
import type { Room } from '../../../content/room';
import { SOUND_LICENSES, type SoundFileId, type SoundLicense } from '../../../content/sound-files';
import type { Cue, VariantId } from '../../../content/sound-cues';
import { audioContext, wake } from '../../../audio/context';
import { drawWave } from '../zzfx-designer';
import { DEFAULT_TREATMENT, mixToMono, suggestRate, treat, type Treatment } from './process';
import { encodeSound, ENCODING_PROFILES, sha256, toBase64, type Encoded } from './encode';
import { keepOriginal } from './originals';
import { FREE_SOURCES, FREESOUND_NOTE, LICENSE_LABELS } from './sources';

/**
 * « Importer un son » of the atelier Sons (chantier audio v2, A4): a local file (WAV, MP3, FLAC,
 * OGG, Opus… whatever the browser decodes) cut, cleaned, normalised and faded without touching the
 * original, encoded in Opus at the chosen profile, compared before and after, then saved in the
 * level with its origin and licence. The original stays in this browser.
 */
export interface ImportHost {
  readonly dialog: HTMLDialogElement;
  readonly room: () => Room | undefined;
  readonly commit: (room: Room) => boolean;
  readonly cues: readonly { readonly value: Cue; readonly label: string }[];
}

const RATES = [12000, 16000, 22050, 24000, 32000, 44100, 48000] as const;
const kb = (bytes: number) => `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Kio`;
const seconds = (value: number) => `${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} s`;
const ACCEPT = 'audio/*,.wav,.mp3,.flac,.ogg,.oga,.opus,.webm,.m4a,.aac';

/** A file chooser for sounds; `chosen` gets the file picked. */
export function soundFileInput(chosen: (file: File) => void) {
  const input = el('input', { type: 'file', accept: ACCEPT, hidden: true });
  input.dataset.soundImportFile = '';
  input.onchange = () => {
    const file = input.files?.[0];
    input.value = '';
    if (file) chosen(file);
  };
  return input;
}

/** Decoded mono samples at 48 kHz (the Opus encoder's rate), or a readable error. */
async function decodeOriginal(bytes: Uint8Array): Promise<Float32Array> {
  const Offline = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
  if (!Offline) throw new Error('Ce navigateur ne décode pas l’audio.');
  const decoded = await new Offline(1, 1, 48000).decodeAudioData(bytes.slice().buffer).catch(() => {
    throw new Error('Format non lu par ce navigateur : essayez WAV, MP3, OGG ou FLAC.');
  });
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
  return mixToMono(channels);
}

/** Samples of `samples` (48 kHz) at `rate`, as the game will hold them (an offline context filters as it resamples). */
async function atRate(samples: Float32Array, rate: number): Promise<Float32Array> {
  if (rate === 48000 || !samples.length) return samples;
  const Offline = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext!;
  const source = new Offline(1, samples.length, 48000).createBuffer(1, samples.length, 48000);
  source.getChannelData(0).set(samples);
  const render = new Offline(1, Math.max(1, Math.ceil(samples.length * rate / 48000)), rate);
  const node = render.createBufferSource();
  node.buffer = source;
  node.connect(render.destination);
  node.start();
  return (await render.startRendering()).getChannelData(0);
}

function play(samples: Float32Array, rate: number) {
  const context = audioContext();
  if (!context || !samples.length) return;
  wake(context);
  const buffer = context.createBuffer(1, samples.length, rate);
  buffer.getChannelData(0).set(samples);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  source.onended = () => source.disconnect();
  source.start();
}

export async function openSoundImport(host: ImportHost, file: File) {
  const { dialog } = host;
  const status = el('p', { className: 'sound-result-count', role: 'status' }, `Lecture de ${file.name}…`);
  dialog.replaceChildren(el('form', {}, el('h2', {}, 'Importer un son'), status));
  if (!dialog.open) dialog.showModal();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const originalHash = await sha256(bytes);
  let original: Float32Array;
  try {
    original = await decodeOriginal(bytes);
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Fichier illisible.';
    const close = button('Fermer', () => dialog.close());
    close.dataset.close = '';
    dialog.querySelector('form')!.append(close);
    return;
  }
  const room = host.room();
  const twin = Object.entries(room?.settings?.soundFiles ?? {}).find(([, item]) => item?.original === originalHash);
  const duration = original.length / 48000;

  // Treatment (non-destructive: the original samples are never changed).
  const start = el('input', { type: 'number', min: '0', step: '0.01', value: '0' });
  const end = el('input', { type: 'number', min: '0', step: '0.01', value: String(+duration.toFixed(3)) });
  const trimSilence = el('input', { type: 'checkbox', checked: DEFAULT_TREATMENT.trimSilence });
  const normalize = el('input', { type: 'checkbox', checked: true });
  const normalizeDb = el('input', { type: 'number', min: '-30', max: '0', step: '0.5', value: String(DEFAULT_TREATMENT.normalizeDb) });
  const fadeIn = el('input', { type: 'number', min: '0', max: '2000', step: '1', value: String(DEFAULT_TREATMENT.fadeInMs) });
  const fadeOut = el('input', { type: 'number', min: '0', max: '2000', step: '1', value: String(DEFAULT_TREATMENT.fadeOutMs) });
  const profile = el('select', {}, ...ENCODING_PROFILES.map(item => el('option', { value: String(item.bitrate), selected: item.id === 'mecanique' }, `${item.label} · ${item.bitrate / 1000} kbit/s`)));
  const suggested = suggestRate(original, 48000);
  const rate = el('select', {}, ...RATES.map(value => el('option', { value: String(value), selected: value === suggested }, `${(value / 1000).toLocaleString('fr-FR')} kHz${value === suggested ? ' (conseillé)' : ''}`)));
  const loop = el('input', { type: 'checkbox' });
  const loopStart = el('input', { type: 'number', min: '0', step: '0.01', value: '0' });
  const loopEnd = el('input', { type: 'number', min: '0', step: '0.01', value: String(+duration.toFixed(3)) });
  const name = el('input', { type: 'text', maxLength: 60, required: true, value: file.name.replace(/\.[^.]*$/, '').slice(0, 60) || 'Son importé' });
  const replaces = el('select', {}, ...host.cues.map(cue => el('option', { value: cue.value }, cue.label)));
  const tags = el('input', { type: 'text', placeholder: 'moteur, pneumatique…', maxLength: 120 });
  const source = el('select', {}, el('option', { value: '' }, 'Autre origine'), ...FREE_SOURCES.map(item => el('option', { value: item.id }, item.label)));
  const license = el('select', {}, ...SOUND_LICENSES.map(item => el('option', { value: item, selected: item === 'unknown' }, LICENSE_LABELS[item])));
  const author = el('input', { type: 'text', maxLength: 80 });
  const url = el('input', { type: 'url', maxLength: 300 });
  const proof = el('input', { type: 'text', maxLength: 300, placeholder: 'Adresse de la page qui donne la licence' });
  for (const [control, data] of [[start, 'start'], [end, 'end'], [profile, 'profile'], [rate, 'rate'], [license, 'license'], [name, 'name'], [replaces, 'replaces'], [normalize, 'normalize'], [loop, 'loop']] as const) control.dataset.import = data;
  source.onchange = () => {
    const chosen = FREE_SOURCES.find(item => item.id === source.value);
    if (!chosen) return;
    license.value = chosen.license;
    author.value = chosen.author;
    url.value = chosen.url;
    proof.value = `${chosen.proof}, lu le ${chosen.checked}`;
  };

  const before = el('canvas', { width: 540, height: 70, role: 'img', ariaLabel: 'Forme d’onde de l’original' });
  const after = el('canvas', { width: 540, height: 70, role: 'img', ariaLabel: 'Forme d’onde après traitement' });
  const facts = el('p', { className: 'sound-result-count', role: 'status' });
  facts.dataset.importFacts = '';
  const warning = el('p', { className: 'sound-result-count' }, twin ? `Ce fichier est déjà importé dans ce niveau : « ${twin[1]!.label} ». L’importer encore n’ajoute qu’un doublon.` : '');
  warning.dataset.importTwin = twin ? twin[0] : '';
  drawWave(before, original);

  const treatment = (): Treatment => ({
    start: start.valueAsNumber || 0, end: end.valueAsNumber || Infinity, trimSilence: trimSilence.checked, silenceDb: -50,
    normalizeDb: normalize.checked ? normalizeDb.valueAsNumber : undefined, fadeInMs: fadeIn.valueAsNumber || 0, fadeOutMs: fadeOut.valueAsNumber || 0,
  });
  let encoded: { key: string; result: Encoded; treated: Float32Array; held: Float32Array } | undefined;
  /** Treated, encoded, and measured; done again only when a setting changed. */
  const prepare = async () => {
    const key = JSON.stringify([treatment(), profile.value, rate.value]);
    if (encoded?.key === key) return encoded;
    facts.textContent = 'Encodage…';
    const treated = treat(original, 48000, treatment());
    const held = await atRate(treated, Number(rate.value));
    const result = await encodeSound(treated, Number(profile.value), { samples: held, rate: Number(rate.value) });
    // Checked, never assumed: the file must decode in this browser as the game will decode it.
    const Offline = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
    const back = Offline ? await new Offline(1, 1, 48000).decodeAudioData(result.bytes.slice().buffer).catch(() => undefined) : undefined;
    if (!back) {
      facts.textContent = 'Le fichier encodé ne se relit pas dans ce navigateur : choisissez un autre profil.';
      throw new Error('undecodable');
    }
    facts.dataset.importDecoded = back.duration.toFixed(3);
    encoded = { key, result, treated, held };
    drawWave(after, treated);
    const base64 = Math.ceil(result.bytes.length / 3) * 4;
    facts.textContent = `Avant : ${kb(bytes.length)}, ${seconds(duration)}, ${kb(original.length * 4)} en mémoire à 48 kHz. `
      + `Après : ${kb(result.bytes.length)} (${result.mime.replace('audio/', '')}, ${result.encoder === 'webcodecs' ? 'Opus natif' : result.encoder === 'mediarecorder' ? 'Opus en temps réel' : 'WAV de secours'}), `
      + `${kb(base64)} dans le niveau, ${seconds(treated.length / 48000)}, ${kb(held.length * 4)} en mémoire à ${(Number(rate.value) / 1000).toLocaleString('fr-FR')} kHz.`;
    facts.dataset.importBytes = String(result.bytes.length);
    facts.dataset.importEncoder = result.encoder;
    return encoded;
  };

  const listenOriginal = button('Écouter l’original', () => play(original, 48000));
  const listenAfter = button('Écouter après encodage', () => {
    void prepare().catch(() => undefined).then(async ready => {
      if (!ready) return;
      const { result, held } = ready;
      // The encoded file as the game decodes it, at its rate: the true comparison.
      const Offline = (globalThis as { OfflineAudioContext?: typeof OfflineAudioContext }).OfflineAudioContext;
      const decoded = Offline ? await new Offline(1, 1, 48000).decodeAudioData(result.bytes.slice().buffer).catch(() => undefined) : undefined;
      if (decoded) play(decoded.getChannelData(0), decoded.sampleRate);
      else play(held, Number(rate.value));
    });
  });
  listenAfter.dataset.importListen = '';
  const measure = button('Mesurer le poids', () => { void prepare().catch(() => undefined); });
  measure.dataset.importMeasure = '';
  const form = el('form', { className: 'sound-import' },
    el('h2', {}, 'Importer un son'), el('p', { className: 'sound-result-count' }, file.name), warning,
    before, after, facts,
    el('div', { className: 'sound-recipe-actions' }, listenOriginal, listenAfter, measure),
    el('fieldset', {}, el('legend', {}, 'Traitement (l’original ne change pas)'),
      field('Début (s)', start), field('Fin (s)', end), field('Retirer les silences au début et à la fin', trimSilence),
      field('Normaliser', normalize), field('Crête visée (dBFS)', normalizeDb), field('Fondu d’entrée (ms)', fadeIn), field('Fondu de sortie (ms)', fadeOut)),
    el('fieldset', {}, el('legend', {}, 'Encodage et mémoire'),
      field('Profil Opus (VBR, mono)', profile), field('Fréquence en jeu', rate),
      field('Boucle', loop), field('Début de la boucle (s)', loopStart), field('Fin de la boucle (s)', loopEnd)),
    el('fieldset', {}, el('legend', {}, 'Origine et licence'),
      field('Source', source), field('Licence', license), field('Auteur', author), field('Adresse', url), field('Preuve de la licence', proof),
      el('p', { className: 'sound-result-count' }, FREESOUND_NOTE)),
    el('fieldset', {}, el('legend', {}, 'Dans le niveau'), field('Nom', name), field('Joue à la place de', replaces), field('Étiquettes', tags)),
    el('div', { className: 'sound-recipe-actions' }, button('Annuler', () => dialog.close()), el('button', { type: 'submit' }, 'Enregistrer dans le niveau')));
  form.onsubmit = event => {
    event.preventDefault();
    void (async () => {
      const ready = await prepare().catch(() => undefined);
      if (!ready) return;
      const current = host.room();
      const label = name.value.trim();
      if (!current || !label) return;
      const data = toBase64(ready.result.bytes);
      const id = `snd-${(await sha256(ready.result.bytes)).slice(0, 16)}` as SoundFileId;
      const chosenLicense = license.value as SoundLicense;
      const tagList = tags.value.split(',').map(item => item.trim().slice(0, 30)).filter(Boolean).slice(0, 8);
      const kept = await keepOriginal(originalHash, file.name, bytes);
      const soundFiles = { ...current.settings?.soundFiles, [id]: {
        label, mime: ready.result.mime, data, seconds: +(ready.treated.length / 48000).toFixed(3),
        ...(Number(rate.value) < 48000 ? { rate: Number(rate.value) } : {}),
        ...(loop.checked ? { loop: { start: loopStart.valueAsNumber || 0, end: loopEnd.valueAsNumber || ready.treated.length / 48000 } } : {}),
        credit: { license: chosenLicense, ...(author.value.trim() ? { author: author.value.trim() } : {}), ...(url.value.trim() ? { url: url.value.trim() } : {}), ...(proof.value.trim() ? { proof: proof.value.trim() } : {}) },
        ...(tagList.length ? { tags: tagList } : {}), original: originalHash,
      } };
      const variant: VariantId = `son-${crypto.randomUUID()}`;
      const soundLibrary = { ...current.settings?.soundLibrary, [variant]: { label, base: replaces.value as Cue, recipe: { pitch: 1, gain: 1 }, sample: id } };
      if (host.commit({ ...current, settings: { ...current.settings, soundFiles, soundLibrary } })) {
        dialog.close();
      } else facts.textContent = 'Le niveau refuse ce fichier (trop lourd ? 525 Kio de fichiers au plus par niveau).';
      if (!kept) facts.textContent += ' L’original n’a pas pu être gardé dans ce navigateur.';
    })();
  };
  dialog.replaceChildren(form);
  dialog.dataset.soundImport = '';
}
