import type { ZPetGesture } from './z-pet';
import { Z_PET_JOINTS, jointShare, jointTitle } from './kit-joints';

/*
 * What the Z-PET can do (lot Z-PET-1, docs/199): the ten voiced reactions of greg's prototype, with
 * its phrases, poses and timing, and a few silent moves. Data only: the game plays them on its rig,
 * its voice reads the same phrases, « Animer » lays them as keys and Meshs tries them.
 */

/** Phonemes of the toy's language: letter, milliseconds, semitones, loudness. */
const PHRASES = {
  hello: 'm:65:0:.6 i:150:2 l:45:1 u:190:-2 b:45:0 a:190:-3',
  curious: 'd:45:0 u:140:-1 w:55:0 i:220:4',
  joy: 'n:55:0 u:130:3 l:40:2 a:140:4 h:45:0 a:150:1 h:40:0 a:130:-2',
  chat: 'k:50:0 a:110:1 m:50:0 i:130:3 d:45:0 o:150:-1 w:45:0 e:180:-3',
  tired: 'm:200:-4 w:70:-3 a:260:-5 l:60:-4 o:260:-6',
  surprise: 'a:130:4 _:45:0 k:45:0 i:190:5',
  no: 'n:70:0 o:220:-3 _:65:0 n:65:1 a:180:-4',
  laugh: 'h:45:0 e:95:3 h:40:0 e:90:4 h:45:0 a:120:1 h:40:0 a:150:-2',
  call: 'y:50:0 e:180:3 _:80:0 m:60:0 o:240:1',
  worry: 'm:90:-1 e:150:0 _:55:0 s:75:0 u:220:-4',
} as const;
type Voiced = keyof typeof PHRASES;
export interface Phoneme { readonly sound: string; readonly ms: number; readonly tone: number; readonly level: number }
const phrases = new Map(Object.entries(PHRASES).map(([id, text]) => [id, text.split(' ').map((part): Phoneme => {
  const [sound, ms, tone, level] = part.split(':');
  return { sound: sound!, ms: Number(ms), tone: Number(tone), level: level ? Number(level) : 1 };
})]));
/** What it says during a gesture; undefined for a silent one. */
export const zPetPhrase = (gesture: ZPetGesture) => phrases.get(gesture);
const spoken = (id: Voiced) => phrases.get(id)!.reduce((sum, { ms }) => sum + ms, 0) / 1000;
/** After its last word it holds its pose, then comes back to rest. */
const HOLD = 0.18, BACK = 0.3;
const voiced = (label: string, id: Voiced) => ({ label, seconds: Math.round((spoken(id) + HOLD + BACK) * 100) / 100 });

export const Z_PET_GESTURES = {
  hello: voiced('Dire bonjour', 'hello'),
  curious: voiced('Être curieux', 'curious'),
  joy: voiced('Montrer sa joie', 'joy'),
  chat: voiced('Bavarder', 'chat'),
  tired: voiced('Être fatigué', 'tired'),
  surprise: voiced('Être surpris', 'surprise'),
  no: voiced('Refuser', 'no'),
  laugh: voiced('Rire', 'laugh'),
  call: voiced('Appeler', 'call'),
  worry: voiced('S’inquiéter', 'worry'),
  ears: { label: 'Remuer les oreilles', seconds: 0.8 },
  look: { label: 'Regarder autour', seconds: 1.6 },
  wink: { label: 'Faire un clin d’œil', seconds: 0.6 },
  dance: { label: 'Danser', seconds: 2.4, loop: true },
  sleep: { label: 'Dormir', seconds: 5, loop: true },
} as const satisfies Record<ZPetGesture, { readonly label: string; readonly seconds: number; readonly loop?: true }>;

/** Time (s), value in the unit of the joint. */
type Key = readonly [t: number, value: number];
type Tracks = Partial<Record<string, readonly Key[]>>;
/** How long the parts take to go to a pose (s): ears, eyes and body, then lids, then the beak. */
const MOVE = 0.16, LID = 0.12, BEAK = 0.05;
const EAR = 27.5, LOOK = 100, ROCK = 9.2, OPEN = 36.7;

/** The poses of the prototype: its right ear, its left ear, its eyes aside and up, its body forward (−1 to 1). */
const POSES: Readonly<Record<Voiced, readonly [number, number, number, number, number]>> = {
  hello: [0.5, -0.5, 0.1, 0, 0.2], curious: [0.65, 0.15, 0.65, 0.3, 0.3], joy: [0.8, -0.8, 0, 0.2, 0.6], chat: [0.3, -0.4, -0.3, 0, 0.2], tired: [-0.65, 0.65, 0, -0.6, -0.5],
  surprise: [0.95, -0.95, 0, 0.7, -0.65], no: [-0.5, 0.5, -0.7, 0, -0.25], laugh: [0.7, -0.7, 0, 0.1, 0.7], call: [0.5, -0.5, 0.5, 0.5, 0.4], worry: [-0.3, 0.65, -0.6, -0.3, -0.3],
};
const VOWELS = 'aeioumnlwry';

