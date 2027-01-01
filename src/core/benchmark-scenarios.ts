/**
 * Benchmark scenarios B01–B06 (docs/03-performance.md): a room, a seeded robot trajectory in
 * simulation ticks, a protocol (warm-up, measurement, runs) and the statistics of one run. Pure:
 * the Benchmark page drives the sessions, this module decides what is played and how it is read.
 */

export type BenchmarkId = 'B01' | 'B02' | 'B03' | 'B04' | 'B05' | 'B06';

export interface BenchmarkScenario {
  readonly id: BenchmarkId;
  readonly title: string;
  /** What the scenario stresses, shown on the page and written in the export. */
  readonly focus: string;
  /** Studio scenes (lab catalogue keys) played in turn; one unless the scenario is about transitions. */
  readonly scenes: readonly string[];
  /** Seconds in each scene before the next one (transition scenarios only). */
  readonly dwell?: number;
  readonly seed: number;
}

export const BENCHMARK_SCENARIOS: readonly BenchmarkScenario[] = [
  // On the example maps (docs/63): the measures before EX-4 were taken on the former Lab scenes.
  { id: 'B01', title: 'Géométrie, matériaux et instances', focus: 'Carte Complexe : six salles du kit, décor fusionné, câbles, tuyaux et lignes au sol.', scenes: ['complexe'], seed: 101 },
  { id: 'B02', title: 'Lumières et ombres', focus: 'Carte Complexe : un éclairage par pièce (chaud, froid, pénombre, secours, noir), lampes posées et clignotantes.', scenes: ['complexe'], seed: 202 },
  { id: 'B03', title: 'Robot et collisions', focus: 'Carte Complexe : murs, portes, sol surélevé, tuyaux solides et caisse, contacts répétés.', scenes: ['complexe'], seed: 303 },
  { id: 'B04', title: 'Obscurité et lampe du robot', focus: 'Niveau 03 : départ courant coupé, la lampe du robot et la lueur des commandes.', scenes: ['niveau-3'], seed: 404 },
  { id: 'B05', title: 'Transitions et fuites', focus: 'Changement de carte toutes les 6 s, de la lumière à la nuit du niveau 03 ; croissance des ressources.', scenes: ['complexe', 'niveau-3'], dwell: 6, seed: 505 },
  { id: 'B06', title: 'Carte complète, boucle longue', focus: 'Carte Complexe : toutes les salles, conduit, réactions, objectifs, lumières et décor.', scenes: ['complexe'], seed: 606 },
];

/** The protocol of docs/03 and a short trial for checks (CI, a quick look on a machine). */
export const PROTOCOLS = {
  full: { label: 'Protocole complet (10 s + 120 s, 3 passes)', warmup: 10, measure: 120, runs: 3 },
  short: { label: 'Essai court (2 s + 10 s, 1 passe, non qualifiant)', warmup: 2, measure: 10, runs: 1 },
} as const;
export type ProtocolId = keyof typeof PROTOCOLS;

/** Drive input of one tick: [throttle −1..1, steering −1..1] as the keyboard gives them. */
export type Drive = readonly [number, number];

interface Segment { readonly ticks: number; readonly drive: Drive }

/** Deterministic pseudo-random numbers (mulberry32): the same seed gives the same trajectory. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A looping trajectory of about 60 s of ticks: drive forward, turn, back up, arc. It meets walls
 * and furniture on purpose (collisions are part of the cost); the loop repeats it identically.
 */
export function trajectory(seed: number, ticksPerSecond = 30) {
  const random = seeded(seed);
  const segments: Segment[] = [];
  let total = 0;
  const pick = (min: number, max: number) => Math.round((min + random() * (max - min)) * ticksPerSecond);
  while (total < 60 * ticksPerSecond) {
    const roll = random();
    const side = random() < 0.5 ? -1 : 1;
    const segment: Segment = roll < 0.45 ? { ticks: pick(1.2, 3.5), drive: [1, 0] }
      : roll < 0.7 ? { ticks: pick(0.4, 1.2), drive: [0, side] }
        : roll < 0.85 ? { ticks: pick(1, 2.5), drive: [1, side] }
          : roll < 0.95 ? { ticks: pick(0.4, 1), drive: [-1, 0] }
            : { ticks: pick(0.3, 0.8), drive: [0, 0] };
    segments.push(segment);
    total += segment.ticks;
  }
  return {
    /** Ticks in one loop. */
    length: total,
    /** Input at a tick index (the trajectory loops). */
    at(tick: number): Drive {
      let rest = ((tick % total) + total) % total;
      for (const segment of segments) {
        if (rest < segment.ticks) return segment.drive;
        rest -= segment.ticks;
      }
      return [0, 0];
    },
  };
}

