import { applyRoomTheme, checkFloorPlan, doorPlacement, floorPlanEntities, MAX_STRUCTURE, movePillar, moveRoom, moveWall, OPENING_DEFAULTS, planBounds, planSegments, ROOM_THEMES, roomAt, roomLights, roomRects, singleRoomPlan, slideOpening, THEME_LIGHTS, wallAt, type OpeningKind, type RoomTheme, type WallRun } from '../content/floor-plan';
import { interpretPolygon, interpretStroke, mergeRooms, nextId, type Stroke } from '../content/floor-plan-ops';
import { PLAN_PRESETS } from '../content/floor-plan-presets';
import { bounds, nextCorner } from '../content/plan-rects';
import { floorPlanSchema, type FloorPlan, type Room } from '../content/room';
import { surfaceMaterials } from '../content/surface-materials';
import { icon } from './icons';
import { History } from './plan/history';
import { drawPlan } from './plan/render';
import { fitView, panBy, toGround, toScreen, zoomAt, type PlanView } from './plan/view';

type PlanRoom = FloorPlan['rooms'][number];
type Side = 'floor' | 'ceiling' | 'walls';
type Selection = { kind: 'room' | 'door' | 'pillar'; id: string } | { kind: 'wall'; run: WallRun } | undefined;
/** Tools of the plan: the hand modifies, the others create one kind of thing each. */
type Tool = 'hand' | 'rect' | 'walls' | 'pillar' | 'door';
type Panel = 'styles' | 'light' | 'settings';

const KINDS = Object.keys(OPENING_DEFAULTS) as OpeningKind[];
const materialOptions = Object.entries(surfaceMaterials).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const themeOptions = Object.entries(ROOM_THEMES).map(([id, info]) => `<option value="${id}">${info.label}</option>`).join('');
const kindOptions = KINDS.map(id => `<option value="${id}">${OPENING_DEFAULTS[id].label}</option>`).join('');

/** What each tool does, shown on its button and in the hint line. */
const TOOLS: Record<Tool, { label: string; key: string; icon: Parameters<typeof icon>[0]; help: string }> = {
  hand: { label: 'Main', key: 'V', icon: 'hand', help: 'Choisir, glisser une pièce, un mur, une ouverture ou un pilier ; Suppr pour supprimer.' },
  rect: { label: 'Pièce rectangle', key: 'R', icon: 'roomRect', help: 'Glisser dans le vide : une pièce ; depuis un mur : collée à lui ; de l’intérieur vers l’extérieur : l’agrandir ; de l’extérieur vers l’intérieur : l’entailler.' },
  walls: { label: 'Murs', key: 'M', icon: 'walls', help: 'Clic dans le vide puis clic à chaque angle : une pièce de toute forme (le premier point, un double-clic ou Entrée la ferme). D’un mur à l’autre d’une pièce : une cloison.' },
  pillar: { label: 'Pilier', key: 'I', icon: 'pillar', help: 'Clic dans une pièce : un pilier du sol au plafond, à distance des murs.' },
  door: { label: 'Portes et ouvertures', key: 'O', icon: 'door', help: 'Clic sur un mur entre deux pièces : une ouverture du type choisi ; glisser le long du mur : aussi large que le geste.' },
};
const PANELS: Record<Panel, { label: string; icon: Parameters<typeof icon>[0] }> = {
  styles: { label: 'Styles', icon: 'palette' },
  light: { label: 'Lumière', icon: 'bulb' },
  settings: { label: 'Paramètres', icon: 'settings' },
};
/** Representative colours of the materials, for the swatches of the styles. */
const SWATCH: Record<string, string> = {
  carpet: '#8a96a6', 'ceiling-tiles': '#e6e6e0', plaster: '#ddd8cc', tiles: '#cfd4d6', wallpaper: '#cfd6d2', wood: '#a77b50', checker: '#c9c9c9',
  painted: '#c8d0c0', 'tread-plate': '#9aa3a8', panels: '#a0a8ac', concrete: '#8a9399', brick: '#a5573f',
};
const swatch = (finish: { material: string; tint?: string }) => finish.tint ?? SWATCH[finish.material] ?? '#9aa0a4';
const LIGHT_STYLES = { ceiling: 'plafonniers', bulb: 'ampoules', strip: 'réglettes' } as const;
const LEAF_KINDS: readonly OpeningKind[] = ['door', 'sliding'];

