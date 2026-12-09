import { describe, expect, it } from 'vitest';
import { BENCHMARK_SCENARIOS, normalGate, PROTOCOLS, seeded, summarize, toCsv, trajectory } from '../src/core/benchmark-scenarios';
import { resolveLabScene } from '../src/content/lab-catalog';

describe('scénarios B01–B06', () => {
  it('six scénarios, chacun sur des scènes du Studio qui existent', () => {
    expect(BENCHMARK_SCENARIOS.map(item => item.id)).toEqual(['B01', 'B02', 'B03', 'B04', 'B05', 'B06']);
    for (const item of BENCHMARK_SCENARIOS) for (const scene of item.scenes) expect(resolveLabScene(scene), `${item.id} ${scene}`).toBeDefined();
    expect(PROTOCOLS.full).toMatchObject({ warmup: 10, measure: 120, runs: 3 });
  });

  it('trajectoire déterministe : même graine, mêmes entrées ; une autre graine diffère', () => {
    expect(seeded(7)()).toBe(seeded(7)());
    const a = trajectory(303);
    const b = trajectory(303);
    const inputs = (path: ReturnType<typeof trajectory>) => Array.from({ length: 3000 }, (_, tick) => path.at(tick).join(','));
    expect(inputs(a)).toEqual(inputs(b));
    expect(inputs(trajectory(404))).not.toEqual(inputs(a));
    // About a minute of ticks that loops, with forward driving, turns and reversing.
    expect(a.length).toBeGreaterThanOrEqual(1800);
    expect(a.at(a.length + 5)).toEqual(a.at(5));
    const kinds = new Set(inputs(a));
    expect(kinds.has('1,0')).toBe(true);
    expect([...kinds].some(kind => kind.startsWith('0,'))).toBe(true);
  });

  it('statistiques d’une passe : intervalles, pauses, transitions exclues, GPU absent = null', () => {
    const samples = Array.from({ length: 21 }, (_, i) => ({ time: i * 50 + (i > 10 ? 300 : 0), cpu: i % 2 ? 10 : 20, calls: 30 + i, triangles: 1000 }));
    const run = summarize(samples);
    expect(run.frames).toBe(21);
    expect(run.intervalMax).toBe(350);
    expect(run.pauses).toBe(1);
    expect(run.gpuP95).toBeNull();
    expect(run.callsMax).toBe(50);
    // The same jump announced as a room change is not a pause, nor the frames of the next second.
    const withTransition = summarize(samples, [600]);
    expect(withTransition.pauses).toBe(0);
    expect(withTransition.fps).toBe(20);
    expect(withTransition.frames).toBe(21);
    // Intervals after the transition window count again.
    const late = summarize(samples, [-2000]);
    expect(late.pauses).toBe(1);
    expect(summarize(samples.map(sample => ({ ...sample, gpu: 4 }))).gpuP95).toBe(4);
  });

  it('critères du profil normal (docs/03) et CSV', () => {
    const steady = summarize(Array.from({ length: 41 }, (_, i) => ({ time: i * 50, cpu: 12, calls: 40, triangles: 2000 })));
    expect(normalGate(steady)).toEqual({ met: true, checks: { fps: true, intervalP95: true, cpuP95: true, gpuP95: true, pauses: true } });
    const slow = summarize(Array.from({ length: 41 }, (_, i) => ({ time: i * 80, cpu: 50, calls: 40, triangles: 2000 })));
    expect(normalGate(slow).met).toBe(false);
    expect(normalGate(slow).checks).toMatchObject({ fps: false, intervalP95: false, cpuP95: false });
    expect(toCsv([{ a: 1, b: 'x "y"' }, { a: 2, b: null }])).toBe('a,b\n"1","x ""y"""\n"2",""\n');
  });
});

it('la trajectoire de B03 rejoue le même parcours dans le monde, contacts compris', async () => {
  const { World } = await import('../src/runtime/world');
  const { simulateTick } = await import('../src/runtime/replay');
  const target = resolveLabScene('complexe')!;
  const room = await target.scene.load(target.station);
  const play = () => {
    const world = new World(room);
    const path = trajectory(303);
    const visited: string[] = [];
    for (let tick = 0; tick < 30 * 30; tick++) {
      simulateTick(world, { drive: path.at(tick) });
      if (tick % 30 === 0) visited.push(world.player.map(value => value.toFixed(4)).join(','));
    }
    return visited;
  };
  const first = play();
  expect(play()).toEqual(first);
  // The robot actually moves around the room.
  expect(new Set(first).size).toBeGreaterThan(10);
});
