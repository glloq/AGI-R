import { Plane, Vector3, type Ray } from 'three';
import { arrowAt, rayAxis, ringAt, type Axis } from '../../runtime/editor-pick';
import type { AssetViewportScene } from '../../rendering/mesh-asset/viewport-scene';
import type { Vec3 } from '../../geometry/mesh';
import { icon } from '../icons';
import type { MeshEditorModel } from './model';

/**
 * Tools of the Meshs view (docs/53 § 5.3), those of the room editor: « Vue » (only navigate),
 * « Sélection », « Déplacer » (arrows), « Tourner » (rings), « Échelle » (handles, « Garder les
 * proportions »); in Peinture, « Pinceau », « Remplir » and « Pipette » take their place. The gizmo is the rooms' (`rendering/transform-gizmo.ts`), its hit tests the
 * rooms' (`runtime/editor-pick.ts`). A handle dragged acts in world space on what is chosen —
 * elements in Assemblage, faces or vertices in Modélisation — one step of history per drag. In
 * Mouvement, « Pivot » puts the arrows on the active element's origin: dragging them moves the
 * pivot (a moving part's hinge) and leaves the element where it is. In Modélisation, « Couteau »
 * cuts the active mesh along a line drawn across the view (`viewport.ts`, docs/53 § 7.3 ter) and
 * « Coupe en boucle » shows the loop through the edge under the pointer, placed by a drag (§ 7.3 quater).
 */
export type ViewTool = 'view' | 'select' | 'circle' | 'move' | 'rotate' | 'scale' | 'knife' | 'loopcut' | 'brush' | 'fill' | 'pipette' | 'pivot';

const AXIS_INDEX = { x: 0, y: 1, z: 2 } as const;
const UNIT: Record<Axis, Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
/** Steps of a drag (Ctrl: free): 1 cm, 15°, 5 % — tidy values for the game's grid. */
export const MOVE_STEP = 0.01;
export const TURN_STEP = 15;
export const SCALE_STEP = 0.05;

const TOOLS: readonly { id: ViewTool; icon: Parameters<typeof icon>[0]; label: string; title: string }[] = [
  { id: 'view', icon: 'hand', label: 'Vue', title: 'Vue (H) : glisser (ou clic molette) pour tourner autour, clic droit pour glisser, sans rien choisir' },
  { id: 'select', icon: 'pointer', label: 'Sélection', title: 'Sélection (V) : clic pour choisir, Maj + glisser pour un rectangle ; glisser ce qui est choisi le déplace. En Modélisation : glisser un point le déplace, une face la pousse, une arête la fait glisser (Alt : librement), glisser dans le vide trace le rectangle ; la vue tourne au clic molette et glisse au clic droit' },
  { id: 'circle', icon: 'circle-select', label: 'Sélection au cercle', title: 'Sélection au cercle (C) : glisser le cercle sur les points, arêtes ou faces les ajoute (Maj ou Ctrl : les retire) ; molette : rayon du cercle ; Échap : retour à Sélection' },
  { id: 'move', icon: 'move', label: 'Déplacer', title: 'Déplacer (G) : flèches X (rouge), Y (vert), Z (bleu), par pas de 1 cm (Ctrl : libre) ; en Modélisation, glisser le point, l’arête ou la face même : il suit la souris' },
  { id: 'rotate', icon: 'rotate', label: 'Tourner', title: 'Tourner (R) : glisser un anneau, par pas de 15° (Ctrl : libre)' },
  { id: 'scale', icon: 'scale', label: 'Échelle', title: 'Échelle (S) : glisser une poignée X, Y ou Z, par pas de 5 % (Ctrl : libre ; Maj ou « Garder les proportions » : les trois axes)' },
  { id: 'knife', icon: 'knife', label: 'Couteau', title: 'Couteau (K) : tracer un trait sur le mesh ; les faces traversées d’un bord à l’autre entre ses deux bouts sont coupées le long du trait (Alt : le trait prolongé, de part en part ; sans Rayons X, seulement ce qui est vu ; en mode Face, seulement les faces choisies ; Maj pendant le tracé : le trait par pas de 15°)' },
  { id: 'loopcut', icon: 'loopcut', label: 'Coupe en boucle', title: 'Coupe en boucle (Ctrl + R) : survoler une arête montre la boucle qui la traverse ; cliquer coupe au milieu, glisser le long de l’arête place la boucle (pas de 5 % ; Ctrl : libre) ; Échap pendant le glisser annule' },
  { id: 'brush', icon: 'brush', label: 'Pinceau', title: 'Pinceau (B) : clic ou glisser sur les faces, les points ou l’élément (selon Point / Face / Élément) ; un trait = une étape' },
  { id: 'fill', icon: 'bucket', label: 'Remplir', title: 'Remplir (K) : les faces de même couleur reliées à celle cliquée' },
  { id: 'pipette', icon: 'pipette', label: 'Pipette', title: 'Pipette (I) : prendre la couleur sous le pointeur, puis revenir à l’outil précédent' },
  { id: 'pivot', icon: 'pivot', label: 'Pivot', title: 'Pivot (Maj + G ; G en Mouvement) : les flèches déplacent le point de référence (origine) de l’élément choisi — le point autour duquel une pièce mobile tourne — sans déplacer l’élément ; pas de 1 cm (Ctrl : libre)' },
];

