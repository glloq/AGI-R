import { isWindow } from '../../content/windows';
import { doorClimbs, doorPlacement, ductThrough, floorPlanEntities, LAMP_LOOK_SPECS, leadsNowhere, partitionBoxes, planLamps, planSegments, roomArea, roomAt, roomRects, THEME_LIGHTS, type OpeningKind, type WallRun } from '../../content/floor-plan';
import { roomFloorY } from '../../content/room-rects';
import { stairsShape } from '../../content/floor-plan-storeys';
import { ductClimbs, ductElevation, ductEnds, ductLevels, sideClimb, ductFootprint, ductMiddle, ductRamps, ductWidth, DUCT, openingPlaces, portalArrow } from '../../content/floor-plan-ducts';
import type { Stroke } from '../../content/floor-plan-ops';
import type { FloorPlan } from '../../content/room';
import { collisionBodies } from '../../content/collision-bodies';
import { isWear, type Route } from '../../content/route-schema';
import { ROUTE_HEX, WEAR_HEX } from '../../rendering/floor-line-mesh';
import { TUBE_HEX } from '../../rendering/tube-mesh';
import { toScreen, type CanvasSize, type PlanView } from './view';

/** What the plan shows besides the plan itself: selection, hover, the stroke being drawn. */
export interface PlanOverlay {
  readonly step: number;
  /** The storey under the one drawn (PL-5): its rooms and walls in watermark, to line walls up. */
  readonly below?: FloorPlan;
  readonly selection?: { kind: 'room' | 'door' | 'pillar' | 'partition' | 'duct' | 'portal' | 'lamp' | 'stairs'; id: string; point?: number; spot?: { side: number; at: number } | undefined } | { kind: 'wall'; run: WallRun };
  /** Whether the ceiling lights are drawn (the « Lumière » panel or the lamp tool). */
  readonly lights?: boolean;
  /** The lamp the lamp tool would place under the pointer (green: it may). */
  readonly lamp?: { readonly x: number; readonly z: number; readonly ok: boolean };
  /** The pillar the pillar tool would place under the pointer (green: it may). */
  readonly pillar?: { readonly x: number; readonly z: number; readonly size: number; readonly ok: boolean };
  /** The pen stroke in progress (or the opening under the pointer before a click). */
  readonly stroke?: Stroke;
  /** Ground points of the stroke, to draw the line of a partition. */
  readonly from?: readonly [number, number];
  readonly to?: readonly [number, number];
  /** Corners clicked so far for a room of any shape, and the corner under the pointer. */
  readonly path?: readonly (readonly [number, number])[];
  /** What closing the path now would give (green) or why not (red). */
  readonly pathResult?: Stroke;
  /** The path is an interior wall (open, as thick as the walls), not a room. */
  readonly pathInterior?: boolean;
  /** The path is a ventilation duct (PL-10): drawn as wide as the duct. */
  readonly pathDuct?: boolean;
  /** A teleport being dragged from one duct (PL-11): green over a duct it may join, red elsewhere. */
  readonly portalDrag?: { readonly from: readonly [number, number]; readonly to: readonly [number, number]; readonly ok: boolean };
  /**
   * Links to other storeys (PL-6b, PL-6c; greg's answer 121): a mark at a dead end that leads to
   * another storey, or where R-01 arrives from one, with its text; `hole`, the shaft of a fall.
   */
  readonly storeyLinks?: readonly { readonly at: readonly [number, number]; readonly text: string; readonly hole?: { readonly x: number; readonly z: number; readonly width: number; readonly depth: number } }[];
  /**
   * Resource Monitor (docs/51 § 8): each room filled with the colour of its use of the budget and
   * labelled with its percentage instead of its size. Read-only: no tool reads it.
   */
  /** Floor lines, cables and pipes of the room (valid ones, docs/54 and 55), seen from above. */
  readonly routes?: readonly Route[];
  /**
   * The room's objects (greg 2026-12-12), each as its footprint: centre, size on the ground, free
   * turn (degrees), colour. Drawn under the walls, outlined, so that the room's space reads at once.
   */
  readonly objects?: readonly PlanObject[];
  readonly resources?: {
    readonly rooms: ReadonlyMap<string, { readonly state: ResourceShade; readonly text: string }>;
    /** The room whose scenario costs the most: outlined, dashed. */
    readonly critical?: string;
  };
}

/** States of the Resource Monitor's colour code (content/resources/metrics.ts). */
export type ResourceShade = 'unknown' | 'free' | 'optimal' | 'watch' | 'near' | 'over';
export const RESOURCE_SHADES: Readonly<Record<ResourceShade, string>> = {
  unknown: '#59646b', free: '#4f6f8f', optimal: '#3e9a5b', watch: '#c9a227', near: '#d9792b', over: '#c8453c',
};

const ROOM_COLOURS = ['#3f6274', '#5b6f4f', '#6e5a7a', '#7a6248', '#4f6f74', '#6d6d4b', '#55607d', '#7a4f5c'];
const OPENING_COLOURS: Record<OpeningKind, string> = { passage: '#f2a541', door: '#b0673a', sliding: '#c98b4a', arch: '#7fd0e6', crawl: '#e6d27f', window: '#8fc7ff' };
const VALID = '#6fd08c';
const INVALID = '#e0605a';
const fixed = (value: number) => Number(value.toFixed(2));

/** Above this height (m), a tube is drawn dashed: overhead, as on a building plan. */
export const OVERHEAD = 1.2;

