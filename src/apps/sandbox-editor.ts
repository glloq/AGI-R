import { ports, roomSchema, type Entity, type Room } from '../content/room';
import { inspectorProfile, materialRefusal } from '../content/inspector-profile';
import { structureChange } from '../content/floor-plan';
import { icon } from './icons';
import { tiltEntity, turnEntity } from '../content/room-edit';
import { worldBox } from '../runtime/collision-bodies';
import { attach, carryChildren, descendants, detach, inferParents } from '../content/hierarchy';
import { describeError } from '../content/validation-messages';
import { arrowAt, GIZMO_SCALE, hitHorizontal, pickEntity, rayAxis, RING_RADIUS, ringAt, snap, type Axis } from '../runtime/editor-pick';
import { defaultOrbit } from '../runtime/orbit-camera';
import { arrange, surfaceHit, type ArrangeMode } from '../runtime/placement';
import type { Face } from '../content/surface-materials';
import { cameraPreset, mountEditorCameraBar } from './editor-camera-bar';
import { entityFieldsMarkup, mountEntityFields, type Choice } from './entity-fields';
import type { startSession } from './session';

type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

/** Grid steps of the slider (m; 0 = free), and rotation steps (degrees; only 90° is reproduced). */
const SNAPS = [0, 0.01, 0.05, 0.1, 0.25, 0.5, 1] as const;
const TURNS = [1, 5, 15, 45, 90] as const;

export const sandboxEditorMarkup = `
    <section class="panel sandbox-editor" data-sandbox-editor hidden>
      <form data-edit-form>
        <label class="inspector-name" data-name-field>Nom <input data-edit-label maxlength="80"></label>
        <div data-room-settings></div>
        <details class="edit-group" open data-appearance><summary>Apparence</summary>
        <p class="hint" data-face-hint>Cliquez une face dans la vue : elle est choisie ici. Chaque réglage s’applique aussitôt.</p>
        <label data-color-label>Couleur <input data-edit-color type="color"></label>
        <p class="hint" data-material-refusal hidden></p>
        ${entityFieldsMarkup}
        </details>
        <details class="edit-group" open data-interactions><summary>Interactions</summary>
        <div data-interactions-body>
        <div class="object-settings" data-object-settings></div>
        <fieldset class="sandbox-links" data-signal-fields>
          <legend>Signaux</legend>
          <button type="button" data-tool-link title="Relier le signal de la sélection à l’objet cliqué dans la vue">Relier dans la vue</button>
          <label>Source <select data-edit-from></select></label>
          <label>Destination <select data-edit-to></select></label>
          <button type="button" data-edit-link>Relier les signaux</button>
          <label>Connexion existante <select data-edit-links></select></label>
          <button type="button" data-edit-unlink>Déconnecter</button>
        </fieldset>
        </div>
        </details>
        <details class="edit-group" open data-transform><summary>Emplacement et taille</summary>
        <p class="hint" data-structure-hint hidden>Élément du plan d’étage : murs, sols et plafonds se déplacent et se redimensionnent dans « Plan d’étage… ». Son apparence se règle ici.</p>
        <div class="studio-dimensions">
          <label>X (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Y (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Z (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Largeur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
          <label>Hauteur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
          <label>Profondeur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
        </div>
        <div class="keep-proportions" role="group" aria-label="Garder les proportions" data-keep-proportions>
          <span>Garder les proportions</span>
          <button type="button" data-keep-axis="0" aria-pressed="false" title="Largeur suit les autres axes cochés">Largeur</button>
          <button type="button" data-keep-axis="1" aria-pressed="false" title="Hauteur suit les autres axes cochés">Hauteur</button>
          <button type="button" data-keep-axis="2" aria-pressed="false" title="Profondeur suit les autres axes cochés">Profondeur</button>
        </div>
        </details>
      </form>
      <p data-edit-message role="status"></p>
    </section>`;

/**
 * Actions on the selection, out of the inspector: in a « ⋯ » menu of the view tools (keyboard:
 * Suppr, K, Maj+K, H, L, I, R). The inspector only shows settings.
 */
const selectionActionsMarkup = `
  <details class="editor-actions" data-selection-actions>
    <summary aria-label="Actions de la sélection" title="Actions de la sélection">⋯</summary>
    <div class="editor-actions-menu">
      <label>Aligner la sélection <select data-edit-align title="L’objet actif (dernier sélectionné) sert de référence">
        <option value="">Choisir…</option>
        <option value="min-x">Côtés ouest alignés (−X)</option><option value="centre-x">Centres alignés en X</option><option value="max-x">Côtés est alignés (+X)</option>
        <option value="min-z">Côtés nord alignés (−Z)</option><option value="centre-z">Centres alignés en Z</option><option value="max-z">Côtés sud alignés (+Z)</option>
        <option value="distribute-x">Répartir en X</option><option value="distribute-z">Répartir en Z</option>
        <option value="drop">Poser sur la surface dessous</option><option value="wall">Coller à la paroi la plus proche</option>
      </select></label>
      <button type="button" data-edit-duplicate>Dupliquer</button>
      <button type="button" data-edit-delete>Supprimer</button>
      <button type="button" data-edit-rotate title="Tourne du pas du curseur Rotation (R)">Tourner du pas (R)</button>
      <button type="button" data-edit-tilt="x" title="Coucher : quart de tour autour de X (décor et blocs)">Coucher ¼ X</button>
      <button type="button" data-edit-tilt="z" title="Coucher : quart de tour autour de Z (décor et blocs)">Coucher ¼ Z</button>
      <button type="button" data-edit-link-parent title="Attache les objets sélectionnés à l’objet actif (le dernier choisi) : il les emporte (K)">Lier (K)</button>
      <button type="button" data-edit-unlink-parent title="Détache la sélection de son parent (Maj+K)">Délier</button>
      <button type="button" data-edit-center>Centrer la vue</button>
      <button type="button" data-edit-hide title="Masquer dans l’éditeur (H)">Masquer</button>
      <button type="button" data-edit-lock title="Verrouiller : ne se sélectionne plus dans la vue (L)">Verrouiller</button>
      <button type="button" data-edit-isolate title="N’afficher que la sélection (I)">Isoler</button>
      <button type="button" data-edit-show-all>Tout afficher</button>
    </div>
  </details>`;

export interface EditorHost {
  /** The running session (replaced by `rebuild`). */
  session(): Session;
  /** Replaces the session with this room; `editable` builds the edit view, paused. */
  rebuild(room: Room, editable: boolean): void;
}

