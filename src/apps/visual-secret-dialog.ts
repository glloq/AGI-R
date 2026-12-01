import { inferParents } from '../content/hierarchy';
import { insertPrefab, visualSecretPrefab } from '../content/prefabs';
import { checkSecret, MAX_SECRET_LENGTH, superimpose, visualSharePair, type Picture, type SharePair, type VisualSecretKind } from '../content/visual-secret';
import { describeError } from '../content/validation-messages';
import { download } from './layout';
import type { mountSandboxEditor } from './sandbox-editor';

type Editor = ReturnType<typeof mountSandboxEditor>;

export const visualSecretMarkup = `
  <dialog class="studio-modal visual-secret" data-visual-secret aria-label="Secret visuel en deux images">
    <h2>Secret visuel en deux images</h2>
    <p class="hint">Deux images : A se photographie, B reçoit la projection. Seule leur superposition montre le secret. Les images sont gardées dans ce navigateur, comme les textures importées.</p>
    <form data-visual-secret-form>
      <label>Secret (1 à ${MAX_SECRET_LENGTH} caractères) <input name="secret" maxlength="${MAX_SECRET_LENGTH}" value="42" required autocomplete="off"></label>
      <label>Type <select name="kind">
        <option value="share">Partage aléatoire : chaque image seule est du bruit</option>
        <option value="moire">Moiré : deux trames de lignes (forme devinable sur B de près)</option>
      </select></label>
      <div class="visual-secret-previews">
        <figure><canvas data-preview="a" aria-label="Image A"></canvas><figcaption>A · à photographier</figcaption></figure>
        <figure><canvas data-preview="b" aria-label="Image B"></canvas><figcaption>B · écran</figcaption></figure>
        <figure><canvas data-preview="ab" aria-label="Superposition"></canvas><figcaption>A × B · ce que voit le robot</figcaption></figure>
      </div>
      <output data-visual-secret-status role="status"></output>
      <div class="actions">
        <button type="button" data-visual-secret-shuffle>Nouveau tirage</button>
        <button type="button" data-visual-secret-download>Télécharger A et B (PNG)</button>
        <button type="submit" data-visual-secret-add>Ajouter à la salle</button>
        <button type="button" data-visual-secret-close>Fermer</button>
      </div>
    </form>
  </dialog>`;

/** A grey-level picture drawn into a canvas (one pixel per pixel). */
function toCanvas(picture: Picture, canvas = document.createElement('canvas')) {
  canvas.width = picture.width;
  canvas.height = picture.height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const data = g.createImageData(picture.width, picture.height);
  picture.pixels.forEach((value, index) => data.data.set([value, value, value, 255], index * 4));
  g.putImageData(data, 0, 0);
  return canvas;
}

const toPng = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) =>
  canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Encodage PNG impossible.')), 'image/png'));

/**
 * Studio generator of visual secrets: draws the two images from a short text (authoring tool),
 * stores them like imported textures and inserts the station (image A, screen B, terminal and
 * door) around the robot start. The runtime only ever shows these pictures.
 */
export function mountVisualSecret(host: HTMLElement, editor: Editor, opener: HTMLButtonElement, stored: () => void = () => undefined) {
  const dialog = host.querySelector<HTMLDialogElement>('[data-visual-secret]')!;
  const form = dialog.querySelector<HTMLFormElement>('[data-visual-secret-form]')!;
  const status = dialog.querySelector<HTMLOutputElement>('[data-visual-secret-status]')!;
  const secretInput = form.elements.namedItem('secret') as HTMLInputElement;
  const kindInput = form.elements.namedItem('kind') as HTMLSelectElement;
  const canvases = { a: dialog.querySelector<HTMLCanvasElement>('[data-preview="a"]')!, b: dialog.querySelector<HTMLCanvasElement>('[data-preview="b"]')!, ab: dialog.querySelector<HTMLCanvasElement>('[data-preview="ab"]')! };
  let seed = String(Date.now());
  let current: { secret: string; kind: VisualSecretKind; pair: SharePair } | undefined;

  function draw() {
    try {
      const secret = checkSecret(secretInput.value);
      const kind = kindInput.value as VisualSecretKind;
      // Sub-cells of 16 px (8 for the finer moiré lines): about 224 px per character.
      const pair = visualSharePair(secret, kind, seed, kind === 'share' ? 16 : 8);
      toCanvas(pair.a, canvases.a);
      toCanvas(pair.b, canvases.b);
      toCanvas(superimpose(pair.a, pair.b), canvases.ab);
      current = { secret, kind, pair };
      status.textContent = `${pair.a.width} × ${pair.a.height} px · ${pair.cellsAcross} sous-cases en largeur.`;
    } catch (error) {
      current = undefined;
      status.textContent = describeError(error);
    }
  }

  opener.onclick = () => {
    if (!editor.editing) {
      editor.report('Passez en « Éditer » pour créer un secret visuel.');
      return;
    }
    draw();
    dialog.showModal();
  };
  secretInput.oninput = draw;
  kindInput.onchange = draw;
  dialog.querySelector<HTMLButtonElement>('[data-visual-secret-shuffle]')!.onclick = () => {
    seed = String(Date.now() + Math.random());
    draw();
  };
  dialog.querySelector<HTMLButtonElement>('[data-visual-secret-close]')!.onclick = () => dialog.close();
  dialog.querySelector<HTMLButtonElement>('[data-visual-secret-download]')!.onclick = async () => {
    if (!current) return;
    for (const part of ['a', 'b'] as const) {
      const blob = await toPng(toCanvas(current.pair[part]));
      download(`secret-${current.secret.toLowerCase()}-${part}.png`, await blob.arrayBuffer(), 'image/png');
    }
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const room = editor.document;
    if (!current || !room) return;
    const { secret, kind, pair } = current;
    try {
      const { storeTexture } = await import('../loading/texture-store');
      const name = kind === 'share' ? 'Secret' : 'Moiré';
      const a = await storeTexture(await toPng(toCanvas(pair.a)), `${name} ${secret} · A`);
      const b = await storeTexture(await toPng(toCanvas(pair.b)), `${name} ${secret} · B`);
      stored();
      const prefab = visualSecretPrefab({
        label: `${name} « ${secret} »`, imageA: a.id, imageB: b.id, aspect: pair.a.width / pair.a.height,
        prompt: 'Quel code apparaît quand les deux images se superposent ?', answer: secret,
      });
      // Laid out around the robot start: from there, A is 2 m ahead and B 1.8 m to the right.
      const [x, y, z] = room.spawn;
      const inserted = insertPrefab(room, 'secret', [x, y, z - 0.8], prefab);
      const added = inserted.entities.filter(entity => !room.entities.some(item => item.id === entity.id)).map(entity => entity.id);
      if (!editor.commit(inferParents(inserted, added), added.find(id => id.endsWith('-image-b')))) return;
      editor.report(`Secret « ${secret} » ajouté autour du départ du robot : image A devant, écran B à droite, terminal et porte à gauche.`);
      dialog.close();
    } catch (error) {
      status.textContent = describeError(error);
    }
  };
}
