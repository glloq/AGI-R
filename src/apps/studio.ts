import './studio.css';
import { z } from 'zod';
import room from '../content/reference.json';
import { labScenes } from '../content/lab-scenes';
import { editorMarkup, mountEditor } from './studio-editor';
import { ports, roomSchema } from '../content/room';
import { exportRoomModel, importRoomModel, type RoomModel } from '../rendering/glb';
import { download, fillSceneOptions, layout } from './layout';
import { startSession } from './session';

export function mount(host: HTMLElement) {
  const stage = layout(host, 'Éditeur de salle', 'Studio', `
    ${editorMarkup}
    <div class="studio-toolbar" data-studio-toolbar>
      <button type="button" data-play>Jouer ici</button>
      <button type="button" data-save>Exporter JSON</button>
    </div>
    <details class="panel studio-advanced" data-studio-advanced>
      <summary>Fichiers, JSON et catalogue</summary>
      <div class="actions">
        <label for="studio-example">Exemple</label>
        <select id="studio-example"></select>
        <button type="button" data-example>Remplacer le JSON par l’exemple</button>
      </div>
      <details><summary>Catalogue des mécanismes et ports</summary><ul data-catalog></ul></details>
      <label for="room-data">Salle JSON v1</label>
      <textarea id="room-data" rows="11" spellcheck="false"></textarea>
      <button type="button" data-schema>Exporter le schéma JSON</button>
      <label for="room-file">Importer une salle JSON</label>
      <input id="room-file" type="file" accept=".json,application/json">

      <label for="model-file">Importer un GLB</label>
      <input id="model-file" type="file" accept=".glb">
      <button type="button" data-glb>Exporter GLB</button>
      <p data-model role="status"></p>
    </details>
    <section class="panel studio-trace" data-studio-trace>
      <h2>Trace du jeu</h2><pre data-trace aria-label="Trace de propagation"></pre>
    </section>`);
  const workspace = host.querySelector<HTMLElement>('.workspace')!;
  workspace.classList.add('studio-workspace');
  const toolbar = workspace.querySelector('.toolbar')!;
  toolbar.append(workspace.querySelector('[data-studio-toolbar]')!);
  const result = document.createElement('p');
  result.dataset.result = '';
  result.setAttribute('role', 'status');
  toolbar.append(result);
  const center = document.createElement('div');
  center.className = 'studio-center';
  stage.before(center);
  center.append(stage, workspace.querySelector('[data-plan-panel]')!, workspace.querySelector('[data-studio-trace]')!);
  const profile = host.querySelector<HTMLSelectElement>('[data-profile]')!;
  const input = host.querySelector('textarea')!;
  input.value = JSON.stringify(room, null, 2);
  const { replace } = mountEditor(host, input);
  const examples = host.querySelector<HTMLSelectElement>('#studio-example')!;
  fillSceneOptions(examples, labScenes);
  host.querySelector<HTMLButtonElement>('[data-example]')!.onclick = () => {
    const example = labScenes.find(entry => entry.key === examples.value);
    if (example) {
      replace(JSON.stringify(example.room, null, 2));
      result.textContent = 'Exemple chargé dans l’éditeur.';
    }
  };
  const catalog = host.querySelector('[data-catalog]')!;
  for (const [type, descriptor] of Object.entries(ports)) {
    const entries = Object.entries(descriptor.inputs ?? {}).map(([name, signal]) => `${name} (${signal})`);
    const labels = [type];
    if (entries.length) labels.push(`entrées ${entries.join(', ')}`);
    if (descriptor.output) labels.push(`sortie ${descriptor.output}`);
    if (descriptor.delayed) labels.push('échantillonné au tick');
    if (descriptor.interactive) labels.push('commande E');
    const row = document.createElement('li');
    row.textContent = labels.join(' · ');
    catalog.append(row);
  }
  let session = startSession(stage, room);
  let model: RoomModel | undefined;
  let disposed = false;
  const modelStatus = host.querySelector('[data-model]')!;
  const file = host.querySelector<HTMLInputElement>('#model-file')!;
  const exportButton = host.querySelector<HTMLButtonElement>('[data-glb]')!;
  function report(error: unknown) {
    modelStatus.textContent = error instanceof Error ? error.message : String(error);
  }
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.disabled = exportButton.disabled = true;
    try {
      const next = validate();
      if (selected.size > 25 * 1024 * 1024) throw new Error('Le fichier dépasse 25 Mio.');
      const imported = await importRoomModel(await selected.arrayBuffer(), next);
      if (disposed) {
        imported.dispose();
        return;
      }
      try {
        const replacement = startSession(stage, next, imported);
        session.dispose();
        session = replacement;
        session.setProfile(profile.value);
      } catch (error) {
        imported.dispose();
        throw error;
      }
      model?.dispose();
      model = imported;
      modelStatus.textContent = `Modèle chargé · ${imported.nodes.size} racines identifiées.`;
    } catch (error) {
      report(error);
    } finally {
      file.disabled = exportButton.disabled = false;
      file.value = '';
    }
  };
  exportButton.onclick = async () => {
    file.disabled = exportButton.disabled = true;
    try {
      const next = validate();
      model?.validate(next);
      const bytes = await exportRoomModel(next, model);
      if (!disposed) download(`${next.id}.glb`, bytes, 'model/gltf-binary');
    } catch (error) {
      report(error);
    } finally {
      file.disabled = exportButton.disabled = false;
    }
  };
  profile.onchange = () => session.setProfile(profile.value);
  function validate() {
    const parsed = roomSchema.parse(JSON.parse(input.value));
    result.textContent = 'Salle validée.';
    return parsed;
  }
  host.querySelector<HTMLButtonElement>('[data-play]')!.onclick = () => {
    try {
      const next = validate();
      model?.validate(next);
      const replacement = startSession(stage, next, model);
      session.dispose();
      session = replacement;
      session.setProfile(profile.value);
    } catch (error) {
      result.textContent = error instanceof Error ? error.message : String(error);
    }
  };
  const roomFile = host.querySelector<HTMLInputElement>('#room-file')!;
  roomFile.onchange = async () => {
    const selected = roomFile.files?.[0];
    if (!selected) return;
    roomFile.disabled = true;
    try {
      if (selected.size > 1024 * 1024) throw new Error('Le JSON dépasse 1 Mio.');
      const text = await selected.text();
      roomSchema.parse(JSON.parse(text));
      if (disposed) return;
      replace(text);
      result.textContent = 'Salle importée. Cliquez sur « Jouer ici » pour l’essayer.';
    } catch (error) {
      result.textContent = error instanceof Error ? error.message : String(error);
    } finally {
      roomFile.disabled = false;
      roomFile.value = '';
    }
  };
  host.querySelector<HTMLButtonElement>('[data-schema]')!.onclick = () => {
    const schema = z.toJSONSchema(roomSchema, { io: 'input' });
    download('agi-r-room-v1.schema.json', JSON.stringify(schema, null, 2), 'application/schema+json');
  };
  host.querySelector<HTMLButtonElement>('[data-save]')!.onclick = () => {
    try {
      const next = validate();
      download(`${next.id}.json`, JSON.stringify(next, null, 2), 'application/json');
    } catch (error) {
      result.textContent = error instanceof Error ? error.message : String(error);
    }
  };
  const trace = host.querySelector('[data-trace]')!;
  stage.addEventListener('diagnostic', () => { trace.textContent = session.trace.join('\n'); });
  return () => {
    disposed = true;
    session.dispose();
    model?.dispose();
  };
}
