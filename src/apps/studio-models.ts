import { describeError } from '../content/validation-messages';
import { modelRoleLabels } from '../content/model-manifest';
import { bundledModels } from '../content/bundled-models';
import { setKnownModels } from '../content/model-pieces';
import type { StoredModel } from '../loading/model-store';
import { download } from './layout';

export const modelsMarkup = `
      <fieldset class="studio-models" data-models>
        <legend>Modèles importés (Blender)</legend>
        <button type="button" data-model-import title="GLB exporté de Blender : objet simple, pièces mobiles (PIVOT_, SLIDE_), collisions (COL_) et animations">Importer un modèle 3D…</button>
        <ul data-model-list></ul>
        <p data-model-status role="status"></p>
      </fieldset>`;

/**
 * « Modèles importés » (docs/37): the models of this browser, shown in the catalogue family
 * « Mes modèles ». Each can be set again, replaced by a new export from Blender (with the
 * changes shown and broken references resolved), put back to its previous version, exported
 * for Blender with its settings, or removed (rooms that use it then draw the kit).
 */
export function mountModels(host: HTMLElement, context: {
  /** A model was added: load it for the room and refresh the catalogue. */
  added(id: string): Promise<void>;
  /** A stored model changed or was removed: redraw the room with the new version. */
  changed(): Promise<void>;
  /** The catalogue lists the known models again. */
  listed(): void;
}) {
  const list = host.querySelector<HTMLUListElement>('[data-model-list]')!;
  const status = host.querySelector<HTMLElement>('[data-model-status]')!;
  const importButton = host.querySelector<HTMLButtonElement>('[data-model-import]')!;
  let disposed = false;
  const store = () => import('../loading/model-store');
  const dialogHost = document.body;

  async function busy(task: () => Promise<string | undefined>) {
    try {
      const message = await task();
      if (message) status.textContent = message;
    } catch (error) {
      status.textContent = describeError(error);
    }
  }

  async function open(options: Parameters<typeof import('./model-dialog')['openModelDialog']>[1]) {
    // The Charger window is modal too: it closes so the importer is the only dialog.
    host.querySelector<HTMLDialogElement>('[data-load]')?.close();
    const { openModelDialog } = await import('./model-dialog');
    return openModelDialog(dialogHost, options);
  }

  function row(model: StoredModel) {
    const item = document.createElement('li');
    item.dataset.modelId = model.id;
    const name = document.createElement('span');
    const { manifest } = model;
    name.textContent = `${model.label} · ${modelRoleLabels[manifest.role]} · ${manifest.size.map(v => v.toFixed(2)).join(' × ')} m${manifest.parts.length ? ` · ${manifest.parts.length} pièce(s)` : ''}${manifest.clips.length ? ` · ${manifest.clips.length} clip(s)` : ''}`;
    const button = (text: string, label: string, action: () => Promise<string | undefined>) => {
      const control = document.createElement('button');
      control.type = 'button';
      control.textContent = text;
      control.setAttribute('aria-label', `${label} ${model.label}`);
      control.onclick = () => busy(action);
      return control;
    };
    item.append(name,
      button('Régler…', 'Régler', async () => {
        const stored = await open({ mode: 'edit', stored: model });
        if (!stored) return undefined;
        await refresh();
        await context.changed();
        return `Réglages de « ${stored.label} » enregistrés.`;
      }),
      button('Remplacer…', 'Remplacer', async () => {
        const stored = await open({ mode: 'replace', stored: model });
        if (!stored) return undefined;
        await refresh();
        await context.changed();
        return `« ${stored.label} » remplacé : les objets posés gardent leur boîte, leurs liaisons et leurs réglages.`;
      }),
      ...(model.previous ? [button('Version précédente', 'Revenir à la version précédente de', async () => {
        await (await store()).restorePreviousModel(model.id);
        await refresh();
        await context.changed();
        return `« ${model.label} » revient à sa version précédente.`;
      })] : []),
      button('Exporter GLB', 'Exporter pour Blender', async () => {
        const { modelForBlender } = await import('../rendering/model-export');
        download(`${model.label}.glb`, modelForBlender(await model.bytes.arrayBuffer(), model.manifest), 'model/gltf-binary');
        return `« ${model.label} » exporté avec ses réglages (propriétés personnalisées agirModel, agirPart).`;
      }),
      button('Retirer', 'Retirer', async () => {
        await (await store()).deleteModel(model.id);
        await refresh();
        await context.changed();
        return `« ${model.label} » retiré : les objets qui l’utilisaient sont dessinés avec le kit.`;
      }));
    return item;
  }

  async function refresh() {
    const models = await (await store()).listModels();
    if (disposed) return;
    // The models shipped with the game (ADR 0065) are placed like the author's own.
    setKnownModels([
      ...bundledModels.map(model => ({ id: model.id, label: `${model.label} (fourni)`, manifest: model.manifest })),
      ...models.map(model => ({ id: model.id, label: model.label, manifest: model.manifest, ...(model.picture ? { picture: model.picture } : {}) })),
    ]);
    list.replaceChildren(...models.map(row));
    context.listed();
  }

  importButton.onclick = () => busy(async () => {
    const stored = await open({ mode: 'import' });
    if (!stored) return undefined;
    await refresh();
    await context.added(stored.id);
    return `« ${stored.label} » ajouté : catalogue › Mes modèles, glissez-le dans la vue.`;
  });
  void refresh();
  return { refresh, dispose: () => { disposed = true; } };
}
