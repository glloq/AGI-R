import type { Face } from '../content/surface-materials';
import { compactPlacement, faceUv, FILL, fitWithoutStretch, mirrored, type UvPlacement } from '../content/uv';

const faceNames: Record<Face, string> = { top: 'Dessus', bottom: 'Dessous', north: 'Nord', south: 'Sud', east: 'Est', west: 'Ouest' };

export interface UvDialogOptions {
  readonly face: Face;
  /** Width and height of the face along its axes (m), and its centre along them (world, m). */
  readonly size: readonly [number, number];
  readonly centre: readonly [number, number];
  /** Pattern size (m) and legacy quarter turn of the surface. */
  readonly tile: number;
  readonly rotation: number;
  readonly placement?: UvPlacement;
  /** The texture of the face (procedural or imported), drawn under the face in the preview. */
  picture(): Promise<CanvasImageSource | undefined>;
  /** Called with the new placement (undefined: the default one) when the author applies it. */
  apply(placement: UvPlacement | undefined): void;
}

const PREVIEW = 320;
const fixed = (value: number) => Number(value.toFixed(3));

/**
 * « Placement de la texture » (IA-5, docs/25 § 4): the face as seen from outside with its texture,
 * drawn with the very function the game uses (content/uv.ts). Drag the picture to move it, wheel
 * to scale it; fields for offset, stretch, angle and mirror; quick buttons. « Appliquer » makes
 * one undo step in the editor.
 */
