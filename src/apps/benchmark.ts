import room from '../content/reference.json';
import { download, layout } from './layout';
import { startSession } from './session';

export function mount(host: HTMLElement) {
  const stage = layout(host, 'Mesures de la scène de référence', 'Benchmark', `
    <section class="panel"><button type="button" data-export>Exporter JSON</button> <button type="button" data-csv>Exporter CSV</button>
      <h2>Rendu et simulation</h2><pre data-metrics></pre>
      <p>Fenêtre glissante de 301 rendus. Temps GPU et qualification matérielle indisponibles.</p>
    </section>`);
  const session = startSession(stage, room);
  const profile = host.querySelector('select')!;
  profile.onchange = () => session.setProfile(profile.value);
  const output = host.querySelector('[data-metrics]')!;
  const button = host.querySelector<HTMLButtonElement>('[data-export]')!;
  const csv = host.querySelector<HTMLButtonElement>('[data-csv]')!;
  button.disabled = csv.disabled = true;
  stage.addEventListener('diagnostic', () => {
    const data = session.diagnostics;
    output.textContent = data ? JSON.stringify(data, null, 2) : '';
    button.disabled = csv.disabled = !data || data.frames < 2;
  });
  function snapshot() {
    return {
      date: new Date().toISOString(),
      browser: navigator.userAgent,
      ...session.diagnostics,
    };
  }
  button.onclick = () => download('agi-r-mesures.json', JSON.stringify(snapshot(), null, 2), 'application/json');
  csv.onclick = () => {
    const data = snapshot();
    const fields = Object.keys(data);
    const row = Object.values(data).map(value => '"' + String(value ?? '').replaceAll('"', '""') + '"');
    download('agi-r-mesures.csv', fields.join(',') + '\n' + row.join(',') + '\n', 'text/csv');
  };
  return () => session.dispose();
}
