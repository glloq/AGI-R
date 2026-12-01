import type { Entity, Mechanism } from '../content/room';
import { artworkIds, artworkNames, faces, finishDefaults, markingSymbols, surfaceMaterials, type Face } from '../content/surface-materials';
import { faceFrame, faceSurface, largestFace } from '../rendering/surfaces/geometry';
import { type UvPlacement } from '../content/uv';
import { openUvDialog } from './uv-dialog';
import { kitColliders } from '../content/asset-kit';
import { paintArtwork } from '../rendering/surfaces/artworks';
import { paintMarking } from '../rendering/surfaces/decal';
import { paintSurface } from '../rendering/surfaces/procedural';
import { imagePicker } from './image-picker';
import { inspectorProfile } from '../content/inspector-profile';

/** A selectable imported texture (E4) or room light (decal reveal). */
export interface Choice { readonly id: string; readonly label: string }

const faceNames: Record<Face, string> = {
  top: 'Dessus', bottom: 'Dessous', north: 'Nord (−Z)', south: 'Sud (+Z)', east: 'Est (+X)', west: 'Ouest (−X)',
};
export const symbolNames: Record<(typeof markingSymbols)[number], string> = {
  arrow: 'Flèche', circle: 'Cercle', cross: 'Croix', triangle: 'Triangle', square: 'Carré',
  star: 'Étoile', eye: 'Œil', key: 'Clé', bolt: 'Éclair', wave: 'Onde',
};
const facingNames = { '+x': 'Vers +X', '-x': 'Vers −X', '+y': 'Vers le haut', '-y': 'Vers le bas', '+z': 'Vers +Z', '-z': 'Vers −Z' };

/**
 * Surface and marking fields shared by the Studio inspector and the Sandbox edit panel: same
 * markup, same rules, so both editors produce identical documents.
 */
export const entityFieldsMarkup = `
  <label class="inline" data-colliders-label hidden><input data-colliders type="checkbox"> Plateau et pieds : le robot passe dessous</label>
  <fieldset class="entity-surface" data-surface-fields>
    <legend>Matériau (texture, teinte, rugosité, émission, métal)</legend>
    <label>Faces <select data-surface-face></select></label>
    <label>Matériau <select data-surface-material></select></label>
    <div class="studio-dimensions">
      <label>Teinte <input data-surface-tint type="color" value="#ffffff"></label>
      <label>Motif (m) <input data-surface-scale type="number" min="0.05" max="20" step="0.05"></label>
    </div>
    <label>Rotation du motif <select data-surface-rotation>
      <option value="0">0°</option><option value="90">90°</option><option value="180">180°</option><option value="270">270°</option>
    </select></label>
    <p class="uv-summary"><button type="button" data-uv-open title="Placer la texture sur la face : une image qui remplit la face, décalage, échelle, angle, miroir">Placer la texture…</button>
      <span class="hint" data-uv-summary></span></p>
    <div class="finish-sliders">
      <label>Rugosité <input data-surface-roughness type="range" min="0" max="1" step="0.05"><output data-finish-out="roughness"></output></label>
      <p class="hint">0 : brillant, reflets nets · 1 : mat, lumière diffuse.</p>
      <label>Émission <input data-surface-emission type="range" min="0" max="2" step="0.1"><output data-finish-out="emission"></output></label>
      <p class="hint">La face brille de sa propre texture (écran, néon, voyant), même dans le noir ; elle n’éclaire pas ses voisins.</p>
      <label>Métal <input data-surface-metalness type="range" min="0" max="1" step="0.05"><output data-finish-out="metalness"></output></label>
      <p class="hint">Un métal renvoie son environnement au lieu de la lumière : il brille avec les reflets (profil Fluidité) et paraît plus sombre ailleurs. 0 pour la peinture, le bois, le plastique.</p>
      <button type="button" data-finish-reset title="Rugosité et métal du matériau choisi, sans émission">Valeurs du matériau</button>
    </div>
  </fieldset>
  <fieldset class="entity-decal" data-decal-fields hidden>
    <legend>Marquage peint</legend>
    <label>Orientation <select data-decal-facing></select></label>
    <label>Contenu <select data-decal-content>
      <option value="text">Texte</option><option value="symbol">Symbole</option><option value="texture">Image (livrée ou importée)</option>
      <option value="artwork">Œuvre (affiche, tableau, photo, plan)</option><option value="document">Document</option>
    </select></label>
    <label data-decal-artwork-label>Œuvre <select data-decal-artwork></select></label>
    <label data-decal-frame-label>Cadre <select data-decal-frame>
      <option value="none">Sans</option><option value="thin">Fin</option><option value="wood">Bois</option><option value="metal">Métal</option><option value="paper">Papier</option>
    </select></label>
    <label data-decal-title-label>Titre du document <input data-decal-title maxlength="40"></label>
    <label data-decal-lines-label>Lignes du document <textarea data-decal-lines rows="4" maxlength="740"></textarea></label>
    <label data-decal-text-label>Texte <input data-decal-text maxlength="24"></label>
    <label data-decal-symbol-label>Symbole <select data-decal-symbol></select></label>
    <label data-decal-texture-label>Image <select data-decal-texture></select></label>
    <label>Visibilité <select data-decal-reveal>
      <option value="always">Toujours visible</option>
      <option value="robot-lamp">Sous la lampe du robot</option>
      <option value="light">Sous une lampe de la salle</option>
    </select></label>
    <label data-decal-light-label>Lampe <select data-decal-light></select></label>
    <label class="inline"><input data-decal-clue type="checkbox"> Indice nécessaire (jamais réduit)</label>
  </fieldset>
`;