/** Whether the transform tools apply in a mode (elsewhere the view only navigates and chooses). */
export const transformsIn = (mode: MeshEditorModel['mode']) => mode === 'assemble' || mode === 'model' || mode === 'game';
const TRANSFORM: readonly ViewTool[] = ['move', 'rotate', 'scale'];
const PAINT: readonly ViewTool[] = ['brush', 'fill', 'pipette'];
/** The tools of the palette in a mode: transform tools to build, paint tools to paint. */
export function toolsOf(mode: MeshEditorModel['mode']): readonly ViewTool[] {
  if (mode === 'model') return ['view', 'select', 'circle', ...TRANSFORM, 'pivot', 'knife', 'loopcut'];
  if (mode === 'game') return ['view', 'select', ...TRANSFORM];
  if (transformsIn(mode)) return ['view', 'select', ...TRANSFORM, 'pivot'];
  if (mode === 'paint') return ['view', 'select', 'circle', ...PAINT];
  if (mode === 'configure') return ['view', 'select', 'pivot'];
  return ['view', 'select'];
}

/** A drag of a handle: follows the pointer until it is released. */
export interface ToolDrag {
  move(ray: Ray, free: boolean, uniform: boolean): void;
  end(): void;
}

/**
 * Where a tool's button stands (greg, 2026-12-22): the column over the view keeps the usual five;
 * those of one kind of work open the bar in their mode, « Pivot » is in the « Outils » pane.
 */
const COLUMN: readonly ViewTool[] = ['view', 'select', 'move', 'rotate', 'scale'];
const BAR: readonly ViewTool[] = ['circle', 'knife', 'loopcut', ...PAINT];

let drags = 0;

