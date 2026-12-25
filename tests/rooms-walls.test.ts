// Lot PIECES-10 (greg 2026-12-18) : un mur choisi dans la vue, ses pièces, sa suppression.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, singleRoomPlan, wallAt } from '../src/content/floor-plan';
import { interpretStroke } from '../src/content/floor-plan-ops';
import { nearCorner, planOutline, removeWall, roomsOfWall, wallPreview, wallRooms } from '../src/content/rooms-in-view';

function twoRooms() {
  const plan = singleRoomPlan(6, 4, 2.6);
  const room = plan.rooms[0]!;
  // A second room drawn against the first one's east wall.
  const made = interpretStroke(plan, [room.x + room.width, room.z], [room.x + room.width + 3, room.z + room.depth], { step: 0.5, reach: 0.3, click: 0.3, opening: 'passage', width: 0.9 });
  if (made.kind !== 'room') throw new Error(`pas de pièce : ${made.kind}`);
  return { plan: made.plan, first: room.id, second: made.id, line: room.x + room.width, middle: room.z + room.depth / 2 };
}

describe('murs choisis dans la vue', () => {
  it('donne les pièces d’un mur et fusionne les deux en le supprimant', () => {
    const { plan, first, second, line, middle } = twoRooms();
    const run = wallAt(plan, line, middle, 0.1)!;
    expect(run.axis).toBe('z');
    expect([...roomsOfWall(plan, run)!].sort()).toEqual([first, second].sort());
    const gone = removeWall(plan, run);
    if ('reason' in gone) throw new Error(gone.reason);
    expect(gone.plan.rooms).toHaveLength(1);
    expect(checkFloorPlan(gone.plan)).toEqual([]);
  });

  it('garde un mur extérieur', () => {
    const { plan, first } = twoRooms();
    const room = plan.rooms.find(item => item.id === first)!;
    const outside = wallAt(plan, room.x, room.z + 1, 0.1)!;
    expect(wallRooms(plan, outside)).toEqual([first]);
    expect(roomsOfWall(plan, outside)).toBeUndefined();
    expect(removeWall(plan, outside)).toHaveProperty('reason');
  });
});

describe('tout le niveau (PIECES-12)', () => {
  it('donne un style à toutes les pièces, éclaire puis retire les lumières', async () => {
    const { styleAllRooms, lightAllRooms, unlightRooms } = await import('../src/apps/room-tool-level');
    const { plan } = twoRooms();
    const styled = styleAllRooms(plan, 'corridor', false);
    expect(styled.rooms.every(item => item.theme === 'corridor' && item.lights === false)).toBe(true);
    expect(lightAllRooms(styled).rooms.every(item => item.lights)).toBe(true);
    const dark = unlightRooms(lightAllRooms(styled));
    expect(dark.rooms.every(item => !item.lights)).toBe(true);
    expect(dark.lamps).toEqual([]);
  });
});

describe('taille en chiffres (PIECES-13)', () => {
  it('élargit une pièce seule, refuse moins d’un mètre', async () => {
    const { resizeRoom } = await import('../src/content/rooms-in-view');
    const plan = singleRoomPlan(6, 4, 2.6);
    const id = plan.rooms[0]!.id;
    const wider = resizeRoom(plan, id, { width: 8, depth: 5 });
    if ('reason' in wider) throw new Error(wider.reason);
    const room = wider.plan.rooms[0]!;
    expect([room.width, room.depth]).toEqual([8, 5]);
    expect(checkFloorPlan(wider.plan)).toEqual([]);
    expect(resizeRoom(plan, id, { width: 0.5 })).toHaveProperty('reason');
  });

  it('place une pièce par son coin, la refuse sur une autre (FINITION-4)', async () => {
    const { placeRoom } = await import('../src/content/rooms-in-view');
    const { plan, first, second } = twoRooms();
    const other = plan.rooms.find(item => item.id === second)!;
    const moved = placeRoom(plan, first, { x: -20 });
    if ('reason' in moved) throw new Error(moved.reason);
    expect(moved.plan.rooms.find(item => item.id === first)).toMatchObject({ x: -20 });
    expect(placeRoom(plan, first, { x: other.x + 0.5 })).toHaveProperty('reason');
    expect(placeRoom(plan, 'absente', { x: 1 })).toHaveProperty('reason');
  });

  it('une pièce collée suit le mur déplacé', async () => {
    const { resizeRoom } = await import('../src/content/rooms-in-view');
    const { plan, first, second } = twoRooms();
    const made = resizeRoom(plan, first, { width: 7 });
    if ('reason' in made) throw new Error(made.reason);
    const a = made.plan.rooms.find(item => item.id === first)!;
    const b = made.plan.rooms.find(item => item.id === second)!;
    expect(a.width).toBe(7);
    expect(b.x).toBe(a.x + 7);
  });
});

describe('taille en chiffres, pièces alignées (PIECES-13)', () => {
  it('ne déplace que le côté de la pièce choisie', async () => {
    const { resizeRoom } = await import('../src/content/rooms-in-view');
    const plan = singleRoomPlan(6, 4, 2.6);
    const room = plan.rooms[0]!;
    // A second room south of the first, its east wall on the same line.
    const made = interpretStroke(plan, [room.x, room.z + room.depth], [room.x + room.width, room.z + room.depth + 3], { step: 0.5, reach: 0.3, click: 0.3, opening: 'passage', width: 0.9 });
    if (made.kind !== 'room') throw new Error(made.kind);
    const wider = resizeRoom(made.plan, room.id, { width: 8 });
    if ('reason' in wider) throw new Error(wider.reason);
    expect(wider.plan.rooms.find(item => item.id === made.id)!.width).toBe(6);
  });
});

describe('points et lignes du tracé (PIECES-17, 18)', () => {
  it('donne les angles des pièces de l’étage, sans doublon, et accroche le plus proche', () => {
    const { plan } = twoRooms();
    const { corners, sides } = planOutline(plan);
    // Two rooms side by side: 6 distinct corners, the shared wall's ends counted once.
    expect(corners).toHaveLength(6);
    expect(sides.length).toBeGreaterThanOrEqual(8);
    const [x, z] = corners[0]!;
    expect(nearCorner(corners, [x + 0.1, z - 0.1], 0.3)).toEqual([x, z]);
    expect(nearCorner(corners, [x + 1, z + 1], 0.3)).toBeUndefined();
  });

  it('montre les pièces d’un mur déplacé avant de relâcher, et le refus', () => {
    const { plan, first, line, middle } = twoRooms();
    const run = wallAt(plan, line, middle, 0.1)!;
    const moved = wallPreview(plan, run, line + 1);
    expect(moved.ok).toBe(true);
    const room = plan.rooms.find(item => item.id === first)!;
    expect(moved.rects.some(rect => Math.abs(rect.x + rect.width - (line + 1)) < 1e-6 && rect.x === room.x)).toBe(true);
    // Past the far wall of the second room: refused.
    expect(wallPreview(plan, run, line + 5).ok).toBe(false);
  });
});
