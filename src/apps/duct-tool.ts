import { AXIS_NAMES, grabAt as grabPoint, lockOf, nudgeOf, toggledLock, type Axis } from '../content/points-3d';
import { POINT_COLORS } from './point-marks';
import type { Entity, FloorPlan, Room } from '../content/room';
import { floorPlanSchema } from '../content/room';
import { applyFloorPlan } from '../content/floor-plan';
import { DUCT_FIT_TEXT, DUCT_HEIGHTS, DUCT_LEVELS, DUCT_LOOKS, DUCT, ductFit, ductHeight, ductLevels, ductLook, portalPlacement, type DuctLook, type PlanDuct } from '../content/floor-plan-ducts';
import { insertDuctPoint, interpretDuct, moveDuct, removeDuct, moveDuctPoint, restyleDuct, setDuctHeight, nextId, removeDuctPoint, setDuctLayout, setDuctOpenings } from '../content/floor-plan-ops';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan, withStorey } from '../content/floor-plan-storeys';
import { planElementOf } from '../content/floor-plan-element';
import { surfaceHit } from '../content/tube-route';
import { alongAxis, onLevel } from '../content/tube-points';
import { clampLevel, ductBase, ductCentre, ductHandles, ductMiddles, ductOutline, HANDLE_LIFT, movedPoints, sideAt, snapTo, squareCorner } from '../content/duct-edit';
import { DUCT_PRESETS, type DuctPresetId } from '../content/duct-presets';
import { DUCT_FILLS, DUCT_GAUGES, ductGauge, type DuctFill, type DuctGauge } from '../content/duct-fill';

/*
 * « Conduits », a tool of the « Outils » tab (lot CD-1, docs/81; greg 2026-12-12): the ducts of the
 * floor plan edited in the 3D view, where the author sees them. Same data (`floorPlan.ducts`) and
 * same operations as the plan's window (floor-plan-ops.ts): the plan keeps showing and editing them,
 * nothing is moved out of it. The gestures are those of the routes' points (lot TR-1): drag a cross
 * (the point slides at its height, its neighbours follow so that the sides stay along X or Z), Maj
 * lifts or lowers it, Ctrl+clic puts it back on the floor, a blue « + » in the middle of a side adds
 * a point, Suppr takes the chosen point off. « Tracer dans la vue » lays a new duct by clicks on the
 * floor, corners at right angles added on their own. One kind of duct for now (« Conduit simple »);
 * the others are shown greyed until greg validates this one.
 * Lot CD-7 (greg 2026-12-18 « trop d'étapes »): no « Tracer » button any more. The tool open, the
 * floor pressed and dragged lays a straight duct at the release, a click starts a duct by points;
 * the void around the rooms takes points too (the floor's plane), an end there stays closed.
 */

type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];
type Guide = { readonly points: readonly number[]; readonly color: readonly [number, number, number] };

export interface DuctHost {
  room(): Room | undefined;
  /** Records a room rebuilt from its plan (one step of undo); false when refused (the editor says why). */
  commitPlan(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  guides(segments: readonly Guide[]): void;
  /** The handles drawn as balls over everything (lot CD-6, shared with the other point editors). */
  handles?(list: readonly PointHandle[]): void;
  grid(): number;
  surfaces(): readonly Entity[];
  /** Opens the floor plan on this duct (« Voir dans le plan 2D »). */
  openPlan?(id: string): void;
  /** Chooses an object and starts a reaction that commands it (a hatch, in « Automatiser »). */
  automate?(id: string, next: 'do' | 'when'): void;
}

/** A handle of a point editor: a ball of `size` m at `at` (lot CD-6). */
export interface PointHandle { readonly at: Vec3; readonly color: readonly [number, number, number]; readonly size: number }

const GRAB = 14;
// The Lab's one look of 3D points (lot POINTS-1).
const WHITE = POINT_COLORS.point;
const HOT = POINT_COLORS.hot;
const PLUS = POINT_COLORS.plus;
/** The whole duct's handle (lot CD-5). */
const MOVE = [0.3, 0.9, 0.55] as const;
const OUTLINE = [0.45, 0.86, 0.81] as const;
const DRAFT = [0.95, 0.76, 0.19] as const;
const LIFT = [0.3, 0.85, 0.35] as const;
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const metres = (value: number) => `${String(Math.round(value * 100) / 100).replace('.', ',')} m`;

export function mountDuctTool(stage: HTMLElement, host: DuctHost) {
  let open = false;
  let selected: string | undefined;
  let point: number | undefined;
  /** The storey chosen for the next duct (lot CONDUITS-1); undefined: the storey of the first click. */
  let drawStorey: number | undefined;
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** A point being dragged: its index (after the « + » adds it), where it goes, its height (Maj). */
  let drag: { pointer: number; index: number; whole?: boolean; insert?: number; start: Point; to?: Point; level?: number; lifted: boolean; moved: boolean; lock?: Axis } | undefined;
  /** A duct being laid by clicks: its storey and points. */
  /**
   * The duct being drawn (lot CONDUITS-1): its points and their heights above its storey's floor;
   * `level` is the height of the next point (Page↑ / Page↓ while drawing), `fixed` a storey chosen
   * in the panel (else the first click's).
   */
  let drawing: { storey: number; fixed?: boolean; points: [number, number][]; levels: number[]; level: number } | undefined;
  let hover: Point | undefined;
  /**
   * The button held on the floor (lot CD-7, greg 2026-12-18 « trop d'étapes »): the tool lays a
   * duct as soon as it is open. Pressed then dragged, a straight duct along X or Z laid at the
   * release; pressed and released in place, its first point, the next ones by clicks.
   */
  let press: { pointer: number; x: number; y: number; straight: boolean } | undefined;
  /** « Réglages » of the next duct folded (lot CD-7): the kinds and the view come first. */
  let settingsOpen = false;
  /** Settings of the next duct. */
  let height: number = DUCT.height;
  let look: DuctLook = 'alu';
  let light = true;
  /** What runs inside the next duct and its LED points (lot CONDUITS-2). */
  let fill: DuctFill | 'none' = 'none';
  let leds = false;
  /** Kind of the next duct (lot CD-2) and its settings. */
  let kind: DuctPresetId = 'simple';
  let hatchEnds: 'start' | 'end' | 'both' = 'end';
  let rise = 0.5;
  let capEnd: 0 | 1 = 1;
  /** The key or floppy of a hatch opened by an object (lot CD-4). */
  let keyItem = '';
  /** A click in the view asked for (lot CD-2b): where the chosen duct's hole goes, or a teleport's arrival. */
  let picking: { what: 'fall' } | { what: 'grate' } | { what: 'teleport'; end: 0 | 1 } | undefined;

  const element = document.createElement('div');
  element.className = 'duct-side';
  element.dataset.ductSide = '';
  element.hidden = true;

  const plan = (): FloorPlan | undefined => {
    const current = host.room()?.floorPlan;
    return current ? floorPlanSchema.parse(current) : undefined;
  };
  const ducts = () => plan()?.ducts ?? [];
  const chosen = () => ducts().find(item => item.id === selected);
  const step = () => Math.max(0.05, host.grid());
  const canvas = () => stage.querySelector('canvas');

  /** A plan operation on one storey (as the plan's window edits it), the room rebuilt and recorded. */
  function edit(storey: number, make: (storeyPlan: FloorPlan) => { plan: FloorPlan } | { reason: string }, unwire?: string): FloorPlan | undefined {
    const whole = plan();
    const current = host.room();
    // A hatch that now opens on its own or with an object (CD-3, CD-4) drops the author's wires to
    // it: the first wire of an input wins, theirs would hide the new one.
    const room = current && unwire ? { ...current, links: current.links.filter(link => link.to !== unwire && !link.to.startsWith(`${unwire}-e`)) } : current;
    if (!whole || !room) return undefined;
    const made = make(storeyPlan(whole, storey));
    if ('reason' in made) {
      say(made.reason);
      return undefined;
    }
    const next = withStorey(whole, storey, made.plan);
    try {
      if (!host.commitPlan(applyFloorPlan(room, next))) return undefined;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return undefined;
    }
    return next;
  }
  function say(text: string | undefined, kind: 'error' | 'info' = 'error') {
    message = text;
    messageKind = kind;
  }

  function ray(x: number, y: number) {
    return host.ray(x, y) as { origin: Vec3; direction: Vec3 };
  }

  /** Where a click lays a point of a new duct: on the floor under the pointer, its storey from its height. */
  function floorAt(x: number, y: number): { at: [number, number]; storey: number } | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    if (drawing) {
      const level = onLevel(origin, direction, storeyElevation(whole, drawing.storey), step());
      return level && { at: level, storey: drawing.storey };
    }
    const hit = surfaceHit(host.surfaces(), origin, direction);
    if (!hit) {
      // Outside the rooms (lot CD-7): the floor's plane of the storey chosen, where nothing stands.
      const storey = drawStorey ?? 0;
      const level = onLevel(origin, direction, storeyElevation(whole, storey), step());
      return level && { at: level, storey };
    }
    let storey = 0;
    for (let index = 1; index < storeyCount(whole); index++) if (storeyElevation(whole, index) <= hit.at[1] + 0.05) storey = index;
    // The surface hit gives the storey only (lot CD-7): the point is where the pointer meets that
    // storey's floor, as the next clicks are, never the top of a wall or of a duct.
    const level = onLevel(origin, direction, storeyElevation(whole, storey), step());
    return level ? { at: level, storey } : { at: [snapTo(hit.at[0], step()), snapTo(hit.at[2], step())], storey };
  }

