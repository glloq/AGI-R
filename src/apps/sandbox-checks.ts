import { labEntries as labScenes } from '../content/lab-catalog';
import { sandboxObjectives } from '../content/sandbox-objectives';
import { SandboxCheck } from '../core/sandbox-check';
import type { World } from '../runtime/world';
import { download } from './layout';

export const checksMarkup = `
  <details class="panel" data-objectives>
    <summary>Validation technique <output data-check-count></output></summary>
    <h2>Objectifs de la scène</h2>
    <ol data-check-steps></ol>
    <p data-check-manual></p>
    <label data-check-manual-control hidden>
      <input type="checkbox" data-check-confirm> Contrôle visuel confirmé
    </label>
    <label>Observation ou écart <input type="text" maxlength="500" data-check-note></label>
    <label><input type="checkbox" data-check-failed> Échec signalé</label>
    <p data-check-status role="status"></p>
    <h2>Couverture du Sandbox</h2>
    <p>Dernier essai renseigné par scène. Les résultats restent disponibles pendant cette visite.</p>
    <label>Rechercher une scène <input type="search" data-check-search></label>
    <label>Famille de qualification <select data-check-family>
      <option value="">Toutes</option>
      <option value="interaction">Interaction et transport</option>
      <option value="logic">Logique et temporisation</option>
      <option value="motion">Mouvement et transmission</option>
      <option value="optics">Optique et projection</option>
    </select></label>
    <ul data-check-matrix></ul>
    <button type="button" data-check-export>Exporter le rapport JSON</button>
  </details>`;

const labels = {
  passed: 'Validé',
  pending: 'À vérifier',
  failed: 'Échec signalé',
  untested: 'À tester',
} as const;

const families: Readonly<Record<string, readonly string[]>> = {
  interaction: ['switch', 'socket', 'grip', 'inventory', 'weight'],
  logic: ['timed', 'plate', 'memory', 'sequence', 'alignment', 'terminal', 'relay'],
  motion: ['angle', 'slider', 'facing', 'transmission'],
  optics: ['optics', 'shutter', 'filter', 'vertical-light', 'photo-lock', 'moire', 'cipher'],
};

