import { aiCast, type AiCastId } from '../../content/ai-cast';
import type { Room } from '../../content/room';
import {
  baseRate, DEFAULT_VOICE_BASE, VOICE_BASE_LABELS, VOICE_LIMITS, VOICE_SAMPLE, voiceBases, voiceOf,
  type AiVoice, type VoiceBase, type VoiceKnob,
} from '../../content/voix/voices';
import { transcribe, type SpokenWord } from '../../content/voix/transcribe';
import { ZIA_MOODS, ziaMoods, type ZiaMood } from '../../content/zia';
import { audioContext, wake } from '../../audio/context';
import { MASTER_GAIN, playedVolume, speechGain } from '../../audio/volume';
import { h } from './dom';

/**
 * « Voix de <IA> » (VOIX-1, docs/109, greg 2026-12-19) : sous la Distribution de l'onglet ZIA, la
 * voix de l'IA choisie — une des cinq voix de base de COMPOUI, puis débit, hauteur, timbre,
 * articulation, souffle, pauses, mélodie — et un essai sur une phrase qu'on peut changer. Rangé dans
 * `settings.voices` du niveau ; les messages de cette IA sont dits dans cette voix en jeu.
 * VOIX-2 (docs/112) : le curseur « Humeur » (combien l'humeur change la voix), l'humeur d'essai, et
 * « Prononciation du niveau » : les mots devinés de la phrase d'essai, à corriger d'un clic dans le
 * lexique du niveau (`settings.lexicon`, commun à toutes les IA).
 * Le panneau est construit une fois : un redessin de la page ne remet que ses valeurs.
 */

export interface VoicePanelHost {
  room(): Room | undefined;
  commit(room: Room): boolean;
  report(text: string): void;
}

const KNOBS: readonly { readonly key: VoiceKnob; readonly label: string; readonly hint: string; readonly step: number }[] = [
  { key: 'volume', label: 'Volume', hint: 'Plus fort ou plus doux que les autres IA (×) ; le joueur règle aussi « Voix des IA »', step: 0.05 },
  { key: 'rate', label: 'Débit', hint: 'Vitesse de parole (×)', step: 0.05 },
  { key: 'pitch', label: 'Hauteur', hint: 'Plus grave ou plus aiguë (×)', step: 0.01 },
  { key: 'tone', label: 'Timbre', hint: 'Voix plus sombre ou plus brillante', step: 0.01 },
  { key: 'artic', label: 'Articulation', hint: 'Force des consonnes', step: 0.01 },
  { key: 'grain', label: 'Souffle', hint: 'Souffle et grain de la voix', step: 0.01 },
  { key: 'pauses', label: 'Pauses', hint: 'Longueur des pauses entre mots et phrases', step: 0.01 },
  { key: 'melody', label: 'Mélodie', hint: 'Intonation : 0 = monocorde', step: 0.01 },
  { key: 'mood', label: 'Humeur', hint: 'Combien son humeur change sa voix : 0 = jamais, 2 = très marquée', step: 0.05 },
];