  /** The cross or the « + » under a client point, on the chosen duct. */
  function grabAt(x: number, y: number): { index: number; insert?: number; whole?: boolean } | undefined {
    const whole = plan();
    const duct = chosen();
    if (!whole || !duct) return undefined;
    // The whole duct's handle (lot CD-5) first: it stands apart, over the middle.
    const [cx, cy] = host.project(ductCentre(ductHandles(whole, duct)));
    if (Math.hypot(cx - x, cy - y) <= GRAB) return { index: -1, whole: true };
    return grabPoint(ductHandles(whole, duct), duct.points.length < 16 ? ductMiddles(whole, duct) : undefined, host.project, x, y, GRAB);
  }

  /** The points and heights the chosen duct shows now (a drag under way included). */
  function shownShape(duct: PlanDuct): { points: Point[]; levels: number[] } {
    let points: Point[] = duct.points.map(item => [item[0], item[1]]);
    let levels = ductLevels(duct);
    if (!drag) return { points, levels };
    if (drag.whole) {
      const [dx, dz] = drag.to ? [drag.to[0] - drag.start[0], drag.to[1] - drag.start[1]] : [0, 0];
      return { points: points.map(([x, z]) => [x + dx, z + dz] as Point), levels };
    }
    if (drag.insert !== undefined) {
      points = [...points.slice(0, drag.insert + 1), drag.start, ...points.slice(drag.insert + 1)];
      levels = [...levels.slice(0, drag.insert + 1), levels[drag.insert]!, ...levels.slice(drag.insert + 1)];
    }
    if (drag.to) points = movedPoints(points, drag.index, drag.to);
    if (drag.level !== undefined) levels = levels.map((value, index) => (index === drag!.index ? drag!.level! : value));
    return { points, levels };
  }

  function drawGuides() {
    const whole = plan();
    const guides: Guide[] = [];
    const balls: PointHandle[] = [];
    // A point (lot CD-6): a ball over everything, and a thin stem down to the duct's roof so that its
    // place reads in 3D; without the balls (an older host), a cross as before.
    const cross = ([x, y, z]: Vec3, half: number, color: readonly [number, number, number], stem = 0) => {
      if (host.handles) balls.push({ at: [x, y, z], color, size: Math.max(0.06, half * 0.6) });
      else guides.push({ points: [x - half, y, z, x + half, y, z, x, y - half, z, x, y + half, z, x, y, z - half, x, y, z + half], color });
      if (stem > 0) guides.push({ points: [x, y, z, x, y - stem, z], color });
    };
    const duct = chosen();
    const probe: string[] = [];
    let centreProbe: string | undefined;
    if (open && whole && duct && !drawing) {
      const { points, levels } = shownShape(duct);
      const base = ductBase(whole, duct);
      guides.push(...ductOutline(points, levels, base, ductHeight(duct), OUTLINE));
      const handles = ductHandles(whole, duct, points, levels);
      const hot = drag?.index ?? point;
      handles.forEach((at, index) => {
        cross(at, index === hot ? 0.22 : 0.15, index === hot ? HOT : WHITE, HANDLE_LIFT + DUCT.shell);
        probe.push(host.project(at).map(value => value.toFixed(1)).join(','));
      });
      if (!drag && points.length < 16) for (const at of ductMiddles(whole, duct, points, levels)) cross(at, 0.09, PLUS);
      // The whole duct's handle (lot CD-5): a larger cross with a ring of four ticks.
      const centre = ductCentre(handles);
      cross(centre, drag?.whole ? 0.3 : 0.24, drag?.whole ? HOT : MOVE, 0.25);
      if (!host.handles) guides.push({ points: [centre[0] - 0.24, centre[1], centre[2] - 0.08, centre[0] - 0.24, centre[1], centre[2] + 0.08, centre[0] + 0.24, centre[1], centre[2] - 0.08, centre[0] + 0.24, centre[1], centre[2] + 0.08,
        centre[0] - 0.08, centre[1], centre[2] - 0.24, centre[0] + 0.08, centre[1], centre[2] - 0.24, centre[0] - 0.08, centre[1], centre[2] + 0.24, centre[0] + 0.08, centre[1], centre[2] + 0.24], color: MOVE });
      centreProbe = centre.join(',');
      // While Maj lifts the point: its vertical line, from the floor of its storey to 2 m above it.
      if (drag?.lifted) {
        const at = handles[drag.index]!;
        guides.push({ points: [at[0], base, at[2], at[0], base + 2 + ductHeight(duct), at[2]], color: LIFT });
      }
    }
    if (open && whole && drawing) {
      const base = storeyElevation(whole, drawing.storey);
      const next = hover ? squareCorner(drawing.points.at(-1), hover) : [];
      const shown = [...drawing.points, ...next];
      const levels = [...drawing.levels, ...next.map(() => drawing!.level)];
      // A simple outline led by its points (notes 32): each at its own height.
      if (shown.length >= 2) guides.push(...ductOutline(shown, levels, base, height, DRAFT));
      shown.forEach((item, index) => {
        const up = levels[index] ?? 0;
        cross([item[0], base + up + height + DUCT.shell + HANDLE_LIFT, item[1]], index >= drawing!.points.length ? 0.18 : 0.14, index >= drawing!.points.length ? HOT : DRAFT, up + height + DUCT.shell + HANDLE_LIFT);
      });
    } else if (open && whole && hover && !duct) {
      cross([hover[0], 0.05, hover[1]], 0.1, DRAFT);
    }
    host.guides(guides);
    host.handles?.(balls);
    const view = canvas();
    if (view) {
      if (open && selected) view.dataset.ductSelected = selected;
      else delete view.dataset.ductSelected;
      view.dataset.ductDraft = String(drawing?.points.length ?? 0);
      if (probe.length) view.dataset.ductHandles = probe.join(';');
      else delete view.dataset.ductHandles;
      if (centreProbe) view.dataset.ductCentre = centreProbe;
      else delete view.dataset.ductCentre;
      // Diagnostic: the stored points of the chosen duct (« x z,… ») and their heights.
      const stored = open ? chosen() : undefined;
      if (stored) {
        view.dataset.ductPoints = stored.points.map(item => item.join(' ')).join(',');
        view.dataset.ductLevels = ductLevels(stored).join(',');
        view.dataset.ductEnds = `${endKind(stored, 0)},${endKind(stored, 1)}`;
        view.dataset.ductFalls = (stored.openings ?? []).filter(item => item.face === 'bottom').map(item => `${item.side}:${item.at}${item.to ? `>${item.to}` : ''}`).join(',');
        view.dataset.ductJumps = (plan()?.portals ?? []).filter(item => item.from === stored.id && item.fromEnd !== undefined).map(item => `${item.fromEnd}>${item.to}`).join(',');
        view.dataset.ductGrates = (stored.openings ?? []).filter(item => item.face === 'top').map(item => `${item.side}:${item.at}${item.grate ? '#' : ''}`).join(',');
        view.dataset.ductFans = (stored.fans ?? []).join(',');
      } else {
        delete view.dataset.ductPoints;
        delete view.dataset.ductLevels;
        delete view.dataset.ductEnds;
        delete view.dataset.ductFalls;
        delete view.dataset.ductJumps;
        delete view.dataset.ductGrates;
        delete view.dataset.ductFans;
      }
    }
  }