/** One drawn frame during the measurement. */
export interface FrameSample {
  /** Presentation time (ms, rAF clock). */
  readonly time: number;
  /** CPU work of the frame: simulation catch-up excluded, drawing and bookkeeping included (ms). */
  readonly cpu: number;
  /** GPU time of the frame when the browser exposes a timer (ms), otherwise undefined. */
  readonly gpu?: number;
  readonly calls: number;
  readonly triangles: number;
}

const quantile = (values: readonly number[], q: number) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * q) - 1)]!;
};
const round = (value: number | null, digits = 2) => (value === null ? null : Number(value.toFixed(digits)));

/** Statistics of one run, as exported (one CSV row). */
export interface RunSummary {
  readonly frames: number;
  readonly seconds: number;
  readonly fps: number | null;
  readonly intervalP50: number | null;
  readonly intervalP95: number | null;
  readonly intervalP99: number | null;
  readonly intervalMax: number | null;
  /** Intervals above 250 ms (pauses the player notices; transitions excluded by the caller). */
  readonly pauses: number;
  readonly cpuP50: number | null;
  readonly cpuP95: number | null;
  /** Null when no GPU timer is available (« N/A » in the protocol). */
  readonly gpuP50: number | null;
  readonly gpuP95: number | null;
  readonly callsMax: number;
  readonly trianglesMax: number;
}

/** A room change and its first frames (loading, shader warm-up) are part of the transition. */
export const TRANSITION_WINDOW_MS = 1000;

export function summarize(samples: readonly FrameSample[], transitions: readonly number[] = []): RunSummary {
  const intervals: number[] = [];
  for (let i = 1; i < samples.length; i++) {
    // An interval that overlaps an announced transition (room change, then its first second) is
    // not a frame of play: docs/03 counts pauses « hors transition explicite ».
    const from = samples[i - 1]!.time;
    const to = samples[i]!.time;
    if (transitions.some(time => to > time && from < time + TRANSITION_WINDOW_MS)) continue;
    intervals.push(to - from);
  }
  const duration = intervals.reduce((sum, value) => sum + value, 0);
  const gpu = samples.flatMap(sample => (sample.gpu === undefined ? [] : [sample.gpu]));
  return {
    frames: samples.length,
    seconds: round(samples.length > 1 ? (samples.at(-1)!.time - samples[0]!.time) / 1000 : 0, 1)!,
    fps: round(duration > 0 ? intervals.length * 1000 / duration : null),
    intervalP50: round(quantile(intervals, 0.5)),
    intervalP95: round(quantile(intervals, 0.95)),
    intervalP99: round(quantile(intervals, 0.99)),
    intervalMax: round(intervals.length ? Math.max(...intervals) : null),
    pauses: intervals.filter(value => value > 250).length,
    cpuP50: round(quantile(samples.map(sample => sample.cpu), 0.5)),
    cpuP95: round(quantile(samples.map(sample => sample.cpu), 0.95)),
    gpuP50: round(quantile(gpu, 0.5)),
    gpuP95: round(quantile(gpu, 0.95)),
    callsMax: samples.reduce((max, sample) => Math.max(max, sample.calls), 0),
    trianglesMax: samples.reduce((max, sample) => Math.max(max, sample.triangles), 0),
  };
}

/**
 * The proposed hardware gate of docs/03 for the normal profile at 20 FPS: mean between 19 and
 * 20.5, p95 interval at most 55 ms, CPU (and GPU when measured) p95 under 45 ms, no pause above
 * 250 ms. Met here does not qualify a machine: only the reference machines do (« NON QUALIFIÉ »).
 */
export function normalGate(run: RunSummary) {
  const checks = {
    fps: run.fps !== null && run.fps >= 19 && run.fps <= 20.5,
    intervalP95: run.intervalP95 !== null && run.intervalP95 <= 55,
    cpuP95: run.cpuP95 !== null && run.cpuP95 < 45,
    gpuP95: run.gpuP95 === null || run.gpuP95 < 45,
    pauses: run.pauses === 0,
  };
  return { met: Object.values(checks).every(Boolean), checks };
}

/** CSV of flat rows (same keys in every row), values quoted. */
export function toCsv(rows: readonly Record<string, unknown>[]) {
  if (!rows.length) return '';
  const fields = Object.keys(rows[0]!);
  const cell = (value: unknown) => '"' + String(value ?? '').replaceAll('"', '""') + '"';
  return [fields.join(','), ...rows.map(row => fields.map(field => cell(row[field])).join(','))].join('\n') + '\n';
}