/** An object of the room seen from above: its footprint (see `PlanOverlay.objects`). */
export interface PlanObject {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly angle: number;
  readonly color: string;
  /** As tall as a wall (atelier Sons, lot SO-U10): filled fuller than a low object. */
  readonly tall?: boolean;
  /** Lying on the floor (a zone, a rug, a belt: docs/237): in its own colour, under the objects. */
  readonly flat?: boolean;
}

/** The objects' footprints: a pale fill in their colour, a thin outline. Writes `data-plan-objects`. */
function drawObjects(ctx: CanvasRenderingContext2D, view: PlanView, objects: readonly PlanObject[], at: (x: number, z: number) => [number, number]) {
  ctx.save();
  ctx.lineWidth = 1;
  for (const item of objects) {
    const [x, z] = at(item.x, item.z);
    const [w, d] = [Math.max(2, item.width * view.scale), Math.max(2, item.depth * view.scale)];
    ctx.save();
    ctx.translate(x, z);
    if (item.angle) ctx.rotate(-item.angle * Math.PI / 180);
    ctx.globalAlpha = item.flat ? 0.65 : item.tall ? 0.5 : 0.28;
    ctx.fillStyle = item.color;
    ctx.fillRect(-w / 2, -d / 2, w, d);
    ctx.globalAlpha = item.flat ? 0.4 : 0.85;
    ctx.strokeStyle = '#c9d4da';
    ctx.strokeRect(-w / 2, -d / 2, w, d);
    ctx.restore();
  }
  ctx.restore();
  const canvas = ctx.canvas as HTMLCanvasElement;
  if (canvas.dataset) canvas.dataset.planObjects = String(objects.length);
}

/**
 * Floor lines as bands in their colour (dashed when they are), tubes as their width seen from
 * above in theirs: solid low, dashed overhead. Writes `data-plan-routes` (how many were drawn).
 */
