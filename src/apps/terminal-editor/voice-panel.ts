import { aiCast, type AiCastId } from '../../content/ai-cast';
import type { Room } from '../../content/room';
import {
  DEFAULT_VOICE_BASE, VOICE_BASE_LABELS, VOICE_LIMITS, VOICE_SAMPLE, voiceBases, voiceOf,
  type AiVoice, type VoiceBase, type VoiceKnob,
} from '../../content/voix/voices';
import { audioContext, wake } from '../../audio/context';
import { h } from './dom';

/**
 * « Voix de <IA> » (VOIX-1, docs/109, greg 2026-12-19) : sous la Distribution de l'onglet ZIA, la
 * voix de l'IA choisie — une des cinq voix de base de COMPOUI, puis débit, hauteur, timbre,
 * articulation, souffle, pauses, mélodie — et un essai sur une phrase qu'on peut changer. Rangé dans
 * `settings.voices` du niveau ; les messages de cette IA sont dits dans cette voix en jeu.
 * Le panneau est construit une fois : un redessin de la page ne remet que ses valeurs.
 */

export interface VoicePanelHost {
  room(): Room | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
}

const KNOBS: readonly { readonly key: VoiceKnob; readonly label: string; readonly hint: string; readonly step: number }[] = [
  { key: 'rate', label: 'Débit', hint: 'Vitesse de parole (×)', step: 0.05 },
  { key: 'pitch', label: 'Hauteur', hint: 'Plus grave ou plus aiguë (×)', step: 0.01 },
  { key: 'tone', label: 'Timbre', hint: 'Voix plus sombre ou plus brillante', step: 0.01 },
  { key: 'artic', label: 'Articulation', hint: 'Force des consonnes', step: 0.01 },
  { key: 'grain', label: 'Souffle', hint: 'Souffle et grain de la voix', step: 0.01 },
  { key: 'pauses', label: 'Pauses', hint: 'Longueur des pauses entre mots et phrases', step: 0.01 },
  { key: 'melody', label: 'Mélodie', hint: 'Intonation : 0 = monocorde', step: 0.01 },
];

type Profiles = typeof import('../../content/voix/phonemes-fr')['VOICE_PROFILES'];
/** The value a knob shows when the author left it to the base voice. */
const baseValue = (key: VoiceKnob, base: VoiceBase, profiles: Profiles | undefined) => {
  const profile = profiles?.[base];
  if (key === 'rate') return profile ? profile.rate / 100 : 3;
  if (key === 'pitch') return profile ? 1 + profile.pitch / 100 : 1;
  return 1;
};
const format = (value: number) => new Intl.NumberFormat('fr', { maximumFractionDigits: 2 }).format(value);

/** Lab tries: one at a time. */
let trying: AudioBufferSourceNode | undefined;

