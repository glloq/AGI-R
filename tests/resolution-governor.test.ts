import { describe, expect, it } from 'vitest';
import { GOVERNOR_DEFAULTS, ResolutionGovernor } from '../src/core/resolution-governor';

/**
 * A machine as a simulated clock: it draws `capacity` megapixels per second, the view asks for
 * `pixels` megapixels per frame at full resolution, and the rate is capped at its target.
 */
function machine(capacity: number, pixels = 2) {
  return (factor: number, rate: number) => Math.max(1000 / rate, 1000 * pixels * factor * factor / capacity);
}

function play(governor: ResolutionGovernor, interval: (factor: number, rate: number) => number, seconds: number, rate = 20) {
  const factors: number[] = [];
  for (let elapsed = 0; elapsed < seconds * 1000;) {
    const frame = interval(governor.factor, rate);
    elapsed += frame;
    factors.push(governor.sample(frame, rate));
  }
  return factors;
}

describe('résolution adaptative (ordonnanceur de qualité)', () => {
  it('ne touche à rien quand la cadence tient', () => {
    const governor = new ResolutionGovernor();
    const factors = play(governor, machine(60), 120);
    expect(new Set(factors)).toEqual(new Set([1]));
    expect(governor.changes).toBe(0);
  });

  it('baisse par paliers jusqu’à tenir la cadence, jamais sous le plancher', () => {
    const governor = new ResolutionGovernor();
    // 24 megapixels per second: 12 images per second at full size, 20 from a factor of 0.77 down.
    const factors = play(governor, machine(24), 30);
    expect(governor.factor).toBe(0.75);
    expect(Math.min(...factors)).toBe(0.75);
    const weak = new ResolutionGovernor();
    play(weak, machine(4), 60);
    expect(weak.factor).toBe(GOVERNOR_DEFAULTS.min);
  });

  it('attend avant de baisser : une saccade isolée ne change rien', () => {
    const governor = new ResolutionGovernor();
    const steady = machine(60);
    let frame = 0;
    play(governor, (factor, rate) => (++frame % 40 === 0 ? 120 : steady(factor, rate)), 120);
    expect(governor.changes).toBe(0);
    // A pause of seconds is not a rate either.
    expect(governor.sample(4000, 20)).toBe(1);
    expect(governor.changes).toBe(0);
  });

  it('remonte par essais, de plus en plus rares quand ils échouent', () => {
    const governor = new ResolutionGovernor();
    const slow = machine(24);
    play(governor, slow, 30);
    expect(governor.factor).toBe(0.75);
    const before = governor.changes;
    // Ten minutes on the same machine: each trial up fails and is undone; the wait doubles.
    const factors = play(governor, slow, 600);
    const trials = (governor.changes - before) / 2;
    expect(governor.factor).toBe(0.75);
    expect(trials).toBeGreaterThanOrEqual(3);
    // 8 + 16 + 32 + 64 + 120 + 120… seconds between trials: far fewer than one every 8 seconds.
    expect(trials).toBeLessThanOrEqual(8);
    // Time spent above the step that holds stays marginal (each failed trial lasts about a second).
    const above = factors.filter(factor => factor > 0.75).length / factors.length;
    expect(above).toBeLessThan(0.05);
  });

  it('retrouve la pleine résolution quand la charge disparaît', () => {
    const governor = new ResolutionGovernor();
    play(governor, machine(24), 30);
    expect(governor.factor).toBeLessThan(1);
    play(governor, machine(60), 60);
    expect(governor.factor).toBe(1);
  });

  it('suit la cible du profil (30 images par seconde en Qualité)', () => {
    const governor = new ResolutionGovernor();
    // 50 megapixels per second: 25 images per second at full size, 30 at 0.875.
    play(governor, machine(50), 8, 30);
    expect(governor.factor).toBe(0.875);
    governor.reset();
    expect(governor.factor).toBe(1);
  });
});