function searchable(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function signalLabel(value: boolean | number) {
  return typeof value === 'boolean' ? (value ? 'actif' : 'inactif') : `${value.toFixed(2)} rad`;
}

export function mountSandboxChecks(host: HTMLElement, selectScene: (key: string) => void) {
  const count = host.querySelector('[data-check-count]')!;
  const steps = host.querySelector('[data-check-steps]')!;
  const manual = host.querySelector('[data-check-manual]')!;
  const manualControl = host.querySelector<HTMLElement>('[data-check-manual-control]')!;
  const confirm = host.querySelector<HTMLInputElement>('[data-check-confirm]')!;
  const failed = host.querySelector<HTMLInputElement>('[data-check-failed]')!;
  const note = host.querySelector<HTMLInputElement>('[data-check-note]')!;
  const status = host.querySelector('[data-check-status]')!;
  const matrix = host.querySelector('[data-check-matrix]')!;
  const rows = new Map<string, HTMLElement>();
  const results = new Map<string, ReturnType<typeof attempt>>();
  let current: ReturnType<typeof attempt> | undefined;
  let unsubscribe: (() => void) | undefined;
  let stepRows: HTMLLIElement[] = [];

  function attempt(key: string, world: World, initialProfile: string) {
    const base = sandboxObjectives[key]!;
    // In a presentation room the station's ids are scoped (« switch-1-gate »).
    const present = new Set(world.room.entities.map(entity => entity.id));
    const scoped = (id: string) => present.has(id) ? id : `${key}-1-${id}`;
    const objective = { ...base, steps: base.steps.map(([id, value]) => [scoped(id), value] as const) };
    const check = new SandboxCheck(objective.steps, id => world.signalValue(id));
    return { key, room: world.room.id, objective, check, profiles: new Set([initialProfile]),
      model: '', manualPassed: false, failed: false, note: '' };
  }

  function outcome(record: ReturnType<typeof attempt>) {
    if (record.failed) return 'failed';
    return record.check.evidence.length === record.objective.steps.length &&
      (!record.objective.manual || record.manualPassed) ? 'passed' : 'pending';
  }

  for (const scene of labScenes) {
    const row = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = scene.label;
    button.onclick = () => selectScene(scene.key);
    const result = document.createElement('span');
    row.append(button, ' ', result);
    rows.set(scene.key, result);
    matrix.append(row);
  }

  const search = host.querySelector<HTMLInputElement>('[data-check-search]')!;
  const family = host.querySelector<HTMLSelectElement>('[data-check-family]')!;
  function filter() {
    const query = searchable(search.value.trim());
    for (const scene of labScenes) {
      const row = rows.get(scene.key)?.parentElement;
      if (!row) continue;
      row.hidden = !searchable(scene.label + ' ' + scene.key).includes(query) ||
        (family.value !== '' && !families[family.value]?.includes(scene.key));
    }
  }
  search.oninput = family.onchange = filter;

  function render(remember = false) {
    if (!current) return;
    if (remember) results.set(current.key, current);
    stepRows.forEach((row, index) => {
      const [entity, expected] = current!.objective.steps[index]!;
      const observed = current!.check.evidence[index];
      row.textContent = `${entity} · ${signalLabel(expected)} · ${observed ? 'observé' : 'en attente'}`;
    });
    const value = labels[outcome(current)];
    const message = `${value} · ${current.check.evidence.length}/${current.objective.steps.length} étapes observées`;
    if (status.textContent !== message) status.textContent = message;
    for (const [key, row] of rows) {
      const result = results.get(key);
      row.textContent = labels[result ? outcome(result) : 'untested'];
    }
    count.textContent = `${[...results.values()].filter(record => outcome(record) === 'passed').length}/${labScenes.length} scènes validées`;
  }

  function reportControls() {
    if (!current) return;
    current.manualPassed = confirm.checked;
    current.failed = failed.checked;
    current.note = note.value.trim();
    render(true);
  }

  confirm.onchange = failed.onchange = note.oninput = reportControls;
  host.querySelector<HTMLButtonElement>('[data-check-export]')!.onclick = () => {
    const scenes = labScenes.map(scene => {
      const result = results.get(scene.key);
      return {
        scene: scene.key,
        label: scene.label,
        room: result?.room ?? null,
        status: result ? outcome(result) : 'untested',
        expected: sandboxObjectives[scene.key],
        evidence: result?.check.evidence ?? [],
        profiles: [...result?.profiles ?? []],
        robotModel: result?.model || null,
        manualConfirmed: result?.manualPassed ?? false,
        note: result?.note ?? '',
      };
    });
    download('agi-r-validation-sandbox.json', JSON.stringify({
      schemaVersion: 1, exportedAt: new Date().toISOString(), scenes,
    }, null, 2), 'application/json');
  };

  return {
    start(key: string, world: World, profile: string) {
      unsubscribe?.();
      unsubscribe = undefined;
      // A presentation room as a whole has no objective: its stations have one each.
      if (!sandboxObjectives[key]) {
        current = undefined;
        steps.replaceChildren();
        manual.textContent = '';
        manualControl.hidden = true;
        status.textContent = 'Choisissez une station pour suivre ses étapes.';
        return;
      }
      const run = attempt(key, world, profile);
      current = run;
      manual.textContent = run.objective.manual ?? '';
      manualControl.hidden = !run.objective.manual;
      confirm.checked = failed.checked = false;
      note.value = '';
      stepRows = run.objective.steps.map(() => document.createElement('li'));
      steps.replaceChildren(...stepRows);
      render();
      unsubscribe = world.events.subscribe(({ entity, value }) => {
        const before = run.check.evidence.length;
        run.check.observe(entity, value);
        if (run.check.evidence.length !== before) render(true);
      });
    },
    profile(value: string) { current?.profiles.add(value); },
    model(value: string) { if (current && value !== 'loading') current.model = value; },
    dispose() { unsubscribe?.(); },
  };
}
