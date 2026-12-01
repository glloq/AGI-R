import { applyRoomTheme, checkFloorPlan, doorPlacement, floorPlanEntities, MAX_STRUCTURE, moveRoom, moveWall, officeFloorPlan, OPENING_DEFAULTS, ROOM_THEMES, roomAt, singleRoomPlan, slideOpening, wallAt, type OpeningKind, type RoomTheme, type WallRun } from '../content/floor-plan';
import { floorPlanSchema, type FloorPlan, type Room } from '../content/room';
import { surfaceMaterials } from '../content/surface-materials';

type PlanRoom = FloorPlan['rooms'][number];
type PlanDoor = FloorPlan['doors'][number];
type Side = 'floor' | 'ceiling' | 'walls';

const kindOptions = Object.entries(OPENING_DEFAULTS).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const themeOptions = Object.entries(ROOM_THEMES).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const materialOptions = Object.entries(surfaceMaterials).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const sideFields = (side: Side, label: string) => `
      <div class="floor-plan-finish" data-plan-side="${side}">
        <label>${label} <select data-plan-material="${side}">${materialOptions}</select></label>
        <label>Teinte <input type="color" data-plan-tint="${side}"></label>
      </div>`;

export const floorPlanMarkup = `
  <dialog class="studio-modal floor-plan" data-floor-plan aria-label="Plan d’étage">
    <h2>Plan d’étage</h2>
    <div class="floor-plan-layout">
      <div>
        <div class="floor-plan-tools" role="toolbar" aria-label="Outil du plan">
          <button type="button" data-plan-tool="room" aria-pressed="true" title="Glisser sur le plan pour tracer une pièce">Pièce</button>
          <button type="button" data-plan-tool="door" aria-pressed="false" title="Cliquer sur un mur entre deux pièces : l’ouverture du type et de la largeur choisis">Ouverture</button>
          <label>Type <select data-plan-opening-kind>${kindOptions}</select></label>
          <label>Largeur d’ouverture (m) <input data-plan-opening-width type="number" min="0.4" max="8" step="0.05" value="0.9"></label>
          <button type="button" data-plan-tool="select" aria-pressed="false" title="Cliquer une pièce, un mur ou une ouverture ; glisser pour déplacer (un mur emporte ses ouvertures, une ouverture glisse le long de son mur)">Choisir</button>
          <label>Grille <select data-plan-grid><option value="0.5">50 cm</option><option value="0.25">25 cm</option><option value="1">1 m</option><option value="0.1">10 cm</option></select></label>
          <label>Modèle <select data-plan-preset><option value="">Choisir…</option><option value="single">Pièce simple 6 × 5 m</option><option value="office">Étage de bureau (couloir et 7 pièces)</option></select></label>
        </div>
        <canvas data-plan-canvas width="720" height="460" tabindex="0" aria-label="Plan d’étage : glisser pour tracer une pièce, cliquer un mur pour placer une porte"></canvas>
        <p class="hint">Pièce : glisser pour tracer. Ouverture : cliquer un mur entre deux pièces. Choisir : glisser une pièce, un mur (les pièces voisines suivent) ou une ouverture (le long de son mur). <kbd>Suppr</kbd> retire la sélection.</p>
      </div>
      <div class="floor-plan-side">
        <label>Nom de la salle <input data-plan-title maxlength="60" value="Plan d’étage"></label>
        <div class="studio-dimensions">
          <label>Hauteur (m) <input data-plan-height type="number" min="2" max="8" step="0.1"></label>
          <label>Murs (m) <input data-plan-wall type="number" min="0.05" max="0.5" step="0.01"></label>
        </div>
        <fieldset data-plan-room hidden>
          <legend>Pièce</legend>
          <label>Nom <input data-plan-room-label maxlength="40"></label>
          <label>Thème <select data-plan-theme><option value="">Personnalisé</option>${themeOptions}</select></label>
          <div class="studio-dimensions">
            <label>X (m) <input data-plan-room-field="x" type="number" step="0.1"></label>
            <label>Z (m) <input data-plan-room-field="z" type="number" step="0.1"></label>
            <label>Largeur <input data-plan-room-field="width" type="number" min="1" max="100" step="0.1"></label>
            <label>Profondeur <input data-plan-room-field="depth" type="number" min="1" max="100" step="0.1"></label>
          </div>
          ${sideFields('floor', 'Sol')}${sideFields('ceiling', 'Plafond')}${sideFields('walls', 'Murs (côté pièce)')}
          <button type="button" data-plan-remove>Supprimer la pièce</button>
        </fieldset>
        <fieldset data-plan-door hidden>
          <legend>Ouverture</legend>
          <label>Type <select data-plan-door-kind>${kindOptions}</select></label>
          <div class="studio-dimensions">
            <label>Largeur <input data-plan-door-field="width" type="number" min="0.4" max="8" step="0.05"></label>
            <label>Hauteur <input data-plan-door-field="height" type="number" min="0.4" max="7.5" step="0.05"></label>
          </div>
          <p class="hint" data-plan-door-hint></p>
          <button type="button" data-plan-remove-door>Supprimer l’ouverture</button>
        </fieldset>
        <fieldset data-plan-wall-fields hidden>
          <legend>Mur</legend>
          <label>Position (m) <input data-plan-wall-line type="number" step="0.05"></label>
          <p class="hint" data-plan-wall-info></p>
        </fieldset>
        <output data-plan-summary></output>
        <ul class="floor-plan-problems" data-plan-problems role="status"></ul>
      </div>
    </div>
    <div class="actions">
      <button type="button" data-plan-create>Créer la salle</button>
      <button type="button" data-plan-apply title="Reconstruit murs, sols et plafonds de la salle en cours ; le contenu reste">Appliquer à la salle en cours</button>
      <button type="button" data-plan-close>Fermer</button>
    </div>
  </dialog>`;

