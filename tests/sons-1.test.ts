// SONS-1 (notes 59, 61 à 64 de greg) : moteurs des chenilles, son qui suit la porte, serveurs, tapis, variations.
import { describe, expect, it } from 'vitest';
import { MOTOR, motorLevel, trackSpeeds } from '../src/audio/track-motors';
import { LOOP_RECIPES, loopVariation } from '../src/audio/loops';
import { spatialSoundGain, DEFAULT_SOUND_TRANSMISSION } from '../src/audio/occlusion';
import { LoopHearing } from '../src/audio/loop-hearing';
import { SOUND_LOOPS } from '../src/content/sound-loops';
import type { Entity } from '../src/content/room';

describe('moteurs des chenilles', () => {
  it('tourner sur place fait tourner les chenilles en sens contraires', () => {
    const [left, right] = trackSpeeds(0, 2);
    expect(left).toBeLessThan(0);
    expect(right).toBeGreaterThan(0);
    expect(left).toBeCloseTo(-right);
  });

  it('le moteur monte avec la vitesse, se tait à l’arrêt, gronde plus bas en arrière', () => {
    expect(motorLevel(0).gain).toBe(0);
    const slow = motorLevel(0.3);
    const fast = motorLevel(1.2);
    expect(fast.pitch).toBeGreaterThan(slow.pitch);
    expect(fast.gain).toBeGreaterThan(slow.gain);
    const back = motorLevel(-1.2);
    expect(back.reverse).toBe(true);
    expect(back.pitch).toBeCloseTo(fast.pitch * MOTOR.reverse);
    expect(back.cutoff).toBeLessThan(fast.cutoff);
    expect(motorLevel(1.2, true).pitch).toBeGreaterThan(fast.pitch);
  });
});

describe('boucles', () => {
  it('serveurs et tapis ont leur recette', () => {
    expect(SOUND_LOOPS).toContain('serveurs');
    expect(SOUND_LOOPS).toContain('tapis');
    for (const kind of SOUND_LOOPS) expect(LOOP_RECIPES[kind].gain).toBeGreaterThan(0);
  });

  it('deux voix ne sont pas identiques, et restent proches de la recette', () => {
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const a = loopVariation(random);
    const b = loopVariation(random);
    expect(a.swell).not.toBe(b.swell);
    for (const vary of [a, b]) {
      expect(Math.abs(vary.swell - 1)).toBeLessThanOrEqual(0.15);
      expect(Math.abs(vary.cutoff - 1)).toBeLessThanOrEqual(0.08);
      expect(Math.abs(vary.detune)).toBeLessThanOrEqual(25);
    }
  });
});

describe('le son suit l’ouverture de la porte', () => {
  const source = { id: 'machine', position: [0, 1, -3], size: [0.5, 0.5, 0.5] } as unknown as Entity;
  const door = { id: 'porte', position: [0, 1, 0], size: [2, 2, 0.2], solid: true, mechanism: { type: 'door' } } as unknown as Entity;
  const listener: [number, number, number] = [0, 1, 3];

  it('le gain va du mur fermé à la porte ouverte avec la part d’ouverture', () => {
    const shut = spatialSoundGain(source, listener, [door], () => 0);
    const half = spatialSoundGain(source, listener, [door], () => 0.5);
    const open = spatialSoundGain(source, listener, [door], () => 1);
    expect(shut / open).toBeCloseTo(DEFAULT_SOUND_TRANSMISSION.wall);
    expect(half).toBeGreaterThan(shut);
    expect(half).toBeLessThan(open);
    expect(spatialSoundGain(source, listener, [door], () => true)).toBeCloseTo(open);
  });

  it('les chemins des boucles se recalculent pendant que la porte s’ouvre', () => {
    let share = 0;
    const hearing = new LoopHearing([source], [door], () => share);
    expect(hearing.update(listener)).toBe(true);
    expect(hearing.update(listener)).toBe(false);
    share = 0.5;
    expect(hearing.update(listener)).toBe(true);
    const half = hearing.gains[0]!;
    share = 1;
    hearing.update(listener);
    expect(hearing.gains[0]!).toBeGreaterThan(half);
  });
});

describe('SONS-2 : moteur de jouet et tapis doux', () => {
  it('le moteur est un sifflement rond, sans résonance ni battement de drone', () => {
    expect(MOTOR.wave).toBe('triangle');
    expect(MOTOR.q).toBeLessThanOrEqual(0.71);
    expect(MOTOR.detune).toBeLessThanOrEqual(3);
    expect(motorLevel(1.2).gain).toBeLessThan(0.05);
  });

  it('le tapis n’a plus de bourdon : un frottement étouffé', () => {
    expect(LOOP_RECIPES.tapis.hum).toBeUndefined();
    expect(LOOP_RECIPES.tapis.filter).toBe('lowpass');
    expect(LOOP_RECIPES.tapis.cutoff).toBeLessThanOrEqual(600);
  });
});

describe('SONS-2b : grésillement des moteurs', () => {
  it('un grésillement léger suit le moteur, absent à l’arrêt', async () => {
    const { crackleSamples } = await import('../src/audio/track-motors');
    expect(motorLevel(0).grit).toBe(0);
    const slow = motorLevel(0.2), fast = motorLevel(1.2);
    expect(fast.grit).toBeGreaterThan(slow.grit);
    expect(fast.grit).toBeLessThan(fast.gain);
    const samples = crackleSamples(44100);
    const clicks = samples.filter(value => Math.abs(value) > 0.4).length;
    expect(clicks).toBeGreaterThan(200);
    expect(clicks).toBeLessThan(800);
    expect(crackleSamples(44100)).toEqual(samples);
  });
});