type Profiles = typeof import('../../content/voix/phonemes-fr')['VOICE_PROFILES'];
/** The value a knob shows when the author left it to the base voice. */
const baseValue = (key: VoiceKnob, base: VoiceBase, profiles: Profiles | undefined) => {
  const profile = profiles?.[base];
  if (key === 'rate') return profile ? baseRate(profile.rate) : 3;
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
  const aloud = h('input', { type: 'checkbox' });
  aloud.dataset.voiceSpeaker = '';
  const opens = h('input', { type: 'checkbox' });
  opens.dataset.voicePhone = '';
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
  const trialMood = h('select', { title: 'L’humeur dans laquelle dire la phrase d’essai' });
  trialMood.dataset.voiceMood = '';
  trialMood.setAttribute('aria-label', 'Humeur d’essai');
  for (const mood of ziaMoods) trialMood.append(h('option', { value: mood, textContent: ZIA_MOODS[mood].label }));
  const reset = h('button', { type: 'button', textContent: 'Voix de base', title: 'Oublier les réglages : la voix de base de cette IA' });
  reset.dataset.voiceReset = '';
  reset.onclick = () => clear();
  const summary = h('summary');
  const lexicon = mountLexicon(host, () => sample.value, text => void play(text));
  sample.addEventListener('input', () => lexicon.render());
  const element = h('details', { className: 'voice-panel' }, summary,
    h('label', { className: 'voice-row' }, h('span', { textContent: 'Voix' }), base),
    knobs,
    h('label', { className: 'voice-row voice-mute', title: 'Ses messages sortent du haut-parleur le plus proche de R-01 (8 m, même pièce), même avec du réseau, et ne vont pas dans le téléphone. Questions, images et réponses restent au téléphone.' },
      aloud, h('span', { textContent: 'Parle par le haut-parleur proche' })),
    h('label', { className: 'voice-row voice-mute', title: 'Quand elle pose une question, le téléphone s’ouvre tout seul sur sa conversation dès que R-01 est à l’arrêt. Décochée, la question reste une notification.' },
      opens, h('span', { textContent: 'Ouvre le téléphone pour ses questions' })),
    h('label', { className: 'voice-row voice-mute' }, mute, h('span', { textContent: 'Muette (messages seulement écrits)' })),
    sample, h('div', { className: 'voice-actions' }, listen, trialMood, reset), lexicon.element);
  element.dataset.voicePanel = '';
  element.ontoggle = () => {
    if (element.open && !profiles) void import('../../content/voix/phonemes-fr').then(module => { profiles = module.VOICE_PROFILES; render(who); });
  };
  base.onchange = () => set({ base: base.value as VoiceBase }, true);
  aloud.onchange = () => set({ speaker: aloud.checked || undefined });
  opens.onchange = () => set({ quiet: opens.checked ? undefined : true });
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
    const next = Object.fromEntries(Object.entries(newBase ? { mute: own.mute, speaker: own.speaker, quiet: own.quiet, ...change } : { ...own, ...change })
      .filter(([key, value]) => value !== undefined && !(key === 'base' && value === DEFAULT_VOICE_BASE[who]))) as AiVoice;
    write(next, `Voix de ${aiCast[who].name} réglée.`);
  }
  function clear() {
    // Where she speaks, and whether she opens the phone, are no part of her voice: they stay.
    const own = host.room()?.settings?.voices?.[who];
    const kept = { ...(own?.speaker ? { speaker: true } : {}), ...(own?.quiet ? { quiet: own.quiet } : {}) };
    write(Object.keys(kept).length ? kept : undefined, `${aiCast[who].name} reprend sa voix de base.`);
  }

  async function play(text = sample.value) {
    const voice = voiceOf(host.room()?.settings?.voices, who);
    const { renderSpeech, SPEECH_RATE } = await import('../../audio/speech');
    const samples = renderSpeech(text, voice, { mood: trialMood.value as ZiaMood, lexicon: host.room()?.settings?.lexicon });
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
    // VOIX-3: as loud as in the game (base level, « Voix des IA », her volume, overall volume).
    const gain = context.createGain();
    gain.gain.value = speechGain(voice.volume) * MASTER_GAIN * playedVolume();
    source.connect(gain).connect(context.destination);
    source.onended = () => gain.disconnect();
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
    aloud.checked = !!voice.speaker;
    opens.checked = !voice.quiet;
    knobs.classList.toggle('voice-off', !!voice.mute);
    for (const [key, { input, value }] of rows) {
      const shown = voice[key] ?? baseValue(key, voice.base, profiles);
      if (document.activeElement !== input) input.value = String(shown);
      value.textContent = '×' + format(Number(input.value));
      input.dataset.own = String(voice[key] !== undefined);
    }
    if (!sampleOwn) sample.value = VOICE_SAMPLE[who];
    lexicon.render();
  }

  return { element, render };
}

/**
 * « Prononciation du niveau » (VOIX-2, docs/112) : les mots que la phrase d'essai fait deviner (un
 * clic les met dans le lexique), puis le lexique du niveau, mot par mot, chacun avec son essai.
 */
