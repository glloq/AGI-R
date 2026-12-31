import { fitLine, shownText, storedText } from '../content/live-text';
import type { Memory } from '../content/reactions';
import { insertValueList } from './insert-value';
import { canCompanion, canMind } from '../content/companion';
import { mobileRobot } from '../content/mobile-robots';
import { grainForSurface, grainLevels, grainLevelLabels, type GrainLevel } from '../content/material-grain';
import { TWO_SIDED_SUPPORTS, type BOARD_BACKGROUNDS, type PICTURE_FITS, type DISPLAY_SUPPORTS, type DOCUMENT_STYLES, type Entity, type Mechanism, type TEXT_FONTS } from '../content/room';
import { refitColliders } from './collision-geometry';
import { artworkIds, artworkNames, faces, finishDefaults, markingSymbols, surfaceMaterials, type Face } from '../content/surface-materials';
import { faceFrame, faceSurface, largestFace } from '../rendering/surfaces/geometry';
import { type UvPlacement } from '../content/uv';
import { openUvDialog } from './uv-dialog';
import { kitColors, type KitAssetId } from '../content/asset-kit';
import { kitCollidersFor } from '../content/kit-colliders';
import { kitAssets } from '../content/kit-catalog';
import { appearanceChoices, functionalDefault } from '../content/catalog-sections';
import { isProjector } from '../content/projectors';
import { pieceMount } from '../content/pieces';
import { paintArtwork } from '../rendering/surfaces/artworks';
import { paintMarking } from '../rendering/surfaces/marking';
import { paintSurface } from '../rendering/surfaces/procedural';
import { imagePicker } from './image-picker';
import { inspectorProfile } from '../content/inspector-profile';
export { collidersMarkup, displayBehaviourMarkup, entityFieldsMarkup } from './studio-markup';

/** A selectable imported texture (E4) or room light (decal reveal). */
export interface Choice { readonly id: string; readonly label: string }

const faceNames: Record<Face, string> = {
  top: 'Dessus', bottom: 'Dessous', north: 'Nord (−Z)', south: 'Sud (+Z)', east: 'Est (+X)', west: 'Ouest (−X)',
};
export const symbolNames: Record<(typeof markingSymbols)[number], string> = {
  arrow: 'Flèche', circle: 'Cercle', cross: 'Croix', triangle: 'Triangle', square: 'Carré',
  star: 'Étoile', eye: 'Œil', key: 'Clé', bolt: 'Éclair', wave: 'Onde',
  exit: 'Sortie', wc: 'Toilettes', info: 'Information', warning: 'Danger', 'no-entry': 'Sens interdit', forbidden: 'Interdit',
  'first-aid': 'Premiers secours', fire: 'Incendie', 'arrow-up': 'Flèche vers le haut', stairs: 'Escalier', elevator: 'Ascenseur', bell: 'Accueil (sonnette)',
};
const facingNames = { '+x': 'Vers +X', '-x': 'Vers −X', '+y': 'Vers le haut', '-y': 'Vers le bas', '+z': 'Vers +Z', '-z': 'Vers −Z' };


/** Ready-made looks of a text display, adapted to its use (docs/34 § 9, Q3). */
const textPresets = {
  painted: { font: 'sans', align: 'center', bold: true, size: 1, background: undefined, color: undefined },
  sign: { font: 'sans', align: 'center', bold: true, size: 0.8, background: '#1f4e8c', color: '#ffffff' },
  warning: { font: 'sans', align: 'center', bold: true, size: 0.8, background: '#f2c14e', color: '#111111' },
  label: { font: 'mono', align: 'left', bold: false, size: 0.7, background: '#f4f1e8', color: '#1c1c1c' },
  plaque: { font: 'serif', align: 'center', bold: true, size: 0.75, background: '#b08d57', color: '#2b2118' },
  screen: { font: 'mono', align: 'left', bold: false, size: 0.75, background: '#06140a', color: '#a6ff3a' },
} as const;