  function render() {
    element.hidden = !open;
    if (!open) return;
    const whole = plan();
    const list = ducts();
    const duct = chosen();
    const fit = DUCT_FIT_TEXT[ductFit(height)];
    const kindName = DUCT_PRESETS.find(item => item.id === kind)!.name;
    // Lot CD-7: one line says what the next duct will be; its settings fold under it.
    const summary = `${Math.round(height * 100)} cm · ${DUCT_LOOKS[look].label}${light ? ' · lumière' : ''}${fill !== 'none' ? ` · ${DUCT_FILLS[fill].toLowerCase()}` : ''}${leds ? ' · LED' : ''}`;
    const creation = `
      <p class="duct-howto" data-duct-howto><b>Glissez</b> au sol : un conduit droit. <b>Cliquez</b> point par point : des coudes (double-clic pour finir). Dans le vide aussi (bout fermé). Cliquez un conduit pour le modifier.</p>
      <section class="duct-kinds"><h4>Type : ${escape(kindName.toLowerCase())}</h4><div class="duct-presets" role="group" aria-label="Type de conduit">${DUCT_PRESETS.map(preset => `
        <button type="button" class="duct-preset${preset.ready ? '' : ' tools-soon'}" data-duct-preset="${preset.id}" ${preset.ready ? `aria-pressed="${preset.id === kind}"` : 'disabled'} title="${escape(preset.ready ? `${preset.name} : ${preset.help}` : `Bientôt : ${preset.name}, ${preset.help}`)}">
          <svg class="route-tool-picture" viewBox="0 0 72 44" aria-hidden="true">${preset.picture}</svg><span>${escape(preset.name)}</span>${preset.ready ? '' : '<small>bientôt</small>'}</button>`).join('')}</div>
        ${kindSettings()}</section>
      <details class="duct-settings" data-duct-settings${settingsOpen ? ' open' : ''}><summary>Réglages <small data-duct-summary>${escape(summary)}</small></summary>
        <div class="duct-gauges" role="group" aria-label="Gabarit">${(Object.entries(DUCT_GAUGES) as [DuctGauge, (typeof DUCT_GAUGES)[DuctGauge]][]).map(([key, item]) => `<button type="button" data-duct-gauge="${key}" aria-pressed="${ductGauge(height) === key}" title="${escape(item.help)}">${escape(item.label)}</button>`).join('')}</div>
        <label>Intérieur <select data-duct-fill>${Object.entries(DUCT_FILLS).map(([key, label]) => `<option value="${key}"${key === fill ? ' selected' : ''}>${escape(label)}</option>`).join('')}</select></label>
        <label class="duct-check"><input type="checkbox" data-duct-leds${leds ? ' checked' : ''}> Points LED (lumière douce)</label>
        <label>Hauteur intérieure <select data-duct-height>${DUCT_HEIGHTS.map(value => `<option value="${value}"${Math.abs(value - height) < 1e-6 ? ' selected' : ''}>${Math.round(value * 100)} cm</option>`).join('')}</select></label>
        <small class="duct-fit">${fit}</small>
        <label>Habillage <select data-duct-look>${Object.entries(DUCT_LOOKS).map(([key, item]) => `<option value="${key}"${key === look ? ' selected' : ''}>${item.label}</option>`).join('')}</select></label>
        <label class="duct-check"><input type="checkbox" data-duct-light${light ? ' checked' : ''}> Lumière</label>
        ${whole && storeyCount(whole) > 1 ? `<label>Étage <select data-duct-storey${drawing?.points.length ? ' disabled' : ''}><option value=""${drawStorey === undefined ? ' selected' : ''}>Celui du premier clic</option>${Array.from({ length: storeyCount(whole) }, (_, index) => `<option value="${index}"${drawStorey === index ? ' selected' : ''}>${escape(storeyLabel(whole, index))}</option>`).join('')}</select></label>` : ''}
      </details>
      <section class="duct-new">
        ${drawing ? `<small class="duct-fit" data-duct-draw-level>Point suivant à ${metres(drawing.level)} du sol (Page↑ Page↓)</small>` : ''}
        ${drawing ? `<div class="duct-drawing"><button type="button" data-duct-finish${drawing.points.length < 2 ? ' disabled' : ''}>✓ Terminer</button><button type="button" data-duct-cancel>× Annuler</button></div>` : ''}
      </section>`;
    const chosenCard = `
      ${duct && whole ? `<section class="duct-chosen" data-duct-chosen="${duct.id}"><h4>Modifier le conduit « ${escape(duct.id)} »</h4>
        <button type="button" class="duct-new-button" data-duct-new title="Laisse ce conduit et revient aux types pour en tracer un nouveau">＋ Nouveau conduit</button>
        <p class="hint">${storeyCount(whole) > 1 ? `${escape(storeyLabel(whole, duct.storey ?? 0))} · ` : ''}${duct.points.length} points · ${Math.round(ductHeight(duct) * 100)} cm · ${DUCT_LOOKS[ductLook(duct)].label}${point !== undefined ? ` · point ${point + 1} à ${metres(ductLevels(duct)[point] ?? 0)} du sol` : ''}</p>
        <label class="duct-row">Habillage <select data-duct-chosen-look>${Object.entries(DUCT_LOOKS).map(([key, item]) => `<option value="${key}"${key === ductLook(duct) ? ' selected' : ''}>${item.label}</option>`).join('')}</select></label>
        <label class="duct-row">Hauteur intérieure <select data-duct-chosen-height>${[...new Set([...DUCT_HEIGHTS, ductHeight(duct)])].sort((a, b) => a - b).map(value => `<option value="${value}"${Math.abs(value - ductHeight(duct)) < 1e-6 ? ' selected' : ''}>${Math.round(value * 100)} cm</option>`).join('')}</select></label>
        <label class="duct-check"><input type="checkbox" data-duct-chosen-light${duct.light ? ' checked' : ''}> Lumière</label>
        <label class="duct-row">Intérieur <select data-duct-chosen-fill>${Object.entries(DUCT_FILLS).map(([key, label]) => `<option value="${key}"${key === (duct.fill ?? 'none') ? ' selected' : ''}>${escape(label)}</option>`).join('')}</select></label>
        <label class="duct-check"><input type="checkbox" data-duct-chosen-leds${duct.leds ? ' checked' : ''}> Points LED</label>
        ${point !== undefined ? `<label class="duct-row">Hauteur du point ${point + 1} <select data-duct-point-level>${levelChoices(ductLevels(duct)[point] ?? 0)}</select></label>` : ''}
        ${[0, 1].map(end => `<label class="duct-row">${end ? 'Arrivée' : 'Départ'} <select data-duct-end="${end}">${(['open', 'hatch', 'auto', 'key', 'cap'] as const).filter(value => value !== 'key' || endKind(duct, end as 0 | 1) === 'key').map(value => `<option value="${value}"${endKind(duct, end as 0 | 1) === value ? ' selected' : ''}>${({ open: 'Ouvert', hatch: 'Trappe commandée', auto: 'Trappe automatique', key: 'Trappe à clé ou disquette', cap: 'Fermé (cul-de-sac)' })[value]}</option>`).join('')}</select>${endKind(duct, end as 0 | 1) === 'key' ? `<select data-duct-key="${end}" title="L’objet que R-01 pose dans le lecteur, à côté de la trappe">${keyChoices(duct.hatchKey?.[end] ?? '')}</select>` : ''}${endKind(duct, end as 0 | 1) === 'hatch' && host.automate ? `<button type="button" class="duct-automate" data-duct-automate="${end}" title="Ouvre « Automatiser » sur une réaction qui commande cette trappe">⚡</button>` : ''}</label>`).join('')}
        ${fallsAndJumps(whole, duct)}
        ${gratesAndFans(duct)}
        <div class="duct-actions">
          <button type="button" data-duct-floor-point${point === undefined ? ' disabled' : ''} title="Remet le point choisi au sol (Ctrl+clic sur sa boule)">⤓ Point au sol</button>
          <button type="button" data-duct-remove-point${point === undefined ? ' disabled' : ''} title="Retire le point choisi (Suppr) : un bout, ou un point en ligne droite">− Point</button>
          <button type="button" class="duct-remove" data-duct-remove title="Supprime tout ce conduit (Suppr quand aucun point n’est choisi ; Ctrl+Z pour revenir)">🗑 Supprimer le conduit</button>
          ${host.openPlan ? '<button type="button" data-duct-open-plan title="Ouvre le plan 2D sur ce conduit (il y est seulement montré)">Voir dans le plan 2D ›</button>' : ''}
        </div></section>` : ''}`;
    element.innerHTML = `
      ${duct && whole && !drawing ? '<p class="tools-help">Glissez les boules dans la vue : <b>blanche</b> = un point, <b>bleue</b> = ajoute un point, <b>verte</b> = tout le conduit. Suppr retire le point choisi, ou le conduit.</p>' : ''}
      ${whole ? '' : '<p class="hint" data-duct-no-plan>Ce niveau n’a pas encore de plan d’étage : ouvrez « Plan » pour dessiner ses pièces, puis ses conduits ici.</p>'}
${duct && whole && !drawing ? chosenCard : creation}
      <p class="route-message" role="status" data-duct-message data-kind="${messageKind}"${message ? '' : ' hidden'}>${escape(message ?? '')}</p>
      <section class="route-list"><h4>Conduits du niveau (${list.length})</h4><ul data-duct-list>${list.length ? list.map(item => `
        <li${item.id === selected ? ' aria-current="true"' : ''}><button type="button" class="route-item" data-duct-item="${item.id}" title="Choisir ce conduit : ses points apparaissent dans la vue"><span class="route-item-name">Conduit « ${escape(item.id)} »${whole && storeyCount(whole) > 1 ? ` · ${escape(storeyLabel(whole, item.storey ?? 0))}` : ''}</span></button></li>`).join('')
        : '<li class="route-empty">Aucun conduit : « Tracer dans la vue », ou le plan 2D.</li>'}</ul></section>
      <details class="route-help"><summary>? Gestes</summary><ul class="duct-gestures">
        <li>Glisser au sol (ou dans le vide) : un conduit droit, posé au lâcher.</li>
        <li>Clics au sol : un point chacun ; double-clic, Entrée ou le dernier point recliqué : terminer ; Échap : annuler.</li>
        <li>En traçant : un clic par point, Page↑ Page↓ pour la hauteur du point suivant, Retour arrière pour retirer le dernier.</li>
        <li>Glisser une boule blanche : le point glisse à sa hauteur, ses voisins suivent (côtés droits).</li>
        <li>X ou Z en glissant : le point reste sur cet axe ; Y ou Maj : il monte ou descend (0 à 2 m), une rampe ou des marches se posent.</li>
        <li>Ctrl+clic sur une boule : le point revient au sol.</li>
        <li>Page↑ Page↓ : monter ou descendre le point choisi de 5 cm (Alt : 1 cm), même vu de dessus ; flèches : le décaler.</li>
        <li>Glisser un petit « + » bleu : un point de plus au milieu du côté.</li>
        <li>Suppr : retire le point choisi. Échap : lâche le conduit.</li>
      </ul></details>`;
    const q = <T extends Element>(selector: string) => element.querySelector<T>(selector);
    const settings = q<HTMLDetailsElement>('[data-duct-settings]');
    if (settings) settings.ontoggle = () => { settingsOpen = settings.open; };
    const summaryText = () => {
      const shown = q<HTMLElement>('[data-duct-summary]');
      if (shown) shown.textContent = `${Math.round(height * 100)} cm · ${DUCT_LOOKS[look].label}${light ? ' · lumière' : ''}${fill !== 'none' ? ` · ${DUCT_FILLS[fill].toLowerCase()}` : ''}${leds ? ' · LED' : ''}`;
    };
    const heightSelect = q<HTMLSelectElement>('[data-duct-height]');
    if (heightSelect) heightSelect.onchange = event => { height = Number((event.target as HTMLSelectElement).value); render(); drawGuides(); };
    const lookSelect = q<HTMLSelectElement>('[data-duct-look]');
    if (lookSelect) lookSelect.onchange = event => { look = (event.target as HTMLSelectElement).value as DuctLook; summaryText(); };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-gauge]')) button.onclick = () => {
      height = DUCT_GAUGES[button.dataset.ductGauge as DuctGauge].height;
      render();
      drawGuides();
    };
    const fillSelect = q<HTMLSelectElement>('[data-duct-fill]');
    if (fillSelect) fillSelect.onchange = () => { fill = fillSelect.value as DuctFill | 'none'; summaryText(); };
    const ledsBox = q<HTMLInputElement>('[data-duct-leds]');
    if (ledsBox) ledsBox.onchange = () => { leds = ledsBox.checked; summaryText(); };
    const lightBox = q<HTMLInputElement>('[data-duct-light]');
    if (lightBox) lightBox.onchange = event => { light = (event.target as HTMLInputElement).checked; summaryText(); };
    const storeySelect = q<HTMLSelectElement>('[data-duct-storey]');
    if (storeySelect) storeySelect.onchange = () => {
      drawStorey = storeySelect.value === '' ? undefined : Number(storeySelect.value);
      if (drawing && !drawing.points.length) {
        drawing.storey = drawStorey ?? 0;
        if (drawStorey === undefined) delete drawing.fixed;
        else drawing.fixed = true;
      }
      refresh();
    };
    const newButton = q<HTMLButtonElement>('[data-duct-new]');
    if (newButton) newButton.onclick = () => { selected = undefined; point = undefined; say(undefined); refresh(); };
    const finishButton = q<HTMLButtonElement>('[data-duct-finish]');
    if (finishButton) finishButton.onclick = () => finish();
    const cancelButton = q<HTMLButtonElement>('[data-duct-cancel]');
    if (cancelButton) cancelButton.onclick = () => cancel();
    const floorButton = q<HTMLButtonElement>('[data-duct-floor-point]');
    if (floorButton) floorButton.onclick = () => { if (point !== undefined) setLevel(point, 0); };
    const removeButton = q<HTMLButtonElement>('[data-duct-remove-point]');
    if (removeButton) removeButton.onclick = () => removePoint();
    const removeDuctButton = q<HTMLButtonElement>('[data-duct-remove]');
    if (removeDuctButton) removeDuctButton.onclick = () => removeChosen();
    const planButton = q<HTMLButtonElement>('[data-duct-open-plan]');
    if (planButton && duct) planButton.onclick = () => host.openPlan?.(duct.id);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-item]')) button.onclick = () => select(button.dataset.ductItem);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-preset]:not([disabled])')) button.onclick = () => {
      kind = button.dataset.ductPreset as DuctPresetId;
      say(kind === 'cross' ? 'Tracez le conduit et finissez-le sur un autre conduit : il s’y raccorde par le côté.' : undefined, 'info');
      render();
    };
    const hatchSelect = q<HTMLSelectElement>('[data-duct-hatch-ends]');
    if (hatchSelect) hatchSelect.onchange = () => { hatchEnds = hatchSelect.value as typeof hatchEnds; };
    const riseSelect = q<HTMLSelectElement>('[data-duct-rise]');
    if (riseSelect) riseSelect.onchange = () => { rise = Number(riseSelect.value); };
    const capSelect = q<HTMLSelectElement>('[data-duct-cap-end]');
    if (capSelect) capSelect.onchange = () => { capEnd = Number(capSelect.value) as 0 | 1; };
    const levelSelect = q<HTMLSelectElement>('[data-duct-point-level]');
    if (levelSelect && point !== undefined) {
      const index = point;
      levelSelect.onchange = () => setLevel(index, Number(levelSelect.value));
    }
    const fallButton = q<HTMLButtonElement>('[data-duct-add-fall]');
    if (fallButton) fallButton.onclick = () => {
      picking = picking?.what === 'fall' ? undefined : { what: 'fall' };
      say(picking ? 'Cliquez sur le conduit choisi, là où R-01 doit tomber (Échap : annuler).' : undefined, 'info');
      render();
    };
    const grateButton = q<HTMLButtonElement>('[data-duct-add-grate]');
    if (grateButton) grateButton.onclick = () => {
      picking = picking?.what === 'grate' ? undefined : { what: 'grate' };
      say(picking ? 'Cliquez sur le conduit choisi, là où l’ouvrir vers le haut (Échap : annuler).' : undefined, 'info');
      render();
    };
    for (const box of element.querySelectorAll<HTMLInputElement>('[data-duct-grate]')) box.onchange = () => setGrate(Number(box.dataset.ductGrate), box.checked);
    for (const box of element.querySelectorAll<HTMLInputElement>('[data-duct-fan]')) box.onchange = () => setFan(Number(box.dataset.ductFan), box.checked);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-add-jump]')) button.onclick = () => {
      const end = Number(button.dataset.ductAddJump) as 0 | 1;
      picking = picking?.what === 'teleport' && picking.end === end ? undefined : { what: 'teleport', end };
      say(picking ? 'Cliquez dans la vue le point d’un autre conduit où R-01 ressort (Échap : annuler).' : undefined, 'info');
      render();
    };
    for (const select of element.querySelectorAll<HTMLSelectElement>('[data-duct-fall-to]')) select.onchange = () => setFallTo(Number(select.dataset.ductFallTo), select.value);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-fall-remove]')) button.onclick = () => removeFall(Number(button.dataset.ductFallRemove));
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-jump-remove]')) button.onclick = () => removeJump(Number(button.dataset.ductJumpRemove) as 0 | 1);
    // The chosen duct's dress (lot CD-5): its twins through a teleport follow (restyleDuct).
    const restyle = (make: (storeyOnly: FloorPlan, id: string) => { plan: FloorPlan } | { reason: string }) => {
      const current = chosen();
      if (current) edit(current.storey ?? 0, storeyOnly => make(storeyOnly, current.id));
      refresh();
    };
    const chosenLook = q<HTMLSelectElement>('[data-duct-chosen-look]');
    if (chosenLook) chosenLook.onchange = () => restyle((storeyOnly, id) => ({ plan: restyleDuct(storeyOnly, id, { look: chosenLook.value as DuctLook }) }));
    const chosenLight = q<HTMLInputElement>('[data-duct-chosen-light]');
    if (chosenLight) chosenLight.onchange = () => restyle((storeyOnly, id) => ({ plan: restyleDuct(storeyOnly, id, { light: chosenLight.checked }) }));
    const chosenFill = q<HTMLSelectElement>('[data-duct-chosen-fill]');
    if (chosenFill) chosenFill.onchange = () => restyle((storeyOnly, id) => ({ plan: restyleDuct(storeyOnly, id, { fill: chosenFill.value as DuctFill | 'none' }) }));
    const chosenLeds = q<HTMLInputElement>('[data-duct-chosen-leds]');
    if (chosenLeds) chosenLeds.onchange = () => restyle((storeyOnly, id) => ({ plan: restyleDuct(storeyOnly, id, { leds: chosenLeds.checked }) }));
    const chosenHeight = q<HTMLSelectElement>('[data-duct-chosen-height]');
    if (chosenHeight) chosenHeight.onchange = () => restyle((storeyOnly, id) => setDuctHeight(storeyOnly, id, Number(chosenHeight.value)));
    for (const select of element.querySelectorAll<HTMLSelectElement>('[data-duct-key]')) select.onchange = () => setEnd(Number(select.dataset.ductKey) as 0 | 1, 'key', select.value);
    const keySelect = q<HTMLSelectElement>('[data-duct-key-item]');
    if (keySelect) keySelect.onchange = () => { keyItem = keySelect.value; };
    for (const select of element.querySelectorAll<HTMLSelectElement>('[data-duct-end]')) select.onchange = () => setEnd(Number(select.dataset.ductEnd) as 0 | 1, select.value as EndKind);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-duct-automate]')) button.onclick = () => {
      const current = chosen();
      const room = host.room();
      if (!current || !room) return;
      const base = `plan-duct-${current.id}-hatch-${Number(button.dataset.ductAutomate) + 1}`;
      const entity = room.entities.find(item => item.id === base || item.id === `${base}-e${current.storey ?? 0}`);
      if (entity) host.automate?.(entity.id, 'do');
    };
  }

  /** The settings of the kind of the next duct (lot CD-2). */
  function kindSettings() {
    if (kind === 'locked') {
      if (hatchEnds === 'both') hatchEnds = 'end';
      if (!keyItem || !keyItems().some(item => item.id === keyItem)) keyItem = keyItems()[0]?.id ?? '';
      const ends = `<label class="duct-row">Trappe <select data-duct-hatch-ends>${([['end', 'à l’arrivée'], ['start', 'au départ']] as const).map(([value, label]) => `<option value="${value}"${value === hatchEnds ? ' selected' : ''}>${label}</option>`).join('')}</select></label>`;
      if (!keyItem) return `${ends}<small class="duct-fit" data-duct-no-key>Posez d’abord une clé ou une disquette dans la salle (Catalogue › Objets) : sans elle, la trappe reste commandée.</small>`;
      return `${ends}<label class="duct-row">Objet <select data-duct-key-item>${keyChoices(keyItem)}</select></label><small class="duct-fit">Un lecteur jaune, à côté de la trappe côté pièce : R-01 y pose l’objet et la trappe s’ouvre.</small>`;
    }
    if (kind === 'auto') return `<label class="duct-row">Trappe <select data-duct-hatch-ends>${([['end', 'à l’arrivée'], ['start', 'au départ'], ['both', 'aux deux bouts']] as const).map(([value, label]) => `<option value="${value}"${value === hatchEnds ? ' selected' : ''}>${label}</option>`).join('')}</select></label><small class="duct-fit">Elle s’ouvre quand R-01 arrive à moins d’un mètre, et se referme derrière lui.</small>`;
    if (kind === 'hatch') return `<label class="duct-row">Trappe <select data-duct-hatch-ends>${([['end', 'à l’arrivée'], ['start', 'au départ'], ['both', 'aux deux bouts']] as const).map(([value, label]) => `<option value="${value}"${value === hatchEnds ? ' selected' : ''}>${label}</option>`).join('')}</select></label><small class="duct-fit">Elle s’ouvre sur un signal : ⚡ sur le conduit posé ouvre « Automatiser ».</small>`;
    if (kind === 'climb') return `<label class="duct-row">L’arrivée <select data-duct-rise>${[1, 0.75, 0.5, 0.25, -0.25, -0.5, -0.75, -1].map(value => `<option value="${value}"${value === rise ? ' selected' : ''}>${value > 0 ? 'monte' : 'descend'} de ${Math.round(Math.abs(value) * 100)} cm</option>`).join('')}</select></label><small class="duct-fit">Rampe jusqu’à 30 cm, marches au-dessus, sur le dernier côté (il lui faut de la longueur).</small>`;
    if (kind === 'dead-end') return `<label class="duct-row">Bout fermé <select data-duct-cap-end><option value="1"${capEnd === 1 ? ' selected' : ''}>à l’arrivée</option><option value="0"${capEnd === 0 ? ' selected' : ''}>au départ</option></select></label><small class="duct-fit">Un bout fermé peut finir hors des pièces ; une téléportation pourra en partir.</small>`;
    if (kind === 'fall') return '<small class="duct-fit">Une fois posé, cliquez sur le conduit là où R-01 tombe : dans la pièce s’il y a 50 cm dessous, sinon le noir (déconnexion, ou un conduit choisi).</small>';
    if (kind === 'teleport') return '<small class="duct-fit">Son arrivée est fermée ; une fois posé, cliquez le point d’un autre conduit où R-01 ressort.</small>';
    if (kind === 'cross') return '<small class="duct-fit">Finissez le conduit sur le côté d’un autre conduit : il s’y raccorde.</small>';
    return '';
  }
  /** The chosen duct's holes in its floor (« Chute ») and the teleports of its closed ends (lot CD-2b). */
  function fallsAndJumps(whole: FloorPlan, duct: PlanDuct) {
    const others = storeyPlan(whole, duct.storey ?? 0).ducts.filter(item => item.id !== duct.id);
    const holes = (duct.openings ?? []).map((opening, index) => ({ opening, index })).filter(item => item.opening.face === 'bottom');
    const falls = holes.map(({ opening, index }) => `<div class="duct-row" data-duct-fall="${index}"><span>Trou côté ${opening.side + 1}</span><select data-duct-fall-to="${index}" title="Sans pièce dessous : le noir. Déconnexion (retour au départ) ou un conduit où R-01 ressort"><option value="">noir : déconnexion</option>${others.map(item => `<option value="${escape(item.id)}"${opening.to === item.id ? ' selected' : ''}>vers ${escape(item.id)}</option>`).join('')}</select><button type="button" data-duct-fall-remove="${index}" title="Retirer ce trou">×</button></div>`).join('');
    const jumps = ([0, 1] as const).filter(end => duct.capped?.[end]).map(end => {
      const jump = whole.portals.find(item => item.from === duct.id && item.fromEnd === end);
      return jump
        ? `<div class="duct-row" data-duct-jump="${end}"><span>${end ? 'Arrivée' : 'Départ'} → ${escape(jump.to)}</span><button type="button" data-duct-jump-remove="${end}" title="Retirer cette téléportation">×</button></div>`
        : `<button type="button" data-duct-add-jump="${end}" aria-pressed="${picking?.what === 'teleport' && picking.end === end}" title="Puis cliquez dans la vue le point d’un autre conduit où R-01 ressort">+ Téléportation depuis ${end ? 'l’arrivée' : 'le départ'}</button>`;
    }).join('');
    return `<h5 class="route-group">Chute et téléportation</h5>${falls}
      <button type="button" data-duct-add-fall aria-pressed="${picking?.what === 'fall'}" title="Puis cliquez sur le conduit, là où R-01 tombe">+ Trou au fond</button>
      ${jumps || '<small class="duct-fit">Une téléportation part d’un bout fermé : passez un bout en « Fermé ».</small>'}`;
  }
  /**
   * Openings in the roof (a grate to see through, or an open hatch) and fans across a side (PL-14b,
   * PL-21): set here since the plan 2D only shows the ducts (greg 2026-12-12).
   */
  function gratesAndFans(duct: PlanDuct) {
    const tops = (duct.openings ?? []).map((opening, index) => ({ opening, index })).filter(item => item.opening.face === 'top');
    const rows = tops.map(({ opening, index }) => `<div class="duct-row" data-duct-top="${index}"><span>Ouverture en haut, côté ${opening.side + 1}</span><label class="duct-check" title="Une grille : on voit à travers, R-01 ne passe pas"><input type="checkbox" data-duct-grate="${index}"${opening.grate ? ' checked' : ''}> Grille</label><button type="button" data-duct-fall-remove="${index}" title="Retirer cette ouverture">×</button></div>`).join('');
    const fans = duct.points.slice(1).map((_, side) => `<label class="duct-check" title="Un ventilateur au milieu du côté bloque le conduit ; un signal l’arrête et l’écarte contre la paroi (à câbler dans Automatiser)"><input type="checkbox" data-duct-fan="${side}"${duct.fans?.includes(side) ? ' checked' : ''}> Ventilateur${duct.points.length > 2 ? ` côté ${side + 1}` : ''}</label>`).join('');
    return `<h5 class="route-group">Grilles et ventilateurs</h5>${rows}
      <button type="button" data-duct-add-grate aria-pressed="${picking?.what === 'grate'}" title="Puis cliquez sur le conduit, là où l’ouvrir vers le haut">+ Ouverture en haut</button>
      ${fans}`;
  }
  /** An opening in the chosen duct's roof, a grate at first, at a point of the plan. */
  function addGrate(at: Point) {
    const duct = chosen();
    if (!duct) return;
    const found = sideAt(duct.points, at);
    if (!found) {
      say('Cliquez sur le conduit choisi, là où l’ouvrir vers le haut.');
      return;
    }
    const openings = [...(duct.openings ?? []), { side: found.side, at: found.at, face: 'top' as const, grate: true }];
    if (edit(duct.storey ?? 0, storeyOnly => setDuctOpenings(storeyOnly, duct.id, openings))) {
      picking = undefined;
      say('Grille posée dans le toit du conduit : décochez « Grille » pour une ouverture libre.', 'info');
    }
  }
  function setGrate(index: number, grate: boolean) {
    const duct = chosen();
    if (!duct?.openings) return;
    const openings = duct.openings.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...(grate ? { grate: true } : {}) };
      if (!grate) delete (next as { grate?: unknown }).grate;
      return next;
    });
    edit(duct.storey ?? 0, storeyOnly => setDuctOpenings(storeyOnly, duct.id, openings));
    refresh();
  }
  function setFan(side: number, on: boolean) {
    const duct = chosen();
    if (!duct) return;
    const fans = [...new Set([...(duct.fans ?? []).filter(item => item !== side), ...(on ? [side] : [])])].sort((a, b) => a - b);
    edit(duct.storey ?? 0, storeyOnly => {
      const { fans: _old, ...rest } = storeyOnly.ducts.find(item => item.id === duct.id) ?? duct;
      void _old;
      return { plan: { ...storeyOnly, ducts: storeyOnly.ducts.map(item => item.id === duct.id ? (fans.length ? { ...rest, fans } : rest) : item) } };
    });
    refresh();
  }
  /** A hole in the chosen duct's floor at a point of the plan (lot CD-2b). */
  function addFall(at: Point) {
    const duct = chosen();
    if (!duct) return;
    const found = sideAt(duct.points, at);
    if (!found) {
      say('Cliquez sur le conduit choisi, là où R-01 doit tomber.');
      return;
    }
    const openings = [...(duct.openings ?? []), { side: found.side, at: found.at, face: 'bottom' as const }];
    if (edit(duct.storey ?? 0, storeyOnly => setDuctOpenings(storeyOnly, duct.id, openings))) {
      picking = undefined;
      say('Trou posé : R-01 tombe dans la pièce s’il y a 50 cm dessous, sinon dans le noir (déconnexion, ou un conduit choisi).', 'info');
    }
  }
  function setFallTo(index: number, to: string) {
    const duct = chosen();
    if (!duct?.openings) return;
    const openings = duct.openings.map((item, at) => {
      if (at !== index) return item;
      const next = { ...item, ...(to ? { to } : {}) };
      if (!to) delete (next as { to?: unknown }).to;
      delete (next as { toAt?: unknown }).toAt;
      return next;
    });
    edit(duct.storey ?? 0, storeyOnly => setDuctOpenings(storeyOnly, duct.id, openings));
    refresh();
  }
  function removeFall(index: number) {
    const duct = chosen();
    if (!duct?.openings) return;
    edit(duct.storey ?? 0, storeyOnly => setDuctOpenings(storeyOnly, duct.id, duct.openings!.filter((_, at) => at !== index)));
    refresh();
  }
  /** A teleport from a closed end of the chosen duct to the point `at` of `to` (lot CD-2b, as the plan's PL-14d). */
  function addJump(end: 0 | 1, to: string, at: Point) {
    const duct = chosen();
    const whole = plan();
    if (!duct || !whole) return;
    const target = whole.ducts.find(item => item.id === to);
    if (!target || target.id === duct.id) {
      say('Cliquez sur un autre conduit : R-01 y ressort.');
      return;
    }
    if ((target.storey ?? 0) !== (duct.storey ?? 0)) {
      say('Vers un autre étage : réglez-le dans le plan 2D (« Départ vers » sur la fiche du conduit).');
      return;
    }
    const point: [number, number] = [snapTo(at[0], 0.05), snapTo(at[1], 0.05)];
    if (edit(duct.storey ?? 0, storeyOnly => {
      const jump = { id: nextId('teleport', storeyOnly.portals), from: duct.id, to, both: false, fromEnd: end, at: point };
      const place = portalPlacement(storeyOnly.ducts, jump);
      if ('reason' in place) return { reason: `Téléportation refusée : elle ${place.reason}` };
      return { plan: { ...storeyOnly, portals: [...storeyOnly.portals.filter(item => !(item.from === duct.id && item.fromEnd === end)), jump] } };
    })) {
      picking = undefined;
      say(`Téléportation posée : au bout fermé, R-01 ressort dans « ${to} ».`, 'info');
    }
  }
  function removeJump(end: 0 | 1) {
    const duct = chosen();
    if (!duct) return;
    edit(duct.storey ?? 0, storeyOnly => ({ plan: { ...storeyOnly, portals: storeyOnly.portals.filter(item => !(item.from === duct.id && item.fromEnd === end)) } }));
    refresh();
  }
  /** The heights offered for a point (DUCT_LEVELS), its own value kept if it is between them. */
  function levelChoices(value: number) {
    const values = [...new Set([...DUCT_LEVELS, Math.round(value * 100) / 100])].sort((a, b) => a - b);
    return values.map(item => `<option value="${item}"${Math.abs(item - value) < 1e-6 ? ' selected' : ''}>${Math.round(item * 100)} cm</option>`).join('');
  }
  type EndKind = 'open' | 'hatch' | 'auto' | 'key' | 'cap';
  const endKind = (duct: PlanDuct, end: 0 | 1): EndKind => (duct.capped?.[end] ? 'cap' : duct.hatch?.[end] ? (duct.hatchKey?.[end] ? 'key' : duct.hatchAuto?.[end] ? 'auto' : 'hatch') : 'open');
  /** The keys and floppies of the room (lot CD-4): what a hatch's reader may take. */
  const keyItems = () => (host.room()?.entities ?? []).filter(entity => !entity.structure && entity.mechanism?.type === 'item').map(entity => ({ id: entity.id, label: entity.label }));
  const keyChoices = (value: string) => keyItems().map(item => `<option value="${escape(item.id)}"${item.id === value ? ' selected' : ''}>${escape(item.label)}</option>`).join('');
  /** An end of the chosen duct opened, shut by a hatch (commanded or self-opening, CD-3), or closed (a dead end). */
  function setEnd(end: 0 | 1, value: EndKind, item?: string) {
    const duct = chosen();
    if (!duct) return;
    const key = value === 'key' ? (item || duct.hatchKey?.[end] || keyItems()[0]?.id || '') : '';
    if (value === 'key' && !key) {
      say('Posez d’abord une clé ou une disquette dans la salle (Catalogue › Objets) : le lecteur de la trappe la prendra.', 'error');
      render();
      return;
    }
    const capped: [boolean, boolean] = [Boolean(duct.capped?.[0]), Boolean(duct.capped?.[1])];
    capped[end] = value === 'cap';
    const hatch: [boolean, boolean] = [Boolean(duct.hatch?.[0]), Boolean(duct.hatch?.[1])];
    hatch[end] = value === 'hatch' || value === 'auto';
    const hatchAuto: [boolean, boolean] = [Boolean(duct.hatchAuto?.[0] && hatch[0]), Boolean(duct.hatchAuto?.[1] && hatch[1])];
    hatchAuto[end] = value === 'auto';
    const hatchKey: [string, string] = [hatch[0] ? duct.hatchKey?.[0] ?? '' : '', hatch[1] ? duct.hatchKey?.[1] ?? '' : ''];
    hatchKey[end] = key;
    hatch[end] ||= value === 'key';
    edit(duct.storey ?? 0, storeyOnly => {
      let current = storeyOnly;
      if (capped[0] !== Boolean(duct.capped?.[0]) || capped[1] !== Boolean(duct.capped?.[1])) {
        const made = setDuctLayout(current, duct.id, { capped });
        if ('reason' in made) return made;
        current = made.plan;
      }
      return { plan: { ...current, ducts: current.ducts.map(item => {
        if (item.id !== duct.id) return item;
        const next = { ...item, hatch, hatchAuto, hatchKey };
        if (!hatchKey.some(Boolean)) delete (next as { hatchKey?: unknown }).hatchKey;
        if (!hatch.some(Boolean)) delete (next as { hatch?: unknown }).hatch;
        if (!hatchAuto.some(Boolean)) delete (next as { hatchAuto?: unknown }).hatchAuto;
        if (!capped.some(Boolean)) delete (next as { capped?: unknown }).capped;
        return next;
      }) } };
    }, value === 'auto' || value === 'key' ? `plan-duct-${duct.id}-hatch-${end + 1}` : undefined);
    refresh();
  }

  function refresh() {
    if (selected && !chosen()) {
      selected = undefined;
      point = undefined;
    }
    render();
    drawGuides();
  }

  function select(id: string | undefined) {
    selected = id;
    point = undefined;
    drawing = undefined;
    picking = undefined;
    if (id) say(undefined);
    refresh();
  }

  function setLevel(index: number, level: number) {
    const duct = chosen();
    if (!duct) return;
    const levels = ductLevels(duct).map((value, at) => (at === index ? clampLevel(level) : value));
    if (edit(duct.storey ?? 0, storey => setDuctLayout(storey, duct.id, { levels }))) say(undefined);
    refresh();
  }

  /** The chosen duct taken out of the plan (lot CD-6), on the whole building (teleports between storeys too). */
  function removeChosen() {
    const duct = chosen();
    const whole = plan();
    const room = host.room();
    if (!duct || !whole || !room) return;
    try {
      if (!host.commitPlan(applyFloorPlan(room, removeDuct(whole, duct.id)))) return;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      render();
      return;
    }
    selected = undefined;
    point = undefined;
    say(`Conduit « ${duct.id} » supprimé (Ctrl+Z pour revenir).`, 'info');
    refresh();
  }

  function removePoint() {
    const duct = chosen();
    if (!duct || point === undefined) return;
    const index = point;
    if (edit(duct.storey ?? 0, storey => removeDuctPoint(storey, duct.id, index))) point = undefined;
    refresh();
  }

  function finish() {
    if (!drawing || drawing.points.length < 2) return;
    const { storey, points } = drawing;
    const before = new Set(ducts().map(item => item.id));
    let reason: string | undefined;
    const next = edit(storey, storeyOnly => {
      const last = points.length - 1;
      const hatches: [boolean, boolean] | undefined = kind === 'hatch' || kind === 'auto' || kind === 'locked' ? [hatchEnds !== 'end', hatchEnds !== 'start'] : undefined;
      const drawn = drawing!.levels.some(value => Math.abs(value) > 1e-6) ? [...drawing!.levels] : undefined;
      const levels = kind === 'climb' ? points.map((_, index) => (rise > 0 ? (index === last ? rise : 0) : (index === last ? 0 : -rise))) : drawn;
      const capped: [boolean, boolean] | undefined = kind === 'dead-end' ? [capEnd === 0, capEnd === 1] : kind === 'teleport' ? [false, true] : undefined;
      const made = interpretDuct(storeyOnly, points, hatches, height, 0, { look, light, ...(levels ? { levels } : {}), ...(capped ? { capped } : {}) });
      // Lot CD-3: the hatches of an « Ouverture automatique » open as R-01 comes.
      // Lot CD-4: the hatch of a « Clé ou disquette » takes the object chosen (none yet: commanded).
      const hatchExtra = kind === 'auto' && hatches ? { hatchAuto: hatches } : kind === 'locked' && hatches && keyItem ? { hatchKey: hatches.map(on => (on ? keyItem : '')) as [string, string] } : undefined;
      // Lot CONDUITS-2: its insides.
      const inside = { ...(fill !== 'none' ? { fill } : {}), ...(leds ? { leds: true as const } : {}) };
      const extra = hatchExtra || fill !== 'none' || leds ? { ...hatchExtra, ...inside } : undefined;
      if (made.kind === 'duct') return { plan: extra ? { ...made.plan, ducts: made.plan.ducts.map(item => (before.has(item.id) ? item : { ...item, ...extra })) } : made.plan };
      reason = made.kind === 'invalid' ? made.reason : 'Conduit impossible ainsi.';
      return { reason };
    });
    if (next) {
      drawing = undefined;
      selected = next.ducts.find(item => !before.has(item.id))?.id;
      point = undefined;
      say('Conduit posé : glissez ses boules pour l’ajuster (Ctrl+Z pour revenir).', 'info');
      // Lot CD-2b: a fall or a teleport asks at once for its click in the view.
      if (kind === 'fall') {
        picking = { what: 'fall' };
        say('Conduit posé. Cliquez sur lui, là où R-01 doit tomber (Échap : plus tard).', 'info');
      } else if (kind === 'teleport') {
        picking = { what: 'teleport', end: 1 };
        say('Conduit posé, son arrivée fermée. Cliquez le point d’un autre conduit où R-01 ressort (Échap : plus tard).', 'info');
      }
    } else if (reason) say(reason);
    refresh();
  }

  function cancel() {
    drawing = undefined;
    hover = undefined;
    say(undefined);
    refresh();
  }

  /** The duct a click in the view falls on (its shell, hatch, ramp…), if any. */
  function ductUnder(x: number, y: number): string | undefined {
    const whole = plan();
    if (!whole) return undefined;
    const { origin, direction } = ray(x, y);
    const hit = surfaceHit(host.surfaces(), origin, direction);
    const found = hit ? planElementOf(whole, hit.entity) : undefined;
    return found?.kind === 'duct' ? found.id : undefined;
  }

  return {
    element,
    get open() { return open; },
    get selected() { return selected; },
    /** The tool's part of the « Outils » side is shown (or hidden): its points show in the view with it. */
    setOpen(on: boolean) {
      if (open === on) return;
      open = on;
      if (!on) {
        drawing = undefined;
        press = undefined;
        drag = undefined;
        hover = undefined;
        host.guides([]);
        host.handles?.([]);
      }
      refresh();
    },
    select,
    roomChanged() {
      if (open && !drag) refresh();
    },
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey) return false;
      if (drawing) {
        if (event.detail >= 2 && drawing.points.length >= 2) {
          finish();
          return true;
        }
        const found = floorAt(event.clientX, event.clientY);
        if (!found) {
          say('Cliquez sur le sol d’une pièce, ou dehors.');
          refresh();
          return true;
        }
        if (!drawing.points.length && !drawing.fixed) drawing.storey = found.storey;
        const added = squareCorner(drawing.points.at(-1), found.at);
        // The last point clicked again (lot CD-7): the duct is done, as with Entrée.
        if (!added.length) {
          if (drawing.points.length >= 2) finish();
          return true;
        }
        if (drawing.points.length + added.length > 16) {
          say('Un conduit a au plus 16 points : Entrée pour le terminer.');
          refresh();
          return true;
        }
        drawing.points.push(...added);
        drawing.levels.push(...added.map(() => drawing!.level));
        say(drawing.points.length < 2 ? 'Cliquez le point suivant : les coins se posent à angle droit. Page↑ Page↓ : monter ou descendre le point suivant.' : 'Entrée ou double-clic pour terminer, Échap pour annuler. Page↑ Page↓ : hauteur du point suivant.', 'info');
        refresh();
        return true;
      }
      if (picking && chosen()) {
        const whole = plan()!;
        const current = chosen()!;
        const { origin, direction } = ray(event.clientX, event.clientY);
        if (picking.what === 'fall' || picking.what === 'grate') {
          // On the duct's roof, at its first point's height.
          const roof = ductBase(whole, current) + (ductLevels(current)[0] ?? 0) + ductHeight(current) + DUCT.shell;
          const at = onLevel(origin, direction, roof, 0.05);
          if (at && picking.what === 'fall') addFall(at);
          else if (at) addGrate(at);
        } else {
          const end = picking.end;
          const target = ductUnder(event.clientX, event.clientY);
          const hit = surfaceHit(host.surfaces(), origin, direction);
          if (target && hit) addJump(end, target, [hit.at[0], hit.at[2]]);
          else say('Cliquez sur un autre conduit : R-01 y ressort.');
        }
        refresh();
        return true;
      }
      const grabbed = grabAt(event.clientX, event.clientY);
      const duct = chosen();
      if (grabbed && duct) {
        if (grabbed.whole) {
          event.target.setPointerCapture(event.pointerId);
          const centre = ductCentre(ductHandles(plan()!, duct));
          drag = { pointer: event.pointerId, index: -1, whole: true, start: [snapTo(centre[0], step()), snapTo(centre[2], step())], lifted: false, moved: false };
          point = undefined;
          say(undefined);
          refresh();
          return true;
        }
        // Ctrl+clic on a cross: the point back on the floor.
        if ((event.ctrlKey || event.metaKey) && grabbed.insert === undefined) {
          point = grabbed.index;
          setLevel(grabbed.index, 0);
          return true;
        }
        event.target.setPointerCapture(event.pointerId);
        const start: Point = grabbed.insert === undefined ? duct.points[grabbed.index]! : (() => {
          const a = duct.points[grabbed.insert]!;
          const b = duct.points[grabbed.insert + 1]!;
          return [snapTo((a[0] + b[0]) / 2, step()), snapTo((a[1] + b[1]) / 2, step())] as Point;
        })();
        drag = { pointer: event.pointerId, index: grabbed.index, ...(grabbed.insert !== undefined ? { insert: grabbed.insert } : {}), start, lifted: false, moved: false };
        point = grabbed.index;
        say(undefined);
        refresh();
        return true;
      }
      const under = ductUnder(event.clientX, event.clientY);
      if (under) {
        select(under);
        return true;
      }
      // Lot CD-7: the floor (or the void around the rooms) pressed lays a new duct at once, no
      // button first; Maj + clic keeps sliding the view.
      if (picking || event.shiftKey) return false;
      const found = floorAt(event.clientX, event.clientY);
      if (!found) return false;
      event.target.setPointerCapture(event.pointerId);
      selected = undefined;
      point = undefined;
      const storey = drawStorey ?? found.storey;
      drawing = { storey, ...(drawStorey !== undefined ? { fixed: true } : {}), points: [found.at], levels: [0], level: 0 };
      press = { pointer: event.pointerId, x: event.clientX, y: event.clientY, straight: false };
      hover = undefined;
      say('Glissez pour un conduit droit, ou lâchez et cliquez les points suivants.', 'info');
      refresh();
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      if (!open) return false;
      // Lot CD-7: the press dragged is a straight duct, along the axis the pointer follows most.
      if (press && event.pointerId === press.pointer && drawing) {
        if (!press.straight && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) press.straight = true;
        if (press.straight) {
          const whole = plan();
          const { origin, direction } = ray(event.clientX, event.clientY);
          const start = drawing.points[0]!;
          const at = whole && onLevel(origin, direction, storeyElevation(whole, drawing.storey), step());
          if (at) hover = Math.abs(at[0] - start[0]) >= Math.abs(at[1] - start[1]) ? [at[0], start[1]] : [start[0], at[1]];
          drawGuides();
        }
        return true;
      }
      const whole = plan();
      const duct = chosen();
      if (drag && event.pointerId === drag.pointer && whole && duct) {
        const { origin, direction } = ray(event.clientX, event.clientY);
        if (drag.whole) {
          const centre = ductCentre(ductHandles(whole, duct));
          const level = onLevel(origin, direction, centre[1], step());
          if (level) {
            drag.to = level;
            drag.moved = true;
          }
          drawGuides();
          return true;
        }
        const { points, levels } = shownShape(duct);
        const handle = ductHandles(whole, duct, points, levels)[drag.index]!;
        const lift = ductBase(whole, duct) + ductHeight(duct) + DUCT.shell + HANDLE_LIFT;
        if (event.shiftKey || drag.lock === 1) {
          const value = alongAxis(origin, direction, handle, 1, 0.05);
          if (value !== undefined) {
            drag.level = clampLevel(value - lift);
            drag.lifted = drag.moved = true;
          }
        } else {
          drag.lifted = false;
          const level = onLevel(origin, direction, handle[1], step());
          if (level) {
            // X or Z pressed while dragging (lot POINTS-1): the point keeps its other coordinate.
            const from = drag.insert === undefined ? duct.points[drag.index]! : drag.start;
            drag.to = drag.lock === 0 ? [level[0], from[1]] : drag.lock === 2 ? [from[0], level[1]] : level;
            drag.moved = true;
          }
        }
        drawGuides();
        return true;
      }
      // Drawing, or ready to (lot CD-7: nothing chosen), the cross follows the pointer.
      if ((drawing || (!selected && !picking)) && !event.buttons) {
        const before = hover;
        hover = floorAt(event.clientX, event.clientY)?.at;
        if (hover?.[0] !== before?.[0] || hover?.[1] !== before?.[1]) drawGuides();
      }
      return false;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (press && event.pointerId === press.pointer) {
        const done = press;
        press = undefined;
        if (!keep) {
          cancel();
          return true;
        }
        const start = drawing?.points[0];
        // Dragged far enough: the straight duct is laid at once (one undo step).
        if (done.straight && drawing && start && hover && Math.hypot(hover[0] - start[0], hover[1] - start[1]) >= DUCT.width - 1e-6) {
          drawing.points.push([hover[0], hover[1]]);
          drawing.levels.push(drawing.level);
          hover = undefined;
          finish();
          // Refused (its reason shown): nothing half-drawn stays behind.
          if (drawing) {
            drawing = undefined;
            refresh();
          }
          return true;
        }
        hover = undefined;
        say(done.straight ? 'Trop court pour un conduit : cliquez le point suivant, ou glissez plus loin.' : 'Cliquez le point suivant : les coins se posent à angle droit. Double-clic ou Entrée pour finir, Échap pour annuler.', done.straight ? 'error' : 'info');
        refresh();
        return true;
      }
      if (!drag || event.pointerId !== drag.pointer) return false;
      const done = drag;
      drag = undefined;
      const duct = chosen();
      if (!keep || !duct || (!done.moved && done.insert === undefined)) {
        refresh();
        return true;
      }
      const storey = duct.storey ?? 0;
      if (done.whole) {
        const [dx, dz] = done.to ? [done.to[0] - done.start[0], done.to[1] - done.start[1]] : [0, 0];
        if (Math.abs(dx) > 1e-6 || Math.abs(dz) > 1e-6) edit(storey, storeyOnly => moveDuct(storeyOnly, duct.id, dx, dz));
        refresh();
        return true;
      }
      const ok = edit(storey, storeyOnly => {
        let current = storeyOnly;
        let index = done.index;
        if (done.insert !== undefined) {
          const added = insertDuctPoint(current, duct.id, done.insert, done.start);
          if ('reason' in added) return added;
          current = added.plan;
          index = added.index;
        }
        if (done.to && (done.to[0] !== done.start[0] || done.to[1] !== done.start[1])) {
          const moved = moveDuctPoint(current, duct.id, index, done.to);
          if ('reason' in moved) return moved;
          current = moved.plan;
        }
        if (done.level !== undefined) {
          const now = current.ducts.find(item => item.id === duct.id)!;
          const levels = ductLevels(now).map((value, at) => (at === index ? done.level! : value));
          const lifted = setDuctLayout(current, duct.id, { levels });
          if ('reason' in lifted) return lifted;
          current = lifted.plan;
        }
        return { plan: current };
      });
      if (!ok && done.insert !== undefined) point = undefined;
      refresh();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!open) return false;
      const key = event.key.toLowerCase();
      if (drawing) {
        if (key === 'enter') finish();
        else if (key === 'escape') cancel();
        else if (key === 'backspace') {
          drawing.points.pop();
          drawing.levels.pop();
          refresh();
        } else {
          // Page↑ / Page↓: the next point higher or lower (lot CONDUITS-1, the Lab's keys of points).
          const nudge = nudgeOf(event);
          if (!nudge || nudge.axis !== 1) return false;
          drawing.level = clampLevel(drawing.level + nudge.delta);
          say(`Point suivant à ${metres(drawing.level)} du sol.`, 'info');
          refresh();
        }
        return true;
      }
      // X, Y or Z while dragging a point (lot POINTS-1): it is held on that axis (again: free).
      const lock = drag && !drag.whole && !event.ctrlKey && !event.metaKey ? lockOf(key) : undefined;
      if (drag && lock !== undefined) {
        drag.lock = toggledLock(drag.lock, lock);
        say(drag.lock === undefined ? undefined : `Point tenu sur l’axe ${AXIS_NAMES[drag.lock]} (${AXIS_NAMES[drag.lock]} encore : libre).`, 'info');
        drawGuides();
        return true;
      }
      // Page↑ / Page↓: the chosen point up or down 5 cm (Alt: 1 cm), seen from above too; arrows: X and Z.
      const duct = chosen();
      const nudge = nudgeOf(event);
      if (duct && point !== undefined && nudge && !drag && !event.ctrlKey && !event.metaKey) {
        const index = point;
        if (nudge.axis === 1) {
          setLevel(index, (ductLevels(duct)[index] ?? 0) + nudge.delta);
          return true;
        }
        {
          const from = duct.points[index]!;
          const to: Point = nudge.axis === 0 ? [Math.round((from[0] + nudge.delta) * 1000) / 1000, from[1]] : [from[0], Math.round((from[1] + nudge.delta) * 1000) / 1000];
          edit(duct.storey ?? 0, storey => moveDuctPoint(storey, duct.id, index, to));
          refresh();
          return true;
        }
      }
      if (selected && point !== undefined && (key === 'delete' || key === 'backspace')) {
        removePoint();
        return true;
      }
      // No point chosen: Suppr takes the whole duct out (lot CD-6).
      if (selected && point === undefined && key === 'delete') {
        removeChosen();
        return true;
      }
      if (picking && key === 'escape') {
        picking = undefined;
        say(undefined);
        refresh();
        return true;
      }
      if (selected && key === 'escape') {
        select(undefined);
        return true;
      }
      return false;
    },
  };
}
