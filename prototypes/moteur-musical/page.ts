import { MusicEngine } from './engine';
import { INSTRUMENTS, drumOf } from './instruments';
import { busiest, readMidi, scoreOf, writeMidi, type MidiFile } from './midi';
import { readNotes, type Note, type Score } from './score';
import { TodayPlayer } from './today';
import { PARTS, TEMPO } from './tune';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Three sets of instruments for the demo tune, in the order of its tracks, with their levels. */
const SETS: Record<string, readonly (readonly [string, number])[]> = {
  atelier: [['cloche', 1], ['nappe', 0.8], ['basse', 0.85], ['batterie', 0.75]],
  console: [['console', 0.95], ['orgue', 0.45], ['triangle', 1], ['batterie', 0.6]],
  salon: [['piano', 0.95], ['cordes', 0.75], ['basse', 0.8], ['batterie', 0.5]],
};

interface LaneState { part: number; instrument: string; gain: number; on: boolean }
interface State { mode: 'nouveau' | 'actuel'; set: string; voices: number; echo: boolean; volume: number; lanes: LaneState[] }
let state: State = { mode: 'nouveau', set: 'atelier', voices: 16, echo: true, volume: 80, lanes: [] };

const demo = writeMidi(TEMPO, PARTS);
let bytes = demo;
let file: MidiFile = readMidi(demo);
let title = 'La ronde de nuit';
let score: Score = scoreOf(file);
let rolls: Note[][] = [];

let context: AudioContext | undefined;
let master: GainNode | undefined;
let engine: MusicEngine | undefined;
let today: TodayPlayer | undefined;
let playing = false;
let build = { total: 0, longest: 0 };

function say(text: string) { $('status').textContent = text; }

function resetLanes() {
  const kept = busiest(file);
  const base = scoreOf(file, kept);
  state.lanes = base.tracks.map((track, index) => {
    const [instrument, gain] = bytes === demo ? SETS[state.set]![index]! : [track.instrument, 0.8];
    return { part: kept[index]!, instrument, gain, on: true };
  });
}

function rebuildScore() {
  const base = scoreOf(file, state.lanes.map(lane => lane.part));
  score = { ...base, tracks: base.tracks.map((track, index) => {
    const lane = state.lanes[index]!;
    return { ...track, instrument: lane.instrument, gain: lane.on ? lane.gain : 0 };
  }) };
  rolls = score.tracks.map(track => readNotes(track.notes));
}

function audio() {
  if (!context) {
    context = new AudioContext();
    master = context.createGain();
    // The game's own limiter, with its settings.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -6;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.15;
    master.connect(limiter).connect(context.destination);
    master.gain.value = state.volume / 100;
    engine = new MusicEngine(context, master, state.voices);
  }
  void context.resume();
  return context;
}

/** Makes the missing samples, a breath between two, and counts the time they took. */
async function prepare(target: MusicEngine) {
  const before = target.sampleCount;
  let mark = performance.now();
  const spent = { total: 0, longest: 0 };
  await target.prepare(score, async () => {
    const time = performance.now() - mark;
    spent.total += time;
    spent.longest = Math.max(spent.longest, time);
    await new Promise(resolve => setTimeout(resolve));
    mark = performance.now();
  });
  if (target.sampleCount > before) build = spent;
}

let turn = 0;
async function play(fromBeat = 0) {
  const mine = ++turn;
  const ctx = audio();
  if (state.mode === 'actuel') {
    engine!.stop();
    today ??= new TodayPlayer(ctx, master!, bytes);
    today.start();
  } else {
    today?.stop();
    await prepare(engine!);
    if (mine !== turn) return;
    engine!.maxVoices = state.voices;
    engine!.stolen = engine!.peakVoices = 0;
    engine!.start(score, fromBeat);
    engine!.setEcho(state.echo);
  }
  playing = true;
  showPlay();
}

function stop() {
  turn++;
  engine?.stop();
  today?.stop();
  playing = false;
  showPlay();
}

/** After a change of instrument or part: the new sound from where the tune is. */
function replay() {
  rebuildScore();
  if (playing) void play(state.mode === 'nouveau' ? engine!.beat : 0);
  else { drawn = -1; numbers(); }
}

function showPlay() {
  $('play').textContent = playing ? 'Arrêter' : 'Écouter';
  $('play').setAttribute('aria-pressed', String(playing));
}

function option(value: string, text: string, selected: boolean) {
  const item = document.createElement('option');
  item.value = value;
  item.textContent = text;
  item.selected = selected;
  return item;
}

