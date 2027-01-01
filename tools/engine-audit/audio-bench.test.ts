/**
 * Work of the sound engine (chantier audio v2, lot A1), without a browser: a silent Web Audio
 * context (`tests/fake-audio.ts`) counts the nodes, the buffers and their PCM bytes, while the
 * clock of the run says what the JavaScript side costs. The scene is « Z Industries — Acoustic
 * Lab » (`tests/fixtures/maps/acoustic-lab.ts`): 40 continuous sources, 5 doors, two storeys.
 *
 * Three measures:
 * - the continuous sounds followed as R-01 walks through the rooms (5 updates a second, as the
 *   session): time per update (median, P95, P99), bytes allocated per update, the most loop
 *   voices sounding at once (fades included) against the player's cap;
 * - triggered cues: time and nodes per cue;
 * - the PCM bytes held and the audio contexts opened.
 *
 *   AGI_R_AUDIO_BENCH_LABEL=A npm run bench:audio   → docs/engine/data/audio-bench-A.json
 *
 * Node on the development machine: times compare the stages A to F of the chantier on one
 * machine; they qualify no hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { afterAll, expect, it, vi } from 'vitest';
import { acousticLabRoom } from '../../tests/fixtures/maps/acoustic-lab';
import { soundBarriers } from '../../src/audio/occlusion';
import { LoopHearing } from '../../src/audio/loop-hearing';
import { SoundPlayer, type LoopLevel } from '../../src/audio/sound-player';
import { loopPriority } from '../../src/audio/priorities';
import type { Entity } from '../../src/content/room';
import { fakeAudioContext } from '../../tests/fake-audio';

const LABEL = process.env.AGI_R_AUDIO_BENCH_LABEL ?? 'courant';
const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 5);
const collect = (globalThis as { gc?: () => void }).gc;
const results: Record<string, unknown> = { label: LABEL, node: process.version, date: new Date().toISOString().slice(0, 10) };

/** R-01's walk: the corridor, the workshop, the machine room, the control room and back (m). */
const WAYPOINTS: [number, number, number][] = [
  [8, 0.4, 9.5], [4, 0.4, 9.5], [4, 0.4, 5], [12, 0.4, 5], [12, 0.4, 9.5], [18, 0.4, 9.5], [18, 0.4, 4], [24, 0.4, 4],
  [18, 0.4, 4], [18, 0.4, 9.5], [23, 0.4, 9.5], [23, 0.4, 14], [23, 0.4, 9.5], [8, 0.4, 9.5],
];
/** 0,5 m a second, one update every 200 ms: 10 cm a step. */
const STEP = 0.1;

function walk() {
  const points: [number, number, number][] = [];
  for (let index = 1; index < WAYPOINTS.length; index++) {
    const [ax, ay, az] = WAYPOINTS[index - 1]!;
    const [bx, by, bz] = WAYPOINTS[index]!;
    const steps = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / STEP));
    for (let step = 0; step < steps; step++) points.push([ax + (bx - ax) * step / steps, ay + (by - ay) * step / steps, az + (bz - az) * step / steps]);
  }
  return points;
}

const percentile = (sorted: readonly number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]!;