function voicedTracks(id: Voiced): Tracks {
  const seconds = spoken(id), end = seconds + HOLD, [right, left, aside, up, rock] = POSES[id];
  const held = (value: number): Key[] => [[0.04, 0], [0.04 + MOVE, value], [end, value], [end + BACK, 0]];
  // Its beak opens on each voiced sound and all but shuts on the others.
  const beak: Key[] = [[0, 0]];
  let t = 0;
  for (const { sound, ms } of phrases.get(id)!) {
    const open = (VOWELS.includes(sound) ? 0.75 : 0.12) * OPEN, length = ms / 1000;
    beak.push([t + Math.min(BEAK, length * 0.6), open], [t + length, open]);
    t += length;
  }
  beak.push([t + 0.09, 0]);
  const middle = seconds * 0.45, shut = id === 'tired' ? 85 : 65;
  const lid: Key[] = id === 'surprise' ? [[0, 0]] : id === 'tired' ? [[middle, 0], [middle + 0.3, shut], [end, shut], [end + BACK, 0]] : [[middle, 0], [middle + LID, shut], [middle + 0.16, shut], [middle + 0.16 + LID, 0]];
  // Laughing or saying no, its body goes the other way half-way through.
  const sway: Key[] = id === 'laugh' || id === 'no' ? [[0.04, 0], [0.04 + MOVE, rock * ROCK], [seconds * 0.55, rock * ROCK], [seconds * 0.55 + 0.24, -rock * ROCK], [end, -rock * ROCK], [end + BACK, 0]] : held(rock * ROCK);
  return {
    'oreille-droite': held(-right * EAR), 'oreille-gauche': held(left * EAR), 'regard-cote': held(aside * LOOK), 'regard-haut': held(up * LOOK),
    bascule: sway, bec: beak, 'paupiere-droite': lid, 'paupiere-gauche': lid,
  };
}

const TRACKS: Readonly<Record<ZPetGesture, Tracks>> = {
  ...Object.fromEntries((Object.keys(PHRASES) as Voiced[]).map(id => [id, voicedTracks(id)])) as Record<Voiced, Tracks>,
  ears: { 'oreille-droite': [[0, 0], [0.16, -22], [0.35, -22], [0.52, 8], [0.7, 0]], 'oreille-gauche': [[0, 0], [0.16, -22], [0.35, -22], [0.52, 8], [0.7, 0]] },
  look: { 'regard-cote': [[0, 0], [0.18, 80], [0.6, 80], [0.85, -80], [1.3, -80], [1.5, 0]], bascule: [[0, 0], [0.2, 2], [1.3, 2], [1.5, 0]] },
  wink: { 'paupiere-gauche': [[0, 0], [0.13, 100], [0.35, 100], [0.48, 0]], 'oreille-gauche': [[0, 0], [0.16, -14], [0.35, -14], [0.5, 0]] },
  dance: {
    bascule: [[0, 0], [0.15, 8], [0.6, -8], [0.75, -8], [1.2, 8], [1.35, 8], [1.8, -8], [1.95, -8], [2.4, 0]],
    'oreille-droite': [[0, 0], [0.3, 24], [0.9, -24], [1.5, 24], [2.1, -24], [2.4, 0]], 'oreille-gauche': [[0, 0], [0.3, -24], [0.9, 24], [1.5, -24], [2.1, 24], [2.4, 0]],
    'regard-cote': [[0, 0], [0.3, 60], [0.9, -60], [1.5, 60], [2.1, -60], [2.4, 0]],
  },
  sleep: {
    'paupiere-droite': [[0, 100]], 'paupiere-gauche': [[0, 100]], 'oreille-droite': [[0, -20], [2.5, -24], [5, -20]], 'oreille-gauche': [[0, -20], [2.5, -24], [5, -20]],
    bascule: [[0, 3], [2.5, 7], [5, 3]],
  },
};

/** The value of a list of keys at `t`: eased from one to the next, as its little motors go. */
function valueAt(keys: readonly Key[], t: number) {
  const next = keys.findIndex(key => key[0] > t);
  if (next === 0) return keys[0]![1];
  if (next < 0) return keys.at(-1)![1];
  const [t0, a] = keys[next - 1]!, [t1, b] = keys[next]!, share = (t - t0) / (t1 - t0);
  return a + (b - a) * share * share * (3 - 2 * share);
}

/** Writes in `out` the value of every joint at `t` seconds of a gesture (a loop goes round). */
export function zPetPose(gesture: ZPetGesture, t: number, out: Map<string, number>) {
  const tracks = TRACKS[gesture], info = Z_PET_GESTURES[gesture];
  const at = 'loop' in info ? t % info.seconds : Math.min(t, info.seconds);
  for (const { id, rest } of Z_PET_JOINTS) out.set(id, tracks[id] ? valueAt(tracks[id], at) : rest);
  return out;
}

/** When its little motors turn during a gesture: their start and how long (s), their load (0 to 1). */
export function zPetMotors(gesture: ZPetGesture): { readonly at: number; readonly seconds: number; readonly load: number }[] {
  if (gesture === 'sleep') return [];
  const runs = Object.entries(TRACKS[gesture]).flatMap(([joint, keys]) => (keys ?? []).slice(1).flatMap((key, k) => {
    const before = keys![k]!;
    return Math.abs(key[1] - before[1]) > 1 ? [{ at: before[0], seconds: key[0] - before[0], load: joint === 'bec' ? 0.35 : joint.startsWith('paupiere') ? 0.5 : 0.65 }] : [];
  }));
  runs.sort((a, b) => a.at - b.at || b.load - a.load);
  // Parts that start together are heard as one motor.
  const heard: typeof runs = [];
  for (const run of runs) if (!heard.some(other => Math.abs(other.at - run.at) < 0.03)) heard.push(run);
  return heard;
}

/** A gesture as keys of its joints, shares of their travel: what « Animer » lays for the author to change. */
export function zPetGestureKeys(gesture: ZPetGesture) {
  const share = (value: number, joint: (typeof Z_PET_JOINTS)[number]) => Math.round(Math.min(1, Math.max(0, jointShare(joint, value))) * 1000) / 1000;
  return Z_PET_JOINTS.map(joint => ({
    part: joint.id, title: jointTitle(joint),
    keys: (TRACKS[gesture][joint.id] ?? [[0, joint.rest] as const]).map(([t, value]) => [Math.round(t * 1000) / 1000, share(value, joint)] as const),
  }));
}
