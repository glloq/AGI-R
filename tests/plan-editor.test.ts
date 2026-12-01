import { describe, expect, it } from 'vitest';
import { History } from '../src/apps/plan/history';
import { fitView, MAX_SCALE, panBy, toGround, toScreen, zoomAt } from '../src/apps/plan/view';
import { checkFloorPlan, officeFloorPlan, singleRoomPlan } from '../src/content/floor-plan';
import { interpretStroke, mergeRooms, splitRoom } from '../src/content/floor-plan-ops';

const size = { width: 800, height: 500 };
const options = { step: 0.5, reach: 0.2, click: 0.15, opening: 'passage' as const, width: 0.9 };

describe('vue du plan', () => {
  it('passe du sol à l’écran et retour ; cadre une boîte avec sa marge', () => {
    const view = fitView(size, { minX: -8, maxX: 8, minZ: -5, maxZ: 5 });
    const [px, pz] = toScreen(view, size, 3, -2);
    expect(toGround(view, size, px, pz)).toEqual([expect.closeTo(3, 9), expect.closeTo(-2, 9)]);
    expect(toScreen(view, size, -9, 0)[0]).toBeGreaterThanOrEqual(0);
    expect(toScreen(view, size, 9, 0)[0]).toBeLessThanOrEqual(size.width);
  });

  it('le zoom garde le point sous le pointeur ; il est borné ; glisser déplace la vue', () => {
    const view = fitView(size, { minX: 0, maxX: 10, minZ: 0, maxZ: 10 });
    const before = toGround(view, size, 600, 120);
    const zoomed = zoomAt(view, size, 2, 600, 120);
    expect(toGround(zoomed, size, 600, 120)).toEqual([expect.closeTo(before[0], 9), expect.closeTo(before[1], 9)]);
    expect(zoomAt(view, size, 1e6, 0, 0).scale).toBe(MAX_SCALE);
    const moved = panBy(view, 40, 0);
    expect(toScreen(moved, size, 5, 5)[0]).toBeCloseTo(toScreen(view, size, 5, 5)[0] + 40, 9);
  });
});

describe('historique', () => {
  it('annule et rétablit un geste à la fois ; un nouveau geste efface le futur', () => {
    const history = new History<number>(3);
    history.record(1);
    history.record(2);
    expect(history.undo(3)).toBe(2);
    expect(history.redo(2)).toBe(3);
    history.record(3);
    expect(history.canRedo).toBe(false);
    for (let n = 4; n < 10; n++) history.record(n);
    let undone = 0;
    while (history.undo(0) !== undefined) undone++;
    expect(undone).toBe(3);
  });
});

describe('stylo : le geste décide', () => {
  const plan = officeFloorPlan();

  it('glisser dans le vide trace une pièce, calée sur la grille', () => {
    const stroke = interpretStroke(plan, [9.1, -4.9], [12.9, -2.1], options);
    expect(stroke.kind).toBe('room');
    if (stroke.kind !== 'room') return;
    expect(stroke.rect).toEqual({ x: 9, z: -5, width: 4, depth: 3 });
    expect(checkFloorPlan(stroke.plan)).toEqual([]);
  });

  it('partir d’un mur colle la pièce à ce mur (mur partagé, sans vide)', () => {
    // From the east wall of office 4 (x = 8), outward.
    const stroke = interpretStroke(plan, [8.1, -4], [11, -2], options);
    expect(stroke.kind).toBe('room');
    if (stroke.kind === 'room') expect(stroke.rect.x).toBe(8);
  });

  it('une pièce qui en chevauche une autre ou trop petite est refusée, avec la raison', () => {
    const over = interpretStroke(plan, [-9, -6], [-6, -3], options);
    expect(over).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/chevaucherait « Bureau 1 »/) });
    expect(interpretStroke(plan, [10, 10], [10.4, 12], options)).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/trop petite/) });
  });

  it('un clic sur un mur entre deux pièces pose une ouverture ; sur un mur extérieur, il dit pourquoi pas', () => {
    // The wall between offices 1 and 2 (x = −4, z −5..−1).
    const click = interpretStroke(plan, [-3.98, -3.1], [-4.02, -3.05], { ...options, opening: 'door' });
    expect(click.kind).toBe('opening');
    if (click.kind === 'opening') expect(click.plan.doors.at(-1)).toMatchObject({ kind: 'door', x: -4, z: -3, width: 0.9 });
    const outside = interpretStroke(plan, [-7, -5], [-7, -5], options);
    expect(outside).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/extérieur/) });
  });

  it('glisser le long d’un mur pose une ouverture aussi large que le geste', () => {
    // The wall between the meeting room (west) and the break room (east), x = 0, z 1..5.
    const stroke = interpretStroke(plan, [0.02, 2], [0, 4], { ...options, opening: 'arch' });
    expect(stroke.kind).toBe('opening');
    if (stroke.kind === 'opening') expect(stroke.plan.doors.at(-1)).toMatchObject({ kind: 'arch', width: 2, z: 3, x: 0 });
  });

  it('un trait d’un mur à l’autre à travers une pièce la divise en deux', () => {
    // Across the meeting room (x −8..0, z 1..5), from its north wall to its south wall at x = −6.
    const stroke = interpretStroke(plan, [-6.1, 1.05], [-5.9, 4.95], options);
    expect(stroke.kind).toBe('partition');
    if (stroke.kind !== 'partition') return;
    const rooms = stroke.plan.rooms.filter(room => room.label.startsWith('Salle de réunion'));
    expect(rooms.map(room => room.width)).toEqual([2, 6]);
    expect(checkFloorPlan(stroke.plan)).toEqual([]);
    // Across the door of the room (x = −4): refused, with the reason (no door in a corner).
    expect(interpretStroke(plan, [-4.1, 1.05], [-3.9, 4.95], options)).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/angle/) });
  });
});

describe('diviser et fusionner', () => {
  it('diviser garde 1 m de chaque côté ; fusionner rend la pièce d’origine sans le mur ni ses ouvertures', () => {
    const plan = singleRoomPlan(6, 4);
    expect(() => splitRoom(plan, 'piece-1', 'x', -2.5)).toThrow(/1 m/);
    const split = splitRoom(plan, 'piece-1', 'x', 0);
    expect(split.rooms).toHaveLength(2);
    const withDoor = { ...split, doors: [{ id: 'porte-1', x: 0, z: 0, kind: 'passage' as const, width: 0.9, height: 2.1 }] };
    expect(checkFloorPlan(withDoor)).toEqual([]);
    const merged = mergeRooms(withDoor, split.rooms[0]!.id, split.rooms[1]!.id);
    expect(merged.rooms).toHaveLength(1);
    expect(merged.rooms[0]).toMatchObject({ x: -3, z: -2, width: 6, depth: 4 });
    expect(merged.doors).toHaveLength(0);
  });

  it('deux pièces qui ne forment pas un rectangle gardent leur mur', () => {
    expect(() => mergeRooms(officeFloorPlan(), 'couloir', 'bureau-1')).toThrow(/rectangle/);
  });
});
