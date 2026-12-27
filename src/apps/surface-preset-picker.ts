import { grainForSurface, grainLevelLabels, grainLevels, type GrainLevel } from '../content/material-grain';
import type { FloorPlan, Room } from '../content/room';
import { floorPreset, presetLabel, ROLL_SOUNDS, surfacePresets, type SurfaceUse } from '../content/surface-presets';
import { finishDefaults, isPictureId, surfaceMaterials, type ProceduralMaterialId } from '../content/surface-materials';
import { PHYSICS_LABELS } from '../content/physics-authoring';
import { paintSurface } from '../rendering/surfaces/procedural';
import { el } from './dom';
import { levelPaletteFields } from './palette-fields';

/** A finish of the floor plan: a preset and its settings (MS-1, docs/78). */
export type PlanFinish = FloorPlan['rooms'][number]['floor'];

/** How each use is named: « du sol », « le sol », « Sol »… */
const USE_LABELS: Record<SurfaceUse, { readonly of: string; readonly the: string; readonly title: string }> = {
  floor: { of: 'du sol', the: 'le sol', title: 'Sol' },
  walls: { of: 'des murs', the: 'les murs', title: 'Murs' },
  ceiling: { of: 'du plafond', the: 'le plafond', title: 'Plafond' },
};

/** What the walls' presets are given to when it is not a wall: a low wall, skirting boards. */
export interface FinishAbout { readonly title: string; readonly hint: string }

const thumbnails = new Map<string, string>();
/** A small picture of a preset (painted once per page, as the inspector's material list does). */
export function thumbnail(material: ProceduralMaterialId) {
  let url = thumbnails.get(material);
  if (!url) {
    url = paintSurface(material, 48).toDataURL('image/png');
    thumbnails.set(material, url);
  }
  return url;
}

function tile(material: ProceduralMaterialId, tint: string | undefined) {
  const image = el('span', { className: 'surface-preset-thumb' });
  image.style.backgroundImage = `url(${thumbnail(material)})`;
  // The tint multiplies the picture, as on the surface in the view.
  if (tint) image.style.backgroundColor = tint;
  return image;
}

/** The settings a preset keeps when another one is chosen: the tint only goes with « its » material. */
function choose(finish: PlanFinish, material: ProceduralMaterialId): PlanFinish {
  const { tint: _tint, material: _material, ...settings } = finish;
  void _tint; void _material;
  // The pattern's size belongs to the old pattern; rotation and finish are the author's.
  const { scale: _scale, ...kept } = settings;
  void _scale;
  return { material, ...(finish.tint ? { tint: finish.tint } : {}), ...kept } as PlanFinish;
}

/**
 * Picture cards of the presets of one use (a floor: 13), the chosen one pressed, and « Régler… »
 * that opens the small dialog of its settings. A picture imported on the surface stays shown as
 * its own card (it may be a clue): choosing a preset replaces it.
 */
export function surfacePresetPicker(use: SurfaceUse, finish: PlanFinish, change: (next: PlanFinish) => void, options: { room?: () => Room | undefined; about?: FinishAbout } = {}) {
  const root = el('div', { className: 'surface-preset-picker' });
  root.dataset.surfacePresets = use;
  const grid = el('div', { className: 'surface-preset-grid', role: 'group' });
  grid.setAttribute('aria-label', `Revêtement ${USE_LABELS[use].of}`);
  for (const material of surfacePresets(use)) {
    const label = surfaceMaterials[material].label;
    const card = el('button', { type: 'button', title: label, className: 'surface-preset-card' }, tile(material, material === finish.material ? finish.tint : undefined));
    card.setAttribute('aria-label', label);
    card.setAttribute('aria-pressed', String(material === finish.material));
    card.dataset.surfacePreset = material;
    card.onclick = () => { if (material !== finish.material) change(choose(finish, material)); };
    grid.append(card);
  }
  const name = el('span', { className: 'surface-preset-name' }, isPictureId(finish.material) ? 'Image importée' : presetLabel(finish.material));
  const tune = el('button', { type: 'button', className: 'surface-preset-tune', title: `Couleur, motif et finition ${USE_LABELS[use].of}` }, 'Régler…');
  tune.dataset.surfaceTune = use;
  tune.onclick = () => openSurfaceFinish(use, finish, change, options.room, options.about);
  root.append(grid, el('div', { className: 'surface-preset-row' }, name, tune));
  return root;
}

