import { roomRects } from '../../content/floor-plan';
import type { FloorPlan, Room } from '../../content/room';
import { entityFamily, floorFamily, SOUND_FAMILIES, SOUND_FAMILY_LABELS, surfaceFamily, type SoundFamily } from '../../content/material-sounds';
import { floorCovers } from '../../content/floor-cover';
import { toScreen, type CanvasSize, type PlanView } from '../plan/view';

/**
 * « Bruit au sol » (audio v2, A9): a layer of the sound plan that shows what each place sounds
 * like under the tracks and against the hull. Rooms are tinted by the family of their floor, belts
 * and ramps by theirs (stripes and hatching), and the objects that knock or roll get a dot. Drawn
 * on the plan's own canvas only when the layer is on: nothing kept, nothing per frame.
 */
export const FAMILY_COLOURS: Readonly<Record<SoundFamily, string>> = {
  concrete: '#8a8f94', metal: '#4f8fc0', grate: '#3fb6b0', tile: '#d8d2c0', wood: '#b07a44', carpet: '#9a5fa8', rubber: '#3b3b3b',
};

/** One solid of the storey as the layer draws it. */
export interface GroundObject {
  readonly x: number; readonly z: number; readonly width: number; readonly depth: number; readonly angle: number;
  readonly family: SoundFamily;
  /** belt: a conveyor (its motor is heard too); ramp: a slope (the noise changes pitch); knock: an object pushed or carried. */
  /** cover: a zone, a rug, a grating or a plate laid on the floor. */
  readonly role: 'belt' | 'ramp' | 'cover' | 'knock' | 'solid';
}

/** The solids of one storey (between `floor` and `ceiling`), with their family and their role. */
export function groundObjects(room: Room, floor: number, ceiling = Infinity): GroundObject[] {
  const covers = new Set(floorCovers(room.entities));
  const shown = room.entities.flatMap(entity => {
    const type = entity.mechanism?.type;
    const moving = type === 'conveyor' || entity.shape === 'ramp' || entity.shape === 'stairs';
    // What the tracks are heard on (docs/237): not a puddle nor a painted arrow, the floor is heard through them.
    const cover = !moving && covers.has(entity);
    // Belts, ramps and covers are ground (not solid, part of the building): they are what this layer is for.
    if (!moving && !cover && (!entity.solid || entity.structure !== undefined)) return [];
    const [x, y, z] = entity.position;
    const [width, height, depth] = entity.size;
    const bottom = y - height / 2;
    if (bottom < floor - 0.3 || bottom >= ceiling - 0.3) return [];
    const role = type === 'conveyor' ? 'belt' : entity.shape === 'ramp' || entity.shape === 'stairs' ? 'ramp' : cover ? 'cover'
      : type === 'push-block' || type === 'item' || entity.grippable ? 'knock' : 'solid';
    return [{ x, z, width, depth, angle: entity.angle ?? 0, family: moving || cover ? floorFamily(entity) : entityFamily(entity), role }] as const;
  });
  // What lies on the floor first, the objects over it.
  return [...shown.filter(item => item.role === 'cover'), ...shown.filter(item => item.role !== 'cover')];
}

/** The families present on the storey drawn: its rooms' floors and its objects (the legend). */
export function groundFamilies(plan: FloorPlan | undefined, objects: readonly GroundObject[]): SoundFamily[] {
  const present = new Set<SoundFamily>(objects.map(item => item.family));
  for (const room of plan?.rooms ?? []) present.add(surfaceFamily(room.floor.material));
  return SOUND_FAMILIES.filter(family => present.has(family));
}

/** Paints the layer over the plan. Writes `data-ground-noise` (rooms and objects drawn) on the canvas. */
export function drawGroundNoise(ctx: CanvasRenderingContext2D, size: CanvasSize, view: PlanView, plan: FloorPlan | undefined, objects: readonly GroundObject[]) {
  const at = (x: number, z: number) => toScreen(view, size, x, z);
  ctx.save();
  let rooms = 0;
  for (const room of plan?.rooms ?? []) {
    const family = surfaceFamily(room.floor.material);
    ctx.fillStyle = FAMILY_COLOURS[family];
    ctx.globalAlpha = 0.33;
    for (const rect of roomRects(room)) {
      const [x0, z0] = at(rect.x, rect.z);
      const [x1, z1] = at(rect.x + rect.width, rect.z + rect.depth);
      ctx.fillRect(Math.min(x0, x1), Math.min(z0, z1), Math.abs(x1 - x0), Math.abs(z1 - z0));
    }
    rooms++;
    const [cx, cz] = at(room.x + room.width / 2, room.z + room.depth / 2);
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#f2f5f7';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(SOUND_FAMILY_LABELS[family], cx, cz + 30);
  }
  for (const item of objects) {
    const [x, z] = at(item.x, item.z);
    const w = Math.max(3, item.width * view.scale);
    const d = Math.max(3, item.depth * view.scale);
    ctx.save();
    ctx.translate(x, z);
    if (item.angle) ctx.rotate(-item.angle * Math.PI / 180);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = FAMILY_COLOURS[item.family];
    ctx.fillRect(-w / 2, -d / 2, w, d);
    if (item.role === 'belt' || item.role === 'ramp') {
      // Belts: stripes across; ramps: hatching. The noise there moves (motor, pitch of the slope).
      ctx.beginPath();
      ctx.rect(-w / 2, -d / 2, w, d);
      ctx.clip();
      ctx.strokeStyle = '#f2f5f7';
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const step = 6;
      for (let offset = -w - d; offset < w + d; offset += step) {
        if (item.role === 'belt') { ctx.moveTo(offset, -d / 2); ctx.lineTo(offset, d / 2); }
        else { ctx.moveTo(offset, -d / 2); ctx.lineTo(offset + d, d / 2); }
      }
      ctx.stroke();
    }
    if (item.role === 'knock') {
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
  const canvas = ctx.canvas as HTMLCanvasElement;
  if (canvas.dataset) canvas.dataset.groundNoise = `${rooms}:${objects.length}`;
}
