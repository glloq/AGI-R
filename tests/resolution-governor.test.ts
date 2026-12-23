import { describe, expect, it } from 'vitest';
import { floorFor, GOVERNOR_DEFAULTS, ResolutionGovernor } from '../src/core/resolution-governor';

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
    expect(governor.floor).toBe(false);
    const weak = new ResolutionGovernor();
    expect(weak.floor).toBe(false);
    play(weak, machine(4), 60);
    expect(weak.factor).toBe(GOVERNOR_DEFAULTS.min);
    // Nothing left to give: the Player may then judge the profile itself (ADR 0135).
    expect(weak.floor).toBe(true);
    weak.reset();
    expect(weak.floor).toBe(false);
  });

  it('ne descend jamais sous la moitié des pixels de l’écran, quel que soit le profil (ADR 0135)', () => {
    // Normal and « Qualité » draw every pixel: half of them per axis at most is given away.
    expect(floorFor(1)).toBe(0.5);
    // « Économique » already draws 0.65: 0.65 × 0.77 = 0.5 of the screen, not 0.65 × 0.5.
    expect(floorFor(0.65) * 0.65).toBeCloseTo(0.5, 9);
    // A profile under the floor has nothing to give.
    expect(floorFor(0.4)).toBe(1);
    const eco = new ResolutionGovernor();
    eco.min = floorFor(0.65);
    const factors = play(eco, machine(4), 60);
    expect(Math.min(...factors)).toBeCloseTo(0.5 / 0.65, 9);
    expect(eco.floor).toBe(true);
    // Back up by the same steps once the load is gone, never above the profile's resolution.
    const back = play(eco, machine(600), 120);
    expect(eco.factor).toBe(1);
    expect(Math.max(...back)).toBe(1);
    expect(eco.floor).toBe(false);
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

  it('espace ses essais quand le palier regagné se perd peu après (côté chargé de la halle, puis l’autre)', () => {
    const governor = new ResolutionGovernor();
    // Ten seconds on the light side, which holds the full size, then four on the heavy one.
    const swing = (seconds: number) => {
      const before = governor.changes;
      for (let i = 0; i < seconds / 14; i++) {
        play(governor, machine(60), 10);
        play(governor, machine(30), 4);
      }
      return governor.changes - before;
    };
    const early = swing(140);
    swing(420);
    expect(swing(140)).toBeLessThan(early / 2);
    // The full size comes back, and is kept, once the level holds it.
    play(governor, machine(60), 240);
    expect(governor.factor).toBe(1);
  });
});
