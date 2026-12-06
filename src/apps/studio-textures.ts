import { describeError } from '../content/validation-messages';
import type { Choice } from './entity-fields';
import { download } from './layout';
import { ADVISED_SIZE } from '../content/texture-optimize';

const kib = (bytes: number) => `${Math.ceil(bytes / 1024)} Kio`;

export const texturesMarkup = `
      <fieldset class="studio-textures" data-textures>
        <legend>Textures importées</legend>
        <label for="texture-file">Importer des images (PNG, JPEG, WebP · 2048 px max)</label>
        <input id="texture-file" type="file" accept="image/png,image/jpeg,image/webp" multiple>
        <ul data-texture-list></ul>
        <button type="button" data-texture-export>Exporter le pack de textures GLB</button>
        <label for="texture-pack-file">Importer un pack de textures GLB</label>
        <input id="texture-pack-file" type="file" accept=".glb">
        <p data-texture-status role="status"></p>
      </fieldset>`;

/**
 * Imported textures, kept in the browser and shared by Studio, Sandbox and Player. A texture pack
 * (GLB, Blender-friendly) carries them between machines with their stable ids.
 */
export function mountTextures(host: HTMLElement, changed: () => void) {
  const file = host.querySelector<HTMLInputElement>('#texture-file')!;
  const packFile = host.querySelector<HTMLInputElement>('#texture-pack-file')!;
  const list = host.querySelector<HTMLUListElement>('[data-texture-list]')!;
  const exportButton = host.querySelector<HTMLButtonElement>('[data-texture-export]')!;
  const status = host.querySelector<HTMLElement>('[data-texture-status]')!;
  let choices: Choice[] = [];
  let disposed = false;
  const store = () => import('../loading/texture-store');

  async function refresh() {
    const textures = await (await store()).listTextures();
    if (disposed) return;
    choices = textures.map(texture => ({ id: texture.id, label: texture.label }));
    list.replaceChildren(...textures.map(texture => {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = `${texture.label} · ${texture.width}×${texture.height} · ${texture.id}`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Retirer';
      remove.setAttribute('aria-label', `Retirer ${texture.label}`);
      remove.onclick = async () => {
        await (await store()).deleteTexture(texture.id).catch(() => undefined);
        status.textContent = `${texture.label} retirée : les surfaces qui l’utilisent affichent le motif « texture absente ».`;
        await refresh();
      };
      row.append(name, remove);
      return row;
    }));
    exportButton.disabled = !textures.length;
    changed();
  }

  async function busy(task: () => Promise<void>) {
    file.disabled = packFile.disabled = exportButton.disabled = true;
    try {
      await task();
    } catch (error) {
      status.textContent = describeError(error);
    } finally {
      file.disabled = packFile.disabled = false;
      exportButton.disabled = !choices.length;
    }
  }

  /**
   * Textures imported before the lossless WebP pass are brought up to date once, in the background,
   * when the Lab mounts (ADR 0099): same ids, same pixels, fewer bytes in the level files.
   */
  async function optimizeExisting() {
    const textures = await store();
    if (disposed || !textures.awaitingOptimization(await textures.listTextures()).length) return;
    await busy(async () => {
      const result = await textures.optimizeStoredTextures((done, total) => {
        if (!disposed && done < total) status.textContent = `Optimisation des textures existantes… ${done + 1}/${total}`;
      });
      if (disposed) return;
      await refresh();
      status.textContent = `${result.count} texture(s) existante(s) optimisée(s) sans perte${result.after < result.before ? ` : ${kib(result.before)} → ${kib(result.after)}` : ' (déjà au plus léger)'}.`;
    });
  }

  file.onchange = () => busy(async () => {
    const { storeTexture } = await store();
    const added: string[] = [];
    let before = 0;
    let after = 0;
    const large: string[] = [];
    const selection = [...file.files ?? []];
    file.value = '';
    for (const [index, selected] of selection.entries()) {
      status.textContent = `Optimisation des images… ${index + 1}/${selection.length}`;
      const stored = await storeTexture(selected, selected.name);
      added.push(stored.label);
      before += selected.size;
      after += stored.bytes.size;
      if (Math.max(stored.width, stored.height) > ADVISED_SIZE) large.push(stored.label);
    }
    await refresh();
    status.textContent = [
      `${added.length} texture(s) importée(s) : choisissez-les dans « Matériau » de l’inspecteur.`,
      after < before ? `Sans perte : ${kib(before)} → ${kib(after)}.` : '',
      large.length ? `${large.join(', ')} : plus de ${ADVISED_SIZE} px, gardée(s) telle(s) dans le Lab et réduite(s) à ${ADVISED_SIZE} px dans le fichier pour le jeu.` : '',
    ].filter(Boolean).join(' ');
  });

  packFile.onchange = () => busy(async () => {
    const selected = packFile.files?.[0];
    packFile.value = '';
    if (!selected) return;
    if (selected.size > 25 * 1024 * 1024) throw new Error('Le pack dépasse 25 Mio.');
    const [{ parseTexturePack }, { storeTexture }] = await Promise.all([import('../rendering/surfaces/texture-pack'), store()]);
    const textures = await parseTexturePack(await selected.arrayBuffer());
    for (const texture of textures) await storeTexture(texture.png, texture.label, texture.id);
    await refresh();
    status.textContent = `Pack de textures importé · ${textures.length} texture(s).`;
  });

  exportButton.onclick = () => busy(async () => {
    const [{ exportTexturePack }, { listTextures, textureImage }] = await Promise.all([import('../rendering/surfaces/texture-pack'), store()]);
    const textures = [];
    for (const texture of await listTextures()) {
      const image = await textureImage(texture.id);
      if (image) textures.push({ id: texture.id, label: texture.label, image });
    }
    const bytes = await exportTexturePack(textures);
    if (!disposed) download('agi-r-textures-v1.glb', bytes, 'model/gltf-binary');
    status.textContent = `Pack exporté · ${textures.length} texture(s).`;
  });

  void refresh().then(optimizeExisting);
  return { choices: () => choices, refresh, dispose: () => { disposed = true; } };
}