export function mountViewTools(model: MeshEditorModel, scene: AssetViewportScene, invalidate: () => void) {
  let tool: ViewTool = 'select';
  let keep = false;
  let hot: Axis | undefined;
  const palette = document.createElement('div');
  palette.className = 'editor-tools mesh-view-tools';
  palette.setAttribute('role', 'toolbar');
  palette.setAttribute('aria-orientation', 'vertical');
  palette.setAttribute('aria-label', 'Outil de la vue');
  const markup = (ids: readonly ViewTool[], named = false) => TOOLS.filter(item => ids.includes(item.id))
    .map(item => `<button class="has-icon" type="button" data-mesh-view-tool="${item.id}" aria-label="${item.label}" title="${item.title}">${icon(item.icon)}${named ? item.label : ''}</button>`).join('');
  palette.innerHTML = markup(COLUMN);
  /** For the bar over the view: the mode's own tools, and « Garder les proportions » while « Échelle » is on. */
  const special = document.createElement('span');
  special.className = 'mesh-segment';
  special.innerHTML = markup(BAR);
  const keeper = document.createElement('span');
  keeper.className = 'mesh-segment';
  keeper.innerHTML = `<button type="button" class="editor-keep has-icon" data-mesh-keep aria-pressed="false" aria-label="Garder les proportions" title="Garder les proportions : les poignées de l’outil Échelle changent les trois axes ensemble" hidden>${icon('ratio')}</button>`;
  const keepButton = keeper.querySelector<HTMLButtonElement>('[data-mesh-keep]')!;
  /** For the « Outils » pane: « Pivot », with its name. */
  const pivot = document.createElement('span');
  pivot.className = 'mesh-group mesh-special-tools';
  pivot.innerHTML = markup(['pivot'], true);
  const buttons = [palette, special, pivot].flatMap(part => [...part.querySelectorAll<HTMLButtonElement>('[data-mesh-view-tool]')]);
  const listeners: ((tool: ViewTool) => void)[] = [];
  const tell = () => { for (const listener of listeners) listener(tool); };

  /** The gizmo the tool shows: « Pivot » uses the arrows. */
  function gizmoTool() {
    if (tool === 'pivot') return 'move';
    return tool === 'move' || tool === 'rotate' || tool === 'scale' ? tool : undefined;
  }
  /** « Pivot » (the element's reference point) in Assemblage, Modélisation and Mouvement (docs/106). */
  const pivoting = () => tool === 'pivot' && (model.mode === 'configure' || model.mode === 'assemble' || model.mode === 'model');

  /** Places the gizmo on what is chosen (none: hidden). Returns whether it is shown. */
  function update() {
    const kind = transformsIn(model.mode) || pivoting() ? gizmoTool() : undefined;
    const center = !kind ? undefined : pivoting() ? model.pivotCenter() : model.transformCenter();
    if (!center) hot = undefined;
    scene.gizmo.set(kind, center, hot);
    return Boolean(center);
  }

  function draw() {
    const shown = toolsOf(model.mode);
    for (const button of buttons) {
      const id = button.dataset.meshViewTool as ViewTool;
      button.setAttribute('aria-pressed', String(id === tool));
      // The palette is the mode's: move, turn and scale to build, brush, fill and pipette to paint.
      button.disabled = !shown.includes(id);
      // Mouvement has its own pivot, in its bar.
      button.hidden = button.disabled || id === 'pivot' && model.mode === 'configure';
    }
    pivot.hidden = (pivot.firstElementChild as HTMLElement).hidden;
    keepButton.hidden = tool !== 'scale';
    keepButton.setAttribute('aria-pressed', String(keep));
  }

  /** The tool to come back to after a pipette. */
  let before: ViewTool = 'brush';
  function setTool(next: ViewTool) {
    if (!toolsOf(model.mode).includes(next)) {
      model.report(TRANSFORM.includes(next) ? 'Déplacer, Tourner et Échelle servent en Assemblage, en Modélisation et sur les boîtes de Collisions.' : next === 'pivot' ? 'Pivot sert en Assemblage, Modélisation et Mouvement.' : next === 'circle' ? 'La sélection au cercle sert en Modélisation et en Apparence.' : next === 'knife' ? 'Le couteau sert en Modélisation.' : 'Pinceau, Remplir et Pipette servent en Peinture.');
      return;
    }
    if (next === 'pipette' && tool !== 'pipette') before = tool;
    tool = next;
    draw();
    if (pivoting()) {
      const refusal = model.pivotRefusal();
      if (refusal) model.report(refusal);
    }
    update();
    invalidate();
    tell();
  }

  for (const button of buttons) button.onclick = () => setTool(button.dataset.meshViewTool as ViewTool);
  keepButton.onclick = () => {
    keep = !keep;
    draw();
  };

  const toArray = (vector: Vector3) => [vector.x, vector.y, vector.z] as Vec3;

  /** The handle of the current tool under a ray, if any. */
  function handleAt(ray: Ray) {
    const kind = gizmoTool();
    if (!kind || !scene.gizmo.group.visible) return undefined;
    const center = toArray(scene.gizmo.group.position);
    const size = scene.gizmoSize();
    const origin = toArray(ray.origin);
    const direction = toArray(ray.direction);
    return kind === 'rotate'
      ? ringAt(origin, direction, center, size * 0.8, size * 0.09)
      : arrowAt(origin, direction, center, size, size * 0.12);
  }

  /** Starts dragging a handle under `ray`, or nothing (the view then selects or orbits). */
  function start(ray: Ray): ToolDrag | undefined {
    const axis = handleAt(ray);
    const kind = gizmoTool();
    if (!axis || !kind) return undefined;
    const center = toArray(scene.gizmo.group.position);
    const key = `gizmo-${++drags}`;
    const size = scene.gizmoSize();
    const show = () => { hot = axis; update(); invalidate(); };
    show();
    const finish = () => {
      model.seal();
      hot = undefined;
      update();
      invalidate();
    };
    const along = (current: Ray) => rayAxis(toArray(current.origin), toArray(current.direction), center, axis)?.t;
    if (kind === 'move') {
      const t0 = along(ray);
      if (t0 === undefined) return undefined;
      let applied = 0;
      return {
        move(current, free) {
          const t = along(current);
          if (t === undefined) return;
          const total = free ? t - t0 : Math.round((t - t0) / MOVE_STEP) * MOVE_STEP;
          const step = total - applied;
          if (Math.abs(step) < 1e-9) return;
          const delta = UNIT[axis].map(value => value * step) as Vec3;
          if (pivoting() ? model.movePivot(delta, key) : model.moveSelection(delta, key)) applied = total;
          show();
        },
        end: finish,
      };
    }
    if (kind === 'scale') {
      const t0 = along(ray);
      if (t0 === undefined) return undefined;
      // The handle's knob is at 0.88 of the arrow: dragging it that far again doubles the size.
      const reach = Math.max(size * 0.88, 1e-4);
      let applied = 1;
      return {
        move(current, free, uniform) {
          const t = along(current);
          if (t === undefined) return;
          const raw = Math.max(SCALE_STEP, 1 + (t - t0) / reach);
          const total = free ? raw : Math.max(SCALE_STEP, Math.round(raw / SCALE_STEP) * SCALE_STEP);
          const ratio = total / applied;
          if (Math.abs(ratio - 1) < 1e-9) return;
          const factor: Vec3 = uniform || keep ? [ratio, ratio, ratio] : [1, 1, 1];
          factor[AXIS_INDEX[axis]] = ratio;
          if (model.scaleSelection(factor, center, key)) applied = total;
          show();
        },
        end: finish,
      };
    }
    // Turn: the angle swept around the axis, in the ring's plane.
    const normal = new Vector3(...UNIT[axis]);
    const plane = new Plane().setFromNormalAndCoplanarPoint(normal, new Vector3(...center));
    const pivot = new Vector3(...center);
    const onPlane = (current: Ray) => current.intersectPlane(plane, new Vector3())?.sub(pivot);
    const first = onPlane(ray);
    if (!first || first.lengthSq() < 1e-12) return undefined;
    let applied = 0;
    return {
      move(current, free) {
        const now = onPlane(current);
        if (!now || now.lengthSq() < 1e-12) return;
        const angle = (Math.atan2(normal.dot(new Vector3().crossVectors(first, now)), first.dot(now)) * 180) / Math.PI;
        const total = free ? Math.round(angle * 100) / 100 : Math.round(angle / TURN_STEP) * TURN_STEP;
        const step = total - applied;
        if (Math.abs(step) < 1e-9) return;
        if (model.rotateSelection(AXIS_INDEX[axis], step, center, key)) applied = total;
        show();
      },
      end: finish,
    };
  }

  /** Highlights the handle under a resting pointer. Returns whether the image must change. */
  function hover(ray: Ray | undefined) {
    const next = ray ? handleAt(ray) : undefined;
    if (next === hot) return false;
    hot = next;
    update();
    return true;
  }

  draw();
  return {
    palette,
    special,
    keeper,
    pivot,
    get tool() { return tool; },
    setTool,
    get hot() { return hot; },
    update,
    /** Redraws the buttons (the mode changed: each mode has its own tools; others fall back to Sélection). */
    draw() {
      if (!toolsOf(model.mode).includes(tool)) {
        tool = 'select';
        tell();
      }
      draw();
    },
    /** After a colour is taken: back to the tool used before the pipette. */
    afterPipette() {
      if (tool === 'pipette') setTool(before === 'pipette' ? 'brush' : before);
    },
    start,
    hover,
    /** Called after each change of tool (the view, the « Outils » pane). */
    onTool(callback: (tool: ViewTool) => void) { listeners.push(callback); },
  };
}

export type ViewTools = ReturnType<typeof mountViewTools>;
