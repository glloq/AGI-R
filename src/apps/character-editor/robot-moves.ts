import { GESTURE_LIMITS, gestureChannels, gestureDuration, type GestureKey, type RobotGesture } from '../../content/animation/gesture';
import { gestureIdOf, gestureTemplates, gestureUses } from '../../content/animation/gesture-edit';
import type { MoveGroup } from '../../content/built-moves';
import { poseChannel } from '../../runtime/robot-gesture';
import { MOOD_DURATIONS, moodPose } from '../../runtime/robot-mood';
import { freshId, objectTriggers, reactionObjects, roomIds } from '../../content/reaction-words';
import type { Reaction } from '../../content/reactions';
import type { OwnMood } from '../../content/robot-moods';
import type { Room } from '../../content/room';

/*
 * What the body of R-01 does by itself (docs/238 § 4), as « Personnages » lists it: its reactions and its fidgets,
 * each replaced by a gesture of the level when its author changes it (`settings.robotMoods`). Ateliers only.
 */
export interface RobotMove { readonly id: OwnMood; readonly label: string; readonly when: string; readonly group: MoveGroup }
const reaction = (id: OwnMood, label: string, when: string): RobotMove => ({ id, label, when, group: 'reaction' });
const idle = (id: OwnMood, label: string, when: string): RobotMove => ({ id, label, when, group: 'rest' });
export const robotMoves: readonly RobotMove[] = [
  idle('glance', 'Regarde autour de lui', 'Quand le joueur ne touche à rien'),
  idle('look-player', 'Regarde le joueur', 'Quand l’attente dure'),
  idle('sigh', 'Soupire', 'Quand l’attente dure encore'),
  idle('tap', 'Tape de la chenille', 'Quand l’attente dure encore'),
  idle('perched', 'Regarde en bas', 'Quand il attend en hauteur'),
  reaction('yes', 'Oui', 'Quand une action réussit'),
  reaction('answer', 'Bonne réponse', 'Quand un code ou une réponse est juste'),
  reaction('victory', 'Victoire', 'Quand il finit le niveau'),
  reaction('no', 'Non', 'Quand une action est refusée'),
  reaction('wrong', 'Erreur', 'Quand un code ou une réponse est faux'),
  reaction('ghost', 'Fausse piste', 'Quand il tombe sur un code leurre'),
  reaction('discouraged', 'Découragé', 'Après trois échecs en une minute'),
  reaction('surprise', 'Surprise', 'Quand quelque chose bouge près de lui'),
  reaction('curious', 'Curieux', 'Quand une marque apparaît près de lui'),
  reaction('notice', 'Remarque un objet', 'Quand un objet à sa portée est vu pour la première fois'),
  reaction('grabbed', 'Objet saisi', 'Quand sa pince prend un objet'),
  reaction('reach', 'Hors de portée', 'Quand il n’y a rien à saisir'),
  reaction('bump', 'Choc', 'Quand il heurte un obstacle'),
  reaction('dizzy', 'Étourdi', 'Après une chute rude'),
  reaction('proud', 'Fier', 'Quand il arrive sur un rebord'),
  reaction('relief', 'Soulagé', 'Quand il s’éloigne du vide'),
  reaction('fear', 'Peur', 'Quand la lumière s’éteint ou qu’il perd l’équilibre'),
  reaction('dark', 'Cherche dans le noir', 'Quand il roule dans le noir sans lampe'),
  reaction('wake', 'Se réveille', 'Quand le joueur le tire du sommeil'),
  reaction('boot', 'Démarrage', 'Au début du niveau'),
];

/** Keys written for one of its own reactions: few enough to be steps one can change. */
const STEPS = 10;
/** A gesture that does what R-01 does by itself: the pose of the game read all along, then its telling instants. */
export function moodKeys(id: OwnMood): GestureKey[] {
  const seconds = MOOD_DURATIONS[id]!, count = Math.round(seconds * 50);
  const at = (k: number) => (k / count) * seconds;
  const rows = Array.from({ length: count + 1 }, (_, k) => { const pose = moodPose({ id, start: 0, side: 1 }, at(k)); return gestureChannels.map(({ id: channel }) => poseChannel(pose, channel)); });
  const peaks = gestureChannels.map((_, c) => Math.max(...rows.map(row => Math.abs(row[c]!))));
  const used = gestureChannels.flatMap(({ step }, c) => (peaks[c]! > step / 5 ? [c] : []));
  const kept = [0, count];
  while (kept.length < STEPS) {
    let worst = 0, place = 0;
    for (let k = 1, right = 1; k < count; k++) {
      while (kept[right]! < k) right++;
      const from = kept[right - 1]!, to = kept[right]!, share = (k - from) / (to - from);
      if (to === k) continue;
      for (const c of used) { const gap = Math.abs(rows[k]![c]! - rows[from]![c]! - share * (rows[to]![c]! - rows[from]![c]!)) / peaks[c]!; if (gap > worst) { worst = gap; place = k; } }
    }
    if (worst < 0.08) break;
    kept.push(place);
    kept.sort((a, b) => a - b);
  }
  return kept.map(k => {
    const key: GestureKey = { t: Math.round(at(k) * 100) / 100, ...(k ? { ease: 'linear' as const } : {}) };
    for (const c of used) {
      const { id: channel, min, max, step } = gestureChannels[c]!, fine = step / 10;
      const value = Math.round(Math.min(max, Math.max(min, Math.round(rows[k]![c]! / fine) * fine)) * 100) / 100;
      if (value) key[channel] = value;
    }
    return key;
  });
}