function drawRoutes(ctx: CanvasRenderingContext2D, view: PlanView, routes: readonly Route[], at: (x: number, z: number) => [number, number]) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const route of routes) {
    ctx.beginPath();
    if (route.profile === 'floor-line') {
      route.points.forEach(([x, z], index) => {
        const [sx, sz] = at(x, z);
        if (index) ctx.lineTo(sx, sz);
        else ctx.moveTo(sx, sz);
      });
      const wear = isWear(route);
      ctx.strokeStyle = wear ? route.tint ?? WEAR_HEX : route.style === 'hazard' ? ROUTE_HEX.yellow : ROUTE_HEX[route.color];
      ctx.globalAlpha = wear ? 0.45 : 1;
      ctx.lineWidth = Math.max(2, route.width * view.scale);
      ctx.setLineDash(route.style === 'dashed' ? [6, 4] : []);
    } else {
      route.points.forEach(([x, , z], index) => {
        const [sx, sz] = at(x, z);
        if (index) ctx.lineTo(sx, sz);
        else ctx.moveTo(sx, sz);
      });
      const busbar = route.profile === 'cable' && route.look === 'busbar';
      ctx.strokeStyle = (TUBE_HEX as Record<string, Record<string, string>>)[route.profile]?.[route.color] ?? '#888';
      ctx.lineWidth = Math.max(1.5, route.radius * (busbar ? 4 : 2) * view.scale);
      const low = Math.min(...route.points.map(point => point[1] - route.radius));
      ctx.setLineDash(low > OVERHEAD ? [4, 3] : []);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.setLineDash([]);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
  const canvas = ctx.canvas as HTMLCanvasElement;
  if (canvas.dataset) canvas.dataset.planRoutes = String(routes.length);
}

/**
 * What a plan builds, for its picture: its pieces, the boxes of its walls, its runs of wall. Kept
 * while the same plan is drawn again (a pan, a zoom, a pointer move): a plan is never changed in
 * place, an edit makes a new one.
 */
const pieces = new WeakMap<FloorPlan, { built: ReturnType<typeof floorPlanEntities>; walls: ReturnType<typeof collisionBodies>; runs?: ReturnType<typeof planSegments> }>();
function piecesOf(plan: FloorPlan) {
  let kept = pieces.get(plan);
  if (!kept) {
    let built: ReturnType<typeof floorPlanEntities> = [];
    try {
      built = floorPlanEntities(plan);
    } catch {
      built = [];
    }
    kept = {
      built,
      walls: collisionBodies(built.filter(item => item.structure === 'wall' && !item.id.startsWith('plan-skirting-') && item.solid))
        .filter(item => !(item.id.startsWith('plan-duct-') && Math.abs(item.size[1] - DUCT.shell) < 1e-6)),
    };
    pieces.set(plan, kept);
  }
  return kept;
}

/**
 * Draws the plan on demand (never per frame): grid, rooms with their size, walls as built,
 * openings by kind, the selection, and the preview of the pen stroke in green (valid) or red.
 */
export function drawPlan(ctx: CanvasRenderingContext2D, size: CanvasSize, view: PlanView, plan: FloorPlan, overlay: PlanOverlay) {
  const at = (x: number, z: number) => toScreen(view, size, x, z);
  ctx.fillStyle = '#10181d';
  ctx.fillRect(0, 0, size.width, size.height);
  // Grid: the snapping step when it is at least 8 px wide, else every metre (or 5 m far away).
  const gridStep = overlay.step > 0 && overlay.step * view.scale >= 8 ? overlay.step : view.scale >= 8 ? 1 : 5;
  ctx.strokeStyle = '#1c2a32';
  ctx.lineWidth = 1;
  const left = view.x - size.width / 2 / view.scale;
  const top = view.z - size.height / 2 / view.scale;
  for (let x = Math.floor(left / gridStep) * gridStep; x < left + size.width / view.scale; x += gridStep) {
    const [sx] = at(x, 0);
    ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, size.height); ctx.stroke();
  }
  for (let z = Math.floor(top / gridStep) * gridStep; z < top + size.height / view.scale; z += gridStep) {
    const [, sz] = at(0, z);
    ctx.beginPath(); ctx.moveTo(0, sz); ctx.lineTo(size.width, sz); ctx.stroke();
  }
  // The storey below, in watermark (PL-5): its rooms' outlines, dashed.
  if (overlay.below) {
    ctx.save();
    ctx.strokeStyle = 'rgba(160, 190, 210, 0.45)';
    ctx.fillStyle = 'rgba(160, 190, 210, 0.06)';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.5;
    for (const room of overlay.below.rooms) {
      for (const item of roomRects(room)) {
        const [x, z] = at(item.x, item.z);
        ctx.fillRect(x, z, item.width * view.scale, item.depth * view.scale);
        ctx.strokeRect(x, z, item.width * view.scale, item.depth * view.scale);
      }
    }
    ctx.restore();
  }
  // Rooms, with their name and size while there is room for them.
  ctx.textAlign = 'center';
  ctx.font = '12px system-ui, sans-serif';
  plan.rooms.forEach((room, index) => {
    const usage = overlay.resources?.rooms.get(room.id);
    ctx.fillStyle = overlay.resources ? RESOURCE_SHADES[usage?.state ?? 'unknown'] : ROOM_COLOURS[index % ROOM_COLOURS.length]!;
    ctx.globalAlpha = overlay.resources ? 0.72 : 0.55;
    for (const item of roomRects(room)) {
      const [x, z] = at(item.x, item.z);
      ctx.fillRect(x, z, item.width * view.scale, item.depth * view.scale);
    }
    ctx.globalAlpha = 1;
    if (view.scale >= 20) {
      // Name in the main (largest) rectangle; its size, or its area for a composite room.
      const [cx, cz] = at(room.x + room.width / 2, room.z + room.depth / 2);
      ctx.fillStyle = '#e8eef2';
      ctx.fillText(room.label, cx, cz - 2);
      ctx.fillStyle = overlay.resources ? '#ffffff' : '#b5c3cb';
      ctx.fillText(overlay.resources ? usage?.text ?? '—' : room.parts?.length ? `${fixed(roomArea(room))} m²` : `${fixed(room.width)} × ${fixed(room.depth)} m`, cx, cz + 13);
      // A raised floor (PL-10b-3) and a ceiling of its own (PL-15).
      const notes = [room.elevation ? `Posée à ${fixed(room.elevation)} m` : '', room.raise ? `Sol ↑ ${Math.round(room.raise * 100)} cm` : '', room.height !== undefined ? `Plafond ${fixed(room.height)} m` : ''].filter(Boolean);
      if (notes.length) {
        ctx.fillStyle = '#ffd98a';
        ctx.fillText(notes.join(' · '), cx, cz + 28);
      }
    }
    if (overlay.resources?.critical === room.id) {
      ctx.strokeStyle = '#ffd4cf';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      for (const item of roomRects(room)) {
        const [x, z] = at(item.x, item.z);
        ctx.strokeRect(x + 3, z + 3, item.width * view.scale - 6, item.depth * view.scale - 6);
      }
      ctx.setLineDash([]);
    }
  });
  // Walls as built (top view): at least 3 px wide so they stay easy to catch.
  const kept = piecesOf(plan);
  const { built, walls } = kept;
  // A ramp or stairs seen from above: lines across the way up (a tread each for stairs).
  const climb = (way: { readonly rect: { x: number; z: number; width: number; depth: number }; readonly slope: string; readonly stairs: boolean }, fill: string, line: string) => {
    const [x, z] = at(way.rect.x, way.rect.z);
    const [w, d] = [way.rect.width * view.scale, way.rect.depth * view.scale];
    ctx.fillStyle = fill;
    ctx.fillRect(x, z, w, d);
    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    const alongX = way.slope[1] === 'x';
    const lines = way.stairs ? Math.max(2, Math.round((alongX ? way.rect.width : way.rect.depth) / 0.12)) : 3;
    ctx.beginPath();
    for (let i = 0; i <= lines; i++) {
      if (alongX) { ctx.moveTo(x + w * i / lines, z); ctx.lineTo(x + w * i / lines, z + d); } else { ctx.moveTo(x, z + d * i / lines); ctx.lineTo(x + w, z + d * i / lines); }
    }
    ctx.stroke();
  };
  // Ventilation ducts (PL-10): a hatched band under their thin walls; the chosen one outlined.
  for (const duct of plan.ducts) {
    const chosen = overlay.selection?.kind === 'duct' && overlay.selection.id === duct.id;
    for (const rect of ductFootprint(duct)) {
      const [x, z] = at(rect.x, rect.z);
      ctx.fillStyle = 'rgba(155, 225, 93, 0.22)';
      ctx.fillRect(x, z, rect.width * view.scale, rect.depth * view.scale);
      if (chosen) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 2, z - 2, rect.width * view.scale + 4, rect.depth * view.scale + 4);
      }
    }
    // The chosen duct's points (PL-19): handles to drag, the chosen one filled.
    if (chosen) {
      const pointIndex = overlay.selection?.kind === 'duct' ? overlay.selection.point : undefined;
      duct.points.forEach((point, index) => {
        const [px, pz] = at(...point);
        ctx.beginPath();
        ctx.arc(px, pz, index === pointIndex ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = index === pointIndex ? '#f2c68f' : '#10181d';
        ctx.fill();
        ctx.strokeStyle = index === pointIndex ? '#ffffff' : '#f2c68f';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    }
    // A raised duct (PL-10b-2): its ramps or stairs at the mouths, lines across the way up, and its height.
    const raiseAt = (x: number, z: number) => roomFloorY(roomAt(plan, x, z));
    for (const ramp of ductRamps(duct, raiseAt, plan.ducts)) climb(ramp, 'rgba(155, 225, 93, 0.12)', 'rgba(155, 225, 93, 0.7)');
    // A way out through a raised floor (PL-10b-3b): its stairs, and its floor hatch outlined.
    for (const end of ductEnds(duct, raiseAt, plan.ducts)) {
      // A dead end (PL-14d): a thick bar across its closed end.
      if (end.kind === 'cap') {
        const [px, pz] = at(...end.point);
        const half = ductWidth(duct) / 2 * view.scale + 2;
        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        if (end.axis === 'x') { ctx.moveTo(px, pz - half); ctx.lineTo(px, pz + half); } else { ctx.moveTo(px - half, pz); ctx.lineTo(px + half, pz); }
        ctx.stroke();
      }
      if (!end.exit) continue;
      climb({ rect: end.exit.rect, slope: `+${end.axis}`, stairs: true }, 'rgba(155, 225, 93, 0.3)', 'rgba(155, 225, 93, 0.9)');
      if (duct.hatch?.[end.end]) {
        const [x, z] = at(end.exit.open.x, end.exit.open.z);
        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, z, end.exit.open.width * view.scale, end.exit.open.depth * view.scale);
      }
    }
    // A duct that climbs (PL-14a): its ramps or stairs inside, and its height at each point.
    if (ductClimbs(duct)) {
      duct.points.slice(1).forEach((_, index) => {
        const inside = sideClimb(duct, index);
        if (inside) climb({ rect: inside.rect, slope: `${inside.up > 0 ? '+' : '-'}${duct.points[index]![1] === duct.points[index + 1]![1] ? 'x' : 'z'}`, stairs: inside.stairs }, 'rgba(155, 225, 93, 0.12)', 'rgba(155, 225, 93, 0.7)');
      });
      ctx.fillStyle = '#9be15d';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ductLevels(duct).forEach((level, index) => {
        const [px, pz] = at(...duct.points[index]!);
        ctx.fillText(`${Math.round(level * 100)} cm`, px, pz - 10);
      });
      ctx.font = '12px system-ui, sans-serif';
    }
    // Fans (PL-14b): a circle with a cross in the middle of their side.
    for (const index of duct.fans ?? []) {
      const [a, b] = [duct.points[index], duct.points[index + 1]];
      if (!a || !b) continue;
      const [fx, fz] = at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      const r = Math.max(5, DUCT.width * view.scale * 0.4);
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fz, r, 0, Math.PI * 2);
      ctx.moveTo(fx - r * 0.7, fz - r * 0.7);
      ctx.lineTo(fx + r * 0.7, fz + r * 0.7);
      ctx.moveTo(fx + r * 0.7, fz - r * 0.7);
      ctx.lineTo(fx - r * 0.7, fz + r * 0.7);
      ctx.stroke();
    }
    // Openings (PL-21): in the roof, an outlined square (barred for a grate); in the floor, black.
    for (const place of openingPlaces(duct)) {
      const [ox, oz] = at(place.inside.x, place.inside.z);
      const [ow, od] = [place.inside.width * view.scale, place.inside.depth * view.scale];
      if (place.opening.face === 'bottom') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(ox, oz, ow, od);
        ctx.strokeStyle = '#c58cff';
      } else ctx.strokeStyle = '#e6f4ff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox, oz, ow, od);
      if (place.opening.grate) {
        ctx.beginPath();
        for (let i = 1; i < 5; i++) {
          if (place.axis === 'x') { ctx.moveTo(ox + ow * i / 5, oz); ctx.lineTo(ox + ow * i / 5, oz + od); } else { ctx.moveTo(ox, oz + od * i / 5); ctx.lineTo(ox + ow, oz + od * i / 5); }
        }
        ctx.stroke();
      }
    }
    // Where « + Ouverture » would go: the spot clicked on the chosen duct.
    const spot = chosen && overlay.selection?.kind === 'duct' ? overlay.selection.spot : undefined;
    if (spot) {
      const [mark] = openingPlaces({ ...duct, openings: [{ side: spot.side, at: spot.at, face: 'top' }] });
      if (mark) {
        const [ox, oz] = at(mark.inside.x, mark.inside.z);
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = '#ffd98a';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ox, oz, mark.inside.width * view.scale, mark.inside.depth * view.scale);
        ctx.setLineDash([]);
      }
    }
    const rise = ductClimbs(duct) ? 0 : ductElevation(duct);
    if (rise > 0) {
      const [mx, mz] = at(...ductMiddle(duct));
      ctx.fillStyle = '#9be15d';
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`↑ ${Math.round(rise * 100)} cm`, mx, mz - 8);
      ctx.font = '12px system-ui, sans-serif';
    }
  }
  ctx.fillStyle = '#d9d2c4';
  // The ways up to raised openings (PL-10b-3): lines across the slope, like a duct's ramps.
  for (const item of doorClimbs(plan)) for (const step of item.steps) climb(step, 'rgba(255, 217, 138, 0.18)', 'rgba(255, 217, 138, 0.75)');
  // A duct's roof is not a wall: the duct shows under it (PL-10b-2); skirting boards neither (PL-17).
  // A duct's shell (PL-18) is one entity of several boxes: its walls are drawn, not its roof.
  for (const wall of walls) {
    const [x, z] = at(wall.position[0] - wall.size[0] / 2, wall.position[2] - wall.size[2] / 2);
    const w = Math.max(3, wall.size[0] * view.scale);
    const d = Math.max(3, wall.size[2] * view.scale);
    ctx.fillRect(wall.size[0] * view.scale < 3 ? x - 1.5 : x, wall.size[2] * view.scale < 3 ? z - 1.5 : z, w, d);
  }
  // Hidden teleports (PL-11): a purple arrow from where R-01 leaves to where it arrives; dashed red
  // when no place fits; the chosen one white.
  const arrow = (from: readonly [number, number], to: readonly [number, number], colour: string, dashed: boolean, both = false) => {
    const [x0, z0] = at(from[0], from[1]);
    const [x1, z1] = at(to[0], to[1]);
    const angle = Math.atan2(z1 - z0, x1 - x0);
    const head = (x: number, z: number, a: number) => {
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(x - 11 * Math.cos(a - 0.4), z - 11 * Math.sin(a - 0.4));
      ctx.lineTo(x - 11 * Math.cos(a + 0.4), z - 11 * Math.sin(a + 0.4));
      ctx.closePath();
      ctx.fill();
    };
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 2.5;
    ctx.setLineDash(dashed ? [6, 4] : []);
    ctx.beginPath();
    ctx.moveTo(x0, z0);
    ctx.lineTo(x1, z1);
    ctx.stroke();
    ctx.setLineDash([]);
    head(x1, z1, angle);
    if (both) head(x0, z0, angle + Math.PI);
    ctx.beginPath();
    ctx.arc(x0, z0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const portal of plan.portals) {
    const line = portalArrow(plan.ducts, portal);
    if (!line) continue;
    const chosen = overlay.selection?.kind === 'portal' && overlay.selection.id === portal.id;
    arrow(line.from, line.to, chosen ? '#ffffff' : line.ok ? '#c58cff' : '#ff6b5e', !line.ok, portal.both);
  }
  if (overlay.portalDrag) arrow(overlay.portalDrag.from, overlay.portalDrag.to, overlay.portalDrag.ok ? VALID : INVALID, !overlay.portalDrag.ok);
  // Links to other storeys: a purple disc with its text on a dark label; a fall's shaft hatched.
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const link of overlay.storeyLinks ?? []) {
    if (link.hole) {
      const [hx, hz] = at(link.hole.x, link.hole.z);
      ctx.fillStyle = 'rgba(10, 10, 14, 0.85)';
      ctx.fillRect(hx, hz, link.hole.width * view.scale, link.hole.depth * view.scale);
      ctx.strokeStyle = '#c58cff';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(hx, hz, link.hole.width * view.scale, link.hole.depth * view.scale);
      ctx.setLineDash([]);
    }
    const [x, z] = at(link.at[0], link.at[1]);
    ctx.fillStyle = '#c58cff';
    ctx.beginPath();
    ctx.arc(x, z, 5, 0, Math.PI * 2);
    ctx.fill();
    const width = ctx.measureText(link.text).width;
    ctx.fillStyle = 'rgba(14, 18, 24, 0.85)';
    ctx.fillRect(x + 8, z - 9, width + 8, 17);
    ctx.fillStyle = '#e8d8ff';
    ctx.fillText(link.text, x + 12, z + 4);
  }
  ctx.textAlign = 'center';
  // Approach volumes of the doors that open by themselves: a faint band across the opening.
  ctx.fillStyle = 'rgba(76, 217, 255, 0.14)';
  for (const zone of built.filter(item => item.structure === 'trigger')) {
    const [x, z] = at(zone.position[0] - zone.size[0] / 2, zone.position[2] - zone.size[2] / 2);
    ctx.fillRect(x, z, zone.size[0] * view.scale, zone.size[2] * view.scale);
  }
  // Stairs (PL-6a): their footprint, a line per step across it, an arrow up the way they rise.
  for (const stairs of plan.stairs) {
    const { rect, alongX, sign, run, cage } = stairsShape(plan, stairs);
    const chosen = overlay.selection?.kind === 'stairs' && overlay.selection.id === stairs.id;
    const [x, z] = at(rect.x, rect.z);
    ctx.fillStyle = 'rgba(200, 210, 216, 0.35)';
    ctx.fillRect(x, z, rect.width * view.scale, rect.depth * view.scale);
    ctx.strokeStyle = chosen ? '#ffd27a' : '#c8d2d8';
    ctx.lineWidth = chosen ? 2.5 : 1.5;
    ctx.strokeRect(x, z, rect.width * view.scale, rect.depth * view.scale);
    ctx.lineWidth = 1;
    if (cage) {
      // A stairwell of the tank (ES-3): its core, and each flight with a small arrow up its slope.
      const box = (item: { x: number; z: number; width: number; depth: number }) => [...at(item.x, item.z), item.width * view.scale, item.depth * view.scale] as const;
      ctx.fillStyle = 'rgba(111, 122, 129, 0.8)';
      ctx.fillRect(...box(cage.core));
      ctx.strokeStyle = '#c8d2d8';
      ctx.strokeRect(...box(cage.inside));
      ctx.fillStyle = 'rgba(125, 134, 140, 0.45)';
      for (const landing of cage.landings) ctx.fillRect(...box(landing.rect));
      ctx.strokeStyle = '#ffd27a';
      cage.flights.forEach((flight, index) => {
        if (index >= (cage.kind === 'spiral' ? 4 : 2)) return;
        const [fx0, fz0, fw, fd] = box(flight.rect);
        const [mx, mz] = [fx0 + fw / 2, fz0 + fd / 2];
        const [dx, dz] = ({ '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] } as const)[flight.slope];
        const half = (dx ? fw : fd) * 0.35;
        const [ax, az, bx, bz] = [mx - dx * half, mz - dz * half, mx + dx * half, mz + dz * half];
        ctx.beginPath(); ctx.moveTo(ax, az); ctx.lineTo(bx, bz);
        ctx.moveTo(bx, bz); ctx.lineTo(bx - 7 * dx - 5 * dz, bz - 7 * dz - 5 * dx);
        ctx.moveTo(bx, bz); ctx.lineTo(bx - 7 * dx + 5 * dz, bz - 7 * dz + 5 * dx);
        ctx.stroke();
      });
      const [ex, ez, ew, ed] = box(cage.entrance);
      ctx.fillStyle = '#ffd27a';
      ctx.fillRect(ex, ez, ew, ed);
      continue;
    }
    const steps = Math.max(1, Math.round(run / 0.3));
    for (let index = 1; index < steps; index++) {
      const share = index / steps;
      ctx.beginPath();
      if (alongX) {
        const [sx] = at(rect.x + rect.width * share, 0);
        ctx.moveTo(sx, z); ctx.lineTo(sx, z + rect.depth * view.scale);
      } else {
        const [, sz] = at(0, rect.z + rect.depth * share);
        ctx.moveTo(x, sz); ctx.lineTo(x + rect.width * view.scale, sz);
      }
      ctx.stroke();
    }
    const [fx, fz] = at(stairs.x, stairs.z);
    const [tx, tz] = at(alongX ? stairs.x + sign * run * 0.85 : stairs.x, alongX ? stairs.z : stairs.z + sign * run * 0.85);
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, fz); ctx.lineTo(tx, tz); ctx.stroke();
    const angle = Math.atan2(tz - fz, tx - fx);
    ctx.beginPath();
    ctx.moveTo(tx, tz);
    ctx.lineTo(tx - 9 * Math.cos(angle - 0.5), tz - 9 * Math.sin(angle - 0.5));
    ctx.moveTo(tx, tz);
    ctx.lineTo(tx - 9 * Math.cos(angle + 0.5), tz - 9 * Math.sin(angle + 0.5));
    ctx.stroke();
  }
  // Pillars, solid like the walls, in their shape: round ones as discs (with their base square),
  // octagonal ones with cut corners.
  for (const item of plan.pillars) {
    const [x, z] = at(item.x - item.size / 2, item.z - item.size / 2);
    const side = Math.max(4, item.size * view.scale);
    const [cx, cz] = at(item.x, item.z);
    ctx.fillStyle = '#d9d2c4';
    const shape = item.shape ?? 'square';
    if (shape === 'round' || shape === 'base' || shape === 'industrial') {
      if (shape !== 'round') {
        ctx.globalAlpha = 0.55;
        ctx.fillRect(x, z, side, side);
        ctx.globalAlpha = 1;
      }
      ctx.beginPath();
      ctx.arc(cx, cz, side * (shape === 'round' ? 0.5 : 0.38), 0, Math.PI * 2);
      ctx.fill();
    } else if (shape === 'octagon') {
      const cut = side * 0.29;
      ctx.beginPath();
      ctx.moveTo(x + cut, z); ctx.lineTo(x + side - cut, z); ctx.lineTo(x + side, z + cut); ctx.lineTo(x + side, z + side - cut);
      ctx.lineTo(x + side - cut, z + side); ctx.lineTo(x + cut, z + side); ctx.lineTo(x, z + side - cut); ctx.lineTo(x, z + cut);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'steel') {
      // An H seen from above: two flanges and the web.
      const flange = Math.max(1.5, side * 0.16);
      ctx.fillRect(x, z, side, flange);
      ctx.fillRect(x, z + side - flange, side, flange);
      ctx.fillRect(cx - flange / 2, z, flange, side);
    } else ctx.fillRect(x, z, side, side);
    if (overlay.selection?.kind === 'pillar' && overlay.selection.id === item.id) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 3, z - 3, side + 6, side + 6);
    }
  }
  drawObjects(ctx, view, overlay.objects ?? [], at);
  drawRoutes(ctx, view, overlay.routes ?? [], at);
  // Ceiling lights, with the « Lumière » panel or the lamp tool (elsewhere a dot on the floor would
  // pass for a column): a small sun with its rays, a long lamp as its bar, in the light's colour.
  const chosenLamp = overlay.selection?.kind === 'lamp' ? overlay.selection.id : undefined;
  for (const lamp of overlay.lights || chosenLamp ? planLamps(plan) : []) {
    if (!overlay.lights && lamp.entity !== chosenLamp) continue;
    const [x, z] = at(lamp.x, lamp.z);
    const room = plan.rooms.find(item => item.id === lamp.room);
    const colour = THEME_LIGHTS[room?.theme ?? 'none'].color;
    const spec = LAMP_LOOK_SPECS[lamp.look];
    const radius = Math.max(2.5, Math.min(5, 0.1 * view.scale));
    ctx.strokeStyle = colour;
    ctx.fillStyle = colour;
    ctx.lineWidth = 1.5;
    if (spec.long) {
      const [w, d] = lamp.turn ? [spec.size[2], spec.size[0]] : [spec.size[0], spec.size[2]];
      const [pw, pd] = [Math.max(6, w * view.scale), Math.max(3, d * view.scale)];
      ctx.fillRect(x - pw / 2, z - pd / 2, pw, pd);
      ctx.strokeRect(x - pw / 2 - 3, z - pd / 2 - 3, pw + 6, pd + 6);
    } else {
      ctx.beginPath();
      for (let ray = 0; ray < 8; ray++) {
        const angle = ray * Math.PI / 4;
        ctx.moveTo(x + Math.cos(angle) * radius * 1.5, z + Math.sin(angle) * radius * 1.5);
        ctx.lineTo(x + Math.cos(angle) * radius * 2.3, z + Math.sin(angle) * radius * 2.3);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, z, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    if (lamp.entity === chosenLamp) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, z, radius * 2.8 + (spec.long ? Math.max(spec.size[0], spec.size[2]) * view.scale / 2 : 0), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  if (overlay.lamp) {
    const [x, z] = at(overlay.lamp.x, overlay.lamp.z);
    ctx.strokeStyle = overlay.lamp.ok ? VALID : INVALID;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, z, Math.max(6, Math.min(12, 0.25 * view.scale)), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (overlay.pillar) {
    const { x: px, z: pz, size: side, ok } = overlay.pillar;
    const [x, z] = at(px - side / 2, pz - side / 2);
    ctx.strokeStyle = ok ? VALID : INVALID;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(x, z, Math.max(4, side * view.scale), Math.max(4, side * view.scale));
    ctx.setLineDash([]);
  }
  const line = (axis: 'x' | 'z', where: number, from: number, to: number) => {
    ctx.beginPath();
    if (axis === 'x') { ctx.moveTo(...at(from, where)); ctx.lineTo(...at(to, where)); }
    else { ctx.moveTo(...at(where, from)); ctx.lineTo(...at(where, to)); }
    ctx.stroke();
  };
  const selection = overlay.selection;
  if (selection?.kind === 'wall') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    line(selection.run.axis, selection.run.line, selection.run.from, selection.run.to);
  }
  // Openings by kind: passage orange, doors brown and thick, arch dashed, low passage thin.
  // A door on an outside wall leads nowhere: drawn grey and dotted (it stays shut).
  const runs = kept.runs ??= planSegments(plan);
  for (const door of plan.doors) {
    const place = doorPlacement(plan, door);
    if (!place) continue;
    // A low passage a duct runs through (PL-10d) leads into the duct.
    const nowhere = !isWindow(door) && leadsNowhere(plan, door, runs) && !ductThrough(plan, door, runs);
    ctx.strokeStyle = selection?.kind === 'door' && selection.id === door.id ? '#ffffff' : nowhere ? '#8a8f94' : OPENING_COLOURS[door.kind];
    ctx.lineWidth = door.kind === 'crawl' || isWindow(door) ? 2 : door.kind === 'door' || door.kind === 'sliding' ? 6 : 4;
    ctx.setLineDash(door.kind === 'arch' ? [5, 3] : nowhere ? [3, 3] : []);
    line(place.axis, place.line, place.from, place.to);
    ctx.setLineDash([]);
  }
  if (selection?.kind === 'partition') {
    const inner = plan.partitions.find(item => item.id === selection.id);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    for (const box of inner ? partitionBoxes(plan, inner) : []) {
      const [x, z] = at(box.x, box.z);
      ctx.strokeRect(x - 2, z - 2, box.width * view.scale + 4, box.depth * view.scale + 4);
    }
  }
  if (selection?.kind === 'room') {
    // The outline of the room, whatever its shape: every wall and opening around it.
    const room = plan.rooms.find(item => item.id === selection.id);
    if (room) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      for (const segment of runs) {
        if (segment.before === room || segment.after === room) line(segment.axis, segment.line, segment.from, segment.to);
      }
    }
  }
  // The pen: what the stroke would build, green when valid, red with its reason otherwise.
  const stroke = overlay.stroke;
  if (stroke && stroke.kind !== 'none') {
    const ok = stroke.kind !== 'invalid';
    ctx.strokeStyle = ok ? VALID : INVALID;
    ctx.fillStyle = ok ? VALID : INVALID;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    const rects = stroke.kind === 'room' || stroke.kind === 'grow' || stroke.kind === 'notch' || stroke.kind === 'invalid' ? stroke.rects ?? [] : [];
    for (const rect of rects) {
      const [x, z] = at(rect.x, rect.z);
      if (stroke.kind === 'notch') {
        // What the notch removes, hatched.
        ctx.globalAlpha = 0.35;
        ctx.fillRect(x, z, rect.width * view.scale, rect.depth * view.scale);
        ctx.globalAlpha = 1;
      }
      ctx.strokeRect(x, z, rect.width * view.scale, rect.depth * view.scale);
    }
    if (rects.length) {
      const first = rects[0]!;
      const [x, z] = at(first.x, first.z);
      const what = stroke.kind === 'grow' ? 'Agrandir · ' : stroke.kind === 'notch' ? 'Entailler · ' : '';
      const text = rects.length === 1 ? `${fixed(first.width)} × ${fixed(first.depth)} m` : `${fixed(rects.reduce((sum, item) => sum + item.width * item.depth, 0))} m²`;
      ctx.fillText(`${what}${text}`, x + first.width * view.scale / 2, z - 6);
    }
    const segment = stroke.kind === 'opening' || stroke.kind === 'invalid' ? stroke.segment : undefined;
    if (segment) {
      ctx.setLineDash([]);
      ctx.lineWidth = 6;
      line(segment.axis, segment.line, segment.from, segment.to);
      const [cx, cz] = segment.axis === 'x' ? at((segment.from + segment.to) / 2, segment.line) : at(segment.line, (segment.from + segment.to) / 2);
      ctx.fillText(`${fixed(segment.to - segment.from)} m`, cx, cz - 10);
      if (stroke.kind === 'opening' && stroke.note) ctx.fillText(stroke.note, cx, cz + 20);
    }
    if (stroke.kind === 'partition') {
      ctx.setLineDash([]);
      ctx.lineWidth = 3;
      const room = stroke.plan.rooms.find(item => item.id === stroke.room)!;
      if (stroke.axis === 'x') line('z', stroke.at, room.z, room.z + room.depth);
      else line('x', stroke.at, room.x, room.x + room.width);
    }
    ctx.setLineDash([]);
    if (stroke.kind === 'invalid' && overlay.to) {
      // The reason, written next to the pointer.
      const [px, pz] = at(overlay.to[0], overlay.to[1]);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd4cf';
      ctx.fillText(stroke.reason, Math.min(px + 12, size.width - 260), Math.max(16, pz - 12));
      ctx.textAlign = 'center';
    }
  }
  // A room of any shape being drawn corner by corner: its sides, the next one, and the shape it
  // would close into.
  if (overlay.path?.length && overlay.pathInterior) {
    // An interior wall: an open line as thick as the walls, its corners, its length.
    const result = overlay.pathResult;
    const ok = !result || result.kind !== 'invalid';
    ctx.strokeStyle = ok ? VALID : INVALID;
    ctx.lineWidth = Math.max(3, (overlay.pathDuct ? DUCT.width + DUCT.shell * 2 : plan.wall) * view.scale);
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    ctx.beginPath();
    overlay.path.forEach((point, index) => (index ? ctx.lineTo(...at(point[0], point[1])) : ctx.moveTo(...at(point[0], point[1]))));
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.fillStyle = ok ? VALID : INVALID;
    for (const point of overlay.path) {
      const [px, pz] = at(point[0], point[1]);
      ctx.fillRect(px - 3, pz - 3, 6, 6);
    }
    if (result?.kind === 'split') {
      // The rooms the wall makes, tinted (PL-9).
      ctx.fillStyle = VALID;
      ctx.globalAlpha = 0.2;
      for (const made of result.plan.rooms.filter(item => result.rooms.slice(1).includes(item.id))) {
        for (const rect of roomRects(made)) {
          const [x, z] = at(rect.x, rect.z);
          ctx.fillRect(x, z, rect.width * view.scale, rect.depth * view.scale);
        }
      }
      ctx.globalAlpha = 1;
    }
    const last = overlay.path.at(-1)!;
    const [px, pz] = at(last[0], last[1]);
    const length = overlay.path.slice(1).reduce((sum, point, index) => sum + Math.hypot(point[0] - overlay.path![index]![0], point[1] - overlay.path![index]![1]), 0);
    ctx.textAlign = 'left';
    ctx.fillStyle = result?.kind === 'invalid' ? '#ffd4cf' : '#e8eef2';
    ctx.fillText(result?.kind === 'invalid' ? result.reason : result?.kind === 'split' ? `${fixed(length)} m · coupe la pièce en ${result.rooms.length} · Entrée pour valider`
      : result?.kind === 'duct' ? `Conduit · ${fixed(length)} m${result.passages ? ` · ${result.passages} passage(s) bas posé(s)` : ''} · Entrée pour valider` : `${fixed(length)} m · Entrée pour valider`, Math.min(px + 12, size.width - 260), Math.max(16, pz - 12));
    ctx.textAlign = 'center';
  } else if (overlay.path?.length) {
    const result = overlay.pathResult;
    const ok = !result || result.kind !== 'invalid';
    if (result && (result.kind === 'room' || result.kind === 'invalid')) {
      ctx.fillStyle = ok ? VALID : INVALID;
      ctx.globalAlpha = 0.2;
      for (const rect of result.rects ?? []) {
        const [x, z] = at(rect.x, rect.z);
        ctx.fillRect(x, z, rect.width * view.scale, rect.depth * view.scale);
      }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = ok ? VALID : INVALID;
    ctx.lineWidth = 2;
    ctx.beginPath();
    overlay.path.forEach((point, index) => (index ? ctx.lineTo(...at(point[0], point[1])) : ctx.moveTo(...at(point[0], point[1]))));
    ctx.stroke();
    ctx.fillStyle = ok ? VALID : INVALID;
    for (const point of overlay.path) {
      const [px, pz] = at(point[0], point[1]);
      ctx.fillRect(px - 3, pz - 3, 6, 6);
    }
    // The first corner, where a click closes the room.
    const [fx, fz] = at(overlay.path[0]![0], overlay.path[0]![1]);
    ctx.beginPath();
    ctx.arc(fx, fz, 7, 0, Math.PI * 2);
    ctx.stroke();
    if (result?.kind === 'invalid') {
      const last = overlay.path.at(-1)!;
      const [px, pz] = at(last[0], last[1]);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd4cf';
      ctx.fillText(result.reason, Math.min(px + 12, size.width - 260), Math.max(16, pz - 12));
      ctx.textAlign = 'center';
    }
  }
  // Scale: a 1 m, 5 m or 10 m bar in the corner.
  const metres = view.scale >= 60 ? 1 : view.scale >= 15 ? 5 : 10;
  ctx.strokeStyle = '#b5c3cb';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(12, size.height - 12); ctx.lineTo(12 + metres * view.scale, size.height - 12); ctx.stroke();
  ctx.fillStyle = '#b5c3cb';
  ctx.textAlign = 'left';
  ctx.fillText(`${metres} m`, 14, size.height - 18);
}
