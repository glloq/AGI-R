import { describe, expect, test } from 'vitest';
import { animationCues } from '../src/content/animation/cues';
import { GESTURE_LIMITS, gestureChannels, gestureSchema, type GestureKey, type RobotGesture } from '../src/content/animation/gesture';
import { addGesture, duplicateGesture, gestureTemplates, insertGestureKey, keyPose, mirrorGesture, retimeGesture, setKeyChannel, updateGesture, withPose } from '../src/content/animation/gesture-edit';
import { roomSchema } from '../src/content/room-migrations';
import { gestureCurves, gestureDuration, gesturePose, gestureSounds, poseChannel } from '../src/runtime/robot-gesture';
import { animatedRoom } from './animation-helpers';

/**
 * Gestures of R-01 under random commands (docs/36 § 12): what the atelier does to them, in any
 * order, with values an author can type. After each command: every gesture valid, the list within
 * its limits, the pose and the curves finite and within each channel's bounds at any instant, a
 * mirror twice the same poses; a refusal changes nothing. At the end, the room keeps them.
 */
type Gestures = RobotGesture[];

function run(seed: number, steps: number) {
  let state = seed;
  const next = () => ((state = (state * 1103515245 + 12345) % 2147483648) / 2147483648);
  const pick = <T>(items: readonly T[]) => items[Math.floor(next() * items.length)]!;
  const amount = (min: number, max: number) => min + next() * (max - min);
  let gestures: Gestures = [];
  let chosen: string | undefined;
  const log: string[] = [];
  let copied: ReturnType<typeof keyPose> | undefined;

  const current = () => gestures.find(gesture => gesture.id === chosen) ?? gestures[0];
  const apply = (name: string, result: Gestures | string) => {
    log.push(`${name}${typeof result === 'string' ? ` refusé : ${result}` : ''}`);
    if (typeof result !== 'string') gestures = result;
  };
  // Values an author can type or drag: within bounds, on the slider steps or free, sometimes out of bounds (refused).
  const channelValue = (channel: typeof gestureChannels[number]) => {
    const roll = next();
    if (roll < 0.1) return channel.max + channel.step;
    if (roll < 0.5) return Math.round(amount(channel.min, channel.max) / channel.step) * channel.step;
    return Math.round(amount(channel.min, channel.max) * 100) / 100;
  };

  const commands: { name: string; run: () => void }[] = [
    { name: 'add', run: () => {
      const made = addGesture(gestures, next() < 0.8 ? pick(gestureTemplates) : undefined);
      if (typeof made === 'string') return apply('add', made);
      apply('add', made.gestures);
      chosen = made.id;
    } },
    { name: 'duplicate', run: () => {
      const gesture = current();
      if (!gesture) return;
      const made = duplicateGesture(gestures, gesture.id);
      if (typeof made === 'string') return apply('duplicate', made);
      apply('duplicate', made.gestures);
      expect(made.gestures.find(item => item.id === made.id)!.keys).toEqual(gesture.keys);
      chosen = made.id;
    } },
    { name: 'mirror', run: () => { const gesture = current(); if (gesture) apply('mirror', updateGesture(gestures, gesture.id, mirrorGesture)); } },
    { name: 'retime', run: () => {
      const gesture = current();
      if (!gesture) return;
      const timed = retimeGesture(gesture, next() < 0.1 ? amount(-1, 0.05) : Math.round(amount(0.05, 11) * 100) / 100);
      apply('retime', typeof timed === 'string' ? timed : updateGesture(gestures, gesture.id, () => timed));
    } },
    { name: 'channel', run: () => {
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const channel = pick(gestureChannels);
      const value = channelValue(channel);
      apply('channel', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, [channel.id]: value === 0 ? undefined : value } : k)) })));
    } },
    // A key's point dragged on a curve (docs/36 § 12.7): anywhere, the value is taken to the channel.
    { name: 'curve', run: () => {
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const channel = pick(gestureChannels);
      const value = amount(channel.min - channel.step * 4, channel.max + channel.step * 4);
      const fine = next() < 0.5;
      const result = updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? setKeyChannel(k, channel.id, value, fine) : k)) }));
      // Never refused: the value is always brought to a valid one.
      expect(result, `${channel.id} ${value}`).not.toBeTypeOf('string');
      apply('curve', result);
    } },
    { name: 'insert', run: () => {
      const gesture = current();
      if (!gesture) return;
      const made = insertGestureKey(gesture, Math.floor(next() * gesture.keys.length));
      apply('insert', typeof made === 'string' ? made : updateGesture(gestures, gesture.id, () => made.gesture));
    } },
    { name: 'removeKey', run: () => {
      const gesture = current();
      if (!gesture || gesture.keys.length <= 1) return;
      const index = Math.floor(next() * gesture.keys.length);
      apply('removeKey', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.filter((_, i) => i !== index) })));
    } },
    { name: 'moveKey', run: () => {
      // As the strip does: between its neighbours, by 0.05 s or to the hundredth.
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const low = index === 0 ? 0 : gesture.keys[index - 1]!.t + 0.01;
      const high = index === gesture.keys.length - 1 ? GESTURE_LIMITS.duration : gesture.keys[index + 1]!.t - 0.01;
      const raw = amount(low - 0.5, high + 0.5);
      const t = Math.round(Math.min(high, Math.max(low, next() < 0.5 ? Math.round(raw / 0.05) * 0.05 : raw)) * 100) / 100;
      apply('moveKey', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, t } : k)) })));
    } },
    { name: 'typeTime', run: () => {
      // The « Instant » field: any number typed (the list is sorted again, two keys at once refused).
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const t = Math.round(amount(-0.5, 11) * 100) / 100;
      apply('typeTime', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, t } : k)) })));
    } },
    { name: 'ease', run: () => {
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const ease = pick([undefined, 'linear', 'snap'] as const);
      apply('ease', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, ease } : k)) })));
    } },
    { name: 'sound', run: () => {
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const sound = next() < 0.3 ? undefined : pick(animationCues);
      // As the atelier does: no sound, no volume.
      apply('sound', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, sound, ...(sound ? {} : { volume: undefined }) } as GestureKey : k)) })));
    } },
    // Volume of a key's sound (v53): 0 to 120 by tens, some refused (out of bounds, or a key without sound).
    { name: 'volume', run: () => {
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      const volume = next() < 0.2 ? undefined : Math.floor(next() * 13) * 10;
      apply('volume', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, volume } as GestureKey : k)) })));
    } },
    { name: 'copyPaste', run: () => {
      const gesture = current();
      if (!gesture) return;
      const index = Math.floor(next() * gesture.keys.length);
      if (!copied || next() < 0.4) { copied = keyPose(gesture.keys[index]!); return; }
      const pose = copied;
      apply('paste', updateGesture(gestures, gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? withPose(k, next() < 0.2 ? {} : pose) : k)) })));
    } },
    { name: 'rename', run: () => {
      const gesture = current();
      if (!gesture) return;
      const label = pick(['Salut à gauche', '', 'x'.repeat(41), 'Regarde à droite', 'Ça va ?']);
      apply('rename', updateGesture(gestures, gesture.id, item => ({ ...item, label })));
    } },
    { name: 'remove', run: () => {
      const gesture = current();
      if (gesture && next() < 0.3) { gestures = gestures.filter(item => item !== gesture); chosen = gestures[0]?.id; log.push('remove'); }
    } },
    { name: 'choose', run: () => { chosen = gestures.length ? pick(gestures).id : undefined; } },
  ];

  /** Gestures already checked (immutable: identity is enough). */
  const checked = new WeakSet<RobotGesture>();
  const fail = (where: string, what: string) => expect.fail(`${where} : ${what}`);
  const within = (value: number, channel: typeof gestureChannels[number]) => Number.isFinite(value) && value >= channel.min - 1e-6 && value <= channel.max + 1e-6;
  const check = (where: string) => {
    if (gestures.length > GESTURE_LIMITS.gestures) fail(where, `${gestures.length} gestes`);
    if (new Set(gestures.map(gesture => gesture.id)).size !== gestures.length) fail(where, 'identifiants en double');
    for (const gesture of gestures) {
      if (checked.has(gesture)) continue;
      if (!gestureSchema.safeParse(gesture).success) fail(where, `invalide ${JSON.stringify(gesture)}`);
      const length = gestureDuration(gesture);
      // Any instant, before, inside and after the gesture: finite, within each channel's bounds.
      for (const t of [-1, 0, length / 3, length / 2, length, length + 1, ...gesture.keys.map(key => (key.t + length) / 2)]) {
        const pose = gesturePose(gesture, t);
        for (const channel of gestureChannels) if (!within(poseChannel(pose, channel.id), channel)) fail(where, `${channel.id} à ${t} s : ${poseChannel(pose, channel.id)}`);
      }
      // At each key, the key's own pose.
      for (const key of gesture.keys) {
        const pose = gesturePose(gesture, key.t);
        for (const channel of gestureChannels) if (Math.abs(poseChannel(pose, channel.id) - (key[channel.id] ?? 0)) > 1e-6) fail(where, `${channel.id} à la clé ${key.t} s`);
      }
      // Mirrored twice: the same poses.
      const twice = mirrorGesture(mirrorGesture(gesture));
      for (const t of [0, length / 2, length]) {
        for (const channel of gestureChannels) if (Math.abs(poseChannel(gesturePose(twice, t), channel.id) - poseChannel(gesturePose(gesture, t), channel.id)) > 1e-9) fail(where, `miroir deux fois : ${channel.id}`);
      }
      // Curves: finite, in order, within bounds.
      for (const curve of gestureCurves(gesture, Math.max(1, length * 1.25), 24)) {
        const channel = gestureChannels.find(item => item.id === curve.id)!;
        let last = -Infinity;
        for (const [t, value] of curve.points) {
          if (t < last || !within(value, channel)) fail(where, `courbe ${curve.id} à ${t} s`);
          last = t;
        }
      }
      // Sounds: each key's once across the whole gesture.
      const heard = gestureSounds(gesture, -1, length);
      if (heard.length !== gesture.keys.filter(key => key.sound).length) fail(where, 'sons');
      if (heard.some(item => !(item.volume >= 0.1 && item.volume <= 1))) fail(where, 'volume des sons');
      if (gesture.keys.some(key => key.volume !== undefined && key.sound === undefined)) fail(where, 'volume sans son');
      checked.add(gesture);
    }
  };

  for (let step = 0; step < steps; step++) {
    const command = pick(commands);
    const before = gestures;
    command.run();
    const last = log[log.length - 1] ?? '';
    if (last.includes('refusé') && gestures !== before) fail(command.name, 'un refus a changé les gestes');
    check(`graine ${seed}, pas ${step} (${command.name}) ; derniers : ${log.slice(-4).join(' · ')}`);
  }
  // The room keeps them (schema of the room, migration-free round trip).
  const room = animatedRoom({ animations: { clips: [], gestures } });
  const parsed = roomSchema.safeParse(room);
  expect(parsed.success, JSON.stringify(parsed.success ? '' : parsed.error.issues[0])).toBe(true);
  expect(JSON.parse(JSON.stringify(parsed.data!.animations?.gestures ?? []))).toEqual(JSON.parse(JSON.stringify(gestures)));
  return log;
}

describe('gestes de R-01 sous des commandes au hasard', () => {
  for (const seed of [1, 2, 3, 5, 8, 13, 21, 34]) {
    test(`graine ${seed} : 300 commandes`, () => {
      const log = run(seed, 300);
      // Some commands were refused (out of bounds, too short…), most were not.
      expect(log.some(line => line.includes('refusé'))).toBe(true);
      expect(log.filter(line => !line.includes('refusé')).length).toBeGreaterThan(log.length / 2);
    });
  }
});