function mountLexicon(host: VoicePanelHost, sampleText: () => string, say: (text: string) => void) {
  const summary = h('summary');
  const guessed = h('div', { className: 'voice-guessed' });
  guessed.dataset.voiceGuessed = '';
  const list = h('div', { className: 'voice-lexicon-list' });
  const word = h('input', { type: 'text', maxLength: 40, placeholder: 'Mot (R-01)' });
  word.dataset.lexiconWord = '';
  const spoken = h('input', { type: 'text', maxLength: 120, placeholder: 'Se dit (èr zéro un)' });
  spoken.dataset.lexiconSay = '';
  const add = h('button', { type: 'button', textContent: '+', title: 'Ajouter ce mot au lexique du niveau' });
  add.dataset.lexiconAdd = '';
  const element = h('details', { className: 'voice-lexicon' }, summary, guessed, list,
    h('div', { className: 'voice-lexicon-row' }, word, spoken, add),
    h('small', { className: 'voice-hint', textContent: 'Écris le mot comme il se dit (« èr zéro un »), ou ses sons entre barres (« /ai r/ »). Vaut pour toutes les IA du niveau.' }));
  element.dataset.voiceLexicon = '';

  const entries = (): readonly SpokenWord[] => host.room()?.settings?.lexicon ?? [];
  function write(next: readonly SpokenWord[], said: string) {
    const room = host.room();
    if (!room) return;
    const { lexicon: _old, ...settings } = room.settings ?? {};
    void _old;
    const clean = next.filter(entry => entry.word.trim() && entry.say.trim()).map(entry => ({ word: entry.word.trim(), say: entry.say.trim() })).slice(0, 200);
    if (host.commit({ ...room, settings: clean.length ? { ...settings, lexicon: clean } : settings } as Room)) host.report(said);
  }
  add.onclick = () => {
    const entry = { word: word.value.trim(), say: spoken.value.trim() };
    if (!entry.word || !entry.say) { host.report('Écris le mot et comment il se dit.'); return; }
    write([...entries().filter(known => known.word.toLocaleLowerCase('fr') !== entry.word.toLocaleLowerCase('fr')), entry], `« ${entry.word} » ajouté à la prononciation du niveau.`);
    word.value = spoken.value = '';
  };

  function render() {
    const known = entries();
    summary.textContent = `Prononciation du niveau${known.length ? ` (${known.length})` : ''}`;
    const unsure = transcribe(sampleText(), known).uncertain.filter(w => w.length > 2).slice(0, 12);
    guessed.replaceChildren(...(unsure.length ? [h('span', { textContent: 'Mots devinés : ' }), ...unsure.map(w => {
      const chip = h('button', { type: 'button', className: 'voice-chip', textContent: w, title: 'Corriger la prononciation de ce mot' });
      chip.onclick = () => { word.value = w; spoken.value ||= w; element.open = true; spoken.focus(); spoken.select(); };
      return chip;
    })] : []));
    if (list.contains(document.activeElement)) return;
    list.replaceChildren(...known.map((entry, at) => {
      const inputs = [h('input', { type: 'text', maxLength: 40, value: entry.word }), h('input', { type: 'text', maxLength: 120, value: entry.say })] as const;
      const change = () => write(known.map((other, i) => i === at ? { word: inputs[0].value, say: inputs[1].value } : other), 'Prononciation modifiée.');
      for (const input of inputs) input.onchange = change;
      const row = h('div', { className: 'voice-lexicon-row' }, ...inputs,
        h('button', { type: 'button', textContent: '▶', title: 'Écouter ce mot', onclick: () => say(entry.word) }),
        h('button', { type: 'button', textContent: '✕', title: 'Retirer ce mot', onclick: () => write(known.filter((_, i) => i !== at), `« ${entry.word} » retiré.`) }));
      row.dataset.lexiconEntry = entry.word;
      return row;
    }));
  }
  return { element, render };
}
