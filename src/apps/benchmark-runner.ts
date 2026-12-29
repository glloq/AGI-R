import { BENCHMARK_SCENARIOS, normalGate, PROTOCOLS, summarize, toCsv, trajectory, type FrameSample, type ProtocolId } from '../core/benchmark-scenarios';
import { resolveLabScene } from '../content/lab-catalog';
import { download } from './layout';
import { startSession } from './session';

export const benchmarkRunnerMarkup = `
    <section class="panel" data-bench-runner>
      <h2>B01–B06 · Scénarios déterministes</h2>
      <label>Scénario <select data-bench-scenario>${BENCHMARK_SCENARIOS.map(item => `<option value="${item.id}">${item.id} · ${item.title}</option>`).join('')}</select></label>
      <label>Protocole <select data-bench-protocol>${Object.entries(PROTOCOLS).map(([id, item]) => `<option value="${id}">${item.label}</option>`).join('')}</select></label>
      <p data-bench-focus></p>
      <button type="button" data-bench-run>Lancer le scénario</button>
      <button type="button" data-bench-stop disabled>Arrêter</button>
      <p data-bench-status role="status"></p>
      <table data-bench-results hidden>
        <thead><tr><th scope="col">Passe</th><th scope="col">i/s</th><th scope="col">p95 intervalle</th><th scope="col">p95 CPU</th><th scope="col">p95 GPU</th><th scope="col">Pauses</th><th scope="col">Appels</th><th scope="col">Critères normal</th></tr></thead>
        <tbody></tbody>
      </table>
      <button type="button" data-bench-json disabled>Exporter le scénario JSON</button>
      <button type="button" data-bench-csv disabled>Exporter le scénario CSV</button>
      <p>Trajectoire du robot rejouée à l’identique (graine fixe, ticks de simulation), caméra qui suit le robot, rendu continu. Les critères sont ceux proposés pour le profil normal (docs/03) ; un résultat sur cette machine ne qualifie aucun matériel : <strong>NON QUALIFIÉ</strong> tant que les machines de référence n’ont pas été mesurées.</p>
    </section>`;

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>(resolve => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
});
/** Frames drawn before a measurement: the first ones wait for the map's shaders, up to 25 s in one pause on a slow machine. */
const WARM_FRAMES = 10;
/** Past this, the measurement starts anyway: the report shows what was drawn. */
const WARM_LIMIT_MS = 60_000;
/** Measures the adaptive resolution instead of a fixed one; written in the report. */
const ADAPTIVE = new URLSearchParams(location.search).get('adaptive') === '1';
const heap = () => (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;

/**
 * Runs B01–B06 in the Benchmark page: the scenario's rooms in continuous rendering, the robot on
 * its seeded trajectory, warm-up then measurement, as many runs as the protocol asks. `release`
 * frees the stage (stops the B07 session) before the first run.
 */
export function mountBenchmarkRunner(host: HTMLElement, stage: HTMLElement, profile: () => string, release: () => void) {
  const scenarioSelect = host.querySelector<HTMLSelectElement>('[data-bench-scenario]')!;
  const protocolSelect = host.querySelector<HTMLSelectElement>('[data-bench-protocol]')!;
  const focus = host.querySelector<HTMLElement>('[data-bench-focus]')!;
  const runButton = host.querySelector<HTMLButtonElement>('[data-bench-run]')!;
  const stopButton = host.querySelector<HTMLButtonElement>('[data-bench-stop]')!;
  const status = host.querySelector<HTMLElement>('[data-bench-status]')!;
  const table = host.querySelector<HTMLTableElement>('[data-bench-results]')!;
  const jsonButton = host.querySelector<HTMLButtonElement>('[data-bench-json]')!;
  const csvButton = host.querySelector<HTMLButtonElement>('[data-bench-csv]')!;
  const scenario = () => BENCHMARK_SCENARIOS.find(item => item.id === scenarioSelect.value)!;
  const showFocus = () => { focus.textContent = `${scenario().focus} Salles : ${scenario().scenes.join(', ')} · graine ${scenario().seed}.`; };
  scenarioSelect.onchange = showFocus;
  showFocus();
  let controller: AbortController | undefined;
  let report: Record<string, unknown> | undefined;
  let session: ReturnType<typeof startSession> | undefined;
  let released = false;

  async function open(key: string, pilot: ReturnType<typeof trajectory>, sink: (sample: FrameSample & { frame: number }) => void, gpu: (frame: number, ms: number) => void) {
    const target = resolveLabScene(key);
    if (!target) throw new Error(`Scène inconnue : ${key}`);
    const room = await target.scene.load(target.station);
    session?.dispose();
    session = startSession(stage, room, undefined, undefined, undefined, {
      continuous: true,
      autopilot: tick => pilot.at(tick),
      onFrame: sink,
      onGpu: gpu,
      // A fixed resolution unless the address asks to measure the governor (`?adaptive=1`).
      adaptive: ADAPTIVE,
    });
    session.setProfile(profile());
  }

  async function run(signal: AbortSignal) {
    const item = scenario();
    const protocol = PROTOCOLS[protocolSelect.value as ProtocolId];
    const pilot = trajectory(item.seed);
    const runs: Record<string, unknown>[] = [];
    const rows = table.tBodies[0]!;
    rows.replaceChildren();
    table.hidden = false;
    let environment: Record<string, unknown> = {};
    for (let index = 1; index <= protocol.runs && !signal.aborted; index++) {
      let measuring = false;
      const samples: (FrameSample & { frame: number; gpu?: number })[] = [];
      const byFrame = new Map<number, FrameSample & { frame: number; gpu?: number }>();
      const transitions: number[] = [];
      const loads: number[] = [];
      let opened = 0;
      let first = true;
      let drawn = 0;
      const sink = (sample: FrameSample & { frame: number }) => {
        if (first) {
          loads.push(performance.now() - opened);
          first = false;
        }
        drawn++;
        if (!measuring) return;
        const copy = { ...sample };
        samples.push(copy);
        byFrame.set(sample.frame, copy);
      };
      const gpu = (frame: number, ms: number) => {
        const sample = byFrame.get(frame);
        if (sample) sample.gpu = ms;
      };
      const begin = async (scene: number) => {
        opened = performance.now();
        first = true;
        await open(item.scenes[scene % item.scenes.length]!, pilot, sink, gpu);
        // A new session numbers its frames from zero.
        byFrame.clear();
      };
      await begin(0);
      status.textContent = `${item.id} · passe ${index}/${protocol.runs} : échauffement ${protocol.warmup} s…`;
      await sleep(protocol.warmup * 1000, signal);
      // The pause of the shaders belongs to the warm-up, not to the measurement.
      for (const limit = performance.now() + WARM_LIMIT_MS; drawn < WARM_FRAMES && !signal.aborted && performance.now() < limit;) await sleep(100, signal);
      measuring = true;
      const lostBefore = session?.diagnostics?.lostTicks ?? 0;
      const heapBefore = heap();
      const start = performance.now();
      status.textContent = `${item.id} · passe ${index}/${protocol.runs} : mesure ${protocol.measure} s…`;
      let scene = 0;
      while (!signal.aborted && performance.now() - start < protocol.measure * 1000) {
        if (item.dwell) {
          await sleep(item.dwell * 1000, signal);
          if (signal.aborted || performance.now() - start >= protocol.measure * 1000) break;
          transitions.push(performance.now());
          await begin(++scene);
        } else {
          await sleep(Math.min(1000, protocol.measure * 1000 - (performance.now() - start)), signal);
        }
      }
      measuring = false;
      if (signal.aborted) break;
      // Diagnostics refresh twice a second: read them once the last frames are counted.
      await sleep(600, new AbortController().signal);
      const diagnostics = session?.diagnostics;
      environment = { ...session?.environment, profile: profile() };
      const summary = summarize(samples, transitions);
      const gate = normalGate(summary);
      const textures = Number(stage.querySelector('canvas[data-robot-model]')?.getAttribute('data-texture-bytes') ?? NaN);
      const sorted = [...loads].sort((a, b) => a - b);
      runs.push({
        run: index, ...summary,
        lostTicks: item.dwell ? null : (diagnostics?.lostTicks ?? 0) - lostBefore,
        textureBytes: Number.isFinite(textures) ? textures : null,
        heapStartBytes: heapBefore, heapEndBytes: heap(),
        transitions: transitions.length,
        loadMsP50: sorted.length ? Number(sorted[Math.floor(sorted.length / 2)]!.toFixed(1)) : null,
        loadMsMax: sorted.length ? Number(sorted.at(-1)!.toFixed(1)) : null,
        normalGateMet: gate.met,
        failedChecks: Object.entries(gate.checks).filter(([, ok]) => !ok).map(([name]) => name).join(' '),
      });
      const row = rows.insertRow();
      const cells = [String(index), summary.fps?.toFixed(1) ?? '—', summary.intervalP95?.toFixed(1) ?? '—', summary.cpuP95?.toFixed(1) ?? '—',
        summary.gpuP95?.toFixed(1) ?? 'N/A', String(summary.pauses), String(summary.callsMax), gate.met ? 'atteints' : 'non atteints'];
      for (const text of cells) row.insertCell().textContent = text;
    }
    const renderScaleEnd = Number(stage.querySelector('canvas')?.dataset.renderScale ?? 1);
    session?.dispose();
    session = undefined;
    if (!runs.length) return;
    report = {
      format: 'agi-r-benchmark', version: 1, scenario: item.id, title: item.title, scenes: item.scenes, seed: item.seed,
      protocol: protocolSelect.value, warmupSeconds: protocol.warmup, measureSeconds: protocol.measure,
      date: new Date().toISOString(), commit: __AGI_R_COMMIT__, browser: navigator.userAgent,
      cores: navigator.hardwareConcurrency ?? null,
      memoryGiB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
      devicePixelRatio, ...environment, adaptiveResolution: ADAPTIVE, renderScaleEnd,
      qualification: 'NON QUALIFIÉ', runs,
    };
    jsonButton.disabled = csvButton.disabled = false;
    status.textContent = `${item.id} terminé : ${runs.length} passe(s). Exportez le JSON ou le CSV.`;
  }

  runButton.onclick = async () => {
    if (!released) {
      release();
      released = true;
    }
    controller = new AbortController();
    runButton.disabled = scenarioSelect.disabled = protocolSelect.disabled = true;
    stopButton.disabled = false;
    jsonButton.disabled = csvButton.disabled = true;
    try {
      await run(controller.signal);
      if (controller.signal.aborted) status.textContent = 'Scénario arrêté.';
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      session?.dispose();
      session = undefined;
      runButton.disabled = scenarioSelect.disabled = protocolSelect.disabled = false;
      stopButton.disabled = true;
    }
  };
  stopButton.onclick = () => controller?.abort();
  const name = () => `agi-r-${String(report?.scenario ?? 'b0x').toLowerCase()}-${report?.protocol ?? ''}`;
  jsonButton.onclick = () => { if (report) download(`${name()}.json`, JSON.stringify(report, null, 2), 'application/json'); };
  csvButton.onclick = () => {
    if (!report) return;
    const { runs, ...common } = report as { runs: Record<string, unknown>[] } & Record<string, unknown>;
    const flat = Object.fromEntries(Object.entries(common).map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : value]));
    download(`${name()}.csv`, toCsv(runs.map(item => ({ ...flat, ...item }))), 'text/csv');
  };
  return () => {
    controller?.abort();
    session?.dispose();
  };
}
