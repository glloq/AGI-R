import robotAsset from '../content/robot-assets.json';
import { percentile } from '../rendering/metrics';
import { loadingMode, saveLoadingMode, type LoadingMode } from '../loading/browser';
import room from '../content/reference.json';
import { download, layout } from './layout';
import { startSession } from './session';
import { benchmarkRunnerMarkup, mountBenchmarkRunner } from './benchmark-runner';

export function mount(host: HTMLElement) {
  const stage = layout(host, 'Mesures de la scène de référence', 'Benchmark', `
    <section class="panel"><button type="button" data-export>Exporter JSON</button> <button type="button" data-csv>Exporter CSV</button>
      <h2>B07 · Chargement et rendu</h2>
      <label>Mode du prochain démarrage <select data-bench-loading>
        <option value="auto">Automatique</option><option value="eco">Économique</option><option value="fast">Rapide</option>
      </select></label>
      <button type="button" data-bench-restart>Rejouer le démarrage</button><pre data-metrics></pre>
      <p>Fenêtre glissante de 301 rendus. Temps GPU et qualification matérielle indisponibles.</p>
    </section>${benchmarkRunnerMarkup}`);
  const session = startSession(stage, room, undefined, undefined, undefined, { continuous: true });
  let b07 = true;
  const loading = host.querySelector<HTMLSelectElement>('[data-bench-loading]')!;
  loading.value = loadingMode();
  loading.onchange = () => saveLoadingMode(loading.value as LoadingMode);
  host.querySelector<HTMLButtonElement>('[data-bench-restart]')!.onclick = () => location.reload();
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  profile.onchange = () => { if (b07) session.setProfile(profile.value); };
  const output = host.querySelector('[data-metrics]')!;
  const button = host.querySelector<HTMLButtonElement>('[data-export]')!;
  const csv = host.querySelector<HTMLButtonElement>('[data-csv]')!;
  button.disabled = csv.disabled = true;
  const delays: number[] = [];
  let lastSample = performance.now();
  let longTasks = 0;
  let longTaskMs = 0;
  const lifecycle = new AbortController();
  document.addEventListener('visibilitychange', () => { lastSample = performance.now(); }, { signal: lifecycle.signal });
  const timer = window.setInterval(() => {
    const now = performance.now();
    if (!document.hidden) {
      delays.push(Math.max(0, now - lastSample - 100));
      if (delays.length > 120) delays.shift();
    }
    lastSample = now;
  }, 100);
  const observer = typeof PerformanceObserver !== 'undefined' &&
    PerformanceObserver.supportedEntryTypes?.includes('longtask')
    ? new PerformanceObserver(list => {
      if (document.hidden) return;
      for (const entry of list.getEntries()) {
        longTasks++;
        longTaskMs += entry.duration;
      }
    }) : undefined;
  observer?.observe({ type: 'longtask', buffered: true });

  function loadingMetrics() {
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    const robotTransfers = resources.filter(entry => entry.name.endsWith('/' + robotAsset.detailed.path));
    return {
      firstContentfulPaintMs: performance.getEntriesByName('first-contentful-paint', 'paint')[0]?.startTime ?? null,
      delayP50: percentile([...delays], 0.5),
      delayP95: percentile([...delays], 0.95),
      delayP99: percentile([...delays], 0.99),
      longTasks: observer ? longTasks : null,
      longTaskMs: observer ? longTaskMs : null,
      robotTransferBytes: robotTransfers.reduce((sum, item) => sum + item.transferSize, 0),
      robotDecodedBodyBytes: robotTransfers.reduce((sum, item) => sum + item.decodedBodySize, 0),
      robotCacheHits: robotTransfers.filter(item => item.transferSize === 0 && item.decodedBodySize > 0).length,
      devicePixelRatio,
    };
  }
  // B01–B06 take the stage: the B07 session stops (« Rejouer le démarrage » brings it back).
  const runner = mountBenchmarkRunner(host, stage, () => profile.value, () => {
    b07 = false;
    session.dispose();
    button.disabled = csv.disabled = true;
    output.textContent = 'B07 arrêté pendant les scénarios B01–B06 : « Rejouer le démarrage » le relance.';
  });
  stage.addEventListener('diagnostic', () => {
    if (!b07) return;
    const data = session.diagnostics;
    output.textContent = data ? JSON.stringify({ ...data, ...loadingMetrics() }, null, 2) : '';
    button.disabled = csv.disabled = !data || data.frames < 2;
  });
  function snapshot() {
    return {
      date: new Date().toISOString(),
      browser: navigator.userAgent,
      ...session.diagnostics,
      ...loadingMetrics(),
    };
  }
  button.onclick = () => download('agi-r-mesures.json', JSON.stringify(snapshot(), null, 2), 'application/json');
  csv.onclick = () => {
    const data = snapshot();
    const fields = Object.keys(data);
    const row = Object.values(data).map(value => '"' + String(value ?? '').replaceAll('"', '""') + '"');
    download('agi-r-mesures.csv', fields.join(',') + '\n' + row.join(',') + '\n', 'text/csv');
  };
  return () => {
    lifecycle.abort();
    observer?.disconnect();
    window.clearInterval(timer);
    runner();
    if (b07) session.dispose();
  };
}