function laneControls() {
  const box = $('lanes');
  box.replaceChildren(...state.lanes.map((lane, index) => {
    const part = file.parts[lane.part]!;
    const row = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = part.name || `Piste ${index + 1}`;
    const on = document.createElement('button');
    on.type = 'button';
    on.className = 'toggle';
    on.id = `on-${index}`;
    const showOn = () => { on.textContent = lane.on ? 'Jouée' : 'Coupée'; on.setAttribute('aria-pressed', String(lane.on)); };
    showOn();
    on.onclick = () => {
      lane.on = !lane.on;
      showOn();
      rebuildScore();
      engine?.setGain(index, lane.on ? lane.gain : 0);
      drawn = -1;
    };
    row.append(legend, on);
    if (file.parts.length > state.lanes.length) {
      const select = document.createElement('select');
      select.id = `part-${index}`;
      select.setAttribute('aria-label', 'Piste du fichier');
      select.append(...file.parts.map((entry, k) => option(String(k), `${entry.name || `Piste ${k + 1}`} (${entry.notes.length} notes)`, k === lane.part)));
      select.onchange = () => {
        lane.part = Number(select.value);
        lane.instrument = scoreOf(file, [lane.part]).tracks[0]!.instrument;
        laneControls();
        replay();
      };
      row.append(select);
    }
    if (part.channel === 9) {
      const fixed = document.createElement('p');
      fixed.className = 'fixed';
      fixed.textContent = 'Batterie';
      row.append(fixed);
    } else {
      const select = document.createElement('select');
      select.id = `sound-${index}`;
      select.setAttribute('aria-label', `Instrument : ${legend.textContent}`);
      select.append(...Object.entries(INSTRUMENTS).map(([id, instrument]) => option(id, instrument.label, id === lane.instrument)));
      select.onchange = () => { lane.instrument = select.value; state.set = ''; chosen(); replay(); };
      row.append(select);
    }
    const level = document.createElement('input');
    level.type = 'range';
    level.min = '0';
    level.max = '1.5';
    level.step = '0.05';
    level.value = String(lane.gain);
    level.id = `level-${index}`;
    level.setAttribute('aria-label', `Volume : ${legend.textContent}`);
    level.oninput = () => {
      lane.gain = Number(level.value);
      rebuildScore();
      if (lane.on) engine?.setGain(index, lane.gain);
    };
    row.append(level);
    return row;
  }));
}

/** The pressed button of each group. */
function chosen() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-group]')) {
    const value = state[button.dataset.group as 'mode' | 'set' | 'voices' | 'echo'];
    button.setAttribute('aria-pressed', String(String(value) === button.dataset.value));
  }
  $('sets').hidden = bytes !== demo;
  $('piece').textContent = title;
  $('lanes').classList.toggle('off', state.mode === 'actuel');
  $('about').textContent = bytes === demo ? 'Un fichier MIDI à 4 pistes, rejoué par des instruments fabriqués avec ZzFX.' : `${file.parts.length} piste${file.parts.length > 1 ? 's' : ''} dans le fichier, ${state.lanes.length} jouée${state.lanes.length > 1 ? 's' : ''}.`;
  $('today-note').hidden = state.mode !== 'actuel';
  $('demo').hidden = bytes === demo;
}

const kilo = (value: number) => value < 1024 * 1000 ? `${Math.round(value / 1024)} ko` : `${(value / 1048576).toFixed(1).replace('.', ',')} Mo`;

function numbers() {
  const active = state.mode === 'nouveau' ? engine : undefined;
  $('n-voices').textContent = active && playing ? `${active.sounding}` : '–';
  $('n-peak').textContent = active && playing ? `${active.peakVoices} au plus sur ${state.voices}, ${active.stolen} note${active.stolen > 1 ? 's' : ''} écourtée${active.stolen > 1 ? 's' : ''}` : 'pendant la lecture';
  $('n-memory').textContent = engine?.sampleCount ? kilo(engine.bytes) : '–';
  $('n-samples').textContent = engine?.sampleCount ? `${engine.sampleCount} notes et coups fabriqués` : 'à la première écoute';
  $('n-build').textContent = build.total ? `${Math.round(build.total)} ms` : '–';
  $('n-longest').textContent = build.total ? `par petits bouts, ${Math.round(build.longest)} ms au plus` : 'à la première écoute';
  const size = new TextEncoder().encode(JSON.stringify(score)).length;
  $('n-score').textContent = `${(size / 1024).toFixed(1).replace('.', ',')} ko`;
  const seconds = score.beats * 60 / score.tempo;
  $('n-length').textContent = `${rolls.reduce((sum, roll) => sum + roll.length, 0)} notes, ${Math.floor(seconds / 60)} min ${String(Math.round(seconds % 60)).padStart(2, '0')}`;
}

