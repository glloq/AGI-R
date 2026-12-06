import { describe, expect, test } from 'vitest';
import {
  addGesture, duplicateGesture, gestureDuration, gestureSchema, gestureTemplates, gestureUses, insertGestureKey, keyPose, mirrorGesture, mirrorLabel,
  retimeGesture, updateGesture, withPose, gestureChannels, GESTURE_LIMITS, type RobotGesture,
} from '../src/content/animation/gesture';
import { migrateRoom, roomSchema, ROOM_SCHEMA_VERSION } from '../src/content/room';
import { gestureCurves, gesturePose, gestureSounds, poseChannel } from '../src/runtime/robot-gesture';
import { NEUTRAL_MOOD, RobotMood } from '../src/runtime/robot-mood';
import { World } from '../src/runtime/world';
import { animatedRoom, ticks, toggle } from './animation-helpers';

/** Gestures of R-01 made by the author (docs/36 § 12, room schema v44; sounds of keys v45). */
const nod: RobotGesture = { id: 'nod', label: 'Hoche', keys: [{ t: 0 }, { t: 0.5, headPitch: -30, neck: -4 }, { t: 1, ease: 'snap', yaw: 60 }] };
const RAD = Math.PI / 180;

describe('schéma', () => {
  test('clés dans l’ordre du temps, canaux bornés', () => {
    expect(gestureSchema.safeParse(nod).success).toBe(true);
    expect(gestureSchema.safeParse({ ...nod, keys: [{ t: 0.5 }, { t: 0.2 }] }).success).toBe(false);
    expect(gestureSchema.safeParse({ ...nod, keys: [{ t: 0 }, { t: 0 }] }).success).toBe(false);
    // The head never turns more than 90°; the neck never rises (a ceiling).
    expect(gestureSchema.safeParse({ ...nod, keys: [{ t: 0, yaw: 120 }] }).success).toBe(false);
    expect(gestureSchema.safeParse({ ...nod, keys: [{ t: 0, neck: 2 }] }).success).toBe(false);
    for (const template of gestureTemplates) expect(gestureSchema.safeParse({ ...template, keys: template.keys }).success, template.id).toBe(true);
  });

  test('v43 → v44 → v45 à l’identique ; une action « geste » doit nommer un geste de la salle, dans une animation comme dans une réaction', () => {
    expect(ROOM_SCHEMA_VERSION).toBe(45);
    const base = roomSchema.parse(animatedRoom({ entities: [toggle('s')] }));
    expect(roomSchema.parse(migrateRoom({ ...base, schemaVersion: 43 }))).toEqual(base);
    expect(roomSchema.parse(migrateRoom({ ...base, schemaVersion: 44 }))).toEqual(base);
    const clip = (gesture: string) => ({ id: 'c', label: 'C', duration: 2, tracks: [{ id: 'r', type: 'robot', actions: [{ t: 0.2, do: 'gesture', gesture }] }] });
    expect(roomSchema.safeParse(animatedRoom({ animations: { clips: [clip('nod')], gestures: [nod] } })).success).toBe(true);
    const missing = roomSchema.safeParse(animatedRoom({ animations: { clips: [clip('absent')], gestures: [nod] } }));
    expect(missing.success).toBe(false);
    expect(JSON.stringify(missing.error?.issues)).toContain('geste');
    expect(roomSchema.safeParse(animatedRoom({ animations: { clips: [], gestures: [nod, nod] } })).success).toBe(false);
    const reaction = (gesture: string) => ({ ...animatedRoom({ entities: [toggle('s')], animations: { clips: [], gestures: [nod] } }), reactions: [{ id: 'r', label: 'R', when: [{ on: 'turns-on', entity: 's' }], do: [{ do: 'robot', action: { do: 'gesture', gesture } }] }] });
    expect(roomSchema.safeParse(reaction('nod')).success).toBe(true);
    expect(roomSchema.safeParse(reaction('absent')).success).toBe(false);
  });
});

