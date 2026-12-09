import { h } from '../terminal-editor/dom';
import { listTextures, storeTexture, type StoredTexture } from '../../loading/texture-store';

/**
 * « Panneau image » (lot MR-6, docs/59 § 10): an image of the Lab's texture store (the images of
 * Construire, already checked and kept as lossless WebP when smaller), or a new file imported into
 * it. The panel names the image; it is reduced to its size in the game when published.
 */
export interface PickedImage { readonly id: string; readonly label: string; readonly width: number; readonly height: number }

export function pickImage(host: HTMLElement): Promise<PickedImage | undefined> {
  host.querySelector('dialog[data-mesh-pick-image]')?.remove();
  const dialog = h('dialog', { className: 'mesh-ask mesh-pick-image' });
  dialog.dataset.meshPickImage = '';
  const grid = h('div', { className: 'mesh-pick-grid' });
  const note = h('p', { textContent: 'Choisissez une affiche du jeu, une image du Lab, ou importez-en une (PNG, JPEG ou WebP). Elle sera réduite à la taille du panneau en jeu.' });
  const file = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' });
  file.dataset.meshPickFile = '';
  file.hidden = true;
  const urls: string[] = [];
  return new Promise(resolve => {
    let answer: PickedImage | undefined;
    const choose = (texture: StoredTexture) => { answer = { id: texture.id, label: texture.label, width: texture.width, height: texture.height }; dialog.close(); };
    const importButton = h('button', { type: 'button', className: 'primary', textContent: 'Importer une image…' });
    importButton.dataset.meshPickImport = '';
    importButton.onclick = () => file.click();
    file.onchange = () => {
      const chosen = file.files?.[0];
      if (!chosen) return;
      note.textContent = 'Import…';
      storeTexture(chosen, chosen.name).then(choose, (error: unknown) => { note.textContent = error instanceof Error ? error.message : 'Image refusée.'; });
    };
    const cancel = h('button', { type: 'button', textContent: 'Annuler' });
    cancel.onclick = () => dialog.close();
    dialog.append(h('h3', { textContent: 'Panneau image' }), note, grid, file, h('div', { className: 'mesh-ask-choices' }, importButton, cancel));
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => { for (const url of urls) URL.revokeObjectURL(url); dialog.remove(); resolve(answer); });
    host.append(dialog);
    dialog.showModal();
    importButton.focus();
    // The game's posters first (shipped with the game, nothing to import), then the Lab's images.
    void import('../../content/poster-library').then(({ posters, posterUrl }) => {
      const box = h('div', { className: 'mesh-pick-grid' });
      box.dataset.meshPickPosters = '';
      for (const poster of posters) {
        const control = h('button', { type: 'button', className: 'mesh-pick-item', title: `${poster.label} — ${poster.width} × ${poster.height} px` },
          h('img', { src: posterUrl(poster.id) ?? '', alt: '', width: 64, height: 64, loading: 'lazy' }), h('span', { textContent: poster.label.replace(/^Affiche (AGI-R )?/, '') }));
        control.dataset.meshPickTexture = poster.id;
        control.onclick = () => { answer = { id: poster.id, label: poster.label.replace(/^Affiche (AGI-R )?« (.*) »$/, '$2'), width: poster.width, height: poster.height }; dialog.close(); };
        box.append(control);
      }
      grid.before(h('strong', { textContent: 'Affiches du jeu' }), box, h('strong', { textContent: 'Images du Lab' }));
    });
    void listTextures().then(textures => {
      if (!textures.length) grid.append(h('small', { textContent: 'Aucune image dans ce navigateur pour l’instant.' }));
      for (const texture of textures) {
        const url = URL.createObjectURL(texture.bytes);
        urls.push(url);
        const control = h('button', { type: 'button', className: 'mesh-pick-item', title: `${texture.label} — ${texture.width} × ${texture.height} px` },
          h('img', { src: url, alt: '', width: 64, height: 64 }), h('span', { textContent: texture.label }));
        control.dataset.meshPickTexture = texture.id;
        control.onclick = () => choose(texture);
        grid.append(control);
      }
    });
  });
}
