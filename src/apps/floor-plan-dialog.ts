import { applyRoomTheme, checkFloorPlan, doorPlacement, floorPlanEntities, MAX_STRUCTURE, moveRoom, moveWall, officeFloorPlan, OPENING_DEFAULTS, planBounds, planSegments, ROOM_THEMES, roomAt, roomRects, singleRoomPlan, slideOpening, wallAt, type OpeningKind, type RoomTheme, type WallRun } from '../content/floor-plan';
import { interpretPolygon, interpretStroke, mergeRooms, type Stroke } from '../content/floor-plan-ops';
import { bounds, nextCorner } from '../content/plan-rects';
import { floorPlanSchema, type FloorPlan, type Room } from '../content/room';
import { surfaceMaterials } from '../content/surface-materials';
import { icon } from './icons';
import { History } from './plan/history';
import { drawPlan } from './plan/render';
import { fitView, panBy, toGround, toScreen, zoomAt, type PlanView } from './plan/view';

type PlanRoom = FloorPlan['rooms'][number];
type Side = 'floor' | 'ceiling' | 'walls';
type Selection = { kind: 'room' | 'door'; id: string } | { kind: 'wall'; run: WallRun } | undefined;

const KINDS = Object.keys(OPENING_DEFAULTS) as OpeningKind[];
const materialOptions = Object.entries(surfaceMaterials).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const themeOptions = Object.entries(ROOM_THEMES).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const kindOptions = KINDS.map(id => `<option value="${id}">${OPENING_DEFAULTS[id].label}</option>`).join('');

export const floorPlanMarkup = `
  <dialog class="studio-modal floor-plan" data-floor-plan aria-label="Plan d’étage">
    <header class="floor-plan-head">
      <h2>Plan d’étage</h2>
      <div class="floor-plan-modes" role="toolbar" aria-label="Mode du plan">
        <button type="button" data-plan-mode="pen" aria-pressed="true" title="Stylo (P) : glisser dans le vide = pièce ; clic dans le vide puis clic à chaque angle = pièce de toute forme ; depuis un mur = pièce collée ; depuis l’intérieur d’une pièce vers l’extérieur = l’agrandir ; de l’extérieur vers l’intérieur = l’entailler ; d’un mur à l’autre = cloison ; clic sur un mur = ouverture">${icon('edit')}<span>Stylo</span></button>
        <button type="button" data-plan-mode="hand" aria-pressed="false" title="Main (V) : choisir, glisser une pièce, un mur ou une ouverture ; Suppr pour supprimer">${icon('hand')}<span>Main</span></button>
      </div>
      <button type="button" class="icon-button" data-plan-undo aria-label="Annuler" title="Annuler (Ctrl+Z)">${icon('reset')}</button>
      <button type="button" class="icon-button" data-plan-redo aria-label="Rétablir" title="Rétablir (Ctrl+Y)">${icon('orbitRight')}</button>
      <label class="floor-plan-inline">Modèle <select data-plan-preset><option value="">Choisir…</option><option value="single">Pièce simple 6 × 5 m</option><option value="office">Étage de bureau</option></select></label>
      <button type="button" data-plan-fit title="Tout voir (F)">${icon('overview')}<span>Tout voir</span></button>
      <button type="button" class="icon-button" data-plan-close aria-label="Fermer le plan" title="Fermer">×</button>
    </header>
    <div class="floor-plan-penbar" data-plan-penbar role="group" aria-label="Ouverture du stylo">
      <span>Ouverture du stylo :</span>
      ${KINDS.map((id, index) => `<button type="button" data-opening-kind="${id}" aria-pressed="${id === 'passage'}" title="${OPENING_DEFAULTS[id].label} (${index + 1})">${OPENING_DEFAULTS[id].label}</button>`).join('')}
      <label class="floor-plan-inline">Largeur d’ouverture (m) <input data-plan-opening-width type="number" min="0.4" max="8" step="0.05" value="0.9"></label>
      <span class="floor-plan-hint" data-plan-hint></span>
    </div>
    <div class="floor-plan-stage" data-plan-stage>
      <ul class="floor-plan-problems" data-plan-problems role="status"></ul>
      <canvas data-plan-canvas width="960" height="540" tabindex="0" aria-label="Plan d’étage : stylo pour créer, main pour modifier ; molette pour zoomer, clic droit pour déplacer la vue"></canvas>
      <div class="floor-plan-context" data-plan-context hidden></div>
    </div>
    <footer class="floor-plan-foot">
      <label class="floor-plan-inline">Nom <input data-plan-title maxlength="60" value="Plan d’étage"></label>
      <label class="floor-plan-inline">Hauteur (m) <input data-plan-height type="number" min="2" max="8" step="0.1"></label>
      <label class="floor-plan-inline">Murs (m) <input data-plan-wall type="number" min="0.05" max="0.5" step="0.01"></label>
      <label class="floor-plan-inline">Grille <select data-plan-grid><option value="0.5">50 cm</option><option value="0.25">25 cm</option><option value="1">1 m</option><option value="0.1">10 cm</option></select></label>
      <output data-plan-summary></output>
      <span class="floor-plan-actions">
        <button type="button" data-plan-create>Créer la salle</button>
        <button type="button" data-plan-apply title="Reconstruit murs, sols et plafonds de la salle en cours ; le contenu reste">Appliquer à la salle en cours</button>
      </span>
    </footer>
  </dialog>`;