describe('sons des clés (v45)', () => {
  const beep: RobotGesture = { id: 'beep', label: 'Bip', keys: [{ t: 0, sound: 'click' }, { t: 0.4 }, { t: 0.5, sound: 'lamp', headPitch: 10 }, { t: 1, sound: 'success' }] };

  test('un son connu par clé, rien d’autre', () => {
    expect(gestureSchema.safeParse(beep).success).toBe(true);
    expect(gestureSchema.safeParse({ ...beep, keys: [{ t: 0, sound: 'boum' }] }).success).toBe(false);
    expect(roomSchema.safeParse(animatedRoom({ animations: { clips: [], gestures: [beep] } })).success).toBe(true);
  });

  test('entendus quand le geste passe leurs clés : une fois chacun, dans l’ordre, même si une image en saute plusieurs', () => {
    // A key at 0 s sounds as the gesture starts (heard from below 0).
    expect(gestureSounds(beep, -1, 0)).toEqual(['click']);
    expect(gestureSounds(beep, 0, 0.45)).toEqual([]);
    expect(gestureSounds(beep, 0.45, 0.5)).toEqual(['lamp']);
    // One long frame: both later keys, in order; frame by frame: the same sounds, once each.
    expect(gestureSounds(beep, 0, 1)).toEqual(['lamp', 'success']);
    const heard: string[] = [];
    for (let at = -1, t = 0; t <= 1.0001; t += 0.05) { heard.push(...gestureSounds(beep, at, Math.min(t, 1))); at = Math.min(t, 1); }
    expect(heard).toEqual(['click', 'lamp', 'success']);
    // The sounds change neither the pose nor the length.
    expect(gesturePose(beep, 0.5).headPitch).toBeCloseTo(10 * RAD, 12);
    expect(gestureDuration(beep)).toBe(1);
  });

  test('l’humeur dit quel geste joue et depuis quand ; coupé par la batterie vide, il n’y en a plus', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false }, 0);
    const play = { id: 'beep', seconds: 1, pose: (at: number) => gesturePose(beep, at), sounds: (from: number, to: number) => gestureSounds(beep, from, to) };
    mood.perform(play, 3);
    expect(mood.gesture?.start).toBe(3);
    expect(mood.gesture?.play.sounds?.(-1, 0)).toEqual(['click']);
    mood.update({ now: 3.2, edge: false, airborne: false, height: 0, empty: true });
    expect(mood.gesture).toBeUndefined();
  });
});

describe('pose', () => {
  test('aux clés : la pose exacte, en mètres et radians ; entre deux : doux par défaut ; « sec » : au dernier moment', () => {
    expect(gesturePose(nod, 0)).toEqual(NEUTRAL_MOOD);
    const half = gesturePose(nod, 0.5);
    expect(half.headPitch).toBeCloseTo(-30 * RAD, 12);
    expect(half.neck).toBeCloseTo(-0.04, 12);
    // Smooth: halfway in time is halfway in value (symmetric smoothstep), a quarter is less than a quarter.
    expect(gesturePose(nod, 0.25).headPitch).toBeCloseTo(-15 * RAD, 12);
    expect(Math.abs(gesturePose(nod, 0.125).headPitch)).toBeLessThan(30 * RAD * 0.25);
    // Snap: the previous pose is kept until the key's instant.
    expect(gesturePose(nod, 0.99).yaw).toBe(0);
    expect(gesturePose(nod, 0.99).headPitch).toBeCloseTo(-30 * RAD, 12);
    expect(gesturePose(nod, 1).yaw).toBeCloseTo(60 * RAD, 12);
    // Held after the last key.
    expect(gesturePose(nod, 5).yaw).toBeCloseTo(60 * RAD, 12);
    expect(gestureDuration(nod)).toBe(1);
  });

  test('chenilles et coque : gauche et droite à leur place', () => {
    const pose = gesturePose({ keys: [{ t: 0, leftLift: 2, rightPitch: 10, roll: -5, shift: 1 }] }, 0);
    expect(pose.tracks[0].lift).toBeCloseTo(0.02, 12);
    expect(pose.tracks[1].pitch).toBeCloseTo(10 * RAD, 12);
    expect(pose.roll).toBeCloseTo(-5 * RAD, 12);
    expect(pose.shift).toBeCloseTo(0.01, 12);
  });
});

