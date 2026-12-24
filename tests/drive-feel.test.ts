import { describe, expect, it } from 'vitest';
import { DriveFeel, withFeel } from '../src/runtime/drive-feel';
import { NEUTRAL_MOOD } from '../src/runtime/robot-mood';
import type { RobotMotion } from '../src/runtime/world';

const motion = (patch: Partial<RobotMotion> = {}): RobotMotion => ({
  wheel: 0, forward: 0, lateral: 0, turn: 0, sliding: false, lost: false, boost: false, teeter: 0, tipping: false, lean: [0, 0], spin: 0, grip: 1, friction: 1, rough: 0.2, damping: 0.6, ...patch,
});
const facts = (now: number, patch: Partial<{ airborne: boolean; heading: number; lean: number }> = {}) => ({ now, airborne: false, heading: 0, lean: 1, ...patch });
/** Plays `frames` frames at 20 images a second from `from`, returns the last pose. */
function play(feel: DriveFeel, from: number, frames: number, at: (frame: number) => RobotMotion, patch?: Parameters<typeof facts>[1]) {
  let pose = feel.update(at(0), facts(from, patch));
  for (let frame = 1; frame < frames; frame++) pose = feel.update(at(frame), facts(from + frame * 0.05, patch));
  return pose;
}

describe('réactions visuelles de la coque (ADR 0132)', () => {
  it('au repos : aucune pose, aucun ressort avancé, aucune image demandée', () => {
    const feel = new DriveFeel();
    for (let frame = 0; frame < 5; frame++) expect(feel.update(motion(), facts(frame * 0.05))).toBeUndefined();
    expect(feel.active).toBe(false);
    expect(withFeel(NEUTRAL_MOOD, undefined)).toBe(NEUTRAL_MOOD);
  });

  it('se cabre au démarrage, pique du nez au freinage, et la tête compense', () => {
    const feel = new DriveFeel();
    // 0 → 1.3 m/s in half a second: the hull leans back (front up).
    const start = play(feel, 0, 6, frame => motion({ wheel: 1.3, forward: Math.min(1.3, frame * 0.26) }))!;
    expect(start.pitch).toBeGreaterThan(0.005);
    expect(start.headPitch).toBeLessThan(0);
    expect(Math.abs(start.headPitch)).toBeLessThan(Math.abs(start.pitch));
    // Then a hard stop: it dips.
    const stop = play(feel, 0.3, 5, frame => motion({ wheel: 0, forward: Math.max(0, 1.3 - (frame + 1) * 0.33) }))!;
    expect(stop.pitch).toBeLessThan(start.pitch);
    const lowest = play(feel, 0.55, 3, () => motion())!;
    expect(lowest.pitch).toBeLessThan(0);
    // Left alone it settles and stops asking for frames.
    let pose: ReturnType<DriveFeel['update']> = lowest;
    for (let frame = 0; frame < 200 && pose; frame++) pose = feel.update(motion(), facts(0.7 + frame * 0.05));
    expect(pose).toBeUndefined();
    expect(feel.active).toBe(false);
  });

  it('s’incline dans un virage et dans un dérapage, plus en humanoïde qu’en tank compact', () => {
    const lean = (amplitude: number, patch: Partial<RobotMotion>) => {
      const feel = new DriveFeel();
      return play(feel, 0, 12, () => motion({ wheel: 1.3, forward: 1.3, ...patch }), { lean: amplitude })!.roll;
    };
    const left = lean(1, { turn: 2 });
    const right = lean(1, { turn: -2 });
    expect(left).not.toBe(0);
    expect(Math.sign(left)).toBe(-Math.sign(right));
    expect(Math.abs(lean(1.5, { turn: 2 }))).toBeGreaterThan(Math.abs(lean(0.6, { turn: 2 })));
    // A skid to the right leans the hull the other way than a bend that would carry it there.
    expect(lean(1, { lateral: 0.5, sliding: true })).not.toBe(0);
    // A bend to the left and the skid to the right it causes throw the hull the same way: outwards.
    expect(lean(1, { turn: 1.5 })).toBeLessThan(0);
    expect(lean(1, { lateral: 0.5, sliding: true })).toBeLessThan(0);
    expect(lean(1, { turn: 1.5, lateral: 1, sliding: true, lost: true })).toBeLessThan(lean(1, { turn: 1.5, lateral: 1, sliding: true }));
  });

  it('penche vers le vide quand il vacille au bord', () => {
    const feel = new DriveFeel();
    // Heading north (−z), the void ahead: lean [0, −1] is forward.
    const pose = play(feel, 0, 10, () => motion({ teeter: 0.8, lean: [0, -1] }))!;
    expect(pose.pitch).toBeLessThan(-0.02);
    const side = play(new DriveFeel(), 0, 10, () => motion({ teeter: 0.8, lean: [1, 0] }))!;
    expect(Math.abs(side.roll)).toBeGreaterThan(0.02);
  });

  it('s’écrase à la réception d’une chute, moins sur un sol amorti, et vibre sur le gravier', () => {
    const landing = (damping: number) => {
      const feel = new DriveFeel();
      play(feel, 0, 8, () => motion({ damping }), { airborne: true });
      let lowest = 0;
      for (let frame = 0; frame < 12; frame++) lowest = Math.min(lowest, feel.update(motion({ damping }), facts(0.4 + frame * 0.05))?.lift ?? 0);
      return lowest;
    };
    expect(landing(0.3)).toBeLessThan(-0.002);
    expect(landing(0.3)).toBeLessThan(landing(0.9));
    const gravel = new DriveFeel();
    const smooth = new DriveFeel();
    let shaken = 0;
    let still = 0;
    for (let frame = 0; frame < 30; frame++) {
      shaken = Math.max(shaken, Math.abs(gravel.update(motion({ wheel: 1, forward: 1, rough: 0.8, damping: 0.8 }), facts(frame * 0.05))?.roll ?? 0));
      still = Math.max(still, Math.abs(smooth.update(motion({ wheel: 1, forward: 1, rough: 0.1 }), facts(frame * 0.05))?.roll ?? 0));
    }
    expect(shaken).toBeGreaterThan(still + 0.001);
  });

  it('s’ajoute à la pose d’humeur sans la remplacer', () => {
    const mood = { ...NEUTRAL_MOOD, pitch: 0.1, yaw: 0.3, headPitch: 0.05 };
    const merged = withFeel(mood, { ...NEUTRAL_MOOD, pitch: 0.02, roll: -0.01, lift: -0.004, headPitch: -0.012, headRoll: 0.006 });
    expect(merged.pitch).toBeCloseTo(0.12, 9);
    expect(merged.roll).toBeCloseTo(-0.01, 9);
    expect(merged.yaw).toBe(0.3);
    expect(merged.headPitch).toBeCloseTo(0.038, 9);
    expect(merged.tracks).toBe(mood.tracks);
  });
});