export function mountEntityFields(root: HTMLElement, textures: () => readonly Choice[], lights: () => readonly Choice[]) {
  const q = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const face = q<HTMLSelectElement>('[data-surface-face]');
  const material = q<HTMLSelectElement>('[data-surface-material]');
  const tint = q<HTMLInputElement>('[data-surface-tint]');
  const scale = q<HTMLInputElement>('[data-surface-scale]');
  const rotation = q<HTMLSelectElement>('[data-surface-rotation]');
  const roughness = q<HTMLInputElement>('[data-surface-roughness]');
  const emission = q<HTMLInputElement>('[data-surface-emission]');
  const metalness = q<HTMLInputElement>('[data-surface-metalness]');
  const decalFields = q<HTMLFieldSetElement>('[data-decal-fields]');
  const surfaceFields = q<HTMLFieldSetElement>('[data-surface-fields]');
  const facing = q<HTMLSelectElement>('[data-decal-facing]');
  const content = q<HTMLSelectElement>('[data-decal-content]');
  const text = q<HTMLInputElement>('[data-decal-text]');
  const symbol = q<HTMLSelectElement>('[data-decal-symbol]');
  const texture = q<HTMLSelectElement>('[data-decal-texture]');
  const reveal = q<HTMLSelectElement>('[data-decal-reveal]');
  const light = q<HTMLSelectElement>('[data-decal-light]');
  const clue = q<HTMLInputElement>('[data-decal-clue]');
  const artwork = q<HTMLSelectElement>('[data-decal-artwork]');
  const frame = q<HTMLSelectElement>('[data-decal-frame]');
  const docTitle = q<HTMLInputElement>('[data-decal-title]');
  const docLines = q<HTMLTextAreaElement>('[data-decal-lines]');
  for (const id of artworkIds) artwork.add(new Option(artworkNames[id], id));
  const colliders = q<HTMLInputElement>('[data-colliders]');
  const collidersLabel = q<HTMLLabelElement>('[data-colliders-label]');
  face.add(new Option('Toutes les faces', ''));
  for (const name of faces) face.add(new Option(faceNames[name], name));
  for (const [value, label] of Object.entries(facingNames)) facing.add(new Option(label, value));
  for (const name of markingSymbols) symbol.add(new Option(symbolNames[name], name));
  let entity: Entity | undefined;
  let onFace: ((face: Face | '') => void) | undefined;
  /** Texture placement of the shown face (or of all faces), saved with the other fields. */
  let placement: UvPlacement | undefined;
  const uvSummary = q<HTMLElement>('[data-uv-summary]');
  const describePlacement = (uv: UvPlacement | undefined) => {
    if (!uv) return 'Motif répété à la taille du matériau.';
    const parts = [uv.mode === 'fit' ? 'Une image sur la face' : 'Motif répété'];
    if (uv.scale) parts.push(`échelle ${uv.scale[0]} × ${uv.scale[1]}`);
    if (uv.offset) parts.push('décalée');
    if (uv.angle) parts.push(`${uv.angle}°`);
    if (uv.flip?.[0] || uv.flip?.[1]) parts.push('en miroir');
    return `${parts.join(', ')}.`;
  };
  // Picture tiles: a click selects the option and fires `change`, which applies it at once.
  const form = root instanceof HTMLFormElement ? root : root.closest('form');
  const pickers = [
    imagePicker(material, value => {
      if (Object.hasOwn(surfaceMaterials, value)) return paintSurface(value as keyof typeof surfaceMaterials, 48);
      if (value.startsWith('tex-') || value.startsWith('img-')) void importedPicture(value);
      return undefined;
    }),
    imagePicker(symbol, value => paintMarking({ type: 'decal', content: 'symbol', symbol: value, facing: '+z', reveal: 'always', clue: false, frame: 'none' } as Extract<Mechanism, { type: 'decal' }>, '#f4f1e8', [1, 1], 48)),
    imagePicker(artwork, value => paintArtwork(value as (typeof artworkIds)[number], [1.4, 1], 'none', 64)),
    imagePicker(frame, value => paintArtwork('landscape', [1.4, 1], value as 'none', 48)),
    // Pictures of a display panel (puzzle images, imported textures): their own thumbnails.
    imagePicker(texture, value => {
      void panelPicture(value);
      return undefined;
    }),
  ];
  const refreshPickers = () => { for (const picker of pickers) picker.refresh(); };
  /** Thumbnail of a panel picture, read when first shown. */
  async function panelPicture(id: string) {
    const { pictureImage } = await import('../loading/pictures');
    const image = await pictureImage(id).catch(() => undefined);
    if (!image) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    canvas.getContext('2d')?.drawImage(image, 0, 0, 48, 48);
    pickers[4]!.setPicture(id, canvas.toDataURL('image/png'));
  }
  /** Bundled images and imported textures: their own picture, read when first shown. */
  async function importedPicture(id: string) {
    const { pictureImage } = await import('../loading/pictures');
    const image = await pictureImage(id).catch(() => undefined);
    if (!image) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    canvas.getContext('2d')?.drawImage(image, 0, 0, 48, 48);
    pickers[0]!.setPicture(id, canvas.toDataURL('image/png'));
  }

  function fillMaterials(selected: string, allowNone: string) {
    material.replaceChildren(new Option(allowNone, ''));
    for (const [id, info] of Object.entries(surfaceMaterials)) material.add(new Option(info.label, id));
    // Materials only: bundled pictures (img-…, visual puzzles) belong to display panels; a face
    // that already uses one keeps it in the list.
    for (const choice of textures()) {
      if (choice.id.startsWith('img-') && choice.id !== selected) continue;
      material.add(new Option(`${choice.id.startsWith('img-') ? 'Image' : 'Texture'} · ${choice.label}`, choice.id));
    }
    if (selected && ![...material.options].some(option => option.value === selected)) material.add(new Option(`Texture absente · ${selected}`, selected));
    material.value = selected;
  }

  function showSurface() {
    const target = face.value as Face | '';
    const surface = entity?.surface;
    if (!target) {
      fillMaterials(surface?.material ?? '', 'Couleur unie (kit)');
      tint.value = surface?.tint ?? '#ffffff';
      scale.value = surface?.scale !== undefined ? String(surface.scale) : '';
      rotation.value = String(surface?.rotation ?? 0);
      showFinish(surface?.material, surface);
      placement = surface?.uv;
    } else {
      const override = surface?.faces?.[target];
      fillMaterials(override?.material ?? '', surface ? 'Comme les autres faces' : 'Couleur unie (kit)');
      const effective = entity ? faceSurface(entity, target) : undefined;
      tint.value = override?.tint ?? effective?.tint ?? '#ffffff';
      scale.value = override?.scale !== undefined ? String(override.scale) : '';
      rotation.value = String(override?.rotation ?? 0);
      showFinish(override?.material ?? effective?.material, override);
      placement = override?.uv ?? (override ? undefined : surface?.uv);
    }
    uvSummary.textContent = describePlacement(placement);
    q<HTMLButtonElement>('[data-uv-open]').disabled = !entity || !material.value;
    scale.placeholder = material.value && Object.hasOwn(surfaceMaterials, material.value)
      ? String(surfaceMaterials[material.value as keyof typeof surfaceMaterials].tile) : '1';
    refreshPickers();
  }

  /**
   * The finish sliders show the value the surface really gets: the author's, else the material's.
   * A slider moved by the author is explicit (saved); « Valeurs du matériau » drops them.
   */
  function showFinish(id: string | undefined, set: { roughness?: number; emission?: number; metalness?: number } | undefined) {
    const defaults = finishDefaults(id ?? '');
    const value = { roughness: set?.roughness ?? defaults.roughness, emission: set?.emission ?? 0, metalness: set?.metalness ?? defaults.metalness };
    for (const [input, key] of [[roughness, 'roughness'], [emission, 'emission'], [metalness, 'metalness']] as const) {
      input.value = String(value[key]);
      input.dataset.explicit = String(set?.[key] !== undefined && (key !== 'emission' || Boolean(set.emission)));
      showFinishValue(input, key);
    }
  }
  function showFinishValue(input: HTMLInputElement, key: 'roughness' | 'emission' | 'metalness') {
    const out = root.querySelector<HTMLOutputElement>(`[data-finish-out="${key}"]`)!;
    out.textContent = `${Number(input.value).toFixed(2)}${input.dataset.explicit === 'true' ? '' : ' (matériau)'}`;
  }
  for (const [input, key] of [[roughness, 'roughness'], [emission, 'emission'], [metalness, 'metalness']] as const) {
    input.addEventListener('input', () => {
      input.dataset.explicit = 'true';
      showFinishValue(input, key);
    });
  }
  q<HTMLButtonElement>('[data-uv-open]').onclick = () => {
    if (!entity || !material.value) return;
    const target = entity;
    const shownFace = (face.value as Face | '') || largestFace(target);
    const frame = faceFrame(target, shownFace);
    const current = faceSurface(target, shownFace);
    const id = material.value;
    openUvDialog({
      face: shownFace, size: frame.size, centre: frame.centre,
      tile: scale.value ? scale.valueAsNumber : current?.scale ?? 1, rotation: Number(rotation.value), placement,
      async picture() {
        if (Object.hasOwn(surfaceMaterials, id)) return paintSurface(id as keyof typeof surfaceMaterials, 128);
        const { pictureImage } = await import('../loading/pictures');
        return pictureImage(id).catch(() => undefined);
      },
      apply(next) {
        placement = next;
        uvSummary.textContent = describePlacement(placement);
        form?.requestSubmit();
      },
    });
  };
  q<HTMLButtonElement>('[data-finish-reset]').onclick = () => {
    for (const input of [roughness, emission, metalness]) input.dataset.explicit = 'false';
    if (entity) form?.requestSubmit();
  };

  function syncDecal() {
    const kind = content.value;
    q<HTMLLabelElement>('[data-decal-text-label]').hidden = kind !== 'text';
    q<HTMLLabelElement>('[data-decal-symbol-label]').hidden = kind !== 'symbol';
    q<HTMLLabelElement>('[data-decal-texture-label]').hidden = kind !== 'texture';
    q<HTMLLabelElement>('[data-decal-artwork-label]').hidden = kind !== 'artwork';
    q<HTMLLabelElement>('[data-decal-frame-label]').hidden = kind !== 'artwork';
    q<HTMLLabelElement>('[data-decal-title-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-lines-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-light-label]').hidden = reveal.value !== 'light';
    refreshPickers();
  }

  face.onchange = () => {
    showSurface();
    onFace?.(face.value as Face | '');
  };
  // Appearance applies at once: any change of material, colour, finish or marking submits the
  // inspector (one validated undo step). Choosing which face is shown does not.
  const instant = (event: Event) => {
    if (event.target === face || !entity) return;
    form?.requestSubmit();
  };
  surfaceFields.addEventListener('change', instant);
  decalFields.addEventListener('change', instant);
  colliders.addEventListener('change', instant);
  material.onchange = () => {
    if (material.value && Object.hasOwn(surfaceMaterials, material.value)) {
      scale.placeholder = String(surfaceMaterials[material.value as keyof typeof surfaceMaterials].tile);
    }
  };
  content.onchange = reveal.onchange = syncDecal;

  return {
    /** Shows the fields of an entity (or clears them). */
    /** The face shown in the material fields ('' = all faces), e.g. the face clicked in the view. */
    selectFace(next: Face | '') {
      face.value = next;
      showSurface();
    },
    get face() { return face.value as Face | ''; },
    /** Called when the author picks another face in the list. */
    onFaceChange(listener: (face: Face | '') => void) { onFace = listener; },
    load(next: Entity | undefined) {
      entity = next;
      const mechanism = next?.mechanism;
      const isDecal = mechanism?.type === 'decal';
      decalFields.hidden = !isDecal;
      const preset = next?.model && next.solid && !next.mechanism ? kitColliders(next.model, next.size) : undefined;
      collidersLabel.hidden = !preset;
      colliders.checked = Boolean(next?.colliders);
      surfaceFields.hidden = !next || !inspectorProfile(next).material;
      for (const element of root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-surface-fields] :is(input,select)')) element.disabled = !next;
      showSurface();
      texture.replaceChildren(...textures().map(choice => new Option(choice.label, choice.id)));
      light.replaceChildren(...lights().map(choice => new Option(choice.label, choice.id)));
      if (isDecal) {
        facing.value = mechanism.facing;
        content.value = mechanism.content;
        text.value = mechanism.text ?? '';
        symbol.value = mechanism.symbol ?? 'arrow';
        if (mechanism.texture && ![...texture.options].some(option => option.value === mechanism.texture)) {
          texture.add(new Option(`Texture absente · ${mechanism.texture}`, mechanism.texture));
        }
        texture.value = mechanism.texture ?? texture.options[0]?.value ?? '';
        reveal.value = mechanism.reveal;
        artwork.value = mechanism.artwork ?? 'landscape';
        frame.value = mechanism.frame;
        docTitle.value = mechanism.document?.title ?? 'Note';
        docLines.value = mechanism.document?.lines.join('\n') ?? '';
        light.value = mechanism.light ?? light.options[0]?.value ?? '';
        clue.checked = mechanism.clue;
      }
      syncDecal();
    },
    /** Applies the fields to an entity; the result still goes through room validation. */
    apply(target: Entity): Entity {
      let next: Entity = { ...target };
      const faceName = face.value as Face | '';
      const chosenScale = scale.value === '' ? undefined : scale.valueAsNumber;
      const chosenTint = tint.value.toLowerCase() === '#ffffff' ? undefined : tint.value;
      const turn = Number(rotation.value) as 0 | 90 | 180 | 270;
      const finish = {
        rotation: turn ? turn : undefined,
        roughness: roughness.dataset.explicit !== 'true' ? undefined : Math.min(1, Math.max(0, roughness.valueAsNumber)),
        emission: emission.dataset.explicit !== 'true' || !emission.valueAsNumber ? undefined : Math.min(2, Math.max(0, emission.valueAsNumber)),
        metalness: metalness.dataset.explicit !== 'true' ? undefined : Math.min(1, Math.max(0, metalness.valueAsNumber)),
        uv: placement,
      };
      if (!surfaceFields.hidden) {
        if (!faceName) {
          if (!material.value) delete next.surface;
          else next.surface = { ...next.surface, material: material.value, tint: chosenTint, scale: chosenScale, ...finish };
        } else if (!next.surface) {
          // A first material on one face: the other faces keep the body colour as plain concrete
          // (same rule as before materials moved from the catalogue to the inspector).
          if (material.value) next.surface = { material: 'concrete', tint: next.color, faces: { [faceName]: { material: material.value, tint: chosenTint, scale: chosenScale, ...finish } } };
        } else {
          const facesNow = { ...next.surface.faces };
          if (!material.value) delete facesNow[faceName];
          else facesNow[faceName] = { material: material.value, tint: chosenTint, scale: chosenScale, ...finish };
          next.surface = { ...next.surface, faces: Object.keys(facesNow).length ? facesNow : undefined };
        }
      }
      if (!collidersLabel.hidden && next.model) {
        const preset = kitColliders(next.model, next.size);
        if (colliders.checked && preset) next.colliders = preset;
        else delete next.colliders;
      }
      if (next.mechanism?.type === 'decal') {
        const kind = content.value as 'text' | 'symbol' | 'texture' | 'artwork' | 'document';
        next.mechanism = {
          type: 'decal', facing: facing.value as typeof next.mechanism.facing, content: kind,
          text: kind === 'text' ? text.value : undefined,
          symbol: kind === 'symbol' ? symbol.value as (typeof markingSymbols)[number] : undefined,
          texture: kind === 'texture' ? texture.value || undefined : undefined,
          artwork: kind === 'artwork' ? artwork.value as (typeof artworkIds)[number] : undefined,
          frame: kind === 'artwork' ? frame.value as 'none' : 'none',
          document: kind === 'document' ? { title: docTitle.value.trim() || 'Note', lines: docLines.value.split('\n').slice(0, 12).map(line => line.slice(0, 60)) } : undefined,
          clue: clue.checked,
          reveal: reveal.value as 'always' | 'robot-lamp' | 'light',
          light: reveal.value === 'light' ? light.value || undefined : undefined,
        };
      }
      next = JSON.parse(JSON.stringify(next)) as Entity;
      return next;
    },
  };
}