export function mountEntityFields(root: HTMLElement, textures: () => readonly Choice[], lights: () => readonly Choice[], memories: () => readonly Memory[] = () => []) {
  const q = <T extends Element>(selector: string) => root.querySelector<T>(selector)!;
  const face = q<HTMLSelectElement>('[data-surface-face]');
  const material = q<HTMLSelectElement>('[data-surface-material]');
  const tint = q<HTMLInputElement>('[data-surface-tint]');
  // One colour on screen (INS-3): the body colour without a material, the material's tint with one.
  const tintLabel = q<HTMLLabelElement>('[data-surface-tint-label]');
  // Placement (INS-3): a repeated pattern (size, quarter turn) or one picture fitted to the face.
  const placementModes = q<HTMLElement>('[data-placement-modes]');
  const modeInputs = [...root.querySelectorAll<HTMLInputElement>('[data-placement-mode]')];
  const tileFields = q<HTMLElement>('[data-tile-fields]');
  const scale = q<HTMLInputElement>('[data-surface-scale]');
  const rotation = q<HTMLSelectElement>('[data-surface-rotation]');
  const roughness = q<HTMLInputElement>('[data-surface-roughness]');
  const emission = q<HTMLInputElement>('[data-surface-emission]');
  const metalness = q<HTMLInputElement>('[data-surface-metalness]');
  const decalFields = q<HTMLFieldSetElement>('[data-decal-fields]');
  /** Game settings of a display (reveal, clue): in « Fonctionnement », applied like the rest. */
  const decalBehaviour = q<HTMLElement>('[data-decal-behaviour]');
  const docStyle = q<HTMLSelectElement>('[data-decal-style]');
  const support = q<HTMLSelectElement>('[data-decal-support]');
  // Lot AF-5 (docs/77): cable length of a hanging poster, back of a two-sided holder (answer 244).
  const cable = q<HTMLInputElement>('[data-decal-cable]');
  const verso = q<HTMLSelectElement>('[data-decal-verso]');
  const versoText = q<HTMLTextAreaElement>('[data-decal-verso-text]');
  const versoArtwork = q<HTMLSelectElement>('[data-decal-verso-artwork]');
  // Lot AF-6 (docs/77): a board behind, how an image fills the surface, the object fitted to it.
  const board = q<HTMLSelectElement>('[data-decal-board]');
  const fit = q<HTMLSelectElement>('[data-decal-fit]');
  const focusX = q<HTMLInputElement>('[data-decal-focus-x]');
  const focusY = q<HTMLInputElement>('[data-decal-focus-y]');
  const fitObject = q<HTMLButtonElement>('[data-decal-fit-object]');
  // Lot AF-7: a plate of a sign colour behind a symbol (stored as `textStyle.background`).
  const signPlate = q<HTMLSelectElement>('[data-decal-sign-plate]');
  /** Aspect (width / height) of the image, once read by « Adapter l'objet à l'image ». */
  let imageAspect: number | undefined;
  const surfaceFields = q<HTMLFieldSetElement>('[data-surface-fields]');
  const facing = q<HTMLSelectElement>('[data-decal-facing]');
  const content = q<HTMLSelectElement>('[data-decal-content]');
  const text = q<HTMLTextAreaElement>('[data-decal-text]');
  // Look of a text display (v15): presets, then family, alignment, weight, size and plate.
  const textStyleFields = q<HTMLElement>('[data-decal-text-style]');
  const textFont = q<HTMLSelectElement>('[data-text-font]');
  const textAlign = q<HTMLSelectElement>('[data-text-align]');
  const textBold = q<HTMLInputElement>('[data-text-bold]');
  const textSize = q<HTMLInputElement>('[data-text-size]');
  const textTaper = q<HTMLInputElement>('[data-text-taper]');
  const textSizeOut = q<HTMLOutputElement>('[data-text-size-out]');
  const textPlate = q<HTMLInputElement>('[data-text-plate]');
  const textBackground = q<HTMLInputElement>('[data-text-background]');
  /** The body colour field of the editor, when it has one: a preset sets the text colour too. */
  const bodyColor = root.querySelector<HTMLInputElement>('[data-edit-color], [data-color]');
  // VALEURS-1: the value of a memory inside the text.
  const values = insertValueList(() => text, memories, () => text.dispatchEvent(new Event('change', { bubbles: true })));
  q<HTMLElement>('[data-decal-text-label]').after(values.node);
  const showTextSize = () => { textSizeOut.textContent = `${textSize.value} %`; };
  textSize.addEventListener('input', showTextSize);
  textPlate.addEventListener('change', () => { textBackground.disabled = !textPlate.checked; });
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-text-preset]')) {
    button.onclick = () => {
      const preset = textPresets[button.dataset.textPreset as keyof typeof textPresets];
      textFont.value = preset.font;
      textAlign.value = preset.align;
      textBold.checked = preset.bold;
      textSize.value = String(preset.size * 100);
      textPlate.checked = Boolean(preset.background);
      textBackground.value = preset.background ?? textBackground.value;
      textBackground.disabled = !textPlate.checked;
      showTextSize();
      if (preset.color && bodyColor) bodyColor.value = preset.color;
      if (entity) form?.requestSubmit();
    };
  }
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
  for (const id of artworkIds) versoArtwork.add(new Option(artworkNames[id], id));
  // Another model for the same object (docs/engine/31): variants first, then other fitting models.
  const appearance = q<HTMLSelectElement>('[data-model-choice]');
  const appearanceLabel = q<HTMLLabelElement>('[data-model-choice-label]');
  const modelGrain = q<HTMLSelectElement>('[data-model-grain]');
  const modelGrainLabel = q<HTMLElement>('[data-model-grain-box]');
  const modelGrainZone = q<HTMLSelectElement>('[data-model-grain-zone]');
  let zoneModel: string | undefined;
  let zones: Record<string, string> | undefined;
  const showModelGrain = () => {
    const zone = modelGrainZone.value;
    modelGrain.options[0]!.text = zone ? 'Comme l’objet' : 'Comme dans Meshs';
    modelGrain.value = (zone ? entity?.modelGrainZones?.[zone] : entity?.modelGrain) ?? '';
  };
  modelGrainZone.onchange = showModelGrain;
  function showModelZones(next: Entity | undefined) {
    const id = next?.mechanism?.type === 'decal' ? undefined : next?.importedModel;
    if (id !== zoneModel) { zoneModel = id; zones = undefined; }
    const render = () => {
      const current = modelGrainZone.value;
      modelGrainZone.replaceChildren(new Option('Tout l’objet', ''), ...Object.entries(zones ?? {}).map(([key, name]) => new Option(name, key)));
      if (zones && Object.hasOwn(zones, current)) modelGrainZone.value = current;
      modelGrainLabel.hidden = !zones || !Object.keys(zones).length;
      showModelGrain();
    };
    render();
    if (id && !zones) void import('../loading/model-store').then(module => module.readModel(id)).then(model => {
      if (zoneModel !== id) return;
      zones = model?.manifest.grainZones ?? {};
      render();
    }).catch(() => undefined);
  }
  const surfaceGrain = q<HTMLSelectElement>('[data-surface-grain]');
  const surfaceGrainLabel = q<HTMLLabelElement>('[data-surface-grain-label]');
  for (const [select, inherited] of [[modelGrain, 'Comme dans Meshs'], [surfaceGrain, 'Par défaut (léger)']] as const) {
    select.append(new Option(inherited, ''), ...grainLevels.map(level => new Option(grainLevelLabels[level], level)));
  }
  // « Plateau et pieds » (2D atelier only): the Lab chooses collisions in « Config Mesh » (mesh-panel.ts).
  const colliders = root.querySelector<HTMLInputElement>('[data-colliders]');
  const collidersLabel = root.querySelector<HTMLLabelElement>('[data-colliders-label]');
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
    canvas.getContext('2d', { willReadFrequently: true })?.drawImage(image, 0, 0, 48, 48);
    pickers[4]!.setPicture(id, canvas.toDataURL('image/png'));
  }
  /** Bundled images and imported textures: their own picture, read when first shown. */
  async function importedPicture(id: string) {
    const { pictureImage } = await import('../loading/pictures');
    const image = await pictureImage(id).catch(() => undefined);
    if (!image) return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    canvas.getContext('2d', { willReadFrequently: true })?.drawImage(image, 0, 0, 48, 48);
    pickers[0]!.setPicture(id, canvas.toDataURL('image/png'));
  }

  /** The display whose « Support et pose » fold was last set (the author's toggle is kept until another is chosen). */
  let supportFor: string | undefined;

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
      surfaceGrain.value = surface?.grain ?? '';
      placement = surface?.uv;
    } else {
      const override = surface?.faces?.[target];
      fillMaterials(override?.material ?? '', surface ? 'Comme les autres faces' : 'Couleur unie (kit)');
      const effective = entity ? faceSurface(entity, target) : undefined;
      tint.value = override?.tint ?? effective?.tint ?? '#ffffff';
      scale.value = override?.scale !== undefined ? String(override.scale) : '';
      rotation.value = String(override?.rotation ?? 0);
      showFinish(override?.material ?? effective?.material, override);
      surfaceGrain.value = override?.grain ?? '';
      placement = override?.uv ?? (override ? undefined : surface?.uv);
    }
    uvSummary.textContent = describePlacement(placement);
    q<HTMLButtonElement>('[data-uv-open]').disabled = !entity || !material.value;
    showPlacement();
    showGrain();
    scale.placeholder = material.value && Object.hasOwn(surfaceMaterials, material.value)
      ? String(surfaceMaterials[material.value as keyof typeof surfaceMaterials].tile) : '1';
    refreshPickers();
  }

  function showGrain() {
    const target = face.value as Face | '';
    const chosen = material.value || (target ? entity?.surface?.material : undefined);
    surfaceGrainLabel.hidden = !chosen || !grainForSurface(chosen);
    surfaceGrain.options[0]!.text = target ? 'Comme les autres faces' : 'Par défaut';
  }

  /** Shows the colour and placement fields that apply: no tint nor placement without a material. */
  function showPlacement() {
    const fit = placement?.mode === 'fit';
    for (const input of modeInputs) input.checked = input.value === (fit ? 'fit' : 'tile');
    tintLabel.hidden = placementModes.hidden = !material.value;
    tileFields.hidden = !material.value || fit;
    q<HTMLButtonElement>('[data-uv-open]').hidden = !material.value;
  }
  for (const input of modeInputs) {
    // Runs before the fieldset's « apply at once »: the new placement goes with the submit.
    input.addEventListener('change', () => {
      if (!input.checked) return;
      placement = input.value === 'fit' ? { mode: 'fit' } : undefined;
      uvSummary.textContent = describePlacement(placement);
      showPlacement();
    });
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

  /** The style of the text, or undefined when it is the default look (documents stay as before v15). */
  function readTextStyle() {
    const size = Math.min(1, Math.max(0.2, textSize.valueAsNumber / 100));
    const style = {
      font: textFont.value as (typeof TEXT_FONTS)[number], bold: textBold.checked, align: textAlign.value as 'left' | 'center' | 'right',
      ...(size < 1 ? { size } : {}), ...(textPlate.checked ? { background: textBackground.value } : {}), ...(textTaper.checked ? { taper: true as const } : {}),
    };
    const plain = style.font === 'sans' && style.bold && style.align === 'center' && size >= 1 && !textPlate.checked && !textTaper.checked;
    return plain ? undefined : style;
  }

  /** The back of a two-sided holder, read like the front of the same kind (lot AF-5). */
  function readVerso(kind: string) {
    const lines = versoText.value.split('\n');
    if (kind === 'text') return { text: lines.slice(0, 4).map(line => line.slice(0, 40)).join('\n').trim() || 'Texte' };
    if (kind === 'document') return { document: { title: lines[0]?.trim().slice(0, 40) || 'Note', lines: lines.slice(1, 13).map(line => line.slice(0, 60)) } };
    if (kind === 'artwork') return { artwork: versoArtwork.value as (typeof artworkIds)[number] };
    return undefined;
  }

  function syncDecal() {
    const kind = content.value;
    q<HTMLLabelElement>('[data-decal-text-label]').hidden = textStyleFields.hidden = values.node.hidden = kind !== 'text';
    q<HTMLLabelElement>('[data-decal-symbol-label]').hidden = kind !== 'symbol';
    q<HTMLLabelElement>('[data-decal-sign-plate-label]').hidden = kind !== 'symbol' || Boolean(board.value);
    q<HTMLLabelElement>('[data-decal-texture-label]').hidden = kind !== 'texture';
    q<HTMLLabelElement>('[data-decal-artwork-label]').hidden = kind !== 'artwork';
    q<HTMLLabelElement>('[data-decal-board-label]').hidden = kind !== 'text' && kind !== 'symbol' && kind !== 'texture';
    q<HTMLLabelElement>('[data-decal-frame-label]').hidden = kind !== 'artwork' && kind !== 'texture' && !board.value;
    q<HTMLLabelElement>('[data-decal-fit-label]').hidden = fitObject.hidden = kind !== 'texture';
    q<HTMLLabelElement>('[data-decal-focus-x-label]').hidden = q<HTMLLabelElement>('[data-decal-focus-y-label]').hidden = kind !== 'texture' || fit.value !== 'fill';
    q<HTMLLabelElement>('[data-decal-title-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-lines-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-style-label]').hidden = kind !== 'document';
    q<HTMLLabelElement>('[data-decal-light-label]').hidden = reveal.value !== 'light';
    q<HTMLElement>('[data-decal-behaviour-summary]').textContent = `· ${reveal.selectedOptions[0]?.textContent?.toLowerCase() ?? ''}${clue.checked ? ', indice' : ''}`;
    q<HTMLLabelElement>('[data-decal-cable-label]').hidden = support.value !== 'hanging';
    const twoSided = TWO_SIDED_SUPPORTS.includes(support.value) && kind !== 'symbol';
    q<HTMLLabelElement>('[data-decal-verso-label]').hidden = !twoSided;
    q<HTMLLabelElement>('[data-decal-verso-text-label]').hidden = !twoSided || verso.value !== 'own' || (kind !== 'text' && kind !== 'document');
    q<HTMLLabelElement>('[data-decal-verso-artwork-label]').hidden = !twoSided || verso.value !== 'own' || kind !== 'artwork';
    // Lot AF-8: a step with nothing to set for this content is folded away.
    q<HTMLElement>('[data-decal-group="board"]').hidden = q<HTMLLabelElement>('[data-decal-board-label]').hidden && q<HTMLLabelElement>('[data-decal-frame-label]').hidden;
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
  decalBehaviour.addEventListener('change', instant);
  colliders?.addEventListener('change', instant);
  appearance.addEventListener('change', instant);
  modelGrain.addEventListener('change', instant);
  material.onchange = () => {
    showGrain();
    if (material.value && Object.hasOwn(surfaceMaterials, material.value)) {
      scale.placeholder = String(surfaceMaterials[material.value as keyof typeof surfaceMaterials].tile);
    }
  };
  content.onchange = reveal.onchange = support.onchange = verso.onchange = board.onchange = fit.onchange = syncDecal;
  fitObject.addEventListener('click', async () => {
    if (!texture.value) return;
    const { pictureImage } = await import('../loading/pictures');
    const image = await pictureImage(texture.value).catch(() => undefined);
    if (!image?.width || !image.height) return;
    imageAspect = image.width / image.height;
    form?.requestSubmit();
  });

  return {
    /** Shows the fields of an entity (or clears them). */
    /** The face shown in the material fields ('' = all faces), e.g. the face clicked in the view. */
    selectFace(next: Face | '') {
      face.value = next;
      showSurface();
    },
    get face() { return face.value as Face | ''; },
    /** Shows or hides the picture tiles again once their section is shown or hidden. */
    refresh: () => refreshPickers(),
    /** Called when the author picks another face in the list. */
    onFaceChange(listener: (face: Face | '') => void) { onFace = listener; },
    load(next: Entity | undefined) {
      entity = next;
      const mechanism = next?.mechanism;
      const isDecal = mechanism?.type === 'decal';
      decalFields.hidden = decalBehaviour.hidden = !isDecal;
      // PROJ-1: a projector changes look in « Projection », where its box and its picture follow.
      const choices = next?.model && !(isProjector(next.model) && next.screen) ? appearanceChoices(next.model, mechanism?.type) : undefined;
      // A door of the plan takes its model from the plan's pictures: set here, the next edit of the plan would undo it.
      const planned = next?.structure === 'door' && /^plan-(door|leaf)-/.test(next.id);
      appearanceLabel.hidden = planned || !choices || choices.family.length + choices.others.length < 2;
      appearance.replaceChildren();
      if (choices && !appearanceLabel.hidden) {
        const groupOf = (label: string, ids: readonly KitAssetId[]) => {
          const group = document.createElement('optgroup');
          group.label = label;
          group.append(...ids.map(id => new Option(kitAssets[id].label, id)));
          return group;
        };
        appearance.append(groupOf('Variantes', choices.family));
        if (choices.others.length) appearance.append(groupOf('Autres modèles compatibles', choices.others));
        appearance.value = appearance.dataset.loaded = next!.model!;
      }
      const preset = next?.model && next.solid && !next.mechanism ? kitCollidersFor(next.model, next.size) : undefined;
      if (collidersLabel && colliders) {
        collidersLabel.hidden = !preset;
        colliders.checked = Boolean(next?.colliders);
      }
      showModelZones(next);
      surfaceFields.hidden = !next || !inspectorProfile(next).material;
      for (const element of root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-surface-fields] :is(input,select)')) element.disabled = !next;
      showSurface();
      texture.replaceChildren(...textures().map(choice => new Option(choice.label, choice.id)));
      light.replaceChildren(...lights().map(choice => new Option(choice.label, choice.id)));
      if (isDecal) {
        facing.value = mechanism.facing;
        content.value = mechanism.content;
        text.value = shownText(mechanism.text ?? '', memories());
        values.fill();
        const style = mechanism.textStyle;
        textFont.value = style?.font ?? 'sans';
        textAlign.value = style?.align ?? 'center';
        textBold.checked = style?.bold ?? true;
        textSize.value = String(Math.round((style?.size ?? 1) * 100));
        textTaper.checked = style?.taper === true;
        textPlate.checked = Boolean(style?.background);
        textBackground.value = style?.background ?? '#1f3b57';
        textBackground.disabled = !textPlate.checked;
        showTextSize();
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
        docStyle.value = mechanism.document?.style ?? 'note';
        support.value = mechanism.support ?? '';
        cable.value = String(mechanism.cable ?? 0.4);
        board.value = mechanism.board ?? '';
        {
          // A plate colour of the list, or the stored one added to it.
          const plate = mechanism.content === 'symbol' ? mechanism.textStyle?.background ?? '' : '';
          if (plate && ![...signPlate.options].some(option => option.value === plate)) signPlate.add(new Option(`Couleur ${plate}`, plate));
          signPlate.value = plate;
        }
        fit.value = mechanism.fit ?? 'stretch';
        focusX.value = String(Math.round((mechanism.focus?.[0] ?? 0.5) * 100));
        focusY.value = String(Math.round((mechanism.focus?.[1] ?? 0.5) * 100));
        verso.value = mechanism.verso ? 'own' : '';
        versoText.value = mechanism.verso?.document ? [mechanism.verso.document.title, ...mechanism.verso.document.lines].join('\n') : mechanism.verso?.text ?? '';
        versoArtwork.value = mechanism.verso?.artwork ?? mechanism.artwork ?? 'landscape';
        light.value = mechanism.light ?? light.options[0]?.value ?? '';
        clue.checked = mechanism.clue;
        // INSPECTEUR-3b: « Support et pose » waits folded for a display glued to its surface; it
        // opens by itself on a display that has a support or a back, once per display chosen.
        if (supportFor !== next!.id) {
          supportFor = next!.id;
          root.querySelector<HTMLDetailsElement>('[data-decal-group="support"]')!.open = Boolean(mechanism.support || mechanism.verso);
        }
      }
      syncDecal();
    },
    /** Applies the fields to an entity; the result still goes through room validation. */
    apply(target: Entity): Entity {
      let next: Entity = { ...target };
      if (!modelGrainLabel.hidden && zoneModel === target.importedModel) {
        const zone = modelGrainZone.value;
        const level = modelGrain.value as GrainLevel | '';
        if (zone && zones && Object.hasOwn(zones, zone)) {
          const values = { ...target.modelGrainZones };
          if (level) values[zone] = level;
          else delete values[zone];
          if (Object.keys(values).length) next.modelGrainZones = values;
          else delete next.modelGrainZones;
        } else if (level) next.modelGrain = level;
        else delete next.modelGrain;
      }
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
        grain: surfaceGrainLabel.hidden || !surfaceGrain.value ? undefined : surfaceGrain.value as GrainLevel,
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
          if (!material.value && finish.grain === undefined) delete facesNow[faceName];
          else facesNow[faceName] = { ...(!material.value ? next.surface.faces?.[faceName] : undefined), material: material.value || next.surface.material, tint: chosenTint, scale: chosenScale, ...finish };
          next.surface = { ...next.surface, faces: Object.keys(facesNow).length ? facesNow : undefined };
        }
      }
      // Only a model chosen here: another field (« Modèle low poly ») may have set one already.
      if (!appearanceLabel.hidden && next.model && appearance.value && appearance.value !== appearance.dataset.loaded) {
        // The box, mechanism and links stay; the colour follows the model unless the author chose one.
        const from = next.model;
        const fromColor = next.color;
        const to = appearance.value as KitAssetId;
        if (next.color.toLowerCase() === (kitColors[from] ?? '').toLowerCase()) next.color = kitColors[to] ?? next.color;
        next.model = to;
        // Only a quadruped or a mobile robot minds R-01 (lot CHIEN-1), and the first alone falls.
        if (!canMind(next) || (next.companion?.knock && !canCompanion(next))) delete next.companion;
        // Only a mobile robot follows it or carries a crate, each as big as it can (lot ROBOTS-3).
        if (next.courier && (!mobileRobot(next) || next.courier.load !== undefined)) delete next.courier;
        // Its own proportions (greg 2026-12-18): the new model at its size, as much enlarged as the
        // old one was, its top kept under a ceiling, its base kept on the floor. A door keeps its
        // box: it fills its opening.
        const was = kitAssets[from]?.size;
        const own = kitAssets[to]?.size;
        if (was && own && next.mechanism?.type !== 'door') {
          const factor = Math.min(4, Math.max(0.25, Math.cbrt(next.size.reduce((product, value, axis) => product * value / was[axis]!, 1))));
          const size = own.map(value => Math.round(value * factor * 1000) / 1000) as [number, number, number];
          const mount = pieceMount(`kit:${to}`);
          const light = next.mechanism?.type === 'light' ? next.mechanism : undefined;
          const top = mount === 'ceiling' || (light && ['ceiling', 'bulb', 'strip'].includes(light.style) && mount !== 'floor');
          const y = top ? next.position[1] + next.size[1] / 2 - size[1] / 2 : mount === 'wall' ? next.position[1] : next.position[1] - next.size[1] / 2 + size[1] / 2;
          next.position = [next.position[0], Math.round(y * 1000) / 1000, next.position[2]];
          next.size = size;
          // A lamp's light leaves the new fitting where it should (a pendant below, a strip along).
          const style = functionalDefault(to);
          if (light && style?.type === 'light') next.mechanism = { ...light, style: style.style };
        }
        // Same collision LOD, its boxes computed for the new model (a locked LOD may refuse it).
        try {
          const refit = refitColliders(next);
          if (refit.colliders) next.colliders = refit.colliders;
          else delete next.colliders;
          if (refit.mesh) next.mesh = refit.mesh;
          else delete next.mesh;
        } catch (error) {
          next.model = from;
          next.color = fromColor;
          appearance.value = from;
          appearance.title = error instanceof Error ? error.message : String(error);
        }
      }
      if (collidersLabel && colliders && !collidersLabel.hidden && next.model) {
        const preset = kitCollidersFor(next.model, next.size);
        if (colliders.checked && preset) next.colliders = preset;
        else delete next.colliders;
      }
      if (next.mechanism?.type === 'decal') {
        const kind = content.value as 'text' | 'symbol' | 'texture' | 'artwork' | 'document';
        // Fields this panel does not show (the superimposition screen `match`) are kept.
        next.mechanism = {
          ...next.mechanism, type: 'decal', facing: facing.value as typeof next.mechanism.facing, content: kind,
          // Switching to a text keeps something to show (the schema needs a text).
          text: kind === 'text' ? storedText(text.value, memories()).split('\n').slice(0, 4).map(line => fitLine(line, 40)).join('\n').trim() || 'Texte' : undefined,
          textStyle: kind === 'text' ? readTextStyle() : kind === 'symbol' && signPlate.value && !board.value ? { font: 'sans', bold: true, align: 'center', background: signPlate.value } : undefined,
          symbol: kind === 'symbol' ? symbol.value as (typeof markingSymbols)[number] : undefined,
          texture: kind === 'texture' ? texture.value || undefined : undefined,
          artwork: kind === 'artwork' ? artwork.value as (typeof artworkIds)[number] : undefined,
          frame: kind === 'artwork' || kind === 'texture' || (board.value && kind !== 'document') ? frame.value as 'none' : 'none',
          board: board.value && (kind === 'text' || kind === 'symbol' || kind === 'texture') ? board.value as (typeof BOARD_BACKGROUNDS)[number] : undefined,
          fit: kind === 'texture' && fit.value !== 'stretch' ? fit.value as (typeof PICTURE_FITS)[number] : undefined,
          focus: kind === 'texture' && fit.value === 'fill' && (focusX.value !== '50' || focusY.value !== '50') ? [Number(focusX.value) / 100, Number(focusY.value) / 100] : undefined,
          support: (support.value || undefined) as (typeof DISPLAY_SUPPORTS)[number] | undefined,
          cable: support.value === 'hanging' ? Math.min(3, Math.max(0, Number(cable.value) || 0)) : undefined,
          verso: TWO_SIDED_SUPPORTS.includes(support.value) && verso.value === 'own' ? readVerso(kind) : undefined,
          document: kind === 'document' ? {
            title: docTitle.value.trim() || 'Note', lines: docLines.value.split('\n').slice(0, 12).map(line => line.slice(0, 60)),
            ...(docStyle.value !== 'note' ? { style: docStyle.value as (typeof DOCUMENT_STYLES)[number] } : {}),
          } : undefined,
          clue: clue.checked,
          reveal: reveal.value as 'always' | 'robot-lamp' | 'light',
          light: reveal.value === 'light' ? light.value || undefined : undefined,
        };
      }
      if (imageAspect && next.mechanism?.type === 'decal') {
        // « Adapter l'objet à l'image » (lot AF-6): the picture keeps its width, its height follows the image.
        const axis = next.mechanism.facing[1];
        const [across, up] = axis === 'x' ? [2, 1] : axis === 'y' ? [0, 2] : [0, 1];
        const size = [...next.size] as Entity['size'];
        size[up] = Number(Math.max(0.05, size[across]! / imageAspect).toFixed(3));
        next.size = size;
        imageAspect = undefined;
      }
      next = JSON.parse(JSON.stringify(next)) as Entity;
      return next;
    },
  };
}