afterAll(() => {
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync(`docs/engine/data/audio-bench-${LABEL}.json`, `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify(results, null, 2));
  vi.unstubAllGlobals();
});

it('sons continus : R-01 traverse l’Acoustic Lab', async () => {
  const room = acousticLabRoom();
  const sources = room.entities.filter((entity): entity is Entity & { soundLoop: NonNullable<Entity['soundLoop']> } => !!entity.soundLoop);
  const barriers = soundBarriers(room.entities);
  const doors = room.entities.filter(entity => entity.mechanism?.type === 'door');
  const path = walk();
  const times: number[] = [];
  let bytes = Infinity;
  let peakLoops = 0;
  let cap = 0;
  let nodes = 0;
  let pathsKept = 0;
  for (let run = 0; run < RUNS; run++) {
    const audio = fakeAudioContext();
    vi.stubGlobal('AudioContext', audio.FakeContext);
    // The bank of the level (A5): the conveyors' run phase loops its ZzFX sound, made at the start.
    const player = new SoundPlayer(() => true, undefined, room.settings?.soundLibrary as never);
    await player.prepare();
    let tick = 0;
    // A door opens as R-01 passes it, every few metres: the paths through it change.
    const open = (door: Entity) => (tick >> 5) % 2 === 0 && door.id.length % 2 === 0;
    // As the session: one level object per source, kept (A1); the reference A built new ones.
    const levels = sources.map(entity => ({ id: entity.id, kind: entity.soundLoop.kind, gain: 0, muffled: false, priority: loopPriority(entity), sound: entity.soundEvents?.run }));
    // As the session (A7): the paths worked out again only when R-01 moved 25 cm or a door changed.
    const hearing = new LoopHearing(sources, barriers, open);
    const update = (listener: [number, number, number]) => {
      hearing.update(listener);
      sources.forEach((entity, index) => {
        const level: { gain: number; muffled: boolean } = levels[index]!;
        level.gain = hearing.gains[index]! * (entity.soundLoop.gain ?? 1);
        level.muffled = hearing.muffled[index] === 1;
      });
      player.loops(levels as LoopLevel[]);
    };
    for (const point of path.slice(0, 20)) update(point);
    collect?.();
    // What the walk keeps once the collector has run (a leak over a long session shows here; the
    // transient garbage of an update is not measurable reliably from Node at this scale).
    const heap = process.memoryUsage().heapUsed;
    for (const point of path) {
      tick++;
      const started = performance.now();
      update(point);
      times.push((performance.now() - started) * 1000);
      audio.advance(0.2);
      const loops = audio.sources.filter(source => source.loop && source.started && !source.ended).length;
      peakLoops = Math.max(peakLoops, loops);
    }
    collect?.();
    // The fake context keeps every node it made (for the counts): left out, it is not the player's.
    bytes = Math.min(bytes, Math.max(0, process.memoryUsage().heapUsed - heap - audio.counts.nodes * 160) / path.length);
    cap = player.loopCap;
    pathsKept = hearing.kept / (hearing.kept + hearing.computed);
    nodes = audio.counts.nodes;
    player.dispose();
    expect(doors.length).toBeGreaterThan(0);
  }
  const sorted = [...times].sort((a, b) => a - b);
  results.loops = {
    sources: sources.length, updates: path.length, runs: RUNS,
    microsPerUpdate: { median: +percentile(sorted, 0.5).toFixed(1), p95: +percentile(sorted, 0.95).toFixed(1), p99: +percentile(sorted, 0.99).toFixed(1) },
    retainedBytesPerUpdate: Math.round(bytes), gcExposed: !!collect,
    peakLoopVoices: peakLoops, loopCap: cap,
    nodesBuilt: nodes,
    pathsKept: +pathsKept.toFixed(2),
  };
});

it('sons déclenchés : temps et nœuds par son', () => {
  const audio = fakeAudioContext();
  vi.stubGlobal('AudioContext', audio.FakeContext);
  const player = new SoundPlayer(() => true);
  const cues = ['thud', 'shutter', 'door-open', 'click', 'success'] as const;
  const plays = 2000;
  // Warm-up: the context, the noise buffer.
  player.play('click', 0);
  const before = audio.counts.nodes;
  const started = performance.now();
  for (let index = 0; index < plays; index++) {
    player.play(cues[index % cues.length], 1000 + index * 40);
    if (index % 20 === 0) audio.advance(1);
  }
  const micros = (performance.now() - started) * 1000 / plays;
  results.cues = {
    asked: plays, played: player.played - 1, microsPerCue: +micros.toFixed(1),
    nodesPerPlayed: +((audio.counts.nodes - before) / Math.max(1, player.played - 1)).toFixed(1),
  };
  results.memory = { pcmBytes: audio.counts.pcmBytes, buffers: audio.counts.buffers, contexts: audio.counts.contexts };
  player.dispose();
});

it('compilation pour le jeu (A6) : poids des sons avant/après, campagne et cartes', async () => {
  const { gameLevel } = await import('../../src/content/game-export');
  const { campaignSoundReport } = await import('../../src/content/sound-compile');
  const { campaignRooms } = await import('../../src/content/campaign');
  const { roomSchema } = await import('../../src/content/room-migrations');
  const { complexeRoom } = await import('../../src/content/maps/complexe');
  const sources = [...campaignRooms.map(room => roomSchema.parse(room)), complexeRoom(), acousticLabRoom()];
  const started = performance.now();
  const pairs = sources.map(source => ({ source, played: gameLevel(source).room }));
  const compileMs = performance.now() - started;
  const report = campaignSoundReport(pairs);
  results.compile = { levels: report.levels.length, compileMs: +compileMs.toFixed(1), soundBytes: { before: report.before, after: report.after }, shared: report.shared,
    perLevel: report.levels.filter(level => level.before > 2).map(level => ({ id: level.id, before: level.before, after: level.after, modules: level.modules })) };
  expect(report.after).toBeLessThanOrEqual(report.before);
});

it('ZzFX (A3) : génération une fois, puis lecture depuis le cache', async () => {
  const audio = fakeAudioContext(48000);
  vi.stubGlobal('AudioContext', audio.FakeContext);
  // Five typical sounds of a level: a blip, an impact, a relay, a hiss, a long machine start.
  const sounds: (number | null)[][] = [
    [1, 0, 880, 0, 0.05, 0.1, 1], [1.5, 0, 90, 0.01, 0.05, 0.3, 4, 1, null, null, null, null, null, 1],
    [1, 0, 1200, 0, 0.01, 0.02, 5, 0.5, null, null, null, null, 0.01], [0.6, 0, 300, 0.2, 0.6, 0.4, 4, 1, null, null, null, null, null, 1, null, null, null, 0.5, null, null, -900],
    [1, 0, 60, 0.4, 1, 0.6, 2, 1, 2, null, 40, 0.5, null, 0.2, 3, null, 0.1, 0.7, 0.2, 0.3],
  ];
  const variants = Object.fromEntries(sounds.map((zzfx, index) => [`son-z${index}`, { base: 'click', recipe: { pitch: 1, gain: 1 }, zzfx, seed: index + 1 }]));
  const player = new SoundPlayer(() => true, undefined, variants as never);
  player.play('click', 0);
  await import('../../src/audio/zzfx');
  const started = performance.now();
  await player.prepare();
  const prepareMs = performance.now() - started;
  const plays = 2000;
  const replay = performance.now();
  for (let index = 0; index < plays; index++) {
    player.play(`son-z${index % sounds.length}` as never, 1000 + index * 200);
    if (index % 20 === 0) audio.advance(1);
  }
  const microsPerPlay = (performance.now() - replay) * 1000 / plays;
  const stats = player.pcmStats();
  results.zzfx = { sounds: sounds.length, prepareMs: +prepareMs.toFixed(2), microsPerPlay: +microsPerPlay.toFixed(1), pcmBytes: stats.bytes, builds: stats.builds, hits: stats.hits };
  player.dispose();
});