const slug = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(?![a-z])/, 'salle-').slice(0, 60) || 'plan';
const snapTo = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);
const fixed = (value: number) => Number(value.toFixed(3));
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

/**
 * « Plan » : the rooms of a level on a 2D plan, in two modes (docs/24). The pen creates — where a
 * stroke starts and ends decides what (content/floor-plan-ops.ts) — and the hand modifies. A
 * small bar next to the selection sets it. Every change is validated, previewed in green or red
 * before it is made, and undoable. The 3D editor never moves the structure (ADR 0019).
 */
export function mountFloorPlan(host: HTMLElement, actions: {
  /** The room being edited, if any (its plan is loaded when the dialog opens). */
  current(): Room | undefined;
  create(room: Room): Promise<void> | void;
  apply(plan: FloorPlan): boolean;
  build(plan: FloorPlan, id: string, title: string): Room;
}) {
  const dialog = host.querySelector<HTMLDialogElement>('[data-floor-plan]')!;
  const q = <T extends Element>(selector: string) => dialog.querySelector<T>(selector)!;
  const canvas = q<HTMLCanvasElement>('[data-plan-canvas]');
  const ctx = canvas.getContext('2d')!;
  const context = q<HTMLElement>('[data-plan-context]');
  const grid = q<HTMLSelectElement>('[data-plan-grid]');
  const height = q<HTMLInputElement>('[data-plan-height]');
  const wall = q<HTMLInputElement>('[data-plan-wall]');
  const problems = q<HTMLUListElement>('[data-plan-problems]');
  const summary = q<HTMLOutputElement>('[data-plan-summary]');
  const create = q<HTMLButtonElement>('[data-plan-create]');
  const apply = q<HTMLButtonElement>('[data-plan-apply]');
  const title = q<HTMLInputElement>('[data-plan-title]');
  const openingWidth = q<HTMLInputElement>('[data-plan-opening-width]');
  const undoButton = q<HTMLButtonElement>('[data-plan-undo]');
  const redoButton = q<HTMLButtonElement>('[data-plan-redo]');
  const hint = q<HTMLElement>('[data-plan-hint]');
  const history = new History<FloorPlan>();
  let plan: FloorPlan = singleRoomPlan();
  let mode: 'pen' | 'hand' = 'pen';
  let openingKind: OpeningKind = 'passage';
  let selection: Selection;
  let view: PlanView = { x: 0, z: 0, scale: 30 };
  /** The pen stroke in progress, or the opening under the pointer before a click. */
  let stroke: { from: [number, number]; to: [number, number]; result: Stroke; pointer?: number } | undefined;
  /** A hand drag in progress: what moves, the plan before it, and whether it changed. */
  let drag: { pointer: number; base: FloorPlan; kind: 'room'; id: string; dx: number; dz: number }
    | { pointer: number; base: FloorPlan; kind: 'wall'; run: WallRun }
    | { pointer: number; base: FloorPlan; kind: 'door'; id: string } | undefined;
  let panning: { pointer: number; x: number; y: number } | undefined;
  /** A room of any shape drawn corner by corner (a click in the void starts it), and the corner under the pointer. */
  let path: [number, number][] | undefined;
  let pathHover: [number, number] | undefined;
  /** Why the last gesture was refused, shown until the next change. */
  let refusal = '';
  let spaceDown = false;

  const size = () => ({ width: canvas.width, height: canvas.height });
  /** The drawing buffer follows the size on screen (one pixel per CSS pixel): no distortion. */
  function resize() {
    const width = Math.max(200, Math.round(canvas.clientWidth));
    const height = Math.max(150, Math.round(canvas.clientHeight));
    if (canvas.width === width && canvas.height === height) return false;
    canvas.width = width;
    canvas.height = height;
    return true;
  }
  new ResizeObserver(() => { if (dialog.open && resize()) draw(); }).observe(canvas);
  const step = () => Number(grid.value);
  /** Pixel distances turned into metres at the current zoom. */
  const metres = (pixels: number) => pixels / view.scale;
  const room = () => (selection?.kind === 'room' ? plan.rooms.find(item => item.id === (selection as { id: string }).id) : undefined);
  const door = () => (selection?.kind === 'door' ? plan.doors.find(item => item.id === (selection as { id: string }).id) : undefined);
  const groundOf = (event: MouseEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return toGround(view, size(), (event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height);
  };
  const pixelOf = (event: MouseEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height];
  };

  function fit() {
    view = fitView(size(), planBounds(plan), 2);
    draw();
  }

  /** The path with the corner under the pointer, and what closing it there would give. */
  function pathOverlay() {
    if (!path) return {};
    const shown = pathHover ? [...path, pathHover] : path;
    return { path: shown, pathResult: shown.length >= 3 ? interpretPolygon(plan, shown, { model: room() ?? plan.rooms.at(-1) }) : undefined };
  }

  function draw() {
    drawPlan(ctx, size(), view, plan, { step: step(), selection, stroke: stroke?.result, from: stroke?.from, to: stroke?.to, ...pathOverlay() });
    hint.textContent = path
      ? `Pièce libre : ${path.length} angle(s). Cliquez l’angle suivant ; le premier point, un double-clic ou Entrée ferme la pièce ; Échap retire le dernier angle.`
      : mode === 'pen' ? 'Clic dans le vide : pièce de toute forme, angle par angle.' : '';
    canvas.dataset.planPath = String(path?.length ?? 0);
    canvas.dataset.planScale = view.scale.toFixed(1);
    placeContext();
  }

  /** Validation, counts, buttons, then the context bar of the selection. */
  function refresh() {
    let issues: string[];
    try {
      issues = checkFloorPlan(plan);
    } catch (error) {
      issues = [error instanceof Error ? error.message : String(error)];
    }
    problems.replaceChildren(...[...(refusal ? [refusal] : []), ...issues].map(text => el('li', { textContent: text })));
    const count = issues.length ? undefined : floorPlanEntities(plan).length;
    summary.textContent = `${plan.rooms.length} pièce(s), ${plan.doors.length} ouverture(s)${count !== undefined ? ` · ${count}/${MAX_STRUCTURE} éléments` : ''}${issues.length ? ` · ⚠ ${issues.length}` : ''}`;
    canvas.dataset.planRooms = String(plan.rooms.length);
    canvas.dataset.planDoors = String(plan.doors.length);
    canvas.dataset.planValid = String(!issues.length);
    canvas.dataset.planSelection = selection ? selection.kind === 'wall' ? `wall:${selection.run.axis}:${fixed(selection.run.line)}` : `${selection.kind}:${selection.id}` : '';
    create.disabled = issues.length > 0;
    apply.disabled = issues.length > 0 || !actions.current();
    height.value = String(plan.height);
    wall.value = String(plan.wall);
    undoButton.disabled = !history.canUndo;
    redoButton.disabled = !history.canRedo;
    buildContext();
    draw();
  }

  /** A finished change: validated by the schema, one undo step. */
  function change(next: unknown) {
    const parsed = floorPlanSchema.safeParse(next);
    if (!parsed.success) {
      problems.replaceChildren(el('li', { textContent: 'Valeur hors limites : vérifiez les dimensions (1 à 100 m, hauteur 2 à 8 m).' }));
      return;
    }
    history.record(plan);
    plan = parsed.data;
    refusal = '';
    refresh();
  }
  function travel(direction: 'undo' | 'redo') {
    const next = direction === 'undo' ? history.undo(plan) : history.redo(plan);
    if (!next) return;
    plan = next;
    // The selection may no longer exist.
    if (selection?.kind === 'room' && !room()) selection = undefined;
    if (selection?.kind === 'door' && !door()) selection = undefined;
    if (selection?.kind === 'wall') selection = undefined;
    refresh();
  }

  function setMode(next: typeof mode) {
    mode = next;
    stroke = undefined;
    path = undefined;
    pathHover = undefined;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-mode]')) button.setAttribute('aria-pressed', String(button.dataset.planMode === next));
    // The pen bar keeps its place (invisible with the hand): the plan never moves under the pointer.
    q<HTMLElement>('[data-plan-penbar]').style.visibility = next === 'pen' ? 'visible' : 'hidden';
    canvas.dataset.planTool = next;
    draw();
  }
  function setKind(kind: OpeningKind) {
    openingKind = kind;
    openingWidth.value = String(OPENING_DEFAULTS[kind].width);
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-opening-kind]')) button.setAttribute('aria-pressed', String(button.dataset.openingKind === kind));
  }
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-mode]')) button.onclick = () => setMode(button.dataset.planMode as typeof mode);
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-opening-kind]')) button.onclick = () => setKind(button.dataset.openingKind as OpeningKind);

  const strokeOptions = () => ({
    step: step(), reach: Math.max(0.12, metres(8)), click: Math.max(0.1, metres(6)), opening: openingKind,
    width: Number.isFinite(openingWidth.valueAsNumber) ? openingWidth.valueAsNumber : OPENING_DEFAULTS[openingKind].width,
    model: room() ?? plan.rooms.at(-1),
  });

  /** A ground point on the grid. */
  const snapped = (point: [number, number]): [number, number] => [fixed(snapTo(point[0], step())), fixed(snapTo(point[1], step()))];
  /** The next corner of the path: on the grid, straight along X or Z from the last one. */
  const cornerAt = (point: [number, number]): [number, number] => {
    const last = path?.at(-1);
    return last ? nextCorner(last, snapped(point)) as [number, number] : snapped(point);
  };
  /** Closes the path into a room (with the corner it needs), or says why it cannot. */
  function closePath() {
    if (!path) return;
    const corners = path;
    path = undefined;
    pathHover = undefined;
    const result = corners.length >= 2 ? interpretPolygon(plan, corners, { model: room() ?? plan.rooms.at(-1) }) : undefined;
    if (result?.kind === 'room') {
      change(result.plan);
      selection = { kind: 'room', id: result.id };
    } else if (result?.kind === 'invalid') refusal = result.reason;
    refresh();
  }
  /** A click while drawing a path: a new corner, or the first one again to close it. */
  function addCorner(point: [number, number]) {
    if (!path) return;
    const first = path[0]!;
    if (path.length >= 3 && Math.hypot(point[0] - first[0], point[1] - first[1]) <= Math.max(metres(10), step() / 2)) {
      closePath();
      return;
    }
    const corner = cornerAt(point);
    const last = path.at(-1)!;
    if (Math.abs(corner[0] - last[0]) > 1e-6 || Math.abs(corner[1] - last[1]) > 1e-6) path.push(corner);
    draw();
  }

  /** Hand: the opening under the pointer, then the wall, then the room. */
  function pick(x: number, z: number): Selection {
    const near = plan.doors.find(item => Math.hypot(item.x - x, item.z - z) <= Math.max(metres(10), item.width / 2));
    if (near) return { kind: 'door', id: near.id };
    const run = wallAt(plan, x, z, Math.max(0.12, metres(8)));
    if (run) return { kind: 'wall', run };
    const under = roomAt(plan, x, z);
    return under ? { kind: 'room', id: under.id } : undefined;
  }

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('dblclick', () => { if (path) closePath(); });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const [px, pz] = pixelOf(event);
    view = zoomAt(view, size(), event.deltaY < 0 ? 1.2 : 1 / 1.2, px, pz);
    draw();
  }, { passive: false });

  canvas.addEventListener('pointerdown', event => {
    canvas.focus();
    // Navigation is not a mode: right or middle button, or Space held, slides the view.
    if (event.button === 1 || event.button === 2 || spaceDown) {
      panning = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button !== 0) return;
    const point = groundOf(event);
    if (mode === 'pen' && path) {
      addCorner(point);
      return;
    }
    if (mode === 'pen') {
      stroke = { from: point, to: point, result: interpretStroke(plan, point, point, strokeOptions()), pointer: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
      draw();
      return;
    }
    selection = pick(...point);
    const chosen = room();
    if (chosen) drag = { pointer: event.pointerId, base: plan, kind: 'room', id: chosen.id, dx: chosen.x - point[0], dz: chosen.z - point[1] };
    else if (selection?.kind === 'wall') drag = { pointer: event.pointerId, base: plan, kind: 'wall', run: selection.run };
    else if (selection?.kind === 'door') drag = { pointer: event.pointerId, base: plan, kind: 'door', id: selection.id };
    if (drag) canvas.setPointerCapture(event.pointerId);
    refresh();
  });

  canvas.addEventListener('pointermove', event => {
    if (panning && event.pointerId === panning.pointer) {
      const rect = canvas.getBoundingClientRect();
      view = panBy(view, (event.clientX - panning.x) * canvas.width / rect.width, (event.clientY - panning.y) * canvas.height / rect.height);
      panning.x = event.clientX;
      panning.y = event.clientY;
      draw();
      return;
    }
    const point = groundOf(event);
    if (mode === 'pen' && path) {
      pathHover = cornerAt(point);
      draw();
      return;
    }
    if (mode === 'pen') {
      if (stroke?.pointer === event.pointerId) {
        stroke = { ...stroke, to: point, result: interpretStroke(plan, stroke.from, point, strokeOptions()) };
      } else {
        // Before a click: the opening the pen would make here (only on a wall).
        const hover = interpretStroke(plan, point, point, strokeOptions());
        stroke = hover.kind === 'opening' || (hover.kind === 'invalid' && hover.segment) ? { from: point, to: point, result: hover } : undefined;
      }
      draw();
      return;
    }
    if (!drag || event.pointerId !== drag.pointer) return;
    try {
      if (drag.kind === 'room') plan = moveRoom(drag.base, drag.id, fixed(snapTo(point[0] + drag.dx, step())), fixed(snapTo(point[1] + drag.dz, step())));
      else if (drag.kind === 'wall') {
        const line = fixed(snapTo(drag.run.axis === 'x' ? point[1] : point[0], step()));
        plan = moveWall(drag.base, drag.run, line);
        selection = { kind: 'wall', run: { ...drag.run, line } };
      } else {
        const opening = drag.base.doors.find(item => item.id === (drag as { id: string }).id);
        const place = opening && doorPlacement(drag.base, opening);
        if (place) plan = slideOpening(drag.base, drag.id, snapTo(place.axis === 'x' ? point[0] : point[1], step() / 2));
      }
    } catch {
      // Out of range (a room under 1 m): the drag stays at its last valid place.
    }
    draw();
  });

  canvas.addEventListener('pointerup', event => {
    if (panning && event.pointerId === panning.pointer) {
      panning = undefined;
      return;
    }
    if (mode === 'pen' && stroke?.pointer === event.pointerId) {
      const { result, from, to } = stroke;
      stroke = undefined;
      if (result.kind === 'room' || result.kind === 'partition' || result.kind === 'grow' || result.kind === 'notch') {
        change(result.plan);
        selection = { kind: 'room', id: result.kind === 'room' ? result.id : result.room };
      } else if (result.kind === 'none' && Math.hypot(to[0] - from[0], to[1] - from[1]) < strokeOptions().click && !roomAt(plan, from[0], from[1])) {
        // A click in the void: the first corner of a room of any shape.
        path = [snapped(from)];
        pathHover = undefined;
        selection = undefined;
      } else if (result.kind === 'opening') {
        change(result.plan);
        selection = { kind: 'door', id: result.id };
      } else if (result.kind === 'invalid') refusal = result.reason;
      refresh();
      return;
    }
    if (drag && event.pointerId === drag.pointer) {
      const base = drag.base;
      drag = undefined;
      if (plan !== base) {
        const moved = plan;
        plan = base;
        change(moved);
      }
    }
  });

  canvas.addEventListener('keydown', event => {
    if (event.key === ' ') { spaceDown = true; event.preventDefault(); }
  });
  canvas.addEventListener('keyup', event => { if (event.key === ' ') spaceDown = false; });
  dialog.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (target !== canvas && target.closest('input, select, textarea')) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'z') travel(event.shiftKey ? 'redo' : 'undo');
    else if ((event.ctrlKey || event.metaKey) && key === 'y') travel('redo');
    else if (key === 'p') setMode('pen');
    else if (key === 'v') setMode('hand');
    else if (key === 'f') fit();
    else if (key >= '1' && key <= '5' && mode === 'pen') setKind(KINDS[Number(key) - 1]!);
    else if (path && key === 'enter') closePath();
    else if (path && (key === 'escape' || key === 'backspace')) {
      // Back one corner; without any left, the path is dropped.
      path.pop();
      if (!path.length) path = undefined;
      draw();
    } else if (key === 'delete' || key === 'backspace') remove();
    else if (key === 'escape' && (stroke || selection)) {
      // Échap cancels the stroke, then the selection; a second one closes the dialog.
      stroke = undefined;
      selection = undefined;
      refresh();
    } else return;
    event.preventDefault();
  });

  /** Removes the selection: a room, an opening, or a wall (its two rooms merge). */
  function remove() {
    if (selection?.kind === 'room' && plan.rooms.length > 1) {
      const id = selection.id;
      selection = undefined;
      change({ ...plan, rooms: plan.rooms.filter(item => item.id !== id) });
    } else if (selection?.kind === 'door') {
      const id = selection.id;
      selection = undefined;
      change({ ...plan, doors: plan.doors.filter(item => item.id !== id) });
    } else if (selection?.kind === 'wall') {
      const run = selection.run;
      const between = planSegments(plan).filter(item => item.axis === run.axis && Math.abs(item.line - run.line) < 1e-6 &&
        item.from >= run.from - 1e-6 && item.to <= run.to + 1e-6 && item.before && item.after);
      const pairs = [...new Set(between.map(item => `${item.before!.id}|${item.after!.id}`))];
      try {
        if (pairs.length !== 1) throw new Error('Ce mur sépare plusieurs pièces ou donne sur l’extérieur : il reste. Pour changer la forme d’une pièce, utilisez le Stylo (agrandir, entailler).');
        const [a, b] = pairs[0]!.split('|') as [string, string];
        const next = mergeRooms(plan, a, b);
        selection = { kind: 'room', id: a };
        change(next);
      } catch (error) {
        problems.replaceChildren(el('li', { textContent: error instanceof Error ? error.message : String(error) }));
      }
    }
  }

  const updateRoom = (patch: (item: PlanRoom) => PlanRoom) => {
    const chosen = room();
    if (chosen) change({ ...plan, rooms: plan.rooms.map(item => item === chosen ? patch(item) : item) });
  };

  /** The small bar of the selection: what can be set on it, nothing else. */
  function buildContext() {
    const chosenRoom = room();
    const opening = door();
    context.replaceChildren();
    context.hidden = !selection;
    const trash = el('button', { type: 'button', className: 'icon-button', title: 'Supprimer (Suppr)', ariaLabel: 'Supprimer' }, '🗑');
    trash.onclick = () => remove();
    if (chosenRoom) {
      const name = el('input', { value: chosenRoom.label, maxLength: 40, ariaLabel: 'Nom de la pièce' });
      name.dataset.planRoomLabel = '';
      name.onchange = () => { if (name.value.trim()) updateRoom(item => ({ ...item, label: name.value.trim() })); };
      const theme = el('select', { ariaLabel: 'Thème de la pièce' });
      theme.dataset.planTheme = '';
      theme.innerHTML = `<option value="">Personnalisé</option>${themeOptions}`;
      theme.value = chosenRoom.theme ?? '';
      theme.onchange = () => {
        if (theme.value) change(applyRoomTheme(plan, chosenRoom.id, theme.value as RoomTheme));
        else updateRoom(item => { const custom = { ...item }; delete custom.theme; return custom; });
      };
      const more = el('details', { className: 'floor-plan-more' }, el('summary', {}, 'Plus…'));
      for (const [side, label] of [['floor', 'Sol'], ['ceiling', 'Plafond'], ['walls', 'Murs']] as [Side, string][]) {
        const material = el('select', { ariaLabel: `${label} : matériau` });
        material.innerHTML = materialOptions;
        material.value = chosenRoom[side].material;
        const tint = el('input', { type: 'color', value: chosenRoom[side].tint ?? '#ffffff', ariaLabel: `${label} : teinte` });
        // A finish changed by hand: the room is no longer exactly its theme.
        const set = () => updateRoom(item => {
          const custom = { ...item, [side]: { material: material.value, ...(tint.value.toLowerCase() === '#ffffff' ? {} : { tint: tint.value }) } };
          delete custom.theme;
          return custom;
        });
        material.onchange = set;
        tint.onchange = set;
        more.append(el('label', {}, label, material, tint));
      }
      context.append(name, theme, more, trash);
    } else if (opening) {
      const kind = el('select', { ariaLabel: 'Type d’ouverture' });
      kind.dataset.planDoorKind = '';
      kind.innerHTML = kindOptions;
      kind.value = opening.kind;
      kind.onchange = () => {
        const next = kind.value as OpeningKind;
        const usual = OPENING_DEFAULTS[next];
        change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, kind: next, height: next === 'arch' ? plan.height : Math.min(usual.height, fixed(plan.height - 0.2)) } : item) });
      };
      const number = (field: 'width' | 'height', label: string, min: number) => {
        const input = el('input', { type: 'number', min: String(min), max: field === 'width' ? '8' : '7.5', step: '0.05', value: String(opening[field]), ariaLabel: label });
        input.dataset.planDoorField = field;
        input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, [field]: input.valueAsNumber } : item) }); };
        return el('label', {}, label, input);
      };
      context.append(kind, number('width', 'Largeur', 0.4), number('height', 'Hauteur', 0.4), trash);
    } else if (selection?.kind === 'wall') {
      const run = selection.run;
      const line = el('input', { type: 'number', step: '0.05', value: String(fixed(run.line)), ariaLabel: 'Position du mur (m)' });
      line.dataset.planWallLine = '';
      line.onchange = () => {
        if (!Number.isFinite(line.valueAsNumber)) return;
        try {
          const next = moveWall(plan, run, line.valueAsNumber);
          selection = { kind: 'wall', run: { ...run, line: line.valueAsNumber } };
          change(next);
        } catch (error) {
          problems.replaceChildren(el('li', { textContent: error instanceof Error ? error.message : String(error) }));
        }
      };
      trash.title = 'Supprimer le mur : ses deux pièces n’en font plus qu’une (Suppr)';
      context.append(el('span', {}, `Mur de ${fixed(run.to - run.from)} m`), el('label', {}, 'Position', line), trash);
    }
  }

  /** The context bar sits under the selection, inside the plan. */
  function placeContext() {
    if (context.hidden || !selection) return;
    const sz = size();
    let box: [number, number, number, number] | undefined;
    const chosenRoom = room();
    const opening = door();
    if (chosenRoom) {
      const around = bounds(roomRects(chosenRoom));
      const [x0, z0] = toScreen(view, sz, around.minX, around.minZ);
      const [x1, z1] = toScreen(view, sz, around.maxX, around.maxZ);
      box = [x0, z0, x1, z1];
    } else if (opening) {
      const [x, z] = toScreen(view, sz, opening.x, opening.z);
      box = [x, z, x, z];
    } else if (selection.kind === 'wall') {
      const { run } = selection;
      const [x0, z0] = run.axis === 'x' ? toScreen(view, sz, run.from, run.line) : toScreen(view, sz, run.line, run.from);
      const [x1, z1] = run.axis === 'x' ? toScreen(view, sz, run.to, run.line) : toScreen(view, sz, run.line, run.to);
      box = [x0, z0, x1, z1];
    }
    if (!box) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = rect.width / canvas.width;
    const left = Math.max(4, Math.min(rect.width - context.offsetWidth - 4, ((box[0] + box[2]) / 2) * ratio - context.offsetWidth / 2));
    const below = box[3] * ratio + 10;
    const top = below + context.offsetHeight > rect.height - 4 ? Math.max(4, box[1] * ratio - context.offsetHeight - 10) : below;
    context.style.left = `${left}px`;
    context.style.top = `${top}px`;
  }

  height.onchange = () => { if (Number.isFinite(height.valueAsNumber)) change({ ...plan, height: height.valueAsNumber }); };
  wall.onchange = () => { if (Number.isFinite(wall.valueAsNumber)) change({ ...plan, wall: wall.valueAsNumber }); };
  grid.onchange = () => draw();
  undoButton.onclick = () => travel('undo');
  redoButton.onclick = () => travel('redo');
  q<HTMLButtonElement>('[data-plan-fit]').onclick = () => fit();
  q<HTMLSelectElement>('[data-plan-preset]').onchange = event => {
    const select = event.target as HTMLSelectElement;
    if (!select.value) return;
    history.record(plan);
    plan = select.value === 'office' ? officeFloorPlan() : singleRoomPlan();
    title.value = select.value === 'office' ? 'Étage de bureau' : 'Pièce';
    selection = undefined;
    select.value = '';
    fit();
    refresh();
  };

  create.onclick = async () => {
    const name = title.value.trim() || 'Plan d’étage';
    try {
      const built = actions.build(plan, slug(name), name);
      dialog.close();
      await actions.create(built);
    } catch (error) {
      problems.replaceChildren(el('li', { textContent: error instanceof Error ? error.message : String(error) }));
    }
  };
  apply.onclick = () => {
    if (actions.apply(plan)) dialog.close();
  };
  q<HTMLButtonElement>('[data-plan-close]').onclick = () => dialog.close();

  return {
    /** Opens the dialog on the plan of the room being edited, or on a single room. */
    open() {
      const existing = actions.current()?.floorPlan;
      plan = existing ? structuredClone(existing) : singleRoomPlan();
      title.value = actions.current()?.title ?? 'Plan d’étage';
      selection = undefined;
      stroke = undefined;
      history.clear();
      setMode(existing ? 'hand' : 'pen');
      setKind('passage');
      dialog.showModal();
      resize();
      fit();
      refresh();
      canvas.focus();
    },
  };
}
