import type { FloorPlan } from '../content/room';

/**
 * Small drawing of a floor plan seen from above (lot CONSTRUIRE-2): rooms with their names, doors,
 * pillars, stairs and ducts, for « Nouvelle scène ». Upper storeys are drawn dashed. SVG text,
 * metres as units, no listener.
 */
export function planPreviewSvg(plan: FloorPlan): string {
  const rooms = plan.rooms;
  const xs = rooms.flatMap(room => [room.x, room.x + room.width]);
  const zs = rooms.flatMap(room => [room.z, room.z + room.depth]);
  const pad = 0.6;
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad];
  const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
  const parts: string[] = [];
  for (const room of rooms) {
    const upper = (room.storey ?? 0) > 0;
    parts.push(`<rect class="plan-preview-room${upper ? ' upper' : ''}" x="${room.x}" y="${room.z}" width="${room.width}" height="${room.depth}"/>`);
    if (!upper) parts.push(`<text x="${room.x + room.width / 2}" y="${room.z + room.depth / 2}">${escape(room.label ?? room.id)}</text>`);
  }
  for (const door of plan.doors) {
    // Along the wall it stands on: a vertical wall when a room's side passes through its x.
    const vertical = rooms.some(room => Math.abs(room.x - door.x) < 0.05 || Math.abs(room.x + room.width - door.x) < 0.05);
    const half = door.width / 2;
    const [x1, y1, x2, y2] = vertical ? [door.x, door.z - half, door.x, door.z + half] : [door.x - half, door.z, door.x + half, door.z];
    parts.push(`<line class="plan-preview-door${door.kind === 'crawl' ? ' crawl' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`);
  }
  for (const duct of plan.ducts) parts.push(`<polyline class="plan-preview-duct" points="${duct.points.map(([x, z]) => `${x},${z}`).join(' ')}"/>`);
  for (const pillar of plan.pillars) parts.push(`<rect class="plan-preview-pillar" x="${pillar.x - pillar.size / 2}" y="${pillar.z - pillar.size / 2}" width="${pillar.size}" height="${pillar.size}"/>`);
  for (const stair of plan.stairs) {
    const along = stair.direction.endsWith('x');
    const sign = stair.direction.startsWith('-') ? -1 : 1;
    const length = 3 * sign;
    const [x, z, w, h] = along ? [Math.min(stair.x, stair.x + length), stair.z - stair.width / 2, Math.abs(length), stair.width] : [stair.x - stair.width / 2, Math.min(stair.z, stair.z + length), stair.width, Math.abs(length)];
    parts.push(`<rect class="plan-preview-stairs" x="${x}" y="${z}" width="${w}" height="${h}"/>`);
  }
  return `<svg class="plan-preview" viewBox="${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}" role="img" aria-label="Aperçu du plan" data-plan-preview-rooms="${rooms.length}">${parts.join('')}</svg>`;
}
