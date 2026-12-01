import { doorPlacement, floorPlanEntities, type OpeningKind, type WallRun } from '../../content/floor-plan';
import type { Stroke } from '../../content/floor-plan-ops';
import type { FloorPlan } from '../../content/room';
import { toScreen, type CanvasSize, type PlanView } from './view';

/** What the plan shows besides the plan itself: selection, hover, the stroke being drawn. */
export interface PlanOverlay {
  readonly step: number;
  readonly selection?: { kind: 'room' | 'door'; id: string } | { kind: 'wall'; run: WallRun };
  /** The pen stroke in progress (or the opening under the pointer before a click). */
  readonly stroke?: Stroke;
  /** Ground points of the stroke, to draw the line of a partition. */
  readonly from?: readonly [number, number];
  readonly to?: readonly [number, number];
}

const ROOM_COLOURS = ['#3f6274', '#5b6f4f', '#6e5a7a', '#7a6248', '#4f6f74', '#6d6d4b', '#55607d', '#7a4f5c'];
const OPENING_COLOURS: Record<OpeningKind, string> = { passage: '#f2a541', door: '#b0673a', sliding: '#c98b4a', arch: '#7fd0e6', crawl: '#e6d27f' };
const VALID = '#6fd08c';
const INVALID = '#e0605a';
const fixed = (value: number) => Number(value.toFixed(2));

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
  // Rooms, with their name and size while there is room for them.
  ctx.textAlign = 'center';
  ctx.font = '12px system-ui, sans-serif';
  plan.rooms.forEach((room, index) => {
    const [x, z] = at(room.x, room.z);
    ctx.fillStyle = ROOM_COLOURS[index % ROOM_COLOURS.length]!;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x, z, room.width * view.scale, room.depth * view.scale);
    ctx.globalAlpha = 1;
    if (view.scale >= 20) {
      const [cx, cz] = at(room.x + room.width / 2, room.z + room.depth / 2);
      ctx.fillStyle = '#e8eef2';
      ctx.fillText(room.label, cx, cz - 2);
      ctx.fillStyle = '#b5c3cb';
      ctx.fillText(`${fixed(room.width)} × ${fixed(room.depth)} m`, cx, cz + 13);
    }
  });
  // Walls as built (top view): at least 3 px wide so they stay easy to catch.
  let built: ReturnType<typeof floorPlanEntities> = [];
  try {
    built = floorPlanEntities(plan);
  } catch {
    built = [];
  }
  ctx.fillStyle = '#d9d2c4';
  for (const wall of built.filter(item => item.structure === 'wall')) {
    const [x, z] = at(wall.position[0] - wall.size[0] / 2, wall.position[2] - wall.size[2] / 2);
    const w = Math.max(3, wall.size[0] * view.scale);
    const d = Math.max(3, wall.size[2] * view.scale);
    ctx.fillRect(wall.size[0] * view.scale < 3 ? x - 1.5 : x, wall.size[2] * view.scale < 3 ? z - 1.5 : z, w, d);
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
  for (const door of plan.doors) {
    const place = doorPlacement(plan, door);
    if (!place) continue;
    ctx.strokeStyle = selection?.kind === 'door' && selection.id === door.id ? '#ffffff' : OPENING_COLOURS[door.kind];
    ctx.lineWidth = door.kind === 'crawl' ? 2 : door.kind === 'door' || door.kind === 'sliding' ? 6 : 4;
    ctx.setLineDash(door.kind === 'arch' ? [5, 3] : []);
    line(place.axis, place.line, place.from, place.to);
    ctx.setLineDash([]);
  }
  if (selection?.kind === 'room') {
    const room = plan.rooms.find(item => item.id === selection.id);
    if (room) {
      const [x, z] = at(room.x, room.z);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, z, room.width * view.scale, room.depth * view.scale);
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
    const rect = stroke.kind === 'room' || stroke.kind === 'invalid' ? stroke.rect : undefined;
    if (rect) {
      const [x, z] = at(rect.x, rect.z);
      ctx.strokeRect(x, z, rect.width * view.scale, rect.depth * view.scale);
      ctx.fillText(`${fixed(rect.width)} × ${fixed(rect.depth)} m`, x + rect.width * view.scale / 2, z - 6);
    }
    const segment = stroke.kind === 'opening' || stroke.kind === 'invalid' ? stroke.segment : undefined;
    if (segment) {
      ctx.setLineDash([]);
      ctx.lineWidth = 6;
      line(segment.axis, segment.line, segment.from, segment.to);
      const [cx, cz] = segment.axis === 'x' ? at((segment.from + segment.to) / 2, segment.line) : at(segment.line, (segment.from + segment.to) / 2);
      ctx.fillText(`${fixed(segment.to - segment.from)} m`, cx, cz - 10);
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
  // Scale: a 1 m, 5 m or 10 m bar in the corner.
  const metres = view.scale >= 60 ? 1 : view.scale >= 15 ? 5 : 10;
  ctx.strokeStyle = '#b5c3cb';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(12, size.height - 12); ctx.lineTo(12 + metres * view.scale, size.height - 12); ctx.stroke();
  ctx.fillStyle = '#b5c3cb';
  ctx.textAlign = 'left';
  ctx.fillText(`${metres} m`, 14, size.height - 18);
}
