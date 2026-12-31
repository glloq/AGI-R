import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { gestureSchema, LEG_CHANNELS } from '../src/content/animation/gesture';
import * as standing from '../src/runtime/standing-moods';
import { moodGesture, ownMoods, standingOnly } from '../src/content/robot-moods';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { visuals } from '../src/rendering/visuals';
import { bodyOnly, MOOD_DURATIONS, moodPose, NEUTRAL_MOOD, RobotMood, type MoodFacts, type MoodId, type MoodPose } from '../src/runtime/robot-mood';

/** docs/245: R-01 has as many animations on its two legs as in the tall tank, with its whole body. */
const { FIDGETS, standingMoods, standingPose, standingSeconds } = standing;
const ids = Object.keys(standingMoods) as MoodId[];
const at = (id: MoodId, t: number, free: standing.StandingArms = 'out', side = 1, towards?: number) => standingPose(moodPose({ id, start: 0, side }, t), id, t, side, towards, free);
const length = (id: MoodId) => standingSeconds(id) ?? MOOD_DURATIONS[id] ?? 1;
const times = (id: MoodId, n = 40) => Array.from({ length: n + 1 }, (_, k) => (length(id) * k) / n);
/** The biggest move between two poses of the body: degrees of an arm, per cent of the knees, centimetres of a foot. */
const gap = (a: MoodPose, b: MoodPose) => {
  const limbs = (p: MoodPose) => [...(['leftRaise', 'leftOpen', 'leftElbow', 'rightRaise', 'rightOpen', 'rightElbow'] as const).map(id => (p.arms?.[id] ?? 0) * 57.3), ...LEG_CHANNELS.map(id => (p.legs?.[id] ?? 0) * 100)];
  const x = limbs(a), y = limbs(b);
  return Math.max(...x.map((v, i) => Math.abs(v - y[i]!)));
};
afterEach(() => { vi.restoreAllMocks(); });

describe('les humeurs de R-01 debout', () => {
  it('chaque animation du tank en a une debout, où le corps bouge, dans les limites des articulations', () => {
    for (const id of [...ownMoods, ...standingOnly, ...Object.keys(MOOD_DURATIONS), 'edge', 'fall', 'sleep', 'off', 'lift'] as MoodId[]) expect(ids, id).toContain(id);
    for (const id of ids) {
      expect(gestureSchema.safeParse({ id: 'g', label: 'g', keys: standingMoods[id]!.keys }).success, id).toBe(true);
      const most = Math.max(...times(id).map(t => Math.max(gap(at(id, t), NEUTRAL_MOOD), Math.abs(at(id, t).standing!.pitch) * 57.3, Math.abs(at(id, t).standing!.roll) * 57.3)));
      expect(most, id).toBeGreaterThan(3);
    }
  });

  it('aucune ne saute d’une image à l’autre, et celles qui s’enchaînent se tiennent', () => {
    for (const id of ids) {
      const step = 0.02;
      for (let t = 0; t + step <= length(id); t += step) expect(gap(at(id, t), at(id, t + step)), `${id} ${t}`).toBeLessThan(45);
    }
    for (const [from, to] of [['doze', 'drowsy'], ['drowsy', 'fall-asleep'], ['fall-asleep', 'sleep'], ['sleep', 'breathe'], ['breathe', 'sleep'], ['vertigo', 'edge'], ['shutdown', 'off']] as const) {
      expect(gap(at(from, length(from)), at(to, 0)), `${from} ${to}`).toBeLessThan(0.01);
    }
  });

  it('des bras rangés ne sortent que pour ce qui le demande ; pris, ils gardent leur tâche ; l’autre main une fois sur deux', () => {
    expect(at('victory', 1, 'in').arms).toBeDefined();
    expect(at('yes', 0.2, 'in').arms).toBeUndefined();
    expect(at('yes', 0.2, 'out').arms).toBeDefined();
    for (const id of ids) for (const t of times(id, 6)) expect(at(id, t, 'none').arms, id).toBeUndefined();
    const right = at('answer', 0.55), left = at('answer', 0.55, 'out', -1);
    expect(left.arms!.leftRaise).toBeCloseTo(right.arms!.rightRaise, 9);
    expect(left.arms!.rightRaise).toBeCloseTo(0, 9);
    // Hit from behind, it goes the other way.
    expect(at('bump', 0.1, 'out', 1, -1).standing!.pitch).toBeCloseTo(-at('bump', 0.1).standing!.pitch, 9);
  });
});