/** The score as a punched card: the holes go past the reading line. */
const canvas = $<HTMLCanvasElement>('card');
const pen = canvas.getContext('2d')!;
const SPAN = 12;
const LEAD = 2;
let drawn = -1;
function draw() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(2, devicePixelRatio || 1);
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    drawn = -1;
  }
  const old = state.mode === 'actuel';
  let beat = 0;
  if (playing) beat = old ? Math.max(0, context!.currentTime - today!.origin) % today!.seconds * today!.tempo / 60 : engine!.beat;
  if (beat === drawn) return;
  drawn = beat;
  // The canvas's own text and border colours, so that both themes reach it.
  const style = getComputedStyle(canvas);
  const hole = style.color;
  const lit = style.borderTopColor;
  const crease = style.getPropertyValue('--crease');
  pen.setTransform(ratio, 0, 0, ratio, 0, 0);
  pen.clearRect(0, 0, width, height);
  const span = width < 600 ? SPAN / 2 : SPAN;
  const x = (at: number) => (at - beat + LEAD * span / SPAN) / span * width;
  const loop = old ? today ? today.seconds * today.tempo / 60 : 32 : score.beats;
  // Folds of the card, one a bar, and its feed holes.
  pen.fillStyle = crease;
  for (let bar = Math.floor((beat - LEAD) / 4) * 4; bar < beat + span; bar += 4) pen.fillRect(x(bar), 0, 2, height);
  pen.fillStyle = hole;
  for (let k = Math.floor((beat - LEAD) * 2) / 2; k < beat + span; k += 0.5) {
    pen.beginPath();
    pen.arc(x(k), 11, 3.5, 0, 7);
    pen.arc(x(k), height - 11, 3.5, 0, 7);
    pen.fill();
  }
  const lanes: { notes: readonly Note[]; name: string; drum: boolean; on: boolean }[] = old
    ? [{ notes: (today?.notes ?? []).map(note => ({ at: note.at * today!.tempo / 60, pitch: 69 + 12 * Math.log2(note.hz / 440), velocity: 1, length: note.seconds * today!.tempo / 60 * 0.9 })), name: 'La seule mélodie gardée', drum: false, on: true }]
    : rolls.map((notes, index) => ({ notes, name: file.parts[state.lanes[index]!.part]!.name || `Piste ${index + 1}`, drum: score.tracks[index]!.instrument === 'batterie', on: state.lanes[index]!.on }));
  const top = 24;
  const tall = (height - top * 2) / lanes.length;
  const DRUM_ROW: Record<string, number> = { caisse: 0, tom: 1, claire: 2, metal: 3, charley: 4, ouvert: 5, cymbale: 6 };
  lanes.forEach((lane, index) => {
    const y0 = top + index * tall;
    if (index) { pen.fillStyle = crease; pen.fillRect(0, y0, width, 1); }
    const rows = lane.notes.map(note => lane.drum ? DRUM_ROW[drumOf(note.pitch)]! : note.pitch);
    const low = Math.min(...rows);
    const range = Math.max(lane.drum ? 6 : 12, Math.max(...rows) - low);
    const usable = tall - 34;
    lane.notes.forEach((note, k) => {
      for (const at of [note.at - loop, note.at, note.at + loop]) {
        const from = x(at);
        const to = x(at + (lane.drum ? 0.14 : note.length));
        if (to < 0 || from > width || (at < 0 && beat < LEAD && !playing)) continue;
        const sounding = playing && at <= beat && at + Math.max(0.25, note.length) > beat;
        pen.globalAlpha = lane.on ? 1 : 0.2;
        pen.fillStyle = sounding && lane.on ? lit : hole;
        pen.beginPath();
        pen.roundRect(from, y0 + 25 + (1 - (rows[k]! - low) / range) * usable, Math.max(6, to - from - 2), 6, 3);
        pen.fill();
      }
    });
    pen.globalAlpha = 1;
    pen.fillStyle = hole;
    pen.font = '600 14px "Barlow Condensed", sans-serif';
    pen.fillText(lane.name, 14, y0 + 17);
  });
  pen.fillStyle = lit;
  pen.fillRect(x(beat) - 1.5, 0, 3, height);
}