const ROOM_COLOURS = ['#3f6274', '#5b6f4f', '#6e5a7a', '#7a6248', '#4f6f74', '#6d6d4b', '#55607d', '#7a4f5c'];
const slug = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(?![a-z])/, 'salle-').slice(0, 60) || 'plan';
const snapTo = (value: number, step: number) => Math.round(value / step) * step;
const fixed = (value: number) => Number(value.toFixed(3));

/**
 * « Plan d’étage… » : draws the rooms of a level on a 2D grid, places doors between them, sets
 * the floor, ceiling and wall finish of each room, then builds a new room document or rebuilds
 * the structure of the room being edited. The 3D editor never moves that structure (ADR 0019).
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
  const grid = q<HTMLSelectElement>('[data-plan-grid]');
  const height = q<HTMLInputElement>('[data-plan-height]');
  const wall = q<HTMLInputElement>('[data-plan-wall]');
  const roomFields = q<HTMLFieldSetElement>('[data-plan-room]');
  const doorFields = q<HTMLFieldSetElement>('[data-plan-door]');
  const problems = q<HTMLUListElement>('[data-plan-problems]');
  const summary = q<HTMLOutputElement>('[data-plan-summary]');
  const create = q<HTMLButtonElement>('[data-plan-create]');
  const apply = q<HTMLButtonElement>('[data-plan-apply]');
  const title = q<HTMLInputElement>('[data-plan-title]');
  let plan: FloorPlan = singleRoomPlan();
  let tool: 'room' | 'door' | 'select' = 'room';
  let selection: { kind: 'room' | 'door'; id: string } | { kind: 'wall'; run: WallRun } | undefined;
  let draft: { x0: number; z0: number; x1: number; z1: number } | undefined;
  let moving: { id: string; dx: number; dz: number; x: number; z: number } | undefined;
  /** A wall being dragged across (the rooms on both sides follow) or an opening along its wall. */
  let dragging: { kind: 'wall'; run: WallRun; base: typeof plan; line: number } | { kind: 'door'; id: string; base: typeof plan } | undefined;
  const wallFields = q<HTMLFieldSetElement>('[data-plan-wall-fields]');
  const openingKind = q<HTMLSelectElement>('[data-plan-opening-kind]');
  const openingWidth = q<HTMLInputElement>('[data-plan-opening-width]');
  // The kind chosen for the next opening sets its usual width.
  openingKind.onchange = () => { openingWidth.value = String(OPENING_DEFAULTS[openingKind.value as OpeningKind].width); };
  let view = { scale: 30, x: 0, z: 0 };

  const step = () => Number(grid.value);
  const room = () => (selection?.kind === 'room' ? plan.rooms.find(item => item.id === (selection as { id: string }).id) : undefined);
  const door = () => (selection?.kind === 'door' ? plan.doors.find(item => item.id === (selection as { id: string }).id) : undefined);

  /** Fits the plan (and 2 m around it) in the canvas. */
  function fit() {
    const xs = plan.rooms.flatMap(item => [item.x, item.x + item.width]);
    const zs = plan.rooms.flatMap(item => [item.z, item.z + item.depth]);
    const [minX, maxX, minZ, maxZ] = [Math.min(...xs) - 2, Math.max(...xs) + 2, Math.min(...zs) - 2, Math.max(...zs) + 2];
    const scale = Math.min(canvas.width / Math.max(8, maxX - minX), canvas.height / Math.max(6, maxZ - minZ));
    view = { scale, x: (minX + maxX) / 2, z: (minZ + maxZ) / 2 };
  }
  const toScreen = (x: number, z: number) => [canvas.width / 2 + (x - view.x) * view.scale, canvas.height / 2 + (z - view.z) * view.scale] as const;
  const toPlan = (event: PointerEvent | MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    const px = (event.clientX - rect.left) * canvas.width / rect.width;
    const pz = (event.clientY - rect.top) * canvas.height / rect.height;
    return [view.x + (px - canvas.width / 2) / view.scale, view.z + (pz - canvas.height / 2) / view.scale] as const;
  };

  function draw() {
    ctx.fillStyle = '#10181d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Grid: the snapping step when it is wide enough on screen, else every metre.
    const gridStep = step() * view.scale >= 8 ? step() : 1;
    ctx.strokeStyle = '#1c2a32';
    ctx.lineWidth = 1;
    const [left, top] = [view.x - canvas.width / 2 / view.scale, view.z - canvas.height / 2 / view.scale];
    for (let x = Math.floor(left / gridStep) * gridStep; x < left + canvas.width / view.scale; x += gridStep) {
      const [sx] = toScreen(x, 0);
      ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, canvas.height); ctx.stroke();
    }
    for (let z = Math.floor(top / gridStep) * gridStep; z < top + canvas.height / view.scale; z += gridStep) {
      const [, sz] = toScreen(0, z);
      ctx.beginPath(); ctx.moveTo(0, sz); ctx.lineTo(canvas.width, sz); ctx.stroke();
    }
    plan.rooms.forEach((item, index) => {
      const [x, z] = toScreen(item.x, item.z);
      ctx.fillStyle = ROOM_COLOURS[index % ROOM_COLOURS.length]!;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, z, item.width * view.scale, item.depth * view.scale);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#e8eef2';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const [cx, cz] = toScreen(item.x + item.width / 2, item.z + item.depth / 2);
      ctx.fillText(item.label, cx, cz - 2);
      ctx.fillStyle = '#b5c3cb';
      ctx.fillText(`${fixed(item.width)} × ${fixed(item.depth)} m`, cx, cz + 13);
    });
    // Walls and lintels as built (top view), then door openings.
    let built: ReturnType<typeof floorPlanEntities> = [];
    try {
      built = floorPlanEntities(plan);
    } catch {
      built = [];
    }
    ctx.fillStyle = '#d9d2c4';
    for (const entity of built.filter(item => item.structure === 'wall')) {
      const [x, z] = toScreen(entity.position[0] - entity.size[0] / 2, entity.position[2] - entity.size[2] / 2);
      ctx.fillRect(x, z, Math.max(2, entity.size[0] * view.scale), Math.max(2, entity.size[2] * view.scale));
    }
    // The chosen wall, outlined from end to end.
    if (selection?.kind === 'wall') {
      const { run } = selection;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      if (run.axis === 'x') { ctx.moveTo(...toScreen(run.from, run.line)); ctx.lineTo(...toScreen(run.to, run.line)); }
      else { ctx.moveTo(...toScreen(run.line, run.from)); ctx.lineTo(...toScreen(run.line, run.to)); }
      ctx.stroke();
    }
    // Openings by kind: passage orange, door and sliding door brown, arch dashed, low passage thin.
    const colours: Record<OpeningKind, string> = { passage: '#f2a541', door: '#b0673a', sliding: '#c98b4a', arch: '#7fd0e6', crawl: '#e6d27f' };
    for (const item of plan.doors) {
      const at = doorPlacement(plan, item);
      const [cx, cz] = toScreen(item.x, item.z);
      ctx.strokeStyle = selection?.kind === 'door' && selection.id === item.id ? '#ffffff' : colours[item.kind];
      ctx.lineWidth = item.kind === 'crawl' ? 2 : item.kind === 'door' || item.kind === 'sliding' ? 6 : 4;
      ctx.setLineDash(item.kind === 'arch' ? [5, 3] : []);
      ctx.beginPath();
      if (at?.axis === 'x') { ctx.moveTo(...toScreen(at.from, at.line)); ctx.lineTo(...toScreen(at.to, at.line)); }
      else if (at) { ctx.moveTo(...toScreen(at.line, at.from)); ctx.lineTo(...toScreen(at.line, at.to)); }
      else { ctx.arc(cx, cz, 5, 0, Math.PI * 2); }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const chosen = room();
    if (chosen) {
      const [x, z] = toScreen(chosen.x, chosen.z);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, z, chosen.width * view.scale, chosen.depth * view.scale);
    }
    if (draft) {
      const [x0, x1] = [Math.min(draft.x0, draft.x1), Math.max(draft.x0, draft.x1)];
      const [z0, z1] = [Math.min(draft.z0, draft.z1), Math.max(draft.z0, draft.z1)];
      const free = plan.rooms.every(item => Math.min(x1, item.x + item.width) - Math.max(x0, item.x) <= 1e-6 || Math.min(z1, item.z + item.depth) - Math.max(z0, item.z) <= 1e-6);
      const [sx, sz] = toScreen(x0, z0);
      ctx.strokeStyle = free && x1 - x0 >= 1 && z1 - z0 >= 1 ? '#6fd08c' : '#e0605a';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(sx, sz, (x1 - x0) * view.scale, (z1 - z0) * view.scale);
      ctx.setLineDash([]);
      ctx.fillStyle = '#e8eef2';
      ctx.fillText(`${fixed(x1 - x0)} × ${fixed(z1 - z0)} m`, sx + (x1 - x0) * view.scale / 2, sz - 6);
    }
  }

  /** Validation, counts and the fields of the selection, after every change. */
  function refresh() {
    let issues: string[];
    try {
      issues = checkFloorPlan(plan);
    } catch (error) {
      issues = [error instanceof Error ? error.message : String(error)];
    }
    problems.replaceChildren(...issues.map(text => Object.assign(document.createElement('li'), { textContent: text })));
    const count = issues.length ? undefined : floorPlanEntities(plan).length;
    summary.textContent = `${plan.rooms.length} pièce(s), ${plan.doors.length} porte(s)${count !== undefined ? ` · ${count} éléments de structure sur ${MAX_STRUCTURE}` : ''}`;
    canvas.dataset.planRooms = String(plan.rooms.length);
    canvas.dataset.planDoors = String(plan.doors.length);
    canvas.dataset.planValid = String(!issues.length);
    create.disabled = issues.length > 0;
    apply.disabled = issues.length > 0 || !actions.current();
    height.value = String(plan.height);
    wall.value = String(plan.wall);
    const chosen = room();
    roomFields.hidden = !chosen;
    if (chosen) {
      q<HTMLInputElement>('[data-plan-room-label]').value = chosen.label;
      q<HTMLSelectElement>('[data-plan-theme]').value = chosen.theme ?? '';
      for (const input of roomFields.querySelectorAll<HTMLInputElement>('[data-plan-room-field]')) input.value = String(chosen[input.dataset.planRoomField as 'x']);
      for (const side of ['floor', 'ceiling', 'walls'] as const) {
        q<HTMLSelectElement>(`[data-plan-material="${side}"]`).value = chosen[side].material;
        q<HTMLInputElement>(`[data-plan-tint="${side}"]`).value = chosen[side].tint ?? '#ffffff';
      }
    }
    const opening = door();
    doorFields.hidden = !opening;
    if (opening) {
      for (const input of doorFields.querySelectorAll<HTMLInputElement>('[data-plan-door-field]')) input.value = String(opening[input.dataset.planDoorField as 'width']);
      q<HTMLSelectElement>('[data-plan-door-kind]').value = opening.kind;
      q<HTMLElement>('[data-plan-door-hint]').textContent = opening.kind === 'door' || opening.kind === 'sliding'
        ? 'Battant fermé au départ : reliez-le à un interrupteur ou un terminal dans l’éditeur (Signaux).'
        : opening.kind === 'arch' ? 'Jusqu’au plafond, sans linteau.' : opening.kind === 'crawl' ? 'Le robot (38 cm) passe dessous.' : 'Ouverture avec linteau.';
    }
    wallFields.hidden = selection?.kind !== 'wall';
    if (selection?.kind === 'wall') {
      const { run } = selection;
      q<HTMLInputElement>('[data-plan-wall-line]').value = String(fixed(run.line));
      q<HTMLElement>('[data-plan-wall-info]').textContent = `Mur ${run.axis === 'x' ? 'est-ouest' : 'nord-sud'} de ${fixed(run.to - run.from)} m : les pièces de chaque côté et ses ouvertures suivent.`;
    }
    canvas.dataset.planSelection = selection ? selection.kind === 'wall' ? `wall:${selection.run.axis}:${fixed(selection.run.line)}` : `${selection.kind}:${selection.id}` : '';
    draw();
  }

  /** Replaces the plan after validating its schema (ranges, ids); problems of layout are listed. */
  function change(next: unknown) {
    const parsed = floorPlanSchema.safeParse(next);
    if (!parsed.success) {
      problems.replaceChildren(Object.assign(document.createElement('li'), { textContent: 'Valeur hors limites : vérifiez les dimensions (1 à 100 m, hauteur 2 à 8 m).' }));
      return;
    }
    plan = parsed.data;
    refresh();
  }

  const nextId = (prefix: string, used: readonly { id: string }[]) => {
    let n = used.length + 1;
    while (used.some(item => item.id === `${prefix}-${n}`)) n++;
    return `${prefix}-${n}`;
  };

  function setTool(next: typeof tool) {
    tool = next;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-tool]')) button.setAttribute('aria-pressed', String(button.dataset.planTool === next));
    canvas.dataset.planTool = next;
  }
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-tool]')) button.onclick = () => setTool(button.dataset.planTool as typeof tool);

  /** The opening nearest to a point (within 40 cm), then the wall under it, then the room. */
  function pick(x: number, z: number) {
    const near = plan.doors.find(item => Math.hypot(item.x - x, item.z - z) <= Math.max(0.4, item.width / 2));
    if (near) return { kind: 'door' as const, id: near.id };
    const run = wallAt(plan, x, z, Math.max(0.15, 8 / view.scale));
    if (run) return { kind: 'wall' as const, run };
    const under = roomAt(plan, x, z);
    return under ? { kind: 'room' as const, id: under.id } : undefined;
  }

  /** The wall edge nearest to a point (within 30 cm): where a door click lands. */
  function edgeAt(x: number, z: number) {
    let best: { x: number; z: number; distance: number } | undefined;
    for (const item of plan.rooms) {
      const candidates = [
        { x: Math.min(Math.max(x, item.x), item.x + item.width), z: item.z },
        { x: Math.min(Math.max(x, item.x), item.x + item.width), z: item.z + item.depth },
        { x: item.x, z: Math.min(Math.max(z, item.z), item.z + item.depth) },
        { x: item.x + item.width, z: Math.min(Math.max(z, item.z), item.z + item.depth) },
      ];
      for (const point of candidates) {
        const distance = Math.hypot(point.x - x, point.z - z);
        if (distance <= 0.3 && (!best || distance < best.distance)) best = { ...point, distance };
      }
    }
    return best;
  }

  canvas.addEventListener('pointerdown', event => {
    const [x, z] = toPlan(event);
    canvas.focus();
    if (tool === 'room') {
      draft = { x0: snapTo(x, step()), z0: snapTo(z, step()), x1: snapTo(x, step()), z1: snapTo(z, step()) };
      canvas.setPointerCapture(event.pointerId);
    } else if (tool === 'door') {
      const edge = edgeAt(x, z);
      if (!edge) return;
      // Along the wall the door snaps to the grid; across, it sits on the wall line.
      const horizontal = plan.rooms.some(item => Math.abs(item.z - edge.z) < 1e-6 || Math.abs(item.z + item.depth - edge.z) < 1e-6);
      const at = horizontal ? { x: fixed(snapTo(edge.x, step())), z: fixed(edge.z) } : { x: fixed(edge.x), z: fixed(snapTo(edge.z, step())) };
      const id = nextId('porte', plan.doors);
      selection = { kind: 'door', id };
      const kind = openingKind.value as OpeningKind;
      const usual = OPENING_DEFAULTS[kind];
      const width = Number.isFinite(openingWidth.valueAsNumber) ? openingWidth.valueAsNumber : usual.width;
      change({ ...plan, doors: [...plan.doors, { id, ...at, kind, width, height: kind === 'arch' ? fixed(plan.height) : Math.min(usual.height, fixed(plan.height - 0.2)) }] });
    } else {
      selection = pick(x, z);
      const chosen = room();
      if (chosen) {
        moving = { id: chosen.id, dx: chosen.x - x, dz: chosen.z - z, x: chosen.x, z: chosen.z };
        canvas.setPointerCapture(event.pointerId);
      } else if (selection?.kind === 'wall') {
        dragging = { kind: 'wall', run: selection.run, base: plan, line: selection.run.line };
        canvas.setPointerCapture(event.pointerId);
      } else if (selection?.kind === 'door') {
        dragging = { kind: 'door', id: selection.id, base: plan };
        canvas.setPointerCapture(event.pointerId);
      }
      refresh();
    }
  });
  canvas.addEventListener('pointermove', event => {
    const [x, z] = toPlan(event);
    if (draft) {
      draft.x1 = snapTo(x, step());
      draft.z1 = snapTo(z, step());
      draw();
    } else if (moving) {
      moving.x = fixed(snapTo(x + moving.dx, step()));
      moving.z = fixed(snapTo(z + moving.dz, step()));
      const { id, x: nx, z: nz } = moving;
      // The room takes the openings of its walls along.
      try {
        plan = moveRoom(plan, id, nx, nz);
      } catch {
        // Out of range: the room stays where it was.
      }
      draw();
    } else if (dragging?.kind === 'wall') {
      // A wall slides across its line: the rooms on both sides follow (never under 1 m).
      const line = fixed(snapTo(dragging.run.axis === 'x' ? z : x, step()));
      try {
        plan = moveWall(dragging.base, dragging.run, line);
        dragging.line = line;
        selection = { kind: 'wall', run: { ...dragging.run, line } };
      } catch {
        // Too narrow: the wall stays at its last valid place.
      }
      draw();
    } else if (dragging?.kind === 'door') {
      // An opening slides along its wall, never off it.
      const door = dragging.base.doors.find(item => item.id === (dragging as { id: string }).id);
      const at = door && doorPlacement(dragging.base, door);
      if (at) {
        plan = slideOpening(dragging.base, dragging.id, snapTo(at.axis === 'x' ? x : z, step() / 2));
        draw();
      }
    }
  });
  canvas.addEventListener('pointerup', () => {
    if (draft) {
      const [x0, x1] = [Math.min(draft.x0, draft.x1), Math.max(draft.x0, draft.x1)];
      const [z0, z1] = [Math.min(draft.z0, draft.z1), Math.max(draft.z0, draft.z1)];
      draft = undefined;
      if (x1 - x0 < 1 || z1 - z0 < 1) {
        refresh();
        return;
      }
      const model = room() ?? plan.rooms.at(-1)!;
      const id = nextId('piece', plan.rooms);
      selection = { kind: 'room', id };
      change({ ...plan, rooms: [...plan.rooms, { ...model, id, label: `Pièce ${plan.rooms.length + 1}`, x: fixed(x0), z: fixed(z0), width: fixed(x1 - x0), depth: fixed(z1 - z0) }] });
    } else if (moving || dragging) {
      moving = undefined;
      dragging = undefined;
      change(plan);
    }
  });
  canvas.addEventListener('keydown', event => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    event.preventDefault();
    remove();
  });

  function remove() {
    if (selection?.kind === 'room' && plan.rooms.length > 1) {
      const id = selection.id;
      selection = undefined;
      change({ ...plan, rooms: plan.rooms.filter(item => item.id !== id) });
    } else if (selection?.kind === 'door') {
      const id = selection.id;
      selection = undefined;
      change({ ...plan, doors: plan.doors.filter(item => item.id !== id) });
    }
  }
  q<HTMLButtonElement>('[data-plan-remove]').onclick = remove;
  q<HTMLButtonElement>('[data-plan-remove-door]').onclick = remove;

  const updateRoom = (patch: (item: PlanRoom) => PlanRoom) => {
    const chosen = room();
    if (chosen) change({ ...plan, rooms: plan.rooms.map(item => item === chosen ? patch(item) : item) });
  };
  q<HTMLInputElement>('[data-plan-room-label]').onchange = event => {
    const value = (event.target as HTMLInputElement).value.trim();
    if (value) updateRoom(item => ({ ...item, label: value }));
  };
  for (const input of roomFields.querySelectorAll<HTMLInputElement>('[data-plan-room-field]')) {
    input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) updateRoom(item => ({ ...item, [input.dataset.planRoomField!]: input.valueAsNumber })); };
  }
  for (const side of ['floor', 'ceiling', 'walls'] as const) {
    const material = q<HTMLSelectElement>(`[data-plan-material="${side}"]`);
    const tint = q<HTMLInputElement>(`[data-plan-tint="${side}"]`);
    // A finish changed by hand: the room is no longer exactly its theme.
    const set = () => updateRoom(item => {
      const custom = { ...item, [side]: { material: material.value, ...(tint.value.toLowerCase() === '#ffffff' ? {} : { tint: tint.value }) } };
      delete custom.theme;
      return custom;
    });
    material.onchange = set;
    tint.onchange = set;
  }
  for (const input of doorFields.querySelectorAll<HTMLInputElement>('[data-plan-door-field]')) {
    input.onchange = () => {
      const opening = door();
      if (opening && Number.isFinite(input.valueAsNumber)) change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, [input.dataset.planDoorField!]: input.valueAsNumber } as PlanDoor : item) });
    };
  }
  q<HTMLSelectElement>('[data-plan-theme]').onchange = event => {
    const value = (event.target as HTMLSelectElement).value as RoomTheme | '';
    const chosen = room();
    if (!chosen) return;
    if (value) change(applyRoomTheme(plan, chosen.id, value));
    else updateRoom(item => { const custom = { ...item }; delete custom.theme; return custom; });
  };
  q<HTMLSelectElement>('[data-plan-door-kind]').onchange = event => {
    const kind = (event.target as HTMLSelectElement).value as OpeningKind;
    const opening = door();
    if (!opening) return;
    // A new kind takes its usual height (an arch goes up to the ceiling).
    const usual = OPENING_DEFAULTS[kind];
    const heightOf = kind === 'arch' ? plan.height : Math.min(usual.height, fixed(plan.height - 0.2));
    change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, kind, height: heightOf } : item) });
  };
  q<HTMLInputElement>('[data-plan-wall-line]').onchange = event => {
    const input = event.target as HTMLInputElement;
    if (selection?.kind !== 'wall' || !Number.isFinite(input.valueAsNumber)) return;
    try {
      const run = selection.run;
      plan = moveWall(plan, run, input.valueAsNumber);
      selection = { kind: 'wall', run: { ...run, line: input.valueAsNumber } };
      change(plan);
    } catch (error) {
      problems.replaceChildren(Object.assign(document.createElement('li'), { textContent: error instanceof Error ? error.message : String(error) }));
    }
  };
  height.onchange = () => { if (Number.isFinite(height.valueAsNumber)) change({ ...plan, height: height.valueAsNumber }); };
  wall.onchange = () => { if (Number.isFinite(wall.valueAsNumber)) change({ ...plan, wall: wall.valueAsNumber }); };
  grid.onchange = () => draw();
  q<HTMLSelectElement>('[data-plan-preset]').onchange = event => {
    const select = event.target as HTMLSelectElement;
    if (!select.value) return;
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
      problems.replaceChildren(Object.assign(document.createElement('li'), { textContent: error instanceof Error ? error.message : String(error) }));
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
      setTool('room');
      dialog.showModal();
      fit();
      refresh();
    },
  };
}