export const floorPlanMarkup = `
  <dialog class="studio-modal floor-plan" data-floor-plan aria-label="Plan d’étage">
    <header class="floor-plan-head">
      <h2>Plan d’étage</h2>
      <div class="floor-plan-presets" role="group" aria-label="Modèles de plan">
        ${PLAN_PRESETS.map(preset => `<button type="button" data-plan-preset="${preset.id}" title="${preset.summary} (remplace le plan, annulable)">${preset.label}</button>`).join('')}
      </div>
      <button type="button" class="icon-button" data-plan-undo aria-label="Annuler" title="Annuler (Ctrl+Z)">${icon('reset')}</button>
      <button type="button" class="icon-button" data-plan-redo aria-label="Rétablir" title="Rétablir (Ctrl+Y)">${icon('orbitRight')}</button>
      <button type="button" class="icon-button" data-plan-fit aria-label="Tout voir" title="Tout voir (F)">${icon('overview')}</button>
      <button type="button" class="icon-button" data-plan-close aria-label="Fermer le plan" title="Fermer">×</button>
    </header>
    <div class="floor-plan-tools">
      <div class="floor-plan-modes" role="toolbar" aria-label="Outils du plan">
        ${(Object.keys(TOOLS) as Tool[]).map(id => `<button type="button" data-plan-mode="${id}" aria-pressed="false" title="${TOOLS[id].label} (${TOOLS[id].key}) : ${TOOLS[id].help}">${icon(TOOLS[id].icon)}<span>${TOOLS[id].label}</span></button>`).join('')}
      </div>
      <div class="floor-plan-panels" role="group" aria-label="Volets du plan">
        ${(Object.keys(PANELS) as Panel[]).map(id => `<button type="button" data-plan-panel="${id}" aria-pressed="false">${icon(PANELS[id].icon)}<span>${PANELS[id].label}</span></button>`).join('')}
      </div>
    </div>
    <div class="floor-plan-penbar" data-plan-penbar>
      <span class="floor-plan-options" data-plan-doorbar role="group" aria-label="Ouverture">
        ${KINDS.map((id, index) => `<button type="button" data-opening-kind="${id}" aria-pressed="${id === 'passage'}" title="${OPENING_DEFAULTS[id].label} (${index + 1})">${OPENING_DEFAULTS[id].label}</button>`).join('')}
        <label class="floor-plan-inline">Largeur d’ouverture (m) <input data-plan-opening-width type="number" min="0.4" max="8" step="0.05" value="0.9"></label>
        <label class="floor-plan-inline" title="Les portes à battant ou coulissantes s’ouvrent quand le robot s’approche ; décochez pour une porte commandée par un signal (interrupteur, code…)"><input type="checkbox" data-plan-auto checked> S’ouvre à l’approche du robot</label>
      </span>
      <span class="floor-plan-options" data-plan-pillarbar>
        <label class="floor-plan-inline">Côté du pilier (m) <input data-plan-pillar-size type="number" min="0.1" max="2" step="0.05" value="0.3"></label>
      </span>
      <span class="floor-plan-hint" data-plan-hint></span>
    </div>
    <div class="floor-plan-body">
      <aside class="floor-plan-side" data-plan-side hidden>
        <section data-plan-side-panel="styles" aria-label="Styles">
          <h3>Styles</h3>
          <p class="hint" data-plan-style-target></p>
          <label class="floor-plan-check"><input type="checkbox" data-plan-style-lights checked> Avec les lumières du style, selon la taille de la pièce</label>
          <div class="floor-plan-styles">
            ${(Object.keys(ROOM_THEMES) as RoomTheme[]).map(id => `<button type="button" data-plan-style="${id}" title="Sol, murs et plafond « ${ROOM_THEMES[id].label} » ; ${LIGHT_STYLES[THEME_LIGHTS[id].style]}">
              <span class="floor-plan-swatches">${(['floor', 'walls', 'ceiling'] as const).map(side => `<i style="background:${swatch(ROOM_THEMES[id][side])}"></i>`).join('')}</span>
              <span>${ROOM_THEMES[id].label}</span><small>${LIGHT_STYLES[THEME_LIGHTS[id].style]}</small></button>`).join('')}
          </div>
        </section>
        <section data-plan-side-panel="light" aria-label="Lumière">
          <h3>Lumière</h3>
          <label class="floor-plan-range">Lumière ambiante <input type="range" data-plan-ambient min="0" max="2" step="0.05" value="0.9"><output data-plan-ambient-out>0.9</output></label>
          <p class="hint">Éclaire tout le niveau, partout et sans ombre. Baissez-la pour une ambiance sombre où les lampes comptent.</p>
          <label class="floor-plan-check"><input type="checkbox" data-plan-shadows> Ombres projetées</label>
          <p class="hint">Une lumière par pièce projette des ombres. Le profil graphique en accorde 1 à 3 à la fois, à la pièce du robot d’abord.</p>
          <p data-plan-light-count></p>
          <p class="floor-plan-row">
            <button type="button" data-plan-light-all>Éclairer toutes les pièces</button>
            <button type="button" data-plan-light-none>Retirer les lumières</button>
          </p>
          <p class="hint">Le profil allume au plus 1 à 5 lumières à la fois : celles de la pièce du robot, puis les plus proches. Les autres gardent leur luminaire allumé.</p>
        </section>
        <section data-plan-side-panel="settings" aria-label="Paramètres">
          <h3>Paramètres</h3>
          <label class="floor-plan-field">Hauteur sous plafond (m) <input data-plan-height type="number" min="2" max="8" step="0.1"></label>
          <label class="floor-plan-field">Épaisseur des murs (m) <input data-plan-wall type="number" min="0.05" max="0.5" step="0.01"></label>
          <label class="floor-plan-field">Grille <select data-plan-grid><option value="0.5">50 cm</option><option value="0.25">25 cm</option><option value="1">1 m</option><option value="0.1">10 cm</option></select></label>
          <p class="hint">Chaque changement se voit tout de suite sur le plan et s’annule avec Ctrl+Z.</p>
        </section>
      </aside>
      <div class="floor-plan-stage" data-plan-stage>
        <ul class="floor-plan-problems" data-plan-problems role="status"></ul>
        <canvas data-plan-canvas width="960" height="540" tabindex="0" aria-label="Plan d’étage : un outil pour créer, la main pour modifier ; molette pour zoomer, clic droit pour déplacer la vue"></canvas>
        <div class="floor-plan-context" data-plan-context hidden></div>
      </div>
    </div>
    <footer class="floor-plan-foot">
      <label class="floor-plan-inline">Nom <input data-plan-title maxlength="60" value="Plan d’étage"></label>
      <output data-plan-summary></output>
      <span class="floor-plan-actions">
        <button type="button" data-plan-create>Créer la salle</button>
        <button type="button" data-plan-apply title="Reconstruit murs, sols, plafonds, piliers, lumières et portes de la salle en cours ; le contenu reste">Appliquer à la salle en cours</button>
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
 * « Plan » : the rooms of a level on a 2D plan (docs/24). One tool per thing to create — a
 * rectangle room, walls corner by corner (or a partition), a pillar, doors and openings — and
 * the hand to modify. Side panels set the styles of the rooms (with their lights), the light of
 * the level and its general parameters; the header proposes five ready plans. Every change is
 * validated, previewed in green or red before it is made, and undoable. The 3D editor never
 * moves the structure unless the author unlocks it (ADR 0019).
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
  const autoDoor = q<HTMLInputElement>('[data-plan-auto]');
  const pillarSize = q<HTMLInputElement>('[data-plan-pillar-size]');
  const undoButton = q<HTMLButtonElement>('[data-plan-undo]');
  const redoButton = q<HTMLButtonElement>('[data-plan-redo]');
  const hint = q<HTMLElement>('[data-plan-hint]');
  const side = q<HTMLElement>('[data-plan-side]');
  const ambient = q<HTMLInputElement>('[data-plan-ambient]');
  const shadows = q<HTMLInputElement>('[data-plan-shadows]');
  const styleLights = q<HTMLInputElement>('[data-plan-style-lights]');
  const history = new History<FloorPlan>();
  let plan: FloorPlan = singleRoomPlan();
  let mode: Tool = 'rect';
  let panel: Panel | undefined;
  let openingKind: OpeningKind = 'passage';
  let selection: Selection;
  let view: PlanView = { x: 0, z: 0, scale: 30 };
  /** The stroke in progress, or the opening under the pointer before a click. */
  let stroke: { from: [number, number]; to: [number, number]; result: Stroke; pointer?: number } | undefined;
  /** A hand drag in progress: what moves, the plan before it, and whether it changed. */
  let drag: { pointer: number; base: FloorPlan; kind: 'room' | 'pillar'; id: string; dx: number; dz: number }
    | { pointer: number; base: FloorPlan; kind: 'wall'; run: WallRun }
    | { pointer: number; base: FloorPlan; kind: 'door'; id: string } | undefined;
  let panning: { pointer: number; x: number; y: number } | undefined;
  /** A room of any shape drawn corner by corner (a click in the void starts it), and the corner under the pointer. */
  let path: [number, number][] | undefined;
  let pathHover: [number, number] | undefined;
  /** The pillar the pillar tool would place under the pointer, and whether it may. */
  let pillarHover: { x: number; z: number; size: number; ok: boolean } | undefined;
  /** Why the last gesture was refused, shown until the next change. */
  let refusal = '';
  let spaceDown = false;
  /** The ambient level shown when the plan has none yet (the room's own). */
  let roomAmbient = 0.9;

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
  const pillar = () => (selection?.kind === 'pillar' ? plan.pillars.find(item => item.id === (selection as { id: string }).id) : undefined);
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
    drawPlan(ctx, size(), view, plan, { step: step(), selection, stroke: stroke?.result, from: stroke?.from, to: stroke?.to, pillar: pillarHover, ...pathOverlay() });
    hint.textContent = path
      ? `Pièce libre : ${path.length} angle(s). Cliquez l’angle suivant ; le premier point, un double-clic ou Entrée ferme la pièce ; Échap retire le dernier angle.`
      : TOOLS[mode].help;
    canvas.dataset.planPath = String(path?.length ?? 0);
    canvas.dataset.planScale = view.scale.toFixed(1);
    canvas.dataset.planCentre = `${view.x.toFixed(3)},${view.z.toFixed(3)}`;
    placeContext();
  }

  /** Validation, counts, buttons, side panel, then the context bar of the selection. */
  function refresh() {
    let issues: string[];
    try {
      issues = checkFloorPlan(plan);
    } catch (error) {
      issues = [error instanceof Error ? error.message : String(error)];
    }
    problems.replaceChildren(...[...(refusal ? [refusal] : []), ...issues].map(text => el('li', { textContent: text })));
    const count = issues.length ? undefined : floorPlanEntities(plan).length;
    const lights = issues.length ? 0 : roomLights(plan).length;
    summary.textContent = `${plan.rooms.length} pièce(s), ${plan.doors.length} ouverture(s)${plan.pillars.length ? `, ${plan.pillars.length} pilier(s)` : ''}${lights ? `, ${lights} lumière(s)` : ''}${count !== undefined ? ` · ${count}/${MAX_STRUCTURE} éléments` : ''}${issues.length ? ` · ⚠ ${issues.length}` : ''}`;
    canvas.dataset.planRooms = String(plan.rooms.length);
    canvas.dataset.planDoors = String(plan.doors.length);
    canvas.dataset.planPillars = String(plan.pillars.length);
    canvas.dataset.planLights = String(lights);
    canvas.dataset.planValid = String(!issues.length);
    canvas.dataset.planSelection = selection ? selection.kind === 'wall' ? `wall:${selection.run.axis}:${fixed(selection.run.line)}` : `${selection.kind}:${selection.id}` : '';
    create.disabled = issues.length > 0;
    apply.disabled = issues.length > 0 || !actions.current();
    height.value = String(plan.height);
    wall.value = String(plan.wall);
    const level = plan.ambience?.level ?? roomAmbient;
    ambient.value = String(level);
    q<HTMLOutputElement>('[data-plan-ambient-out]').textContent = level.toFixed(2);
    shadows.checked = Boolean(plan.ambience?.shadows);
    q<HTMLElement>('[data-plan-light-count]').textContent = `${lights} lumière(s) dans ${plan.rooms.filter(item => item.lights).length} pièce(s) éclairée(s) sur ${plan.rooms.length}.`;
    const target = room();
    q<HTMLElement>('[data-plan-style-target]').textContent = target ? `S’applique à « ${target.label} ». Sans pièce choisie, à toutes les pièces.` : 'S’applique à toutes les pièces. Choisissez une pièce avec la Main pour ne changer qu’elle.';
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-style]')) {
      button.setAttribute('aria-pressed', String(target ? target.theme === button.dataset.planStyle : plan.rooms.every(item => item.theme === button.dataset.planStyle)));
    }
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
    if (selection?.kind === 'pillar' && !pillar()) selection = undefined;
    if (selection?.kind === 'wall') selection = undefined;
    refresh();
  }

  function setMode(next: Tool) {
    mode = next;
    stroke = undefined;
    path = undefined;
    pathHover = undefined;
    pillarHover = undefined;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-mode]')) button.setAttribute('aria-pressed', String(button.dataset.planMode === next));
    // The options of the tool; the bar keeps its height, so the plan never moves under the pointer.
    q<HTMLElement>('[data-plan-doorbar]').hidden = next !== 'door';
    q<HTMLElement>('[data-plan-pillarbar]').hidden = next !== 'pillar';
    canvas.dataset.planTool = next;
    draw();
  }
  function setKind(kind: OpeningKind) {
    openingKind = kind;
    openingWidth.value = String(OPENING_DEFAULTS[kind].width);
    autoDoor.disabled = !LEAF_KINDS.includes(kind);
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-opening-kind]')) button.setAttribute('aria-pressed', String(button.dataset.openingKind === kind));
  }
  /** Opens a side panel, or closes it when it is the open one. */
  function setPanel(next: Panel | undefined) {
    panel = next;
    side.hidden = !next;
    for (const section of dialog.querySelectorAll<HTMLElement>('[data-plan-side-panel]')) section.hidden = section.dataset.planSidePanel !== next;
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-panel]')) button.setAttribute('aria-pressed', String(button.dataset.planPanel === next));
    // The canvas is narrower or wider: its buffer follows before the next drawing.
    if (resize()) draw();
  }
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-mode]')) button.onclick = () => setMode(button.dataset.planMode as Tool);
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-opening-kind]')) button.onclick = () => setKind(button.dataset.openingKind as OpeningKind);
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-panel]')) button.onclick = () => setPanel(panel === button.dataset.planPanel ? undefined : button.dataset.planPanel as Panel);

  const strokeOptions = () => ({
    step: step(), reach: Math.max(0.12, metres(8)), click: Math.max(0.1, metres(6)), opening: openingKind,
    width: Number.isFinite(openingWidth.valueAsNumber) ? openingWidth.valueAsNumber : OPENING_DEFAULTS[openingKind].width,
    model: room() ?? plan.rooms.at(-1),
  });
  /** What a stroke gives with the current tool: each tool keeps its own results (and refusals). */
  function forTool(result: Stroke): Stroke {
    if (result.kind === 'none') return result;
    if (result.kind === 'invalid') {
      const fits = mode === 'door' ? Boolean(result.segment) : mode === 'rect' ? Boolean(result.rects) : mode === 'walls' && !result.segment && !result.rects;
      return fits ? result : { kind: 'none' };
    }
    const allowed: Record<Tool, readonly Stroke['kind'][]> = { hand: [], pillar: [], rect: ['room', 'grow', 'notch'], walls: ['partition'], door: ['opening'] };
    return allowed[mode].includes(result.kind) ? result : { kind: 'none' };
  }
  const read = (from: [number, number], to: [number, number]) => forTool(interpretStroke(plan, from, to, strokeOptions()));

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

  /** The pillar the tool would place at a ground point, and why it may not. */
  function pillarAt(point: [number, number]) {
    const side = Number.isFinite(pillarSize.valueAsNumber) ? Math.min(2, Math.max(0.1, pillarSize.valueAsNumber)) : 0.3;
    const [x, z] = [fixed(snapTo(point[0], step() / 2)), fixed(snapTo(point[1], step() / 2))];
    const next = { ...plan, pillars: [...plan.pillars, { id: nextId('pilier', plan.pillars), x, z, size: side }] };
    const before = checkFloorPlan(plan).length;
    const issues = checkFloorPlan(next);
    const reason = !roomAt(plan, x, z) ? 'Un pilier se pose dans une pièce.' : issues.length > before ? issues.at(-1)! : '';
    return { x, z, size: side, next, reason };
  }

  /** Hand: the pillar under the pointer, the opening, then the wall, then the room. */
  function pick(x: number, z: number): Selection {
    const reach = metres(6);
    const post = plan.pillars.find(item => Math.abs(item.x - x) <= item.size / 2 + reach && Math.abs(item.z - z) <= item.size / 2 + reach);
    if (post) return { kind: 'pillar', id: post.id };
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
    // Navigation is not a tool: right or middle button, or Space held, slides the view.
    if (event.button === 1 || event.button === 2 || spaceDown) {
      panning = { pointer: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button !== 0) return;
    const point = groundOf(event);
    if (mode === 'walls' && path) {
      addCorner(point);
      return;
    }
    if (mode === 'pillar') {
      const placed = pillarAt(point);
      if (placed.reason) refusal = placed.reason;
      else {
        change(placed.next);
        selection = { kind: 'pillar', id: placed.next.pillars.at(-1)!.id };
      }
      refresh();
      return;
    }
    if (mode !== 'hand') {
      stroke = { from: point, to: point, result: read(point, point), pointer: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
      draw();
      return;
    }
    selection = pick(...point);
    const chosen = room();
    const post = pillar();
    if (post) drag = { pointer: event.pointerId, base: plan, kind: 'pillar', id: post.id, dx: post.x - point[0], dz: post.z - point[1] };
    else if (chosen) drag = { pointer: event.pointerId, base: plan, kind: 'room', id: chosen.id, dx: chosen.x - point[0], dz: chosen.z - point[1] };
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
    if (mode === 'walls' && path) {
      pathHover = cornerAt(point);
      draw();
      return;
    }
    if (mode === 'pillar') {
      const placed = pillarAt(point);
      pillarHover = { x: placed.x, z: placed.z, size: placed.size, ok: !placed.reason };
      draw();
      return;
    }
    if (mode !== 'hand') {
      if (stroke?.pointer === event.pointerId) {
        stroke = { ...stroke, to: point, result: read(stroke.from, point) };
      } else if (mode === 'door') {
        // Before a click: the opening this tool would make here (only on a wall).
        const hover = read(point, point);
        stroke = hover.kind === 'opening' || (hover.kind === 'invalid' && hover.segment) ? { from: point, to: point, result: hover } : undefined;
      }
      draw();
      return;
    }
    if (!drag || event.pointerId !== drag.pointer) return;
    try {
      if (drag.kind === 'room') plan = moveRoom(drag.base, drag.id, fixed(snapTo(point[0] + drag.dx, step())), fixed(snapTo(point[1] + drag.dz, step())));
      else if (drag.kind === 'pillar') plan = movePillar(drag.base, drag.id, fixed(snapTo(point[0] + drag.dx, step() / 2)), fixed(snapTo(point[1] + drag.dz, step() / 2)));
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
  canvas.addEventListener('pointerleave', () => {
    if (!pillarHover) return;
    pillarHover = undefined;
    draw();
  });

  canvas.addEventListener('pointerup', event => {
    if (panning && event.pointerId === panning.pointer) {
      panning = undefined;
      return;
    }
    if (mode !== 'hand' && stroke?.pointer === event.pointerId) {
      const { result, from, to } = stroke;
      stroke = undefined;
      const click = Math.hypot(to[0] - from[0], to[1] - from[1]) < strokeOptions().click;
      if (result.kind === 'room' || result.kind === 'partition' || result.kind === 'grow' || result.kind === 'notch') {
        change(result.plan);
        selection = { kind: 'room', id: result.kind === 'room' ? result.id : result.room };
      } else if (result.kind === 'opening') {
        // A door that only a signal opens, when the author asked for it.
        const made = result.plan.doors.find(item => item.id === result.id);
        change(made && LEAF_KINDS.includes(made.kind) && !autoDoor.checked
          ? { ...result.plan, doors: result.plan.doors.map(item => item === made ? { ...item, auto: false } : item) } : result.plan);
        selection = { kind: 'door', id: result.id };
      } else if (result.kind === 'invalid') refusal = result.reason;
      else if (mode === 'walls' && click && !roomAt(plan, from[0], from[1])) {
        // A click in the void: the first corner of a room of any shape.
        path = [snapped(from)];
        pathHover = undefined;
        selection = undefined;
      } else if (mode === 'walls') refusal = 'Murs : cliquez hors des pièces pour commencer une pièce angle par angle, ou tracez d’un mur à l’autre d’une pièce pour la cloisonner.';
      else if (mode === 'door' && click) refusal = 'Portes et ouvertures : cliquez sur un mur entre deux pièces.';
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
  const keys: Record<string, Tool> = { v: 'hand', r: 'rect', m: 'walls', i: 'pillar', o: 'door' };
  dialog.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    if (target !== canvas && target.closest('input, select, textarea')) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && key === 'z') travel(event.shiftKey ? 'redo' : 'undo');
    else if ((event.ctrlKey || event.metaKey) && key === 'y') travel('redo');
    else if (!event.ctrlKey && !event.metaKey && keys[key]) setMode(keys[key]);
    else if (key === 'f') fit();
    else if (key >= '1' && key <= '5' && mode === 'door') setKind(KINDS[Number(key) - 1]!);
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

  /** Removes the selection: a room, an opening, a pillar, or a wall (its two rooms merge). */
  function remove() {
    if (selection?.kind === 'room' && plan.rooms.length > 1) {
      const id = selection.id;
      const gone = plan.rooms.find(item => item.id === id)!;
      selection = undefined;
      // Its pillars go with it.
      change({ ...plan, rooms: plan.rooms.filter(item => item !== gone), pillars: plan.pillars.filter(item => roomAt(plan, item.x, item.z) !== gone) });
    } else if (selection?.kind === 'door' || selection?.kind === 'pillar') {
      const { id, kind } = selection;
      selection = undefined;
      change(kind === 'door' ? { ...plan, doors: plan.doors.filter(item => item.id !== id) } : { ...plan, pillars: plan.pillars.filter(item => item.id !== id) });
    } else if (selection?.kind === 'wall') {
      const run = selection.run;
      const between = planSegments(plan).filter(item => item.axis === run.axis && Math.abs(item.line - run.line) < 1e-6 &&
        item.from >= run.from - 1e-6 && item.to <= run.to + 1e-6 && item.before && item.after);
      const pairs = [...new Set(between.map(item => `${item.before!.id}|${item.after!.id}`))];
      try {
        if (pairs.length !== 1) throw new Error('Ce mur sépare plusieurs pièces ou donne sur l’extérieur : il reste. Pour changer la forme d’une pièce, utilisez « Pièce rectangle » (agrandir, entailler).');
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
  const checkbox = (label: string, checked: boolean, data: string, set: (value: boolean) => void, title = '') => {
    const input = el('input', { type: 'checkbox', checked });
    input.dataset[data] = '';
    input.onchange = () => set(input.checked);
    return el('label', { className: 'floor-plan-check', title }, input, ` ${label}`);
  };

  /** The small bar of the selection: what can be set on it, nothing else. */
  function buildContext() {
    const chosenRoom = room();
    const opening = door();
    const post = pillar();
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
      const lit = checkbox('Lumières', Boolean(chosenRoom.lights), 'planRoomLights', value => updateRoom(item => ({ ...item, lights: value })),
        'Lumières au plafond dans le style du thème, une pour 9 m² environ');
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
      context.append(name, theme, lit, more, trash);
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
      context.append(kind, number('width', 'Largeur', 0.4), number('height', 'Hauteur', 0.4));
      if (LEAF_KINDS.includes(opening.kind)) {
        context.append(checkbox('S’ouvre à l’approche', opening.auto, 'planDoorAuto', value => change({ ...plan, doors: plan.doors.map(item => item === opening ? { ...item, auto: value } : item) }),
          'Décochée : la porte attend un signal (interrupteur, code…) à câbler dans l’éditeur'));
      }
      context.append(trash);
    } else if (post) {
      const input = el('input', { type: 'number', min: '0.1', max: '2', step: '0.05', value: String(post.size), ariaLabel: 'Côté du pilier (m)' });
      input.dataset.planPillarField = '';
      input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) change({ ...plan, pillars: plan.pillars.map(item => item === post ? { ...item, size: input.valueAsNumber } : item) }); };
      context.append(el('span', {}, 'Pilier'), el('label', {}, 'Côté (m)', input), trash);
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
    const post = pillar();
    if (chosenRoom) {
      const around = bounds(roomRects(chosenRoom));
      const [x0, z0] = toScreen(view, sz, around.minX, around.minZ);
      const [x1, z1] = toScreen(view, sz, around.maxX, around.maxZ);
      box = [x0, z0, x1, z1];
    } else if (opening || post) {
      const at = (opening ?? post)!;
      const [x, z] = toScreen(view, sz, at.x, at.z);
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

  // Styles: the theme of the chosen room (or of every room), with its lights when asked.
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-style]')) {
    button.onclick = () => {
      const theme = button.dataset.planStyle as RoomTheme;
      const targets = room() ? [room()!.id] : plan.rooms.map(item => item.id);
      let next = plan;
      for (const id of targets) next = applyRoomTheme(next, id, theme);
      change({ ...next, rooms: next.rooms.map(item => targets.includes(item.id) ? { ...item, lights: styleLights.checked } : item) });
    };
  }
  // Light of the level.
  const ambience = () => ({ level: plan.ambience?.level ?? roomAmbient, shadows: plan.ambience?.shadows ?? false });
  ambient.oninput = () => { q<HTMLOutputElement>('[data-plan-ambient-out]').textContent = ambient.valueAsNumber.toFixed(2); };
  ambient.onchange = () => change({ ...plan, ambience: { ...ambience(), level: ambient.valueAsNumber } });
  shadows.onchange = () => change({ ...plan, ambience: { ...ambience(), shadows: shadows.checked } });
  q<HTMLButtonElement>('[data-plan-light-all]').onclick = () => change({ ...plan, rooms: plan.rooms.map(item => ({ ...item, lights: true })) });
  q<HTMLButtonElement>('[data-plan-light-none]').onclick = () => change({ ...plan, rooms: plan.rooms.map(item => ({ ...item, lights: false })) });

  height.onchange = () => { if (Number.isFinite(height.valueAsNumber)) change({ ...plan, height: height.valueAsNumber }); };
  wall.onchange = () => { if (Number.isFinite(wall.valueAsNumber)) change({ ...plan, wall: wall.valueAsNumber }); };
  grid.onchange = () => draw();
  undoButton.onclick = () => travel('undo');
  redoButton.onclick = () => travel('redo');
  q<HTMLButtonElement>('[data-plan-fit]').onclick = () => fit();
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-plan-preset]')) {
    button.onclick = () => {
      const preset = PLAN_PRESETS.find(item => item.id === button.dataset.planPreset)!;
      history.record(plan);
      plan = preset.make();
      title.value = preset.label;
      selection = undefined;
      path = undefined;
      refusal = '';
      setMode('hand');
      fit();
      refresh();
    };
  }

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
      const current = actions.current();
      const existing = current?.floorPlan;
      plan = existing ? structuredClone(existing) : singleRoomPlan();
      roomAmbient = existing ? current?.lighting?.ambient ?? 0.9 : 0.9;
      title.value = current?.title ?? 'Plan d’étage';
      selection = undefined;
      stroke = undefined;
      refusal = '';
      history.clear();
      setMode(existing ? 'hand' : 'rect');
      setKind('passage');
      setPanel(undefined);
      dialog.showModal();
      resize();
      fit();
      refresh();
      canvas.focus();
    },
  };
}
