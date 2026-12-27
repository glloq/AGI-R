import { describe, expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { idleDelay, IDLE_DELAY } from '../src/content/level-settings';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import {
  EDGE_DROP, LOW_BATTERY, MOOD_BLEND, MOOD_DURATIONS, moodPose, NEUTRAL_MOOD, reactionForAction, RobotMood, type MoodFacts, type MoodId, type MoodPose,
} from '../src/runtime/robot-mood';
import { World } from '../src/runtime/world';

const ground = (now: number, more: Partial<MoodFacts> = {}): MoodFacts => ({ now, edge: false, airborne: false, height: 0, empty: false, ...more });

/** Runs a mood at `rate` updates per second up to `until` seconds; returns every mood seen. */
function run(mood: RobotMood, until: number, rate = 20, facts: (now: number) => Partial<MoodFacts> = () => ({}), from = 0) {
  const seen = new Set<MoodId>();
  for (let frame = Math.round(from * rate); frame <= Math.round(until * rate); frame++) {
    const now = frame / rate;
    mood.update(ground(now, facts(now)));
    mood.pose(now);
    if (mood.current) seen.add(mood.current);
  }
  return seen;
}

const near = (a: MoodPose, b: MoodPose) => {
  const values = (pose: MoodPose) => [pose.lift, pose.pitch, pose.roll, pose.shift, pose.neck, pose.yaw, pose.headPitch, pose.headRoll,
    ...pose.tracks.flatMap(track => [track.lift, track.pitch])];
  const x = values(a);
  const y = values(b);
  return x.every((value, index) => Math.abs(value - y[index]!) < 1e-9);
};

describe('humeurs de R-01 (docs/36)', () => {
  it('attente : coup d’œil, regard vers le joueur, soupirs, somnolence puis sommeil, en multiples de D', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    expect(run(mood, 9.9).size).toBe(0);
    const seen = run(mood, 50, 20, undefined, 10);
    for (const id of ['glance', 'look-player', 'doze', 'drowsy', 'fall-asleep', 'sleep', 'breathe'] as const) expect(seen).toContain(id);
    expect(seen.has('sigh') || seen.has('tap')).toBe(true);
    expect(seen.has('vertigo')).toBe(false);
  });

  it('endormi : pose tenue sans image ; une entrée réveille en sursaut et rend la pose neutre en moins de 0,6 s', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    run(mood, 47);
    expect(mood.current === 'sleep' || mood.current === 'breathe').toBe(true);
    run(mood, 49, 20, undefined, 47.05);
    if (mood.current === 'sleep') {
      expect(mood.animating(49)).toBe(false);
      expect(mood.signature(49)).toBe(mood.signature(49.05));
    }
    mood.input(49);
    expect(mood.current).toBe('wake');
    run(mood, 49.6, 20, undefined, 49.05);
    expect(mood.current).toBeUndefined();
    expect(near(mood.pose(49.8), NEUTRAL_MOOD)).toBe(true);
    // The input restarted the waiting: nothing before D again.
    expect(run(mood, 58.9, 20, undefined, 49.65).size).toBe(0);
  });

  it('une entrée arrête un coup d’œil en moins de 0,2 s', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    run(mood, 10.5);
    expect(mood.current).toBe('glance');
    mood.input(10.5);
    expect(mood.current).toBeUndefined();
    expect(near(mood.pose(10.5 + MOOD_BLEND), NEUTRAL_MOOD)).toBe(true);
  });

  it('vertige : seulement près d’un bord et après D sans entrée ; puis pose tenue au bord', () => {
    const mood = new RobotMood({ idleDelay: 20, reduced: false });
    expect(run(mood, 19.9, 20, () => ({ edge: true })).size).toBe(0);
    const seen = run(mood, 25, 20, () => ({ edge: true }), 20);
    expect(seen).toContain('vertigo');
    expect(seen).toContain('edge');
    expect(seen.has('glance')).toBe(false);
    // The edge pose: hull leaning back, neck in.
    const edge = moodPose({ id: 'edge', start: 0, side: 1 }, 0);
    expect(edge.pitch).toBeGreaterThan(0);
    expect(edge.neck).toBeLessThan(0);
  });

  it('animations réduites : ni attente, ni vertige, ni surprise ; réussite et échec restent', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: true });
    expect(run(mood, 60, 20, () => ({ edge: true })).size).toBe(0);
    expect(mood.waiting(60)).toBe(false);
    mood.react('surprise', 60, 1);
    expect(mood.current).toBeUndefined();
    mood.react('wrong', 60);
    expect(mood.current).toBe('wrong');
    run(mood, 61.1, 20, undefined, 60.05);
    mood.react('yes', 61.1);
    expect(mood.current).toBe('yes');
    // Turned on during a waiting mood: it stops.
    const later = new RobotMood({ idleDelay: 10, reduced: false });
    run(later, 10.2);
    expect(later.current).toBe('glance');
    later.settings = { ...later.settings, reduced: true };
    later.update(ground(10.25));
    expect(later.current).toBeUndefined();
  });

  it('priorités : la panne coupe tout et reste ; une réaction ne la remplace pas ; recharge = réveil', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    mood.react('victory', 1);
    run(mood, 3.5, 20, () => ({ empty: true }), 1.05);
    expect(mood.current).toBe('off');
    mood.react('yes', 3.5);
    expect(mood.current).toBe('off');
    expect(mood.animating(3.5 + MOOD_BLEND)).toBe(false);
    mood.update(ground(4));
    expect(mood.current).toBe('wake');
  });

  it('chute de plus de 40 cm : tête rentrée en tombant, étourdi à l’atterrissage ; un saut simple ne fait rien', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    // Off a 50 cm crate: 0.32 s of fall.
    const seen = run(mood, 1, 30, now => now < 0.32 ? { airborne: true, height: Math.max(0, 0.5 - 4.9 * now * now) } : { height: 0 });
    expect(seen).toContain('fall');
    expect(seen).toContain('dizzy');
    const hop = new RobotMood({ idleDelay: 10, reduced: false });
    const small = run(hop, 1, 30, now => now < 0.53 ? { airborne: true, height: 0.35 * Math.sin(Math.PI * now / 0.53) } : { height: 0 });
    expect(small.size).toBe(0);
  });

  it('surprise : jamais juste après une entrée ; la tête se tourne vers la source', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    mood.input(5);
    mood.react('surprise', 6, 1);
    expect(mood.current).toBeUndefined();
    mood.react('surprise', 7, 1);
    expect(mood.current).toBe('surprise');
    expect(moodPose({ id: 'surprise', start: 0, side: 1, towards: 1 }, 0.3, 0.2).yaw).toBeGreaterThan(0.5);
    // A success is never cut by a surprise.
    mood.react('yes', 7.1);
    mood.react('surprise', 7.2, -1);
    expect(mood.current).toBe('yes');
  });

  it('le cou ne monte jamais au-dessus de sa hauteur : la tête ne rentre pas dans un plafond bas', () => {
    const ids: MoodId[] = ['yes', 'answer', 'victory', 'no', 'wrong', 'surprise', 'glance', 'look-player', 'sigh', 'tap', 'doze', 'drowsy',
      'fall-asleep', 'sleep', 'breathe', 'wake', 'vertigo', 'edge', 'fall', 'dizzy', 'shutdown', 'off', 'ghost', 'grabbed', 'discouraged',
      'bump', 'strain', 'proud', 'reach', 'boot', 'relief', 'notice', 'curious', 'lift', 'perched', 'fear', 'listen', 'dark'];
    for (const id of ids) {
      for (let step = 0; step <= 40; step++) {
        const pose = moodPose({ id, start: 0, side: step % 2 ? 1 : -1, towards: 1 }, step / 10);
        expect(pose.neck, id).toBeLessThanOrEqual(1e-12);
        expect(Math.abs(pose.lift), id).toBeLessThan(0.03);
      }
    }
  });

  it('mêmes poses à 20 et à 30 Hz aux mêmes instants', () => {
    const facts = (now: number) => (now >= 12 ? { edge: true } : {});
    const a = new RobotMood({ idleDelay: 10, reduced: false }, 0, 7);
    const b = new RobotMood({ idleDelay: 10, reduced: false }, 0, 7);
    for (let tenth = 0; tenth <= 600; tenth++) {
      for (const [mood, rate] of [[a, 20], [b, 30]] as const) {
        const per = rate / 10;
        for (let frame = tenth * per - per + 1; frame <= tenth * per; frame++) {
          if (frame < 0) continue;
          const now = frame / rate;
          if (frame === 30 * rate) mood.react('wrong', now);
          mood.update(ground(now, facts(now)));
          mood.pose(now);
        }
      }
      const now = tenth / 10;
      expect(a.current).toBe(b.current);
      expect(near(a.pose(now), b.pose(now))).toBe(true);
    }
  });

  it('T6 choc : coque basculée en arrière et tête secouée 0,4 s ; jamais sous une réussite, ni en vol, ni réduit', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.update(ground(1, { bumped: 'front' }));
    expect(mood.current).toBe('bump');
    const peak = moodPose({ id: 'bump', start: 0, side: 1 }, 0.12);
    expect(peak.pitch).toBeGreaterThan(0.05);
    // Reversing into it: the hull tips forward.
    expect(moodPose({ id: 'bump', start: 0, side: 1, towards: -1 }, 0.12).pitch).toBeLessThan(-0.05);
    const backing = new RobotMood({ idleDelay: null, reduced: false });
    backing.update(ground(1, { bumped: 'rear' }));
    expect(backing.pose(1.12).pitch).toBeLessThan(-0.03);
    expect(Math.abs(peak.yaw)).toBeGreaterThan(0.05);
    expect(near(moodPose({ id: 'bump', start: 0, side: 1 }, 0.4), NEUTRAL_MOOD)).toBe(true);
    run(mood, 1.45, 20, () => ({}), 1.05);
    expect(mood.current).toBeUndefined();
    // A success under way is not cut by a shock; a surprise is.
    mood.react('victory', 2);
    mood.update(ground(2.1, { bumped: 'front' }));
    expect(mood.current).toBe('victory');
    const startled = new RobotMood({ idleDelay: null, reduced: false });
    startled.react('surprise', 30);
    startled.update(ground(30.1, { bumped: 'front' }));
    expect(startled.current).toBe('bump');
    const flying = new RobotMood({ idleDelay: null, reduced: false });
    flying.update(ground(1, { bumped: 'front', airborne: true, height: 0.2 }));
    expect(flying.current).toBeUndefined();
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    reduced.update(ground(1, { bumped: 'front' }));
    expect(reduced.current).toBeUndefined();
  });

  it('T7 effort : penché en avant et tremblant tant que dure l’effort ; un choc passe devant puis l’effort revient', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    run(mood, 2, 20, now => ({ straining: now >= 1 }));
    expect(mood.current).toBe('strain');
    const a = mood.pose(2);
    const b = mood.pose(2.03);
    expect(a.pitch).toBeLessThan(-0.04);
    expect(a.roll).not.toBeCloseTo(b.roll, 4);
    expect(mood.animating(2)).toBe(true);
    mood.update(ground(2.1, { straining: true, bumped: 'front' }));
    expect(mood.current).toBe('bump');
    run(mood, 3, 20, () => ({ straining: true }), 2.15);
    expect(mood.current).toBe('strain');
    mood.update(ground(3.05));
    expect(mood.current).toBeUndefined();
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    run(reduced, 2, 20, () => ({ straining: true }));
    expect(reduced.current).toBeUndefined();
  });

  it('T5 rebord atteint : tête haute 0,5 s en arrivant plus haut que le sol quitté ; rien pour un saut sur place', () => {
    const jump = (mood: RobotMood, rise: number) => {
      // 0.2 s up, 0.2 s down onto a floor `rise` higher.
      run(mood, 1, 20, now => (now > 0.5 && now < 0.9 ? { airborne: true, height: 0.25 + rise * (now - 0.5) } : { height: now >= 0.9 ? rise : 0 }));
    };
    const ledge = new RobotMood({ idleDelay: null, reduced: false });
    jump(ledge, 0.15);
    expect(ledge.current).toBe('proud');
    expect(ledge.pose(1.15).headPitch).toBeGreaterThan(0.2);
    run(ledge, 1.5, 20, () => ({ height: 0.15 }), 1.05);
    expect(ledge.current).toBeUndefined();
    const flat = new RobotMood({ idleDelay: null, reduced: false });
    jump(flat, 0);
    expect(flat.current).toBeUndefined();
    const step = new RobotMood({ idleDelay: null, reduced: false });
    jump(step, 0.07);
    expect(step.current).toBeUndefined();
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    jump(reduced, 0.15);
    expect(reduced.current).toBeUndefined();
  });

  it('E5 hors de portée, B3 démarrage, S4 soulagement : joués puis finis ; aucun sous « animations réduites »', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    mood.boot(0);
    expect(mood.current).toBe('boot');
    // The neck comes up by notches, the head sweeps.
    expect(moodPose({ id: 'boot', start: 0, side: 1 }, 0).neck).toBeLessThan(-0.03);
    expect(Math.abs(moodPose({ id: 'boot', start: 0, side: 1 }, 0.45).yaw)).toBeGreaterThan(0.3);
    expect(near(moodPose({ id: 'boot', start: 0, side: 1 }, 1), NEUTRAL_MOOD)).toBe(true);
    run(mood, 1.1);
    expect(mood.current).toBeUndefined();
    mood.react('reach', 2);
    expect(mood.current).toBe('reach');
    expect(Math.abs(moodPose({ id: 'reach', start: 0, side: -1 }, 0.3).headRoll)).toBeGreaterThan(0.15);
    run(mood, 2.7, 20, undefined, 2.05);
    expect(mood.current).toBeUndefined();
    // At the edge, the vertigo then the edge pose; the player takes the robot back: relief.
    const edge = new RobotMood({ idleDelay: 10, reduced: false });
    run(edge, 14, 20, () => ({ edge: true }));
    expect(edge.current).toBe('edge');
    edge.input(14);
    expect(edge.current).toBe('relief');
    expect(edge.pose(14.3).lift).toBeLessThan(-0.008);
    run(edge, 14.9, 20, undefined, 14.05);
    expect(edge.current).toBeUndefined();
    const reduced = new RobotMood({ idleDelay: 10, reduced: true });
    reduced.boot(0);
    reduced.react('reach', 0);
    expect(reduced.current).toBeUndefined();
    // Never over a stronger mood.
    const off = new RobotMood({ idleDelay: 10, reduced: false });
    off.update(ground(0, { empty: true }));
    off.boot(0.1);
    expect(off.current).toBe('shutdown');
  });

  it('N1 batterie faible : tête et cou un peu plus bas, sous toutes les humeurs, sans image en plus une fois posés', () => {
    expect(LOW_BATTERY).toBe(0.2);
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.update(ground(0, { low: true }));
    expect(mood.animating(0.1)).toBe(true);
    run(mood, 1, 20, () => ({ low: true }), 0.05);
    const held = mood.pose(1);
    expect(held.neck).toBeLessThan(-0.005);
    expect(held.headPitch).toBeLessThan(-0.05);
    expect(mood.animating(1)).toBe(false);
    expect(mood.signature(1)).toBe(mood.signature(1.5));
    expect(mood.signature(1)).not.toBe(new RobotMood({ idleDelay: null, reduced: false }).signature(1));
    // A reaction plays on top of it.
    mood.react('yes', 1);
    mood.update(ground(1.25, { low: true }));
    expect(mood.pose(1.25).headPitch).toBeLessThan(moodPose({ id: 'yes', start: 0, side: 1 }, 0.25).headPitch + 1e-9);
    // Recharged, or empty: back to the neutral head.
    run(mood, 3, 20, () => ({}), 1.3);
    expect(near(mood.pose(3), NEUTRAL_MOOD)).toBe(true);
    const empty = new RobotMood({ idleDelay: null, reduced: false });
    empty.update(ground(0, { low: true, empty: true }));
    expect(empty.pose(5).headPitch).toBe(moodPose({ id: 'off', start: 0, side: 1 }, 0).headPitch);
  });

  it('B1 regard vers l’objet proche et S3 curiosité : la tête se tourne vers la source puis revient ; rien réduit', () => {
    for (const id of ['notice', 'curious'] as const) {
      const look = moodPose({ id, start: 0, side: 1, towards: 0.8 }, (MOOD_DURATIONS[id] ?? 0) / 2);
      expect(look.yaw, id).toBeGreaterThan(0.7);
      // From a head already turned by the lamp's aim, the turn goes from there.
      expect(moodPose({ id, start: 0, side: 1, towards: 0.8 }, (MOOD_DURATIONS[id] ?? 0) / 2, 0.8).yaw, id).toBeCloseTo(0, 5);
      expect(near(moodPose({ id, start: 0, side: 1, towards: 0.8 }, MOOD_DURATIONS[id] ?? 0), NEUTRAL_MOOD), id).toBe(true);
    }
    expect(Math.abs(moodPose({ id: 'curious', start: 0, side: -1, towards: 0 }, 0.5).headRoll)).toBeGreaterThan(0.2);
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.react('notice', 1, 0.5);
    expect(mood.current).toBe('notice');
    // Anything else goes over a look at an object.
    mood.react('curious', 1.2, 0.5);
    expect(mood.current).toBe('curious');
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    reduced.react('notice', 1, 0.5);
    reduced.react('curious', 1, 0.5);
    expect(reduced.current).toBeUndefined();
  });

  it('T9 ascenseur : tête vers où il va, coque abaissée ; pose tenue sans image ; finie à l’arrêt', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    run(mood, 1, 20, now => ({ riding: now >= 0.5 ? 1 : 0 }));
    expect(mood.current).toBe('lift');
    expect(mood.pose(1).headPitch).toBeGreaterThan(0.15);
    expect(mood.pose(1).lift).toBeLessThan(0);
    expect(mood.animating(1)).toBe(false);
    // Down: the head looks down.
    run(mood, 2, 20, () => ({ riding: -1 }), 1.05);
    expect(mood.current).toBe('lift');
    expect(mood.pose(2).headPitch).toBeLessThan(-0.15);
    // A reaction goes first, then the ride shows again; stopped: back to rest.
    mood.react('yes', 2);
    expect(mood.current).toBe('yes');
    run(mood, 3, 20, () => ({ riding: -1 }), 2.05);
    expect(mood.current).toBe('lift');
    mood.update(ground(3.05));
    expect(mood.current).toBeUndefined();
    const reduced = new RobotMood({ idleDelay: null, reduced: true });
    run(reduced, 1, 20, () => ({ riding: 1 }));
    expect(reduced.current).toBeUndefined();
  });

  it('T2 perché : après D, regards vers le bas au lieu des coups d’œil ; jamais avant D ni au bord ; une entrée l’arrête', () => {
    const mood = new RobotMood({ idleDelay: 10, reduced: false });
    expect(run(mood, 9.9, 20, () => ({ perched: true })).size).toBe(0);
    const seen = run(mood, 14.9, 20, () => ({ perched: true }), 10);
    expect(seen).toContain('perched');
    expect(seen.has('glance')).toBe(false);
    expect(moodPose({ id: 'perched', start: 0, side: 1 }, 0.6).headPitch).toBeLessThan(-0.25);
    const stopped = new RobotMood({ idleDelay: 10, reduced: false });
    run(stopped, 10.5, 20, () => ({ perched: true }));
    expect(stopped.current).toBe('perched');
    stopped.input(10.5);
    expect(stopped.current).toBeUndefined();
    // At an edge, the vertigo goes first.
    const edge = new RobotMood({ idleDelay: 10, reduced: false });
    const atEdge = run(edge, 14, 20, () => ({ perched: true, edge: true }));
    expect(atEdge).toContain('vertigo');
    expect(atEdge.has('perched')).toBe(false);
  });

  it('S2 peur : cou rentré, coque en arrière, puis frisson ; passe devant une surprise, jamais devant une réussite', () => {
    const fear = (seconds: number) => moodPose({ id: 'fear', start: 0, side: 1 }, seconds);
    expect(fear(0.3).neck).toBeLessThan(-0.025);
    expect(fear(0.3).pitch).toBeGreaterThan(0.03);
    expect(Math.max(...[0.5, 0.52, 0.55, 0.57, 0.6].map(at => Math.abs(fear(at).roll)))).toBeGreaterThan(0.01);
    expect(near(fear(1.2), NEUTRAL_MOOD)).toBe(true);
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    mood.react('surprise', 10);
    mood.react('fear', 10.1);
    expect(mood.current).toBe('fear');
    mood.react('victory', 11);
    mood.react('fear', 11.1);
    expect(mood.current).toBe('victory');
  });

  it('B2 écoute : tête vers la console tant qu’elle parle, tournée de nouveau si le robot a tourné ; une réaction passe devant', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false });
    run(mood, 1, 20, () => ({ listening: 0.6 }));
    expect(mood.current).toBe('listen');
    expect(mood.pose(1).yaw).toBeCloseTo(0.6, 1);
    // Across ±π: the same direction, nothing played again.
    const back = new RobotMood({ idleDelay: null, reduced: false });
    back.update(ground(0, { listening: Math.PI - 0.05 }));
    const started = back.pose(0.5);
    back.update(ground(0.5, { listening: -Math.PI + 0.05 }));
    expect(back.current).toBe('listen');
    expect(near(back.pose(0.5), started)).toBe(true);
    mood.update(ground(1.05, { listening: 1.2 }));
    expect(mood.current).toBe('listen');
    expect(mood.pose(2).yaw).toBeCloseTo(1.2, 1);
    mood.react('wrong', 2);
    run(mood, 2.9, 20, () => ({ listening: 1.2 }), 2.05);
    expect(mood.current).toBe('wrong');
    run(mood, 3.2, 20, () => ({ listening: 1.2 }), 2.95);
    expect(mood.current).toBe('listen');
    mood.update(ground(3.25));
    expect(mood.current).toBeUndefined();
  });

  it('réactions aux actions du joueur, comme les sons', () => {
    expect(reactionForAction({ type: 'answer' }, 'accepted')).toBe('answer');
    expect(reactionForAction({ type: 'answer' }, 'incorrect')).toBe('wrong');
    expect(reactionForAction({ type: 'answer' }, 'ghost')).toBe('ghost');
    expect(reactionForAction({ type: 'interact' }, true, 'switch')).toBe('yes');
    expect(reactionForAction({ type: 'interact' }, false, 'switch')).toBe('no');
    expect(reactionForAction({ type: 'interact' }, true, 'push-block')).toBeUndefined();
    expect(reactionForAction({ type: 'grip' }, 'empty')).toBe('no');
    expect(reactionForAction({ type: 'grip' }, 'picked')).toBe('grabbed');
    expect(reactionForAction({ type: 'grip' }, 'placed')).toBe('yes');
    expect(reactionForAction({ type: 'console', op: 'insert' }, true)).toBe('yes');
    expect(reactionForAction({ type: 'console', op: 'power' }, false)).toBe('no');
    expect(reactionForAction({ type: 'set-step' }, false)).toBe('no');
    expect(reactionForAction({ type: 'jump' }, true)).toBeUndefined();
  });
});