async function measure() {
  const button = $<HTMLButtonElement>('measure');
  button.disabled = true;
  if (playing) stop();
  say('Mesure en cours, sans son…');
  try {
    const seconds = Math.min(30, score.beats * 60 / score.tempo);
    const offline = new OfflineAudioContext(2, Math.ceil(seconds * 48000), 48000);
    const out = offline.createGain();
    out.connect(offline.destination);
    const target = new MusicEngine(offline, out, state.voices);
    build = { total: 0, longest: 0 };
    await prepare(target);
    target.renderInto(offline, score, seconds);
    const mark = performance.now();
    await offline.startRendering();
    const given = target.handing;
    const mixed = performance.now() - mark - given;
    const part = (value: number) => (value / seconds / 10).toFixed(2).replace('.', ',');
    (window as unknown as { measured: unknown }).measured = { ...build, given, mixed, seconds, bytes: target.bytes, samples: target.sampleCount, peak: target.peakVoices, stolen: target.stolen };
    say(`Sur cet ordinateur : ${Math.round(build.total)} ms pour fabriquer les instruments, puis ${part(mixed)} % d’un cœur pour mixer et ${part(given)} % pour lancer les notes (mesuré sur ${Math.round(seconds)} s de musique, ${target.peakVoices} voix au plus).`);
  } catch (error) {
    say(`La mesure a échoué : ${(error as Error).message}`);
  }
  button.disabled = false;
}

function open(next: Uint8Array, name: string) {
  const read = readMidi(next);
  const wasPlaying = playing;
  stop();
  bytes = next;
  file = read;
  title = name;
  today = undefined;
  engine?.clear();
  build = { total: 0, longest: 0 };
  if (next === demo && !state.set) state.set = 'atelier';
  resetLanes();
  rebuildScore();
  laneControls();
  chosen();
  drawn = -1;
  if (wasPlaying) void play();
}

$('play').onclick = () => {
  if (playing) stop();
  else play().catch((error: Error) => say(`Le son n’a pas démarré : ${error.message}`));
};
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-group]')) {
  button.onclick = () => {
    const value = button.dataset.value!;
    const beat = playing && state.mode === 'nouveau' ? engine!.beat : 0;
    switch (button.dataset.group) {
      case 'mode': state.mode = value as State['mode']; break;
      case 'set': state.set = value; resetLanes(); rebuildScore(); laneControls(); break;
      case 'voices': state.voices = Number(value); break;
      case 'echo': state.echo = value === 'true'; engine?.setEcho(state.echo); chosen(); return;
    }
    chosen();
    drawn = -1;
    if (state.mode === 'actuel' && !today && context) today = new TodayPlayer(context, master!, bytes);
    if (playing) void play(beat);
  };
}
$('volume').oninput = () => {
  state.volume = Number($<HTMLInputElement>('volume').value);
  if (context) master!.gain.setTargetAtTime(state.volume / 100, context.currentTime, 0.03);
};
$('measure').onclick = () => void measure();
$('demo').onclick = () => { open(demo, 'La ronde de nuit'); say(''); };
$('file').onchange = async () => {
  const input = $<HTMLInputElement>('file');
  const picked = input.files?.[0];
  input.value = '';
  if (!picked) return;
  try {
    open(new Uint8Array(await picked.arrayBuffer()), picked.name.replace(/\.midi?$/i, ''));
    say(file.parts.length > 4 ? `${file.parts.length} pistes trouvées, 4 gardées : choisis lesquelles sous la carte.` : '');
    if (!playing) await play();
  } catch (error) {
    say((error as Error).message);
  }
};

function begin(saved: Partial<State>) {
  state = { ...state, ...saved };
  if (state.lanes.length !== 4) resetLanes();
  rebuildScore();
  $<HTMLInputElement>('volume').value = String(state.volume);
  laneControls();
  chosen();
  showPlay();
  // The card moves at the game's pace, 20 images a second.
  setInterval(() => { if (!document.hidden) draw(); }, 50);
  setInterval(numbers, 400);
  numbers();
}
interface Hot { ready?: (start: (saved: Partial<State>) => void) => void; data?: Partial<State>; snapshot(save: () => Partial<State>): void }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
// An opened file does not survive a reload: only the demo's settings come back.
hot?.snapshot(() => bytes === demo ? state : { volume: state.volume });
if (hot?.ready) hot.ready(saved => begin(saved ?? {}));
else begin(hot?.data ?? {});
