import './studio.css';
import { mountTextures, texturesMarkup } from './studio-textures';
import type { Choice } from './entity-fields';
import { describeError } from '../content/validation-messages';
import room from '../content/reference.json';
import { groupedLabEntries, resolveLabScene } from '../content/lab-catalog';
import { editorMarkup, mountEditor } from './studio-editor';
import { ports } from '../content/room';
import { roomSchema } from '../content/room-migrations';
import { download, fillGroupedOptions } from './layout';
import { readStudioDraft, writeStudioDraft } from './studio-draft';
import { surfacePreviewSuffix } from '../rendering/surfaces/surface-preview';

export function mount(host: HTMLElement) {
  host.innerHTML = `
    <section class="workspace studio-workspace">
    <div class="toolbar">
      <div><p class="mode">AGI-R Studio · outil</p><h1>Plan 2D et fichiers</h1></div>
      <div class="studio-toolbar">
      <button type="button" data-back-studio title="Rapporte cette salle (et son GLB, son pack de kit) dans l’éditeur 3D du Studio">Revenir au Studio 3D</button>
      <button type="button" data-play>Jouer ici</button>
      <button type="button" data-save>Exporter JSON</button>
      </div>
      <p data-result role="status"></p>
    </div>
    ${editorMarkup}
    <details class="panel studio-advanced" data-studio-advanced>
      <summary>Fichiers, JSON et catalogue</summary>
      <div class="actions">
        <label for="studio-example">Exemple</label>
        <select id="studio-example"></select>
        <button type="button" data-example>Remplacer le JSON par l’exemple</button>
      </div>
      <details><summary>Catalogue des mécanismes et ports</summary><ul data-catalog></ul></details>
      <label for="room-data">Salle JSON v4</label>
      <textarea id="room-data" rows="11" spellcheck="false"></textarea>
      <button type="button" data-schema>Exporter le schéma JSON</button>
      <label for="room-file">Importer une salle JSON</label>
      <input id="room-file" type="file" accept=".json,application/json">

      <label for="model-file">Importer un GLB</label>
      <input id="model-file" type="file" accept=".glb">
      <button type="button" data-glb>Exporter GLB</button>
      <p data-model role="status"></p>
      <label for="kit-file">Importer un pack de kit GLB</label>
      <input id="kit-file" type="file" accept=".glb">
      <button type="button" data-kit-export>Exporter le pack de kit GLB</button>
      <button type="button" data-kit-activate disabled>Activer ce pack dans le Sandbox et le Player</button>
      <button type="button" data-kit-deactivate>Désactiver le pack actif</button>
      <p data-kit role="status"></p>
      <p data-kit-active role="status"></p>
      ${texturesMarkup}
    </details>
    </section>`;
  const result = host.querySelector<HTMLElement>('[data-result]')!;
  const input = host.querySelector<HTMLTextAreaElement>('#room-data')!;
  input.value = JSON.stringify(room, null, 2);
  let textureChoices: () => readonly Choice[] = () => [];
  const { replace, refresh: refreshEditor } = mountEditor(host, input, () => textureChoices());
  const textures = mountTextures(host, () => refreshEditor());
  textureChoices = textures.choices;
  const examples = host.querySelector<HTMLSelectElement>('#studio-example')!;
  // Every entry, sorted: demonstration levels, technical demos, then the other scenes.
  fillGroupedOptions(examples, groupedLabEntries());
  host.querySelector<HTMLButtonElement>('[data-example]')!.onclick = async () => {
    const example = resolveLabScene(examples.value);
    if (example) {
      const room = await example.scene.load(example.station);
      if (disposed) return;
      replace(JSON.stringify(room, null, 2));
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
  let model: Blob | undefined;
  let kit: Blob | undefined;
  const kitStatus = host.querySelector('[data-kit]')!;
  const kitFile = host.querySelector<HTMLInputElement>('#kit-file')!;
  const kitExport = host.querySelector<HTMLButtonElement>('[data-kit-export]')!;
  const kitActivate = host.querySelector<HTMLButtonElement>('[data-kit-activate]')!;
  const kitDeactivate = host.querySelector<HTMLButtonElement>('[data-kit-deactivate]')!;
  const kitActive = host.querySelector('[data-kit-active]')!;
  let kitName = 'pack';
  async function showActivePack() {
    const { readActiveKitPack } = await import('../loading/kit-store');
    const stored = await readActiveKitPack();
    if (disposed) return;
    kitActive.textContent = stored ? `Pack actif dans le jeu : ${stored.name}.` : 'Aucun pack actif : le jeu utilise le kit procédural.';
    kitDeactivate.disabled = !stored;
  }
  void showActivePack();
  kitActivate.onclick = async () => {
    if (!kit) return;
    kitActivate.disabled = true;
    try {
      const { writeActiveKitPack } = await import('../loading/kit-store');
      await writeActiveKitPack(kitName, kit);
      await showActivePack();
    } catch (error) {
      kitStatus.textContent = describeError(error);
    } finally {
      kitActivate.disabled = !kit;
    }
  };
  kitDeactivate.onclick = async () => {
    const { clearActiveKitPack } = await import('../loading/kit-store');
    await clearActiveKitPack().catch(() => undefined);
    await showActivePack();
  };
  async function loadPack(blob: Blob) {
    const { parseKitPack } = await import('../rendering/kit/pack');
    return parseKitPack(await blob.arrayBuffer());
  }
  kitFile.onchange = async () => {
    const selected = kitFile.files?.[0];
    if (!selected) return;
    kitFile.disabled = kitExport.disabled = true;
    try {
      if (selected.size > 25 * 1024 * 1024) throw new Error('Le pack dépasse 25 Mio.');
      const pack = await loadPack(selected);
      const count = pack.assets.length;
      pack.dispose();
      if (disposed) return;
      kit = selected;
      kitName = selected.name.slice(0, 80) || 'pack';
      kitActivate.disabled = false;
      kitStatus.textContent = `Pack de kit chargé · ${count} assets remplacés · utilisé par « Jouer ici » et l’export GLB.`;
    } catch (error) {
      kitStatus.textContent = describeError(error);
    } finally {
      kitFile.disabled = kitExport.disabled = false;
      kitFile.value = '';
    }
  };
  kitExport.onclick = async () => {
    kitFile.disabled = kitExport.disabled = true;
    try {
      const { exportKitPack } = await import('../rendering/glb-export');
      const bytes = await exportKitPack();
      if (!disposed) download('agi-r-kit-v1.glb', bytes, 'model/gltf-binary');
    } catch (error) {
      kitStatus.textContent = describeError(error);
    } finally {
      kitFile.disabled = kitExport.disabled = false;
    }
  };
  let disposed = false;
  const modelStatus = host.querySelector('[data-model]')!;
  const file = host.querySelector<HTMLInputElement>('#model-file')!;
  const exportButton = host.querySelector<HTMLButtonElement>('[data-glb]')!;
  function report(error: unknown) {
    modelStatus.textContent = describeError(error);
  }
  file.onchange = async () => {
    const selected = file.files?.[0];
    if (!selected) return;
    file.disabled = exportButton.disabled = true;
    try {
      const next = validate();
      if (selected.size > 25 * 1024 * 1024) throw new Error('Le fichier dépasse 25 Mio.');
      const { importRoomModel } = await import('../rendering/glb');
      const imported = await importRoomModel(await selected.arrayBuffer(), next);
      const count = imported.nodes.size;
      imported.dispose();
      if (disposed) return;
      model = selected;
      modelStatus.textContent = `Modèle chargé · ${count} racines identifiées · ${Math.ceil(selected.size / 1024)} Kio sur 25 Mio autorisés.`;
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
      const [{ importRoomModel }, { exportRoomModel }] = await Promise.all([import('../rendering/glb'), import('../rendering/glb-export')]);
      const imported = model && await importRoomModel(await model.arrayBuffer(), next);
      const pack = !imported && kit ? await loadPack(kit) : undefined;
      try {
        const bytes = await exportRoomModel(next, imported, pack, id => import('../loading/pictures').then(pictures => pictures.pictureImage(id)));
        if (!disposed) download(`${next.id}.glb`, bytes, 'model/gltf-binary');
      } finally {
        imported?.dispose();
        pack?.dispose();
      }
    } catch (error) {
      report(error);
    } finally {
      file.disabled = exportButton.disabled = false;
    }
  };
  function validate() {
    const parsed = roomSchema.parse(JSON.parse(input.value));
    result.textContent = 'Salle validée.';
    return parsed;
  }
  const play = host.querySelector<HTMLButtonElement>('[data-play]')!;
  play.onclick = async () => {
    play.disabled = true;
    try {
      validate();
      await writeStudioDraft({ json: input.value, model, kit });
      if (!disposed) location.assign('./?page=studio-test' + surfacePreviewSuffix(location.search));
    } catch (error) {
      result.textContent = describeError(error);
      play.disabled = false;
    }
  };
  // The 2D plan edits the Studio's room: going back carries the edited room into the 3D editor.
  const back = host.querySelector<HTMLButtonElement>('[data-back-studio]')!;
  back.onclick = async () => {
    back.disabled = true;
    try {
      validate();
      await writeStudioDraft({ json: input.value, model, kit });
      if (!disposed) location.assign('./?page=studio&draft=1' + surfacePreviewSuffix(location.search));
    } catch (error) {
      result.textContent = describeError(error);
      back.disabled = false;
    }
  };
  if (new URLSearchParams(location.search).has('resume')) {
    play.disabled = true;
    input.readOnly = true;
    void readStudioDraft().then(draft => {
      if (disposed || !draft) return;
      roomSchema.parse(JSON.parse(draft.json));
      replace(draft.json);
      model = draft.model;
      if (model) modelStatus.textContent = 'Modèle GLB restauré.';
      kit = draft.kit;
      kitActivate.disabled = !kit;
      if (kit) kitStatus.textContent = 'Pack de kit restauré.';
    }).catch(report).finally(() => {
      play.disabled = false;
      input.readOnly = false;
    });
  }
  const roomFile = host.querySelector<HTMLInputElement>('#room-file')!;
  roomFile.onchange = async () => {
    const selected = roomFile.files?.[0];
    if (!selected) return;
    roomFile.disabled = true;
    try {
      if (selected.size > 8 * 1024 * 1024) throw new Error('Le JSON dépasse 8 Mio.');
      const text = await selected.text();
      roomSchema.parse(JSON.parse(text));
      if (disposed) return;
      replace(text);
      result.textContent = 'Salle importée. Cliquez sur « Jouer ici » pour l’essayer.';
    } catch (error) {
      result.textContent = describeError(error);
    } finally {
      roomFile.disabled = false;
      roomFile.value = '';
    }
  };
  host.querySelector<HTMLButtonElement>('[data-schema]')!.onclick = async () => {
    const schema = (await import('./room-json-schema')).roomJsonSchema();
    download('agi-r-room-v4.schema.json', JSON.stringify(schema, null, 2), 'application/schema+json');
  };
  host.querySelector<HTMLButtonElement>('[data-save]')!.onclick = () => {
    try {
      const next = validate();
      download(`${next.id}.json`, JSON.stringify(next, null, 2), 'application/json');
    } catch (error) {
      result.textContent = describeError(error);
    }
  };
  return () => {
    disposed = true;
    textures.dispose();
  };
}