export function openUvDialog(options: UvDialogOptions) {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const dialog = el('dialog', { className: 'studio-modal uv-dialog' });
  dialog.setAttribute('aria-label', 'Placement de la texture');
  const [w, h] = options.size;
  const ratio = w / h;
  const canvas = el('canvas', { width: ratio >= 1 ? PREVIEW : Math.max(80, Math.round(PREVIEW * ratio)), height: ratio >= 1 ? Math.max(80, Math.round(PREVIEW / ratio)) : PREVIEW });
  canvas.dataset.uvPreview = '';
  canvas.setAttribute('aria-label', 'Aperçu de la face : glisser pour déplacer la texture, molette pour l’agrandir');
  let placement: UvPlacement = { ...(options.placement ?? {}) };
  let texels: { data: Uint8ClampedArray; width: number; height: number } | undefined;

  const number = (label: string, step: string, value: number, change: (value: number) => void) => {
    const input = el('input', { type: 'number', step, value: String(value) });
    input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) { change(input.valueAsNumber); refresh(); } };
    return { input, label: el('label', {}, label, input) };
  };
  const mode = el('select', {});
  mode.add(new Option('Motif répété (en mètres)', 'tile'));
  mode.add(new Option('Une image sur la face', 'fit'));
  mode.onchange = () => { placement = { ...placement, mode: mode.value as 'tile' | 'fit', offset: [0, 0] }; refresh(); };
  const offsetU = number('Décalage horizontal', '0.01', 0, value => { placement = { ...placement, offset: [value, placement.offset?.[1] ?? 0] }; });
  const offsetV = number('Décalage vertical', '0.01', 0, value => { placement = { ...placement, offset: [placement.offset?.[0] ?? 0, value] }; });
  const scaleU = number('Échelle horizontale', '0.05', 1, value => { placement = { ...placement, scale: [Math.max(0.01, value), keepRatio.checked ? Math.max(0.01, value) : placement.scale?.[1] ?? 1] }; });
  const scaleV = number('Échelle verticale', '0.05', 1, value => { placement = { ...placement, scale: [keepRatio.checked ? Math.max(0.01, value) : placement.scale?.[0] ?? 1, Math.max(0.01, value)] }; });
  const keepRatio = el('input', { type: 'checkbox', checked: true });
  const angle = el('input', { type: 'range', min: '-180', max: '180', step: '1', value: '0' });
  const angleOut = el('output', {});
  angle.oninput = () => { placement = { ...placement, angle: angle.valueAsNumber }; refresh(); };
  const flipU = el('input', { type: 'checkbox' });
  const flipV = el('input', { type: 'checkbox' });
  flipU.onchange = flipV.onchange = () => { placement = { ...placement, flip: [flipU.checked, flipV.checked] }; refresh(); };

  const quick = (label: string, title: string, make: () => UvPlacement) => {
    const button = el('button', { type: 'button', title }, label);
    button.onclick = () => { placement = make(); refresh(); };
    return button;
  };
  const apply = el('button', { type: 'button' }, 'Appliquer');
  const cancel = el('button', { type: 'button' }, 'Annuler');
  dialog.append(
    el('h2', {}, `Placement de la texture · face ${faceNames[options.face]} (${fixed(w)} × ${fixed(h)} m)`),
    el('div', { className: 'uv-layout' },
      el('div', { className: 'uv-stage' }, canvas, el('p', { className: 'hint' }, 'Vue de l’extérieur de la face. Glisser : déplacer · molette : agrandir ou réduire.')),
      el('div', { className: 'uv-fields' },
        el('label', {}, 'Mode', mode),
        el('div', { className: 'uv-quick' },
          quick('Remplir la face', 'Une image couvre toute la face, à l’endroit', () => ({ ...FILL })),
          quick('Ajuster sans déformer', 'L’image entière, aussi grande que possible, sans l’étirer', () => fitWithoutStretch(options.size, pictureSize())),
          quick('Centrer', 'Remet le décalage à zéro', () => ({ ...placement, offset: [0, 0] })),
          quick('Pavage du matériau', 'Motif répété à sa taille d’origine, sans réglage', () => ({}))),
        offsetU.label, offsetV.label, scaleU.label, scaleV.label,
        el('label', { className: 'inline' }, keepRatio, ' Garder les proportions'),
        el('div', { className: 'uv-angle' }, el('label', {}, 'Angle', angle), angleOut),
        el('div', { className: 'uv-flips' }, el('label', { className: 'inline' }, flipU, ' Miroir horizontal'), el('label', { className: 'inline' }, flipV, ' Miroir vertical')))),
    el('p', { className: 'actions' }, apply, cancel));

  function pictureSize(): [number, number] {
    return texels ? [texels.width, texels.height] : [1, 1];
  }

  /** The face as the game draws it: every preview pixel takes the texel of its UV. */
  function draw() {
    const context = canvas.getContext('2d');
    if (!context) return;
    const { width, height } = canvas;
    const image = context.createImageData(width, height);
    const [mu, mv] = mirrored[options.face];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        // Seen from outside: right and up on screen, in the face's own axes.
        const a = (x / width - 0.5) * w * (mu ? -1 : 1);
        const b = (0.5 - y / height) * h * (mv ? -1 : 1);
        const [s, t] = faceUv(options.face, { local: [a, b], world: [a + options.centre[0], b + options.centre[1]] }, options.size, options.tile, options.rotation, placement);
        const index = (y * width + x) * 4;
        if (texels) {
          const tx = Math.floor(((s % 1) + 1) % 1 * texels.width);
          const ty = Math.floor((1 - ((t % 1) + 1) % 1) * texels.height) % texels.height;
          const source = (ty * texels.width + tx) * 4;
          image.data[index] = texels.data[source]!;
          image.data[index + 1] = texels.data[source + 1]!;
          image.data[index + 2] = texels.data[source + 2]!;
        } else {
          const check = (Math.floor(s * 4) + Math.floor(t * 4)) % 2 === 0;
          image.data[index] = image.data[index + 1] = image.data[index + 2] = check ? 200 : 90;
        }
        image.data[index + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
  }

  function refresh() {
    mode.value = placement.mode ?? 'tile';
    offsetU.input.value = String(fixed(placement.offset?.[0] ?? 0));
    offsetV.input.value = String(fixed(placement.offset?.[1] ?? 0));
    scaleU.input.value = String(fixed(placement.scale?.[0] ?? 1));
    scaleV.input.value = String(fixed(placement.scale?.[1] ?? 1));
    angle.value = String(placement.angle ?? 0);
    angleOut.textContent = `${Math.round(placement.angle ?? 0)}°`;
    flipU.checked = placement.flip?.[0] ?? false;
    flipV.checked = placement.flip?.[1] ?? false;
    canvas.dataset.uvMode = placement.mode ?? 'tile';
    draw();
  }

  // Drag: the picture follows the pointer; wheel: it grows or shrinks around its place.
  let drag: { x: number; y: number; offset: readonly [number, number] } | undefined;
  canvas.addEventListener('pointerdown', event => {
    drag = { x: event.clientX, y: event.clientY, offset: placement.offset ?? [0, 0] };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) return;
    const box = canvas.getBoundingClientRect();
    const dx = (event.clientX - drag.x) / box.width;
    const dy = -(event.clientY - drag.y) / box.height;
    const [mu, mv] = mirrored[options.face];
    // Fit: offsets are fractions of the face as seen; tile: metres along the world axes.
    const delta: [number, number] = placement.mode === 'fit' ? [dx, dy] : [dx * w * (mu ? -1 : 1), dy * h * (mv ? -1 : 1)];
    placement = { ...placement, offset: [drag.offset[0] + delta[0], drag.offset[1] + delta[1]] };
    refresh();
  });
  canvas.addEventListener('pointerup', () => { drag = undefined; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const factor = event.deltaY < 0 ? 1.1 : 1 / 1.1;
    const [su, sv] = placement.scale ?? [1, 1];
    placement = { ...placement, scale: [Math.max(0.01, su * factor), Math.max(0.01, sv * factor)] };
    refresh();
  }, { passive: false });

  apply.onclick = () => {
    options.apply(compactPlacement(placement));
    dialog.close();
  };
  cancel.onclick = () => dialog.close();
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  refresh();
  dialog.showModal();
  void options.picture().then(picture => {
    if (!picture || !dialog.isConnected) return;
    const source = picture as HTMLCanvasElement;
    // A sample of at most 256 px on its longest side, with the picture's own proportions.
    const [width, height] = [source.width || 128, source.height || 128];
    const reduce = Math.min(1, 256 / Math.max(width, height));
    const sample = document.createElement('canvas');
    sample.width = Math.max(1, Math.round(width * reduce));
    sample.height = Math.max(1, Math.round(height * reduce));
    const context = sample.getContext('2d');
    if (!context) return;
    context.drawImage(picture, 0, 0, sample.width, sample.height);
    texels = { data: context.getImageData(0, 0, sample.width, sample.height).data, width: sample.width, height: sample.height };
    canvas.dataset.uvTexture = 'ready';
    draw();
  });
  return dialog;
}