export function mountVoicePanel(host: VoicePanelHost) {
  let who: AiCastId = 'zia';
  let profiles: Profiles | undefined;
  const base = h('select', { title: 'La voix de départ, avant les réglages' });
  base.dataset.voiceBase = '';
  for (const id of voiceBases) base.append(h('option', { value: id, textContent: VOICE_BASE_LABELS[id] }));
  const mute = h('input', { type: 'checkbox' });
  mute.dataset.voiceMute = '';
  const rows = new Map<VoiceKnob, { input: HTMLInputElement; value: HTMLElement }>();
  const knobs = h('div', { className: 'voice-knobs' });
  for (const knob of KNOBS) {
    const [min, max] = VOICE_LIMITS[knob.key];
    const input = h('input', { type: 'range', min: String(min), max: String(max), step: String(knob.step), title: knob.hint });
    input.dataset.voiceKnob = knob.key;
    input.setAttribute('aria-label', knob.label);
    const value = h('b', { className: 'voice-value' });
    input.oninput = () => { value.textContent = '×' + format(Number(input.value)); };
    input.onchange = () => set({ [knob.key]: Number(input.value) });
    rows.set(knob.key, { input, value });
    knobs.append(h('label', { className: 'voice-knob', title: knob.hint }, h('span', { className: 'voice-name' }, knob.label, ' ', value), input));
  }
  const sample = h('textarea', { rows: 2, maxLength: 240, className: 'voice-sample' });
  sample.dataset.voiceSample = '';
  sample.setAttribute('aria-label', 'Phrase d’essai');
  let sampleOwn = false;
  sample.oninput = () => { sampleOwn = true; };
  const listen = h('button', { type: 'button', textContent: '▶ Écouter', title: 'Dire la phrase d’essai dans cette voix' });
  listen.dataset.voiceListen = '';
  listen.onclick = () => void play();
  const reset = h('button', { type: 'button', textContent: 'Voix de base', title: 'Oublier les réglages : la voix de base de cette IA' });
  reset.dataset.voiceReset = '';
  reset.onclick = () => clear();
  const summary = h('summary');
  const element = h('details', { className: 'voice-panel' }, summary,
    h('label', { className: 'voice-row' }, h('span', { textContent: 'Voix' }), base),
    knobs,
    h('label', { className: 'voice-row voice-mute' }, mute, h('span', { textContent: 'Muette (messages seulement écrits)' })),
    sample, h('div', { className: 'voice-actions' }, listen, reset));
  element.dataset.voicePanel = '';
  element.ontoggle = () => {
    if (element.open && !profiles) void import('../../content/voix/phonemes-fr').then(module => { profiles = module.VOICE_PROFILES; render(who); });
  };
  base.onchange = () => set({ base: base.value as VoiceBase }, true);
  mute.onchange = () => set({ mute: mute.checked || undefined });

  function write(next: AiVoice | undefined, said: string) {
    const room = host.room();
    if (!room) return;
    const { [who]: _old, ...others } = room.settings?.voices ?? {};
    void _old;
    const voices = next && Object.values(next).some(value => value !== undefined) ? { ...others, [who]: next } : others;
    const { voices: _voices, ...settings } = room.settings ?? {};
    void _voices;
    const nextSettings = Object.keys(voices).length ? { ...settings, voices } : settings;
    if (host.commit({ ...room, settings: nextSettings } as Room)) host.report(said);
  }

  /** Changes some settings of the chosen AI's voice; a new base forgets the knobs. */
  function set(change: Partial<Record<keyof AiVoice, unknown>>, newBase = false) {
    const own = host.room()?.settings?.voices?.[who] ?? {};
    const next = Object.fromEntries(Object.entries(newBase ? { mute: own.mute, ...change } : { ...own, ...change })
      .filter(([key, value]) => value !== undefined && !(key === 'base' && value === DEFAULT_VOICE_BASE[who]))) as AiVoice;
    write(next, `Voix de ${aiCast[who].name} réglée.`);
  }
  function clear() {
    write(undefined, `${aiCast[who].name} reprend sa voix de base.`);
  }

  async function play() {
    const voice = voiceOf(host.room()?.settings?.voices, who);
    const { renderSpeech, SPEECH_RATE } = await import('../../audio/speech');
    const samples = renderSpeech(sample.value, voice);
    const context = audioContext();
    if (!samples || !context) {
      host.report(samples ? 'Pas de son dans ce navigateur.' : 'Écris une phrase à dire.');
      return;
    }
    wake(context);
    try { trying?.stop(); } catch { /* fini */ }
    const buffer = context.createBuffer(1, samples.length, SPEECH_RATE);
    buffer.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    trying = source;
    element.dataset.voicePlayed = String(Number(element.dataset.voicePlayed ?? 0) + 1);
  }

  /** Shows the voice of `next` (the chosen AI). */
  function render(next: AiCastId) {
    if (next !== who) sampleOwn = false;
    who = next;
    const member = aiCast[who];
    const voice = voiceOf(host.room()?.settings?.voices, who);
    summary.textContent = `Voix de ${member.name}`;
    element.style.setProperty('--cast-ink', member.ink);
    if (document.activeElement !== base) base.value = voice.base;
    mute.checked = !!voice.mute;
    knobs.classList.toggle('voice-off', !!voice.mute);
    for (const [key, { input, value }] of rows) {
      const shown = voice[key] ?? baseValue(key, voice.base, profiles);
      if (document.activeElement !== input) input.value = String(shown);
      value.textContent = '×' + format(Number(input.value));
      input.dataset.own = String(voice[key] !== undefined);
    }
    if (!sampleOwn) sample.value = VOICE_SAMPLE[who];
  }

  return { element, render };
}