const ROTATIONS = [0, 90, 180, 270] as const;

/**
 * The small dialog of a preset's settings, in three blocks that do not mix: colour, pattern,
 * finish. Each change is sent at once (one undo step each, on release for the sliders); the
 * dialog keeps its own copy, so the panel behind may redraw.
 */
export function openSurfaceFinish(use: SurfaceUse, start: PlanFinish, change: (next: PlanFinish) => void, room?: () => Room | undefined, about?: FinishAbout) {
  let finish = { ...start };
  const procedural = Object.hasOwn(surfaceMaterials, finish.material) ? finish.material as ProceduralMaterialId : undefined;
  const defaults = finishDefaults(finish.material);
  const dialog = el('dialog', { className: 'surface-finish-dialog' });
  dialog.dataset.surfaceFinish = use;
  dialog.setAttribute('aria-label', `Régler ${USE_LABELS[use].the}`);
  const send = (patch: Partial<PlanFinish>, drop: (keyof PlanFinish)[] = []) => {
    const next = { ...finish, ...patch } as Record<string, unknown>;
    for (const key of drop) delete next[key];
    finish = next as PlanFinish;
    change(finish);
  };

  // Colour: the tint, the level's palette under it, back to the preset's.
  const tint = el('input', { type: 'color', value: finish.tint ?? '#ffffff', ariaLabel: 'Couleur' });
  tint.dataset.surfaceColor = '';
  tint.dataset.key = `finish.${use}`;
  tint.dataset.finishTint = '';
  tint.onchange = () => tint.value.toLowerCase() === '#ffffff' ? send({}, ['tint']) : send({ tint: tint.value });
  const plain = el('button', { type: 'button', title: 'Les couleurs de l’image du preset, sans teinte' }, 'Couleur du preset');
  plain.onclick = () => { tint.value = '#ffffff'; send({}, ['tint']); };

  // Pattern: its size (one repeat, m) and its quarter turn.
  const tileSize = procedural ? surfaceMaterials[procedural].tile : 1;
  const scale = el('input', { type: 'number', min: '0.05', max: '20', step: '0.05', value: finish.scale === undefined ? '' : String(finish.scale), placeholder: String(tileSize), ariaLabel: 'Taille du motif (m)' });
  scale.dataset.finishScale = '';
  scale.style.width = '5em';
  scale.onchange = () => {
    const value = scale.valueAsNumber;
    if (!scale.value || !Number.isFinite(value)) send({}, ['scale']);
    else send({ scale: Math.min(20, Math.max(0.05, value)) });
  };
  const turns = el('div', { className: 'floor-plan-chips', role: 'group', ariaLabel: 'Rotation du motif' });
  const drawTurns = () => {
    turns.replaceChildren(...ROTATIONS.map(angle => {
      const chip = el('button', { type: 'button', textContent: `${angle}°` });
      chip.dataset.finishRotation = String(angle);
      chip.setAttribute('aria-pressed', String((finish.rotation ?? 0) === angle));
      chip.onclick = () => {
        if (angle) send({ rotation: angle });
        else send({}, ['rotation']);
        drawTurns();
      };
      return chip;
    }));
  };
  drawTurns();

  // Finish: roughness, reflection (stored as `metalness`), emission.
  const slider = (key: 'roughness' | 'metalness' | 'emission' | 'relief', label: string, max: number, fallback: number, title: string) => {
    const input = el('input', { type: 'range', min: '0', max: String(max), step: '0.05', value: String(finish[key] ?? fallback), ariaLabel: label, title });
    input.dataset.finishSlider = key;
    const shown = el('output', {}, Number(input.value).toFixed(2));
    input.oninput = () => { shown.textContent = Number(input.value).toFixed(2); };
    input.onchange = () => {
      const value = Number(input.value);
      if (Math.abs(value - fallback) < 1e-6) send({}, [key]);
      else send({ [key]: value });
    };
    return el('label', { className: 'surface-finish-slider', title }, el('span', {}, label), input, shown);
  };
  const block = (title: string, ...children: Node[]) => el('fieldset', { className: 'surface-finish-block' }, el('legend', {}, title), ...children);

  const preset = use === 'floor' ? floorPreset(finish.material) : undefined;
  const note = preset
    ? el('p', { className: 'hint' }, `Roulement de R-01 : ${ROLL_SOUNDS[preset.roll]}. Adhérence conseillée : ${PHYSICS_LABELS[preset.physics].toLowerCase()} (réglée dans « Physique » du sol).`)
    : procedural ? el('p', { className: 'hint' }, about?.hint ?? (use === 'walls' ? 'Les murs d’une pièce prennent tous ce revêtement, côté pièce.' : 'Tout le plafond de la pièce prend ce revêtement.'))
      : el('p', { className: 'hint' }, 'Image importée : ses couleurs et sa place se règlent dans l’inspecteur.');
  const grain = el('select', { ariaLabel: 'Grain' });
  grain.dataset.finishGrain = '';
  grain.append(new Option('Par défaut (léger)', ''), ...grainLevels.map(level => new Option(grainLevelLabels[level], level)));
  grain.value = finish.grain ?? '';
  grain.onchange = () => grain.value ? send({ grain: grain.value as GrainLevel }) : send({}, ['grain']);
  const reset = el('button', { type: 'button', title: 'Teinte, motif et finition du preset' }, 'Valeurs du preset');
  reset.dataset.finishReset = '';
  reset.onclick = () => {
    send({}, ['tint', 'scale', 'rotation', 'roughness', 'metalness', 'emission', 'relief', 'grain']);
    close();
    openSurfaceFinish(use, finish, change, room, about);
  };
  const done = el('button', { type: 'button', className: 'primary' }, 'Fermer');
  done.dataset.close = '';
  done.dataset.finishClose = '';
  done.onclick = () => close();
  dialog.append(
    el('h3', {}, `${about?.title ?? USE_LABELS[use].title} · ${presetLabel(finish.material)}`),
    block('Couleur', el('div', { className: 'surface-finish-row' }, tint, plain)),
    block('Motif', el('label', {}, 'Taille (m) ', scale), turns),
    block('Finition',
      ...(grainForSurface(finish.material) ? [el('label', {}, 'Grain ', grain)] : []),
      slider('roughness', 'Rugosité', 1, defaults.roughness, '0 : lisse et brillant, 1 : mat'),
      slider('metalness', 'Reflectivity', 1, defaults.metalness, 'Combien la surface renvoie la lumière des lampes en reflet (0 : mat, 1 : poli). Elle garde sa couleur.'),
      slider('emission', 'Émission', 2, 0, 'La surface brille de sa propre couleur, sans éclairer la pièce')),
    // Relief (MS-5), its own block: drawn from the pattern itself, in Normal and Qualité only.
    block('Relief',
      slider('relief', 'Profondeur', 1, 0, 'Le motif peint prend du relief à la lumière (joints, planches, pastilles) ; plat en Éco'),
      el('p', { className: 'hint' }, 'Visible en Normal et Qualité ; plat en Éco. Aucune image en plus.')),
    note,
    el('div', { className: 'surface-finish-actions' }, reset, done));
  const palette = room ? levelPaletteFields(dialog, room) : undefined;
  const close = () => {
    palette?.dispose();
    dialog.close();
    dialog.remove();
  };
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  // Above the plan's own dialog, when there is one.
  (document.querySelector('dialog[open]') ?? document.body).append(dialog);
  dialog.showModal();
  return dialog;
}