describe('en jeu', () => {
  const facts = (now: number, more: Partial<MoodFacts> = {}): MoodFacts => ({ now, edge: false, airborne: false, height: 0, empty: false, ...more });
  const passed = (free: standing.StandingArms | undefined, legs = true) => {
    const mood = new RobotMood({ idleDelay: 60, reduced: false }), seen: MoodId[] = [];
    if (legs) mood.legs = standing;
    // Woken up just before it falls asleep, again and again: only its fidgets are left.
    for (let turn = 0; turn < 4; turn++) {
      let last: MoodId | undefined;
      for (let t = 0; t < 179; t += 0.1) {
        mood.update(facts(turn * 180 + t, free ? { standing: free } : {}));
        if (mood.current && mood.current !== last) seen.push(mood.current);
        last = mood.current;
      }
      mood.input(turn * 180 + 179.5);
    }
    return seen;
  };

  it('debout, sept façons de passer le temps, jamais deux fois la même de suite ; en tank ou sans mains libres, moins', () => {
    const mine = passed('out').filter(id => [...FIDGETS.any, ...FIDGETS.arms].some(item => item === id));
    expect(new Set(mine)).toEqual(new Set([...FIDGETS.any, ...FIDGETS.arms]));
    mine.forEach((id, k) => { if (k) expect(id).not.toBe(mine[k - 1]); });
    expect(passed('none')).not.toEqual(expect.arrayContaining(['stretch']));
    for (const seen of [passed(undefined), passed('out', false)]) for (const id of standingOnly) expect(seen).not.toContain(id);
  });

  it('une réaction prend sa durée debout, et changer de forme au milieu ne fait pas de saut', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.legs = standing;
    mood.update(facts(0, { standing: 'out' }));
    mood.react('victory', 0);
    mood.update(facts(2.2, { standing: 'out' }));
    expect(mood.current).toBe('victory');
    mood.update(facts(2.61, { standing: 'out' }));
    expect(mood.current).toBeUndefined();
    mood.react('victory', 5);
    mood.update(facts(6, { standing: 'out' }));
    const before = mood.pose(6).legs!.knees;
    mood.update(facts(6.001));
    expect(mood.pose(6.001).legs?.knees ?? 0).toBeCloseTo(before, 0);
    expect(gap(bodyOnly(mood.pose(6.6)), NEUTRAL_MOOD)).toBeLessThan(0.01);
  });

  it('la version de l’auteur pour l’humanoïde passe avant celle de toutes les formes ; le tank garde la sienne', () => {
    const settings = { robotMoods: { yes: 'commun', no: 'refus' }, robotMoodsStanding: { yes: 'debout', stretch: 'yoga' } } as const;
    expect([moodGesture(settings, 'yes', true), moodGesture(settings, 'yes', false), moodGesture(settings, 'no', true), moodGesture(settings, 'stretch', false), moodGesture(undefined, 'yes', true)])
      .toEqual(['debout', 'commun', 'refus', undefined, undefined]);
  });

  it('un niveau où R-01 ne se met jamais debout ne charge rien de plus', () => {
    expect(visuals.usedBy({ settings: { robotModes: { allowed: ['compact', 'tall'] } } })).not.toContain('standing');
    expect(visuals.usedBy({ settings: { robotModes: { allowed: ['tall', 'humanoid'] } } })).toContain('standing');
  });
});

it('le corps dessiné penche vraiment debout, et revient droit', async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  let clock = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  const chassis = robot.group.getObjectByName('CHASSIS')!;
  const lean = (mood: MoodPose) => {
    for (let k = 0; k < 3; k++) {
      clock += 33;
      robot.setPose({ left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } });
      robot.update([0, 0, 0], 0, 0);
      robot.crouch(0);
      robot.mode('humanoid');
      robot.express(mood);
      robot.pointHead(0.52, 0, 0, 0);
      if (!k) robot.snap();
    }
    robot.walkLegs();
    robot.group.updateMatrixWorld(true);
    // The ankles take the lean with the hull: read as seen, how much its side points up.
    return chassis.matrixWorld.elements[1];
  };
  const rest = lean(NEUTRAL_MOOD);
  expect(Math.abs(lean({ ...NEUTRAL_MOOD, standing: { pitch: 0, roll: 0.1 } }) - rest)).toBeGreaterThan(0.05);
  // The tank's own lean stays the tank's.
  expect(lean({ ...NEUTRAL_MOOD, roll: 0.1 })).toBeCloseTo(rest, 3);
  robot.dispose();
});