describe('vide devant le robot (lecture seule)', () => {
  const crate = { id: 'crate', label: 'Caisse', position: [0, 0.2, 0], size: [0.8, 0.4, 0.8], color: '#a0a0a0', solid: true };

  it('mesure un vide de 40 cm au bord d’une caisse, rien au milieu ni sur le sol', () => {
    const edge = new World({ ...fixture, spawn: [0, 0.4, -0.2], entities: [...fixture.entities, crate] });
    expect(edge.player[1]).toBeCloseTo(0.4);
    expect(edge.dropAhead()).toBeGreaterThan(EDGE_DROP);
    const position = [...edge.player];
    const snapshot = JSON.stringify(edge.snapshot());
    edge.dropAhead();
    expect(edge.player).toEqual(position);
    expect(JSON.stringify(edge.snapshot())).toBe(snapshot);
    const middle = new World({ ...fixture, spawn: [0, 0.4, 0.3], entities: [...fixture.entities, crate] });
    expect(middle.dropAhead()).toBeLessThan(EDGE_DROP);
    expect(new World(fixture).dropAhead()).toBe(0);
  });
});

describe('réglage du niveau : réactions d’inactivité (schéma v17)', () => {
  it('migre une salle v16 sans rien changer d’autre que la version', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(17);
    const old = { ...fixture, schemaVersion: 16 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
  });

  it('délai par défaut 30 s, désactivable, borné de 10 à 120 s', () => {
    const parse = (idleReactions: unknown) => roomSchema.safeParse({ ...fixture, settings: { idleReactions } });
    expect(idleDelay(undefined)).toBe(IDLE_DELAY.default);
    expect(idleDelay(parse({}).data!.settings)).toBe(30);
    expect(idleDelay(parse({ delay: 45 }).data!.settings)).toBe(45);
    expect(idleDelay(parse({ enabled: false, delay: 45 }).data!.settings)).toBeNull();
    expect(parse({ delay: 5 }).success).toBe(false);
    expect(parse({ delay: 121 }).success).toBe(false);
    expect(parse({ delay: 30.5 }).success).toBe(false);
    expect(parse({ delay: 30, extra: 1 }).success).toBe(false);
  });

  it('E4 fausse piste, R4 objet saisi : des mouvements à eux, finis, revenus au neutre ; gardés par « animations réduites »', () => {
    for (const [reaction, length] of [['ghost', 1.2], ['grabbed', 0.4]] as const) {
      for (const reduced of [false, true]) {
        const mood = new RobotMood({ idleDelay: null, reduced }, 0, 3);
        mood.react(reaction, 1);
        expect(mood.current).toBe(reaction);
        const middle = mood.pose(1 + length / 2);
        expect(near(middle, NEUTRAL_MOOD)).toBe(false);
        run(mood, 1 + length + MOOD_BLEND + 0.1, 20, () => ({}), 1);
        expect(mood.current).toBeUndefined();
        expect(near(mood.pose(1 + length + MOOD_BLEND + 0.2), NEUTRAL_MOOD)).toBe(true);
      }
    }
    // The ghost tilts the head both ways; the grab looks down.
    const rolls = Array.from({ length: 13 }, (_, k) => moodPose({ id: 'ghost', start: 0, side: 1 }, k / 10).headRoll);
    expect(Math.max(...rolls)).toBeGreaterThan(0.1);
    expect(Math.min(...rolls)).toBeLessThan(-0.1);
    expect(moodPose({ id: 'grabbed', start: 0, side: 1 }, 0.15).headPitch).toBeLessThan(-0.15);
  });

  it('E3 découragement : le troisième échec en moins de 60 s est suivi d’un long soupir puis d’un regard au joueur ; pas avec un succès entre, ni réduit', () => {
    const mood = new RobotMood({ idleDelay: null, reduced: false }, 0, 5);
    const fail = (reaction: 'no' | 'wrong' | 'ghost', at: number) => { mood.react(reaction, at); run(mood, at + 1.3, 20, () => ({}), at); };
    fail('no', 1);
    fail('wrong', 20);
    expect(mood.current).toBeUndefined();
    mood.react('ghost', 50);
    expect(mood.current).toBe('ghost');
    run(mood, 51.3, 20, () => ({}), 50);
    expect(mood.current).toBe('discouraged');
    // Sigh first (head hung), then the look (turned, raised).
    const start = 51.2;
    expect(mood.pose(start + 0.6).headPitch).toBeLessThan(-0.2);
    const look = mood.pose(start + 1.4);
    expect(Math.abs(look.yaw)).toBeGreaterThan(0.5);
    run(mood, start + 1.8 + MOOD_BLEND + 0.2, 20, () => ({}), 51.3);
    expect(mood.current).toBeUndefined();
    // Counted again from zero: two more failures are not enough.
    fail('no', 60);
    fail('no', 62);
    expect(mood.current).toBeUndefined();

    // Failures spread over more than a minute: not discouraged.
    const slow = new RobotMood({ idleDelay: null, reduced: false }, 0, 5);
    for (const at of [0, 40, 80]) { slow.react('no', at); run(slow, at + 1, 20, () => ({}), at); }
    expect(slow.current).toBeUndefined();
    // A success between: the third failure is not followed by it.
    const mixed = new RobotMood({ idleDelay: null, reduced: false }, 0, 5);
    mixed.react('no', 0); run(mixed, 1, 20, () => ({}), 0);
    mixed.react('no', 5); run(mixed, 6, 20, () => ({}), 5);
    mixed.react('no', 10);
    mixed.react('yes', 10.2);
    run(mixed, 12, 20, () => ({}), 10.2);
    expect(mixed.current).toBeUndefined();
    // « Animations réduites »: the failures show, the discouragement does not.
    const reduced = new RobotMood({ idleDelay: null, reduced: true }, 0, 5);
    for (const at of [0, 5, 10]) { reduced.react('no', at); expect(reduced.current).toBe('no'); run(reduced, at + 1, 20, () => ({}), at); }
    expect(reduced.current).toBeUndefined();
  });
});