type Made = { readonly room: Room; readonly id: string } | string;
const withGestures = (room: Room, gestures: readonly RobotGesture[]): Room => {
  const { gestures: _old, ...rest } = { clips: [], cameras: [], ...room.animations };
  void _old;
  if (gestures.length) return { ...room, animations: { ...rest, gestures: [...gestures] } };
  if (rest.clips.length || rest.cameras.length) return { ...room, animations: rest };
  const { animations: _none, ...bare } = room;
  void _none;
  return bare;
};
function add(room: Room, label: string, keys: readonly GestureKey[]): Made {
  const list = room.animations?.gestures ?? [];
  if (list.length >= GESTURE_LIMITS.gestures) return `Un niveau a au plus ${GESTURE_LIMITS.gestures} gestes : supprimez-en un d’abord.`;
  const id = gestureIdOf(label, new Set(list.map(gesture => gesture.id)));
  return { room: withGestures(room, [...list, { id, label: label.slice(0, 40), keys: keys.map(key => ({ ...key })) }]), id };
}
export const setMood = (room: Room, mood: OwnMood, gesture: string | undefined): Room => {
  const { [mood]: _old, ...others } = room.settings?.robotMoods ?? {};
  void _old;
  const next = gesture === undefined ? others : { ...others, [mood]: gesture };
  const { robotMoods: _moods, ...rest } = room.settings ?? {};
  void _moods;
  const settings = Object.keys(next).length ? { ...rest, robotMoods: next } : rest;
  if (Object.keys(settings).length) return { ...room, settings };
  const { settings: _none, ...bare } = room;
  void _none;
  return bare;
};
/** The author's version of one of its reactions, from the original. */
export function ownMood(room: Room, mood: OwnMood): Made {
  const made = add(room, robotMoves.find(({ id }) => id === mood)!.label, moodKeys(mood));
  return typeof made === 'string' ? made : { ...made, room: setMood(made.room, mood, made.id) };
}
/** One more gesture: a ready-made one, or a pose to start from. */
export function newGesture(room: Room, template?: string): Made {
  const model = gestureTemplates.find(({ id }) => id === template);
  return add(room, model?.label ?? 'Mon geste', model?.keys ?? [{ t: 0 }, { t: 0.5, headPitch: 15 }, { t: 1 }]);
}
/** The reactions a gesture stands for. */
export const moodsOf = (room: Room, gesture: string): OwnMood[] => Object.entries(room.settings?.robotMoods ?? {}).flatMap(([mood, id]) => (id === gesture ? [mood as OwnMood] : []));

/** Takes a gesture away with the reactions it stood for; the names of what still plays it by hand, else. */
export function removeGesture(room: Room, id: string): { readonly room: Room } | { readonly uses: string[] } {
  const uses = gestureUses(room, id);
  if (uses.length) return { uses };
  const freed = moodsOf(room, id).reduce((next, mood) => setMood(next, mood, undefined), room);
  return { room: withGestures(freed, (freed.animations?.gestures ?? []).filter(gesture => gesture.id !== id)) };
}

/** An ordinary reaction that plays a gesture, to finish in « Orchestrer »: at the first handling of what is there. */
export function playGesture(room: Room, id: string): { readonly room: Room; readonly reaction: string } | undefined {
  const from = reactionObjects(room).find(item => item.mechanism && objectTriggers(item, room).length) ?? reactionObjects(room).find(item => objectTriggers(item, room).length);
  const gesture = room.animations?.gestures?.find(item => item.id === id);
  if (!from || !gesture) return undefined;
  const made: Reaction = { id: freshId(`r01-${id}`, roomIds(room)), label: `R-01 : ${gesture.label}`.slice(0, 80), rerun: 'restart', when: [objectTriggers(from, room)[0]!.make()], do: [{ do: 'robot', action: { do: 'gesture', gesture: id } }] };
  return { room: { ...room, reactions: [...(room.reactions ?? []), made] }, reaction: made.id };
}

const bounded = (key: GestureKey, factor: number): GestureKey => {
  const next = { ...key };
  for (const { id, min, max } of gestureChannels) if (next[id]) next[id] = Math.round(Math.min(max, Math.max(min, next[id]! * factor)) * 100) / 100;
  return next;
};
/** Every pose made wider or smaller, within what its joints allow. */
export const widenGesture = (gesture: RobotGesture, factor: number): RobotGesture => ({ ...gesture, keys: gesture.keys.map(key => bounded(key, factor)) });
/** How wide a gesture is, as a share of what the joints allow. */
export const gestureWidth = (gesture: Pick<RobotGesture, 'keys'>) => Math.max(0, ...gesture.keys.flatMap(key => gestureChannels.map(({ id, min, max }) => { const value = key[id] ?? 0; return value > 0 ? value / max : value < 0 ? value / min : 0; })));
export { gestureDuration };
