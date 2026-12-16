import { roomRects } from '../../content/floor-plan';
import { roomOfPoint, roomAlone } from '../../content/room-groups';
import { storeyElevation, storeyLabel } from '../../content/floor-plan-storeys';
import { otherStoreys } from '../../content/storey-view';
import type { Entity, Room } from '../../content/room';
import { cameraPreset } from '../editor-camera-bar';

/** Only the scene and its hit tests use this mask. Rule targets still use the whole document. */
export function previewScope(room: Room, selection: Entity | undefined) {
  const plan = room.floorPlan;
  if (!plan || !selection || selection.backstage) return;
  const id = roomOfPoint(room, selection.id, selection.position);
  const piece = plan.rooms.find(item => item.id === id);
  if (!piece) return;
  const alone = roomAlone(room, piece.id);
  if (!alone || !alone.keep.has(selection.id)) return;
  const storey = piece.storey ?? 0;
  const hidden = new Set([...alone.hide, ...otherStoreys(room, storey)]);
  if (hidden.has(selection.id)) return;
  // Exclude routes entirely outside this piece. A crossing cable stays in one piece.
  const rects = roomRects(piece);
  for (const route of room.routes ?? []) {
    if (hidden.has(route.id) || !Array.isArray(route.points) || !route.points.length) continue;
    const points = route.points as number[][];
    const z = route.profile === 'floor-line' ? 1 : 2;
    const outside = rects.every(rect => points.every(p => p[0]! < rect.x)
      || points.every(p => p[0]! > rect.x + rect.width)
      || points.every(p => p[z]! < rect.z)
      || points.every(p => p[z]! > rect.z + rect.depth));
    if (outside) hidden.add(route.id);
  }
  const entities = room.entities.filter(item => !hidden.has(item.id));
  const camera = cameraPreset({ entities, spawn: room.spawn }, 'three-quarter');
  camera.focus[1] += storeyElevation(plan, storey);
  return { id: piece.id, label: piece.label + ' · ' + storeyLabel(plan, storey), hidden, camera };
}