describe('humeurs de R-01', () => {
  const play = { id: 'nod', seconds: gestureDuration(nod), pose: (at: number) => gesturePose(nod, at) };

  test('un geste se joue, puis le robot revient au repos', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false }, 0);
    mood.perform(play, 10);
    expect(mood.current).toBe('gesture');
    // After the blend in: the gesture's own pose.
    expect(mood.pose(10.5).headPitch).toBeCloseTo(-30 * RAD, 9);
    mood.update({ now: 11.1, edge: false, airborne: false, height: 0, empty: false });
    expect(mood.current).toBeUndefined();
    expect(mood.pose(12).yaw).toBe(0);
  });

  test('« animations réduites » le gardent (c’est un contenu) ; une batterie vide passe avant', () => {
    const reduced = new RobotMood({ idleDelay: null, reduced: true }, 0);
    reduced.perform(play, 1);
    reduced.update({ now: 1.2, edge: false, airborne: false, height: 0, empty: false });
    expect(reduced.current).toBe('gesture');
    const empty = new RobotMood({ idleDelay: null, reduced: false }, 0);
    empty.update({ now: 1, edge: false, airborne: false, height: 0, empty: true });
    empty.perform(play, 1.1);
    expect(empty.current).not.toBe('gesture');
  });
});

describe('moteur d’animation', () => {
  test('l’action « geste » est un signal de présentation : elle ne retient pas l’animation', () => {
    const world = new World(roomSchema.parse(animatedRoom({
      animations: {
        gestures: [nod],
        clips: [{ id: 'c', label: 'C', duration: 1, autoplay: true, tracks: [{ id: 'r', type: 'robot', actions: [{ t: 0.1, do: 'gesture', gesture: 'nod' }, { t: 0.2, do: 'react', mood: 'yes' }] }] }],
      },
    })));
    const cues: string[] = [];
    for (let i = 0; i < 40; i++) {
      ticks(world, 1);
      cues.push(...world.animation!.cues.map(cue => (cue.type === 'gesture' ? `gesture:${cue.gesture}` : cue.type)));
    }
    expect(cues).toEqual(['gesture:nod', 'react']);
  });
  test('placée au tout début (« Début » de l’aperçu), puis relancée, l’animation rejoue ses actions à 0 s ; ailleurs, ce qui est à l’endroit même compte comme fait', () => {
    const world = new World(roomSchema.parse(animatedRoom({
      animations: {
        gestures: [nod],
        clips: [{ id: 'c', label: 'C', duration: 1, autoplay: true, tracks: [{ id: 'r', type: 'robot', actions: [{ t: 0, do: 'gesture', gesture: 'nod' }, { t: 0.5, do: 'react', mood: 'yes' }] }] }],
      },
    })));
    const engine = world.animation!;
    const run = (count: number) => {
      const cues: string[] = [];
      for (let i = 0; i < count; i++) {
        ticks(world, 1);
        cues.push(...engine.cues.map(cue => cue.type));
      }
      return cues;
    };
    expect(run(40)).toEqual(['gesture', 'react']);
    engine.seek('c', 0);
    engine.pause('c', false);
    expect(run(40)).toEqual(['gesture', 'react']);
    engine.seek('c', 0.5);
    engine.pause('c', false);
    expect(run(40)).toEqual([]);
  });
});

