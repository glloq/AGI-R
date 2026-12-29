import { expect, it } from 'vitest';
import { GEAR_TURNS, gearDrift, gearPace, GEARS, gearSamples } from '../src/audio/gear-train';

const RATE = 16_000;

it('moteur : un relief d’engrenages qui boucle, sans décalage, chaque roue revenue à sa première dent', () => {
  const samples = gearSamples(RATE);
  expect(samples.length).toBe(Math.round(GEAR_TURNS / GEARS.rotor * RATE));
  expect(gearSamples(RATE)).toEqual(samples);
  for (const [ratio, teeth] of GEARS.gears) {
    expect(Number.isInteger(teeth)).toBe(true);
    expect(GEAR_TURNS * ratio).toBeCloseTo(Math.round(GEAR_TURNS * ratio));
  }
  const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
  const loud = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length);
  expect(Math.abs(mean)).toBeLessThan(loud / 50);
  expect(loud).toBeGreaterThan(0.03);
});

it('moteur : ni note pure ni souffle, l’énergie se répartit entre les engrenages', () => {
  const samples = gearSamples(RATE), turn = RATE / GEARS.rotor;
  // After nine turns every gear meshes again at the same moment, on other teeth: 1 for a pure tone, 0 for a wind.
  for (const [ratio, teeth] of GEARS.gears) expect(9 * ratio * teeth).toBeCloseTo(Math.round(9 * ratio * teeth));
  const lag = Math.round(9 * turn), half = samples.length - lag;
  let same = 0, power = 0;
  for (let i = 0; i < half; i++) { same += samples[i]! * samples[i + lag]!; power += samples[i]! ** 2; }
  expect(same / power).toBeGreaterThan(0.5);
  expect(same / power).toBeLessThan(0.98);
});

it('moteur : plus vite et plus clair avec la vitesse, plus lent en marche arrière et quand il force', () => {
  const slow = gearPace(0.2), fast = gearPace(1);
  expect(fast.pace).toBe(1);
  expect(slow.pace).toBeLessThan(fast.pace);
  expect(slow.top).toBeLessThan(fast.top);
  expect(slow.lift).toBeGreaterThan(fast.lift);
  expect(gearPace(1, false, true).pace).toBeGreaterThan(1);
  expect(gearPace(1, true).pace).toBeLessThan(1);
  expect(gearPace(1, false, false, 1).pace).toBeLessThan(1);
  // Nothing shrill: the shell closes under 2 kHz.
  expect(fast.top).toBeLessThan(2000);
  for (let time = 0; time < 5; time += 0.1) for (const side of [0, 1]) expect(Math.abs(gearDrift(time, side) - 1)).toBeLessThan(0.03);
  expect(gearDrift(1, 0)).not.toBe(gearDrift(1, 1));
});