/**
 * Sandbox edit mode (E1): the document is edited in the 3D view itself. The simulation is
 * paused; changes go through the room schema, then update the edit view in place (lighting
 * changes rebuild it). « Jouer » restarts the simulation from the edited document.
 */
export function mountSandboxEditor(root: HTMLElement, stage: HTMLElement, toggle: HTMLButtonElement, host: EditorHost) {
  const panel = root.querySelector<HTMLElement>('[data-sandbox-editor]')!;
  const cameraBar = mountEditorCameraBar(stage, () => host.session(), () => draft);
  const q = <T extends Element>(selector: string) => panel.querySelector<T>(selector)!;
  const form = q<HTMLFormElement>('[data-edit-form]');
  const label = q<HTMLInputElement>('[data-edit-label]');
  const positions = [...panel.querySelectorAll<HTMLInputElement>('[data-edit-position]')];
  const sizes = [...panel.querySelectorAll<HTMLInputElement>('[data-edit-size]')];
  const color = q<HTMLInputElement>('[data-edit-color]');
  // Grid step: a vertical slider beside the tool modes, over the view (toolBar, below).
  const gridStep = { get value() { return String(SNAPS[Number(toolBar.querySelector<HTMLInputElement>('[data-edit-snap]')!.value)] ?? 0.25); } };
  const message = q<HTMLElement>('[data-edit-message]');
  const sources = q<HTMLSelectElement>('[data-edit-from]');
  const destinations = q<HTMLSelectElement>('[data-edit-to]');
  const existing = q<HTMLSelectElement>('[data-edit-links]');
  const unlink = q<HTMLButtonElement>('[data-edit-unlink]');
  let textures: Choice[] = [];
  const fields = mountEntityFields(form, () => textures, () => (draft?.entities ?? [])
    .filter(entity => entity.mechanism?.type === 'light').map(entity => ({ id: entity.id, label: entity.label })));
  /** Shows the material of one face of the selection and outlines it in the view. */
  function chooseFace(face: Face | undefined) {
    const current = entity();
    const shown = current && face && inspectorProfile(current).material ? face : '';
    fields.selectFace(shown);
    highlightFace();
  }
  function highlightFace() {
    const current = entity();
    const face = fields.face;
    if (!current || !face) {
      host.session().edit.ghost();
      return;
    }
    const axis = face === 'east' || face === 'west' ? 0 : face === 'top' || face === 'bottom' ? 1 : 2;
    const sign = face === 'east' || face === 'top' || face === 'south' ? 1 : -1;
    const size = [...current.size] as Vec3;
    const position = [...current.position] as Vec3;
    size[axis] = 0.02;
    position[axis] = current.position[axis]! + sign * current.size[axis]! / 2;
    host.session().edit.ghost({ position, size }, true);
  }
  fields.onFaceChange(() => highlightFace());
  // The body colour, like the other appearance settings, applies at once.
  color.addEventListener('change', () => { if (entity()) form.requestSubmit(); });

  let draft: Room | undefined;
  let selected: string | undefined;
  const past: Room[] = [];
  const future: Room[] = [];
  let drag: { pointer: number; id: string; offset: [number, number]; height: number; preview?: Vec3; members: Map<string, Vec3> } | undefined;
  /** Drag along one gizmo arrow: the selection slides along X, Y or Z, on the grid. */
  let axisDrag: { pointer: number; axis: Axis; t0: number; center: Vec3; members: Map<string, Vec3>; delta: number } | undefined;
  /** What a click in the view does: choose, move (arrows), turn (rings), or only navigate. */
  let tool: 'select' | 'move' | 'rotate' | 'view' = 'move';
  let hoverAxis: Axis | undefined;
  const toolBar = document.createElement('div');
  toolBar.className = 'editor-tools';
  toolBar.hidden = true;
  toolBar.setAttribute('role', 'toolbar');
  toolBar.setAttribute('aria-label', 'Outil de la vue');
  toolBar.innerHTML = `
    <div class="editor-steps">
      <label class="editor-step" title="Pas de la grille : déplacements, flèches et poses depuis le catalogue">
        <span data-snap-label>25 cm</span>
        <input type="range" data-edit-snap aria-label="Grille" min="0" max="${SNAPS.length - 1}" step="1" value="${SNAPS.indexOf(0.25)}">
        <span class="editor-step-name" aria-hidden="true">Grille</span>
      </label>
      <label class="editor-step" title="Pas de rotation de l’anneau vertical et de R : décor, mobilier et blocs tournent librement ; les mécanismes par quarts de tour">
        <span data-turn-label>90°</span>
        <input type="range" data-edit-turn aria-label="Rotation" min="0" max="${TURNS.length - 1}" step="1" value="${TURNS.length - 1}">
        <span class="editor-step-name" aria-hidden="true">Rotation</span>
      </label>
    </div>
    <div class="editor-modes">
    <button type="button" data-tool-mode="select" aria-label="Sélection" title="Sélection : clic pour choisir un objet ou une face">${icon('pointer')}</button>
    <button type="button" data-tool-mode="move" aria-label="Déplacer" title="Déplacer : flèches X (rouge), Y (vert), Z (bleu) sur un axe ; glisser l’objet au sol">${icon('move')}</button>
    <button type="button" data-tool-mode="rotate" aria-label="Tourner" title="Tourner : clic sur un anneau ; l’anneau vertical tourne du pas du curseur Rotation, les autres d’un quart de tour (Maj : sens inverse)">${icon('rotate')}</button>
    <button type="button" data-tool-mode="view" aria-label="Vue" title="Déplacer la vue : glisser pour tourner autour, sans rien choisir">${icon('hand')}</button>
    <button type="button" data-edit-undo aria-label="Annuler" title="Annuler (Ctrl+Z)">${icon('reset')}</button>
    <button type="button" data-edit-redo aria-label="Rétablir" title="Rétablir (Ctrl+Y)">${icon('orbitRight')}</button>
    ${selectionActionsMarkup}
    </div>`;
  stage.append(toolBar);
  /** Controls of the view tools column (undo, redo, the « ⋯ » actions of the selection). */
  const tools = <T extends Element>(selector: string) => toolBar.querySelector<T>(selector)!;
  const undoButton = tools<HTMLButtonElement>('[data-edit-undo]');
  const redoButton = tools<HTMLButtonElement>('[data-edit-redo]');
  const actionsMenu = tools<HTMLDetailsElement>('[data-selection-actions]');
  // An action closes the menu (the view stays clear).
  actionsMenu.addEventListener('click', event => { if ((event.target as Element).closest('button')) actionsMenu.open = false; });
  const snapSlider = toolBar.querySelector<HTMLInputElement>('[data-edit-snap]')!;
  const turnSlider = toolBar.querySelector<HTMLInputElement>('[data-edit-turn]')!;
  const stepName = (metres: number) => metres === 0 ? 'Libre' : metres >= 1 ? `${metres} m` : `${Math.round(metres * 100)} cm`;
  const showSnap = () => {
    const name = stepName(SNAPS[snapSlider.valueAsNumber]!);
    toolBar.querySelector('[data-snap-label]')!.textContent = name;
    snapSlider.setAttribute('aria-valuetext', name);
  };
  snapSlider.oninput = showSnap;
  showSnap();
  const showTurn = () => {
    const degrees = TURNS[turnSlider.valueAsNumber]!;
    toolBar.querySelector('[data-turn-label]')!.textContent = `${degrees}°`;
    turnSlider.setAttribute('aria-valuetext', `${degrees}°`);
  };
  turnSlider.oninput = showTurn;
  // The step of the vertical ring and of R. Under 90°, props (decor, furniture, blocks) turn
  // freely; mechanisms keep quarter turns (their directions follow the axes).
  turnSlider.onchange = () => {
    showTurn();
    if (turnStep() < 90) message.textContent = `Rotation par pas de ${turnStep()}° : décor, mobilier et blocs tournent librement ; les mécanismes restent aux quarts de tour.`;
  };
  /** Degrees of one turn (the Rotation slider). */
  const turnStep = () => TURNS[turnSlider.valueAsNumber]!;
  function setTool(next: typeof tool) {
    tool = next;
    for (const button of toolBar.querySelectorAll<HTMLButtonElement>('[data-tool-mode]')) button.setAttribute('aria-pressed', String(button.dataset.toolMode === next));
    stage.querySelector('canvas')?.setAttribute('data-edit-tool', next);
    updateGizmo();
  }
  for (const button of toolBar.querySelectorAll<HTMLButtonElement>('[data-tool-mode]')) button.onclick = () => setTool(button.dataset.toolMode as typeof tool);
  /** Shows the arrows or rings of the current tool at the centre of the selection. */
  /** Walls, floors, ceilings and lintels of a floor plan: set in the plan, never moved here. */
  const structural = () => group().some(isFixed);
  function updateGizmo(hot?: Axis) {
    if (!editing()) return;
    const box = groupBox(group());
    host.session().edit.gizmo((tool === 'move' || tool === 'rotate') && !structural() ? tool : undefined, box?.position, hot);
  }
  /** Gizmo handle under the pointer for the current tool. */
  function handleAt(x: number, y: number) {
    const box = groupBox(group());
    if (!box || (tool !== 'move' && tool !== 'rotate') || structural()) return undefined;
    const { origin, direction } = host.session().edit.ray(x, y);
    const center = box.position as Vec3;
    const scale = Math.hypot(...center.map((value, k) => value - origin[k]!)) * GIZMO_SCALE;
    const axis = tool === 'move'
      ? arrowAt(origin as Vec3, direction as Vec3, center, scale, scale * 0.12)
      : ringAt(origin as Vec3, direction as Vec3, center, scale * RING_RADIUS, scale * 0.09);
    return axis ? { axis, origin: origin as Vec3, direction: direction as Vec3, center } : undefined;
  }
  /**
   * Turns the selection about a world axis: about Y by `steps` steps of the Rotation slider (free
   * angles for props), about X and Z by quarter turns (props lying on a side).
   */
  function turnSelection(axis: Axis, steps: number) {
    try {
      const turned = new Map(group().map(item => [item.id, axis === 'y' ? turnEntity(item, steps * turnStep()) : tiltEntity(item, axis, steps)]));
      if (draft) commitGroup({ ...draft, entities: draft.entities.map(item => turned.get(item.id) ?? item) });
    } catch (error) {
      message.textContent = describeError(error);
    }
  }
  /** Other selected entities (Shift+click): moved, turned, duplicated and deleted with the main one. */
  const extra = new Set<string>();
  /** Editor-only visibility and locking (never saved in the room, as in classic level editors). */
  const hidden = new Set<string>();
  /**
   * Walls, floors and ceilings of a floor plan unlocked in the scene tree: the author may move or
   * resize them by hand (a ceiling height…). Editor-only, never saved; the plan rebuilds them.
   */
  const unlocked = new Set<string>();
  /** Fixed in the 3D editor: part of the floor plan and not unlocked. */
  const isFixed = (item: Entity) => Boolean(item.structure) && !unlocked.has(item.id);
  const locked = new Set<string>();
  const controller = new AbortController();
  const { signal } = controller;

  const entity = (id = selected) => draft?.entities.find(item => item.id === id);
  /** The whole selection: the main entity first, then the others that still exist. */
  const group = () => [selected, ...extra].flatMap(id => {
    const item = id ? entity(id) : undefined;
    return item ? [item] : [];
  });
  /** The selection and everything linked below it (previews, duplicates, hiding). */
  const assembly = () => {
    const members = group();
    const below = descendants(draft?.entities ?? [], members.map(item => item.id)).filter(id => !members.some(item => item.id === id));
    return [...members, ...below.flatMap(id => entity(id) ?? [])];
  };
  function groupBox(items: readonly Entity[]) {
    if (!items.length) return undefined;
    // A freely turned prop: the box around its turned footprint.
    const boxes = items.map(worldBox);
    const min = [0, 1, 2].map(axis => Math.min(...boxes.map(item => item.position[axis]! - item.size[axis]! / 2)));
    const max = [0, 1, 2].map(axis => Math.max(...boxes.map(item => item.position[axis]! + item.size[axis]! / 2)));
    return { position: min.map((value, axis) => (value + max[axis]!) / 2), size: min.map((value, axis) => max[axis]! - value) };
  }
  function applyVisibility() {
    host.session().edit.hide(hidden);
  }
  const editing = () => draft !== undefined;

  function roomCentre(room: Room): Vec3 {
    const xs = room.entities.flatMap(({ position, size }) => [position[0] - size[0] / 2, position[0] + size[0] / 2]);
    const zs = room.entities.flatMap(({ position, size }) => [position[2] - size[2] / 2, position[2] + size[2] / 2]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, 0.8, (Math.min(...zs) + Math.max(...zs)) / 2];
  }

  const listeners = new Set<() => void>();
  function showSelection() {
    queueMicrotask(() => { for (const listener of listeners) listener(); });
    const current = entity();
    for (const id of [...extra]) if (!entity(id) || id === selected) extra.delete(id);
    host.session().edit.select(groupBox(group()));
    updateGizmo();
    label.value = current?.label ?? '';
    positions.forEach((field, i) => { field.value = current ? String(current.position[i]) : ''; });
    sizes.forEach((field, i) => { field.value = current ? String(current.size[i]) : ''; });
    color.value = current?.color ?? '#000000';
    fields.load(current);
    if (editing()) highlightFace();
    for (const control of form.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')) {
      if (!control.closest('[data-object-settings]')) control.disabled = !current;
    }
    showSections(current);
    undoButton.disabled = !past.length;
    redoButton.disabled = !future.length;
    showLinks();
    stage.querySelector('canvas')?.setAttribute('data-edit-selection', current?.id ?? '');
    stage.querySelector('canvas')?.setAttribute('data-edit-group', String(group().length));
  }

  /**
   * Only the sections that apply to the selection (inspector-profile.ts): a material for walls,
   * floors, ceilings and blocks, a colour for kit models and mechanisms, the marking of a decal,
   * the wiring of what has signals. Nothing selected: the room panel and the room's wiring.
   */
  function showSections(current: Entity | undefined) {
    const profile = current ? inspectorProfile(current) : undefined;
    const appearance = q<HTMLElement>('[data-appearance]');
    q<HTMLElement>('[data-color-label]').hidden = !profile?.color;
    q<HTMLElement>('[data-face-hint]').hidden = !profile?.material;
    const refusal = q<HTMLElement>('[data-material-refusal]');
    const reason = current && !profile?.material && !profile?.marking ? materialRefusal(current) : undefined;
    refusal.hidden = !reason;
    refusal.textContent = reason ? `Pas de matériau texturé : ${reason}` : '';
    appearance.hidden = !profile || (!profile.color && !profile.material && !profile.marking && q<HTMLElement>('[data-colliders-label]').hidden);
    q<HTMLElement>('[data-transform]').hidden = !current;
    q<HTMLElement>('[data-name-field]').hidden = !current;
    actionsMenu.hidden = !current;
    if (!current) actionsMenu.open = false;
    // Nothing selected: the room panel and the room's wiring on top; an object: its interactions.
    const body = q<HTMLElement>('[data-interactions-body]');
    const home = current ? q<HTMLElement>('[data-interactions]') : q<HTMLElement>('[data-room-settings]');
    if (body.parentElement !== home) home.append(body);
    q<HTMLElement>('[data-interactions]').hidden = !current;
    // Structure: position, size and the actions that move or remove it belong to the plan.
    const fixed = Boolean(current && isFixed(current));
    q<HTMLElement>('[data-structure-hint]').hidden = !fixed;
    for (const control of [...panel.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>('[data-transform] input, [data-transform] button'), ...toolBar.querySelectorAll<HTMLButtonElement | HTMLSelectElement>('[data-edit-rotate], [data-edit-tilt], [data-edit-duplicate], [data-edit-delete], [data-edit-align]')]) {
      control.disabled = !current || fixed;
    }
    panel.querySelector<HTMLElement>('[data-signal-fields]')!.hidden = Boolean(current && !profile?.signals);
  }

  /** Same wiring rules as the Studio: typed ports, one link per input. */
  function showLinks() {
    sources.replaceChildren();
    destinations.replaceChildren();
    for (const item of draft?.entities ?? []) {
      if (!item.mechanism) continue;
      const descriptor = ports[item.mechanism.type];
      if (descriptor.output) sources.add(new Option(item.label, item.id));
      for (const [name, type] of Object.entries(descriptor.inputs ?? {})) {
        if (!draft!.links.some(link => link.to === item.id && link.input === name)) {
          destinations.add(new Option(`${item.label} / ${name} (${type})`, `${item.id}/${name}`));
        }
      }
    }
    existing.replaceChildren(...(draft?.links ?? []).map((link, index) => new Option(`${link.from} → ${link.to} / ${link.input}`, String(index))));
    unlink.disabled = !existing.options.length;
    // Wires in the view, from source to destination (hidden objects hide their wires).
    if (draft) {
      const at = new Map(draft.entities.map(item => [item.id, item.position]));
      host.session().edit.links(draft.links.flatMap(link => {
        const from = at.get(link.from);
        const to = at.get(link.to);
        return from && to && !hidden.has(link.from) && !hidden.has(link.to) ? [[from, to] as const] : [];
      }));
    }
  }

  function select(id: string | undefined, keepGroup = false) {
    if (!keepGroup) extra.clear();
    const changed = id !== selected;
    selected = id;
    if (changed) fields.selectFace('');
    showSelection();
    if (changed && editing()) highlightFace();
  }

  /** Lighting, battery, level settings and lights are built once per view: those changes need a new edit view. */
  function needsRebuild(before: Room, after: Room) {
    const lightIds = (room: Room) => room.entities.filter(item => item.mechanism?.type === 'light').map(item => JSON.stringify(item)).join();
    return JSON.stringify(before.battery) !== JSON.stringify(after.battery) ||
      JSON.stringify(before.settings) !== JSON.stringify(after.settings) ||
      JSON.stringify(before.spawn) !== JSON.stringify(after.spawn) ||
      lightIds(before) !== lightIds(after);
  }

  function show(next: Room, previous: Room) {
    if (needsRebuild(previous, next)) {
      host.rebuild(next, true);
      host.session().edit.focus(roomCentre(next));
      applyVisibility();
      return;
    }
    const edit = host.session().edit;
    // Room light is applied live: sliders preview without rebuilding the view.
    if (JSON.stringify(previous.lighting) !== JSON.stringify(next.lighting)) edit.lighting(next.lighting);
    const before = new Map(previous.entities.map(item => [item.id, JSON.stringify(item)]));
    const after = new Set(next.entities.map(item => item.id));
    for (const id of before.keys()) if (!after.has(id)) edit.remove(id);
    for (const item of next.entities) if (before.get(item.id) !== JSON.stringify(item)) edit.upsert(item);
  }

  /** Validates a candidate document; on success it becomes the draft (undoable). */
  /**
   * `plan`: a change made by the floor plan (« Plan d’étage… »), the only one allowed to move,
   * resize or remove walls, floors, ceilings and lintels (entities with `structure`).
   */
  function commit(candidate: unknown, keepSelection = selected, plan = false) {
    if (!draft) return false;
    // Linked objects follow their parent (moves and quarter turns); deleted parents free them.
    try {
      if (candidate && typeof candidate === 'object' && Array.isArray((candidate as Room).entities)) candidate = carryChildren(draft, candidate as Room);
    } catch (error) {
      message.textContent = describeError(error);
      return false;
    }
    const parsed = roomSchema.safeParse(candidate);
    if (!parsed.success) {
      message.textContent = describeError(parsed.error);
      return false;
    }
    const fixed = plan ? undefined : structureChange(draft, parsed.data, unlocked);
    if (fixed) {
      message.textContent = fixed;
      showSelection();
      return false;
    }
    past.push(draft);
    if (past.length > 50) past.shift();
    future.length = 0;
    const previous = draft;
    draft = parsed.data;
    show(draft, previous);
    message.textContent = 'Salle modifiée. « Jouer » relance la simulation depuis cette version.';
    select(draft.entities.some(item => item.id === keepSelection) ? keepSelection : undefined);
    return true;
  }

  function replaceEntity(id: string, change: (item: Entity) => Entity) {
    if (!draft) return;
    commit({ ...draft, entities: draft.entities.map(item => item.id === id ? change(item) : item) });
  }

  function travel(previous: Room[], next: Room[]) {
    const target = previous.pop();
    if (!target || !draft) return;
    next.push(draft);
    const before = draft;
    draft = target;
    show(draft, before);
    select(draft.entities.some(item => item.id === selected) ? selected : undefined);
  }

  async function enter(start?: Room) {
    let room = structuredClone(start ?? host.session().world.room);
    // A room without any link gets its assembly tree from the contacts (table on the floor,
    // paper on the table, poster on its wall…); authors refine it with K / Maj+K.
    if (!room.entities.some(item => item.parent)) {
      try {
        room = roomSchema.parse(inferParents(room));
      } catch {
        // Keep the room as it is: links are an editing aid.
      }
    }
    host.rebuild(room, true);
    draft = room;
    past.length = future.length = 0;
    hidden.clear();
    unlocked.clear();
    locked.clear();
    extra.clear();
    panel.hidden = false;
    toggle.innerHTML = `${icon('play')}<span>Tester</span>`;
    toggle.setAttribute('aria-pressed', 'true');
    // Overview of the whole room; the view bar switches to plan, front or robot views.
    const overview = cameraPreset(room, 'three-quarter');
    host.session().edit.focus(overview.focus);
    host.session().orbit = overview.orbit;
    cameraBar.show(true);
    toolBar.hidden = false;
    setTool(tool);
    message.textContent = 'Mode édition : simulation en pause. Vue : glisser pour tourner, clic droit ou flèches pour déplacer, molette pour zoomer.';
    select(undefined);
    const { listPictures } = await import('../loading/pictures');
    textures = await listPictures();
    if (editing()) fields.load(entity());
  }

  function leave(play = true) {
    const room = draft;
    draft = undefined;
    drag = undefined;
    selected = undefined;
    panel.hidden = true;
    cameraBar.show(false);
    toolBar.hidden = true;
    axisDrag = undefined;
    for (const listener of listeners) listener();
    toggle.innerHTML = `${icon('edit')}<span>Éditer</span>`;
    toggle.setAttribute('aria-pressed', 'false');
    if (play && room) {
      host.rebuild(room, false);
      // Back to the third-person camera behind R-01.
      host.session().orbit = defaultOrbit();
    }
  }

  toggle.onclick = () => { if (editing()) leave(); else void enter(); };

  // Pointer: capture phase on the stage, before the session's orbit handler on the canvas.
  stage.addEventListener('pointerdown', event => {
    if (!editing() || event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
    // « Vue »: every drag navigates, nothing is chosen.
    if (tool === 'view' && !event.shiftKey) return;
    const handle = selected ? handleAt(event.clientX, event.clientY) : undefined;
    if (handle) {
      event.stopPropagation();
      event.preventDefault();
      event.target.focus();
      if (tool === 'rotate') {
        turnSelection(handle.axis, event.shiftKey ? -1 : 1);
        return;
      }
      const start = rayAxis(handle.origin, handle.direction, handle.center, handle.axis);
      if (!start) return;
      axisDrag = {
        pointer: event.pointerId, axis: handle.axis, t0: start.t, center: handle.center, delta: 0,
        members: new Map(assembly().map(item => [item.id, [...item.position] as Vec3])),
      };
      event.target.setPointerCapture(event.pointerId);
      return;
    }
    const session = host.session();
    const { origin, direction } = session.edit.ray(event.clientX, event.clientY);
    // Hidden and locked entities are not pickable: what is behind them can be reached.
    const cut = session.edit.cutaway;
    const hit = pickEntity({ entities: draft!.entities.filter(item => !hidden.has(item.id) && !locked.has(item.id) && !cut.has(item.id)) }, origin as Vec3, direction as Vec3);
    if (!hit) return;
    event.stopPropagation();
    event.preventDefault();
    event.target.focus();
    if (event.shiftKey) {
      // Shift+click adds to or removes from the selection; the last added becomes the active one.
      toggleInSelection(hit.id);
      return;
    }
    // The face under the pointer becomes the face shown in « Apparence ».
    const clicked = surfaceHit({ entities: [hit] }, origin as Vec3, direction as Vec3)?.face;
    if (hit.id !== selected && !extra.has(hit.id)) {
      select(hit.id);
      chooseFace(clicked);
      return;
    }
    chooseFace(clicked);
    // Only « Déplacer » drags an object along the floor; the other tools just choose. The
    // structure of a floor plan stays where the plan puts it.
    if (tool !== 'move' || isFixed(hit)) return;
    if (hit.id !== selected) {
      // Pressing another member of the group makes it the main one and drags the whole group.
      extra.delete(hit.id);
      if (selected) extra.add(selected);
      selected = hit.id;
    }
    const point = hitHorizontal(origin as Vec3, direction as Vec3, hit.position[1]);
    if (!point) return;
    drag = {
      pointer: event.pointerId, id: hit.id, offset: [hit.position[0] - point[0], hit.position[2] - point[2]], height: hit.position[1],
      members: new Map(assembly().map(item => [item.id, [...item.position] as Vec3])),
    };
    event.target.setPointerCapture(event.pointerId);
  }, { capture: true, signal });

  stage.addEventListener('pointermove', event => {
    if (axisDrag && event.pointerId === axisDrag.pointer) {
      event.stopPropagation();
      const { origin, direction } = host.session().edit.ray(event.clientX, event.clientY);
      const hit = rayAxis(origin as Vec3, direction as Vec3, axisDrag.center, axisDrag.axis);
      if (!hit) return;
      const k = { x: 0, y: 1, z: 2 }[axisDrag.axis];
      axisDrag.delta = snap(hit.t - axisDrag.t0, Number(gridStep.value) || 0.01);
      const moved: Entity[] = [];
      for (const [id, start] of axisDrag.members) {
        const position = [...start] as Vec3;
        position[k] = Number((start[k]! + axisDrag.delta).toFixed(3));
        host.session().edit.preview(id, position);
        const item = entity(id);
        if (item) moved.push({ ...item, position });
      }
      const box = groupBox(moved);
      host.session().edit.select(box);
      host.session().edit.gizmo('move', box?.position, axisDrag.axis);
      const main = moved.find(item => item.id === selected);
      if (main) positions.forEach((field, i) => { field.value = String(main.position[i]); });
      return;
    }
    // Hovering a handle highlights it.
    if (!drag && editing() && selected && (tool === 'move' || tool === 'rotate') && event.buttons === 0) {
      const hot = handleAt(event.clientX, event.clientY)?.axis;
      if (hot !== hoverAxis) {
        hoverAxis = hot;
        updateGizmo(hot);
      }
    }
    if (!drag || event.pointerId !== drag.pointer) return;
    event.stopPropagation();
    const { origin, direction } = host.session().edit.ray(event.clientX, event.clientY);
    const point = hitHorizontal(origin as Vec3, direction as Vec3, drag.height);
    const current = entity(drag.id);
    if (!point || !current) return;
    const step = Number(gridStep.value);
    drag.preview = [snap(point[0] + drag.offset[0], step), drag.height, snap(point[2] + drag.offset[1], step)];
    // The main entity snaps to the grid; the others keep their offsets to it.
    const origin0 = drag.members.get(drag.id)!;
    const dx = drag.preview[0] - origin0[0];
    const dz = drag.preview[2] - origin0[2];
    const moved: Entity[] = [];
    for (const [id, start] of drag.members) {
      const position: Vec3 = [Number((start[0] + dx).toFixed(3)), start[1], Number((start[2] + dz).toFixed(3))];
      host.session().edit.preview(id, position);
      const item = entity(id);
      if (item) moved.push({ ...item, position });
    }
    host.session().edit.select(groupBox(moved));
    positions[0]!.value = String(drag.preview[0]);
    positions[2]!.value = String(drag.preview[2]);
  }, { capture: true, signal });

  const endAxisDrag = (event: PointerEvent, keep: boolean) => {
    if (!axisDrag || event.pointerId !== axisDrag.pointer) return false;
    event.stopPropagation();
    const { members, axis, delta } = axisDrag;
    axisDrag = undefined;
    for (const member of members.keys()) host.session().edit.preview(member);
    const k = { x: 0, y: 1, z: 2 }[axis];
    if (keep && delta && draft) {
      commitGroup({ ...draft, entities: draft.entities.map(item => {
        const start = members.get(item.id);
        if (!start) return item;
        const position = [...start] as Vec3;
        position[k] = Number((start[k]! + delta).toFixed(3));
        return { ...item, position };
      }) });
    } else showSelection();
    return true;
  };
  const endDrag = (event: PointerEvent, keep: boolean) => {
    if (endAxisDrag(event, keep)) return;
    if (!drag || event.pointerId !== drag.pointer) return;
    event.stopPropagation();
    const { id, preview, members } = drag;
    drag = undefined;
    for (const member of members.keys()) host.session().edit.preview(member);
    const current = entity(id);
    if (keep && preview && current && draft && preview.some((value, i) => value !== current.position[i])) {
      const start = members.get(id)!;
      const dx = preview[0] - start[0];
      const dz = preview[2] - start[2];
      commit({ ...draft, entities: draft.entities.map(item => {
        const from = members.get(item.id);
        return from ? { ...item, position: [Number((from[0] + dx).toFixed(3)), from[1], Number((from[2] + dz).toFixed(3))] } : item;
      }) }, id);
    } else showSelection();
  };
  stage.addEventListener('pointerup', event => endDrag(event, true), { capture: true, signal });
  stage.addEventListener('pointercancel', event => endDrag(event, false), { capture: true, signal });

  // Diagnostic for tests and tooling: where the selection appears on screen.
  stage.addEventListener('diagnostic', () => {
    const current = entity();
    const canvas = stage.querySelector('canvas');
    if (!canvas) return;
    if (!current) delete canvas.dataset.editAnchor;
    else canvas.dataset.editAnchor = host.session().edit.project(current.position).map(value => value.toFixed(0)).join(',');
  }, { signal });

  // Keyboard: capture on window so the paused session never sees edit shortcuts.
  window.addEventListener('keydown', event => {
    if (!editing() || (event.target !== document.body && !(event.target instanceof HTMLCanvasElement))) return;
    const key = event.key.toLowerCase();
    const current = entity();
    let handled = true;
    if ((event.ctrlKey || event.metaKey) && key === 'z') travel(past, future);
    else if ((event.ctrlKey || event.metaKey) && key === 'y') travel(future, past);
    else if (key === 'escape') select(undefined);
    else if (current && (key === 'delete' || key === 'backspace')) removeSelected();
    else if (current && key === 'r' && !event.repeat) turnSelection('y', event.shiftKey ? -1 : 1);
    else if (current && key.startsWith('arrow')) {
      const step = Number(gridStep.value) || 0.01;
      const dx = Number(key === 'arrowright') - Number(key === 'arrowleft');
      const dz = Number(key === 'arrowdown') - Number(key === 'arrowup');
      changeGroup(item => ({ ...item, position: [snap(item.position[0] + dx * step, 0.001), item.position[1], snap(item.position[2] + dz * step, 0.001)] }));
    } else if (current && (key === 'pageup' || key === 'pagedown')) {
      const step = Number(gridStep.value) || 0.01;
      changeGroup(item => ({ ...item, position: [item.position[0], snap(item.position[1] + (key === 'pageup' ? step : -step), 0.001), item.position[2]] }));
    } else if (current && key === 'k' && !event.ctrlKey) {
      if (event.shiftKey) unlinkSelection();
      else linkSelection();
    } else if (current && key === 'h' && !event.ctrlKey) hideGroup();
    else if (current && key === 'l' && !event.ctrlKey) lockGroup();
    else if (current && key === 'i' && !event.ctrlKey) isolateGroup();
    else handled = false;
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });

  /** Multiple selection: adds `id` as the new active object, or removes it when already chosen. */
  function toggleInSelection(id: string) {
    if (!selected) select(id);
    else if (id === selected) {
      const next = [...extra].pop();
      if (next) extra.delete(next);
      selected = next;
      showSelection();
    } else if (extra.has(id)) {
      extra.delete(id);
      showSelection();
    } else {
      extra.add(selected);
      selected = id;
      showSelection();
    }
  }

  /**
   * Links the selected objects to the active one (the last chosen), like a CAD assembly: select
   * the paper, Shift+click the table, press K. The table then carries the paper.
   */
  function linkSelection() {
    const parent = entity();
    const children = [...extra].filter(id => id !== selected);
    if (!draft || !parent || !children.length) {
      message.textContent = 'Lier : choisissez l’objet à attacher, puis Maj+clic sur son support (l’objet actif), puis K.';
      return;
    }
    try {
      if (commitGroup(attach(draft, children, parent.id))) message.textContent = `${children.length} objet(s) lié(s) à « ${parent.label} ».`;
    } catch (error) {
      message.textContent = describeError(error);
    }
  }
  function unlinkSelection() {
    const members = group().filter(item => item.parent);
    if (!draft || !members.length) {
      message.textContent = 'Aucun objet lié dans la sélection.';
      return;
    }
    if (commitGroup(detach(draft, members.map(item => item.id)))) message.textContent = `${members.length} liaison(s) retirée(s).`;
  }

  /** Applies a change to every selected entity in one undo step. */
  function changeGroup(change: (item: Entity) => Entity) {
    if (!draft) return;
    const ids = new Set(group().map(item => item.id));
    commitGroup({ ...draft, entities: draft.entities.map(item => ids.has(item.id) ? change(item) : item) });
  }

  /** Commits a change to the selection and keeps the whole group selected (chained edits). */
  function commitGroup(candidate: Room) {
    const kept = [...extra];
    if (!commit(candidate)) return false;
    for (const id of kept) if (draft?.entities.some(item => item.id === id) && id !== selected) extra.add(id);
    showSelection();
    return true;
  }

  function removeSelected() {
    const members = group();
    if (!draft || !members.length) return;
    const ids = new Set(members.map(item => item.id));
    const referenced = members.find(current => draft!.links.some(link => (link.from === current.id && !ids.has(link.to)) || (link.to === current.id && !ids.has(link.from))) ||
        draft!.entities.some(item => !ids.has(item.id) && ((item.mechanism?.type === 'socket' && item.mechanism.item === current.id) ||
          (item.mechanism?.type === 'decal' && item.mechanism.light === current.id))));
    if (referenced) {
      message.textContent = `« ${referenced.label} » est encore référencé (signal, socle ou marquage) : retirez d’abord la référence.`;
      return;
    }
    commit({ ...draft, entities: draft.entities.filter(item => !ids.has(item.id)), links: draft.links.filter(link => !ids.has(link.from) && !ids.has(link.to)) }, undefined);
  }

  function hideGroup() {
    for (const item of assembly()) hidden.add(item.id);
    message.textContent = `${hidden.size} élément(s) masqué(s) dans l’éditeur. « Tout afficher » les rend visibles.`;
    select(undefined);
    applyVisibility();
  }
  function lockGroup() {
    const members = group();
    const lock = members.some(item => !locked.has(item.id));
    for (const item of members) if (lock) locked.add(item.id); else locked.delete(item.id);
    message.textContent = lock ? 'Verrouillé : ne se sélectionne plus dans la vue (choisissez-le dans l’arborescence pour le déverrouiller).' : 'Déverrouillé.';
    showSelection();
  }
  function isolateGroup() {
    const keep = new Set(assembly().map(item => item.id));
    for (const item of draft?.entities ?? []) if (!keep.has(item.id)) hidden.add(item.id);
    message.textContent = 'Seule la sélection est affichée. « Tout afficher » rétablit la salle.';
    applyVisibility();
  }

  // Name, place and size apply as soon as a field changes (Entrée or leaving the field): no
  // « Appliquer » button. Sizes keep their proportions on the axes chosen below them.
  const keep = [...panel.querySelectorAll<HTMLButtonElement>('[data-keep-axis]')];
  for (const button of keep) button.onclick = () => button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
  const kept = () => keep.filter(button => button.getAttribute('aria-pressed') === 'true').map(button => Number(button.dataset.keepAxis));
  sizes.forEach((input, axis) => input.addEventListener('change', () => {
    const current = entity();
    const linked = kept();
    if (current && linked.length >= 2 && linked.includes(axis) && Number.isFinite(input.valueAsNumber) && input.valueAsNumber > 0) {
      const factor = input.valueAsNumber / current.size[axis]!;
      for (const other of linked) if (other !== axis) sizes[other]!.value = String(Number((current.size[other]! * factor).toFixed(4)));
    }
    form.requestSubmit();
  }));
  for (const input of [label, ...positions]) input.addEventListener('change', () => form.requestSubmit());
  form.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (event.key !== 'Enter' || !target.matches('[data-edit-label], [data-edit-position], [data-edit-size]')) return;
    event.preventDefault();
    target.dispatchEvent(new Event('change', { bubbles: true }));
  });

  form.onsubmit = event => {
    event.preventDefault();
    const current = entity();
    if (!current) return;
    const position = positions.map(field => field.valueAsNumber);
    const size = sizes.map(field => field.valueAsNumber);
    if (![...position, ...size].every(Number.isFinite)) {
      message.textContent = 'Position et dimensions doivent être des nombres.';
      return;
    }
    replaceEntity(current.id, item => fields.apply({ ...item, label: label.value.trim() || item.label, position, size, color: color.value } as Entity));
  };
  tools<HTMLButtonElement>('[data-edit-rotate]').onclick = () => { if (selected) turnSelection('y', 1); };
  for (const button of toolBar.querySelectorAll<HTMLButtonElement>('[data-edit-tilt]')) {
    button.onclick = () => { if (selected) turnSelection(button.dataset.editTilt as 'x' | 'z', 1); };
  }
  const align = tools<HTMLSelectElement>('[data-edit-align]');
  align.onchange = () => {
    const mode = align.value as ArrangeMode | '';
    align.value = '';
    if (!draft || !mode) return;
    const result = arrange(draft, group().map(item => item.id), mode);
    if (result.reason) message.textContent = result.reason;
    if (!result.moved.length) {
      if (!result.reason) message.textContent = 'Rien à déplacer.';
      return;
    }
    const moved = new Map(result.moved.map(item => [item.id, item]));
    if (commitGroup({ ...draft, entities: draft.entities.map(item => moved.get(item.id) ?? item) })) message.textContent = `${result.moved.length} objet(s) déplacé(s).`;
  };
  tools<HTMLButtonElement>('[data-edit-delete]').onclick = removeSelected;
  tools<HTMLButtonElement>('[data-edit-link-parent]').onclick = linkSelection;
  tools<HTMLButtonElement>('[data-edit-unlink-parent]').onclick = unlinkSelection;
  tools<HTMLButtonElement>('[data-edit-duplicate]').onclick = () => {
    // The selection and what is linked to it are copied together; links inside the copy follow.
    const members = assembly().filter(item => item.mechanism?.type !== 'socket');
    if (!draft || !members.length) return;
    const taken = new Set(draft.entities.map(item => item.id));
    const ids = new Map<string, string>();
    for (const source of members) {
      let serial = 1;
      while (taken.has(`${source.id.slice(0, 50)}-copy-${serial}`)) serial++;
      const id = `${source.id.slice(0, 50)}-copy-${serial}`;
      taken.add(id);
      ids.set(source.id, id);
    }
    const copies = members.map(source => {
      const [x, y, z] = source.position;
      const copy: Entity = { ...structuredClone(source), id: ids.get(source.id)!, position: [x + 0.25, y, z + 0.25] as Vec3 };
      // A copy of a wall of the floor plan is a free block: the plan only owns what it generated.
      delete copy.structure;
      if (source.parent && ids.has(source.parent)) copy.parent = ids.get(source.parent);
      // A copy rides the copied carriage, or the same one when only the part is copied.
      if (source.mount && ids.has(source.mount)) copy.mount = ids.get(source.mount);
      return copy;
    });
    const heads = copies.filter(copy => group().some(item => ids.get(item.id) === copy.id));
    if (commit({ ...draft, entities: [...draft.entities, ...copies] }, heads[0]!.id)) {
      for (const copy of heads.slice(1)) extra.add(copy.id);
      showSelection();
    }
  };
  tools<HTMLButtonElement>('[data-edit-hide]').onclick = hideGroup;
  tools<HTMLButtonElement>('[data-edit-lock]').onclick = lockGroup;
  tools<HTMLButtonElement>('[data-edit-isolate]').onclick = isolateGroup;
  tools<HTMLButtonElement>('[data-edit-show-all]').onclick = () => {
    hidden.clear();
    applyVisibility();
    message.textContent = 'Tout est affiché.';
    showSelection();
  };
  tools<HTMLButtonElement>('[data-edit-center]').onclick = () => {
    const current = entity();
    if (!draft) return;
    const session = host.session();
    if (!current) {
      session.edit.focus(roomCentre(draft));
      return;
    }
    // Frame the object: aim at its top (from its centre the camera would start inside a solid),
    // from a distance that fits its size and a view looking down on it.
    const [x, y, z] = current.position;
    const span = Math.max(...current.size);
    session.edit.focus([x, y + current.size[1] / 2 + 0.12, z]);
    session.orbit = { yaw: session.orbit.yaw, pitch: 0.65, distance: Math.min(3, Math.max(1, 1.8 * span + 0.6)), tilt: 0 };
  };
  q<HTMLButtonElement>('[data-edit-link]').onclick = () => {
    const [to, input] = destinations.value.split('/');
    if (draft && sources.value && to && input) commit({ ...draft, links: [...draft.links, { from: sources.value, to, input }] });
  };
  unlink.onclick = () => {
    const index = existing.selectedIndex;
    if (draft && index >= 0) commit({ ...draft, links: draft.links.filter((_, i) => i !== index) });
  };
  undoButton.onclick = () => travel(past, future);
  redoButton.onclick = () => travel(future, past);

  return {
    /** The edited document while editing (Studio export uses it rather than the paused world). */
    get document() { return draft; },
    get editing() { return editing(); },
    /** Grid step in metres (0 = free), shared with the Studio tools. */
    get grid() { return Number(gridStep.value); },
    /** Enters edit mode on a given room (a new room from a model) or on the running one. */
    edit(room?: Room) { return enter(room); },
    /** Validates and applies a whole document change (one undo step); selects `id` when given. */
    commit(candidate: unknown, id?: string) { return commit(candidate, id ?? selected); },
    /** Entities hidden in the editor view (H, « Masquer », the eye of the scene tree). */
    isHidden(id: string) { return hidden.has(id); },
    /** Hides or shows entities in the editor view only (the game always shows them). */
    setHidden(ids: readonly string[], hide: boolean) {
      if (!editing()) return;
      for (const id of ids) if (hide) hidden.add(id); else hidden.delete(id);
      if (selected && hidden.has(selected)) select(undefined);
      else showSelection();
      applyVisibility();
    },
    /** Floor-plan structure locked in the 3D editor (unless unlocked in the scene tree). */
    isLocked(id: string) { const item = entity(id); return Boolean(item && isFixed(item)); },
    /** Locks or unlocks floor-plan structure for hand editing (editor only). */
    setLocked(ids: readonly string[], lock: boolean) {
      if (!editing()) return;
      for (const id of ids) if (lock) unlocked.delete(id); else unlocked.add(id);
      showSelection();
    },
    /** A room rebuilt by the floor plan: may move its walls, floors and ceilings (one undo step). */
    commitPlan(candidate: unknown) { return commit(candidate, selected, true); },
    select(id: string | undefined) { select(id); },
    /** Ctrl+Z / Ctrl+Y from a dialog that has the focus (level settings). */
    undo() { travel(past, future); },
    redo() { travel(future, past); },
    /** Reloads the imported textures offered as materials (after an import or a deletion). */
    async refreshTextures() {
      const { listPictures } = await import('../loading/pictures');
      textures = await listPictures();
      if (editing()) fields.load(entity());
    },
    /** Adds or removes an entity from the multiple selection (Shift+click in a list). */
    toggle(id: string) { toggleInSelection(id); },
    /** Ids of the multiple selection, the active one first. */
    get selectedIds() { return group().map(item => item.id); },
    link: linkSelection,
    unlink: unlinkSelection,
    report(text: string) { message.textContent = text; },
    /** Shows a room light without recording it (live slider preview). */
    previewLighting(lighting: Room['lighting']) { host.session().edit.lighting(lighting); },
    get selection() { return entity(); },
    /** Called after every selection or document change (contextual panels). */
    onChange(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    /** Leaves edit mode without restarting (scene change). */
    cancel() { leave(false); },
    dispose() {
      controller.abort();
      cameraBar.dispose();
      toolBar.remove();
    },
  };
}