describe('commandes', () => {
  test('créer, régler (ordre gardé, refus hors bornes), insérer une clé, limites', () => {
    const made = addGesture(undefined, gestureTemplates[0]);
    if (typeof made === 'string') throw new Error(made);
    expect(made.id).toBe('salut');
    const again = addGesture(made.gestures, gestureTemplates[0]);
    if (typeof again === 'string') throw new Error(again);
    expect(again.id).toBe('salut-2');
    // Moving a key past the next one keeps the list in time order.
    const moved = updateGesture(again.gestures, 'salut', gesture => ({ ...gesture, keys: gesture.keys.map((key, i) => (i === 1 ? { ...key, t: 1.1 } : key)) }));
    if (typeof moved === 'string') throw new Error(moved);
    expect(moved[0]!.keys.map(key => key.t)).toEqual([0, 0.6, 0.9, 1.1, 1.2]);
    expect(typeof updateGesture(again.gestures, 'salut', gesture => ({ ...gesture, keys: [{ t: 0, headRoll: 90 }] }))).toBe('string');
    const inserted = insertGestureKey(nod, 0);
    if (typeof inserted === 'string') throw new Error(inserted);
    expect(inserted.gesture.keys.map(key => key.t)).toEqual([0, 0.25, 0.5, 1]);
    const full = Array.from({ length: GESTURE_LIMITS.gestures }, (_, i) => ({ ...nod, id: `g${i}` }));
    expect(addGesture(full, undefined)).toMatch(/au plus/);
  });

  test('où un geste est utilisé : animations et réactions', () => {
    const room = {
      animations: { clips: [{ label: 'Intro', tracks: [{ type: 'robot', actions: [{ do: 'gesture', gesture: 'nod' }] }] }] },
      reactions: [{ id: 'r', label: 'Bravo', do: [{ do: 'repeat', steps: [{ do: 'robot', action: { do: 'gesture', gesture: 'nod' } }] }] }],
    };
    expect(gestureUses(room, 'nod')).toEqual(['animation « Intro »', 'réaction « Bravo »']);
    expect(gestureUses(room, 'other')).toEqual([]);
  });
});

