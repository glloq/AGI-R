import type { Room } from '../content/room';
import { describeError } from '../content/validation-messages';
import type { KitPack } from '../rendering/kit/pack';
import { download } from './layout';

export const studioKitMarkup = `
      <fieldset class="studio-kit" data-studio-kit>
        <legend>Kit low poly et Blender</legend>
        <button type="button" data-room-glb title="Une racine par entité (agirId), faces peintes avec leurs UV et leurs images">Exporter la salle GLB (Blender)</button>
        <button type="button" data-kit-pack-export title="Chaque asset du kit à sa taille de référence, à remodeler dans Blender">Exporter le pack de kit GLB</button>
        <label for="studio-kit-file">Importer et activer un pack de kit GLB</label>
        <input id="studio-kit-file" type="file" accept=".glb">
        <button type="button" data-kit-pack-clear>Revenir au kit procédural</button>
        <p data-studio-kit-status role="status"></p>
      </fieldset>`;

/**
 * Blender exchanges of the 3D Studio: the room GLB, the kit pack to remodel, and the pack used
 * by the whole game (activated here, applied to the room at once, validated on every load).
 */
export function mountStudioKit(host: HTMLElement, context: {
  /** Room shown (edited document or played room), undefined before the first scene. */
  room(): Room | undefined;
  /** Active pack, if any, used by the room export. */
  pack(): KitPack | undefined;
  /** Reads the active pack again and redraws the room with it. */
  activated(): Promise<void>;
}) {
  const status = host.querySelector<HTMLElement>('[data-studio-kit-status]')!;
  const file = host.querySelector<HTMLInputElement>('#studio-kit-file')!;
  const buttons = [...host.querySelectorAll<HTMLButtonElement>('[data-studio-kit] button')];
  const busy = async (task: () => Promise<string | undefined>) => {
    for (const control of [file, ...buttons]) control.disabled = true;
    try {
      const message = await task();
      if (message) status.textContent = message;
    } catch (error) {
      status.textContent = describeError(error);
    } finally {
      for (const control of [file, ...buttons]) control.disabled = false;
    }
  };
  const showActive = async () => {
    const { readActiveKitPack } = await import('../loading/kit-store');
    const stored = await readActiveKitPack();
    host.querySelector<HTMLButtonElement>('[data-kit-pack-clear]')!.hidden = !stored;
    return stored;
  };
  void showActive().then(stored => {
    if (stored && !status.textContent) status.textContent = `Pack actif dans le jeu : ${stored.name}.`;
  });

  host.querySelector<HTMLButtonElement>('[data-room-glb]')!.onclick = () => busy(async () => {
    const room = context.room();
    if (!room) return undefined;
    const { exportRoomModel } = await import('../rendering/glb-export');
    const bytes = await exportRoomModel(room, undefined, context.pack(), id => import('../loading/pictures').then(pictures => pictures.pictureImage(id)));
    download(`${room.id}.glb`, bytes, 'model/gltf-binary');
    return `Salle exportée en GLB · ${room.entities.length} racines (agirId).`;
  });
  host.querySelector<HTMLButtonElement>('[data-kit-pack-export]')!.onclick = () => busy(async () => {
    const { exportKitPack } = await import('../rendering/glb-export');
    download('agi-r-kit-v1.glb', await exportKitPack(), 'model/gltf-binary');
    return 'Pack de kit exporté : remodelez-le dans Blender, puis importez-le ici.';
  });
  file.onchange = () => busy(async () => {
    const selected = file.files?.[0];
    file.value = '';
    if (!selected) return undefined;
    if (selected.size > 25 * 1024 * 1024) throw new Error('Le pack dépasse 25 Mio.');
    // Validated before it is stored: a refused pack leaves the active one in place.
    const { parseKitPack } = await import('../rendering/kit/pack');
    const pack = await parseKitPack(await selected.arrayBuffer());
    const count = pack.assets.length;
    pack.dispose();
    const { writeActiveKitPack } = await import('../loading/kit-store');
    const name = selected.name.slice(0, 80) || 'pack';
    await writeActiveKitPack(name, selected);
    await context.activated();
    await showActive();
    return `Pack « ${name} » activé · ${count} assets remplacés dans le Studio et le Player.`;
  });
  host.querySelector<HTMLButtonElement>('[data-kit-pack-clear]')!.onclick = () => busy(async () => {
    const { clearActiveKitPack } = await import('../loading/kit-store');
    await clearActiveKitPack();
    await context.activated();
    await showActive();
    return 'Kit procédural rétabli.';
  });
}