describe('outils d’animation des gestes', () => {
  const lean: RobotGesture = {
    id: 'montre', label: 'Montre à gauche',
    keys: [{ t: 0 }, { t: 0.4, yaw: 60, headRoll: 10, roll: 3, shift: 1, leftLift: 2, leftPitch: 8, sound: 'click' }, { t: 1.2, ease: 'snap', rightPitch: -4 }],
  };

  test('miroir : la gauche devient la droite, la pose est le reflet exact, deux miroirs rendent l’original', () => {
    const mirrored = mirrorGesture(lean);
    expect(gestureSchema.safeParse(mirrored).success).toBe(true);
    expect(mirrored.keys[1]).toEqual({ t: 0.4, yaw: -60, headRoll: -10, roll: -3, shift: -1, rightLift: 2, rightPitch: 8, sound: 'click' });
    expect(mirrored.keys[2]).toEqual({ t: 1.2, ease: 'snap', leftPitch: -4 });
    expect(mirrorGesture(mirrored)).toEqual(lean);
    // Pose by pose: what turns changes sign, the tracks swap, the rest is the same.
    for (const t of [0.2, 0.4, 0.9, 1.2]) {
      const a = gesturePose(lean, t);
      const b = gesturePose(mirrored, t);
      expect(b.yaw).toBeCloseTo(-a.yaw, 9);
      expect(b.headRoll).toBeCloseTo(-a.headRoll, 9);
      expect(b.roll).toBeCloseTo(-a.roll, 9);
      expect(b.shift).toBeCloseTo(-a.shift, 9);
      expect(b.tracks[0]).toEqual(a.tracks[1]);
      expect(b.tracks[1]).toEqual(a.tracks[0]);
      expect([b.pitch, b.lift, b.neck, b.headPitch]).toEqual([a.pitch, a.lift, a.neck, a.headPitch]);
    }
    expect(mirrorLabel('Montre à gauche')).toBe('Montre à droite');
    expect(mirrorLabel('Droite puis gauche')).toBe('Gauche puis droite');
    expect(mirrorLabel('Salut')).toBe('Salut');
  });

  test('durée : les instants à l’échelle, au centième ; refusé si deux clés se rejoignent ou hors bornes', () => {
    const slow = retimeGesture(lean, 2.4) as RobotGesture;
    expect(slow.keys.map(key => key.t)).toEqual([0, 0.8, 2.4]);
    expect(slow.keys[1]!.sound).toBe('click');
    // The pose at a scaled instant is the pose at the original one.
    expect(gesturePose(slow, 1.6)).toEqual(gesturePose(lean, 0.8));
    expect(retimeGesture(lean, 0.01)).toMatch(/rejoindraient/);
    expect(retimeGesture(lean, 11)).toMatch(/10 s/);
    expect(retimeGesture({ ...lean, keys: [{ t: 0, yaw: 10 }] }, 1)).toMatch(/une seule clé/);
  });

  test('dupliquer : une copie juste après, nouvel identifiant, mêmes clés ; 16 au plus', () => {
    const list = [nod, lean];
    const made = duplicateGesture(list, 'nod');
    if (typeof made === 'string') throw new Error(made);
    expect(made.gestures.map(gesture => gesture.id)).toEqual(['nod', made.id, 'montre']);
    expect(made.gestures[1]).toEqual({ id: 'hoche-copie', label: 'Hoche (copie)', keys: nod.keys });
    expect(made.gestures[1]!.keys).not.toBe(nod.keys);
    const full = Array.from({ length: GESTURE_LIMITS.gestures }, (_, k) => ({ ...nod, id: `g${k}` }));
    expect(duplicateGesture(full, 'g0')).toMatch(/16/);
    expect(duplicateGesture(list, 'absent')).toMatch(/existe plus/);
  });

  test('copier et coller une pose : les canaux seulement ; instant, arrivée et son restent ceux de la clé', () => {
    const pose = keyPose(lean.keys[1]!);
    expect(pose).toEqual({ yaw: 60, headRoll: 10, roll: 3, shift: 1, leftLift: 2, leftPitch: 8 });
    const pasted = withPose(lean.keys[2]!, pose);
    expect(pasted).toEqual({ t: 1.2, ease: 'snap', ...pose });
    // An empty pose is rest.
    expect(withPose(lean.keys[1]!, {})).toEqual({ t: 0.4, sound: 'click' });
  });

  test('courbes : les canaux utilisés seulement, la pose du jeu à chaque point, une marche droite pour une clé sèche', () => {
    // Each channel back to the author's units, exactly, at its bounds.
    for (const channel of gestureChannels) {
      for (const value of [channel.min, channel.max]) expect(poseChannel(gesturePose({ keys: [{ t: 0, [channel.id]: value }] }, 0), channel.id), channel.id).toBe(value);
    }
    const curves = gestureCurves(nod, 2, 20);
    expect(curves.map(curve => curve.id)).toEqual(['yaw', 'headPitch', 'neck']);
    for (const curve of curves) {
      // Every key is a point, at its value; every point is the robot's pose at that instant.
      for (const at of nod.keys) expect(curve.points.find(([t]) => t === at.t)![1]).toBe(at[curve.id] ?? 0);
      for (const [t, value] of curve.points) expect(value).toBeCloseTo(poseChannel(gesturePose(nod, t), curve.id), 9);
      // In time order, from 0 to the span (held after the last key).
      expect(curve.points.map(([t]) => t)).toEqual([...curve.points.map(([t]) => t)].sort((a, b) => a - b));
      expect(curve.points[curve.points.length - 1]![0]).toBe(2);
    }
    // The « sèche » key at 1 s: 0 just before, 60 at the key — the step is upright.
    const yaw = curves[0]!.points;
    const step = yaw.findIndex(([t]) => t === 1);
    expect(yaw[step - 1]![0]).toBeCloseTo(0.9999, 6);
    expect(yaw[step - 1]![1]).toBe(0);
    expect(yaw[step]![1]).toBe(60);
    // A gesture at rest has no curve; a span of 0 neither.
    expect(gestureCurves({ keys: [{ t: 0 }, { t: 1 }] }, 2)).toEqual([]);
    expect(gestureCurves(nod, 0)).toEqual([]);
  });
});
