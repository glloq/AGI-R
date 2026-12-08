import { describe, expect, it } from 'vitest';
import { History } from '../src/apps/plan/history';
import { fitView, MAX_SCALE, panBy, toGround, toScreen, zoomAt } from '../src/apps/plan/view';
import { checkFloorPlan, floorPlanEntities, moveWall, officeFloorPlan, planSegments, roomArea, roomAt, roomRects, singleRoomPlan } from '../src/content/floor-plan';
import { interpretPolygon, interpretStroke, mergeRooms, splitRoom } from '../src/content/floor-plan-ops';
import { floorPlanSchema } from '../src/content/room';
import { closePath, normalize, polygonProblem, polygonRects, subtract } from '../src/content/plan-rects';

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
    expect(stroke.rects).toEqual([{ x: 9, z: -5, width: 4, depth: 3 }]);
    expect(checkFloorPlan(stroke.plan)).toEqual([]);
  });

  it('partir d’un mur colle la pièce à ce mur (mur partagé, sans vide)', () => {
    // From the east wall of office 4 (x = 8), outward.
    const stroke = interpretStroke(plan, [8.1, -4], [11, -2], options);
    expect(stroke.kind).toBe('room');
    if (stroke.kind === 'room') expect(stroke.rects[0]!.x).toBe(8);
  });

  it('une pièce qui en chevauche une autre ou trop petite est refusée, avec la raison', () => {
    // From the void to the void, across office 1.
    const over = interpretStroke(plan, [-9, -3], [-7, -6], options);
    expect(over).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/chevaucherait « Bureau 1 »/) });
    expect(interpretStroke(plan, [10, 10], [10.4, 12], options)).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/trop petite/) });
  });

  it('un clic sur un mur entre deux pièces pose une ouverture ; sur un mur extérieur, une porte ou une chatière fermées', () => {
    // The wall between offices 1 and 2 (x = −4, z −5..−1).
    const click = interpretStroke(plan, [-3.98, -3.1], [-4.02, -3.05], { ...options, opening: 'door' });
    expect(click.kind).toBe('opening');
    if (click.kind === 'opening') expect(click.plan.doors.at(-1)).toMatchObject({ kind: 'door', x: -4, z: -3, width: 0.9 });
    // A passage on an outside wall (office 1's north wall) is posed as a door, shut: nothing behind it.
    const outside = interpretStroke(plan, [-7, -5], [-7, -5], { ...options, opening: 'passage' });
    expect(outside).toMatchObject({ kind: 'opening', note: expect.stringMatching(/porte fermée/) });
    if (outside.kind === 'opening') {
      expect(outside.plan.doors.at(-1)).toMatchObject({ kind: 'door', x: -7, z: -5 });
      expect(checkFloorPlan(outside.plan)).toEqual([]);
    }
    // A low passage keeps its kind: a robot flap closes it.
    const crawl = interpretStroke(plan, [-7, -5], [-7, -5], { ...options, opening: 'crawl', width: 0.6 });
    expect(crawl).toMatchObject({ kind: 'opening', note: expect.stringMatching(/Chatière/) });
    if (crawl.kind === 'opening') expect(crawl.plan.doors.at(-1)).toMatchObject({ kind: 'crawl' });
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
    // The new room has a neutral name (2026-12-08).
    const rooms = stroke.plan.rooms.filter(room => room.id === stroke.room || room.id === stroke.id);
    expect(stroke.plan.rooms.find(room => room.id === stroke.id)!.label).toMatch(/^Pièce \d+$/);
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

  it('deux pièces voisines de formes quelconques fusionnent en une pièce composée ; deux pièces éloignées gardent leurs murs', () => {
    const merged = mergeRooms(officeFloorPlan(), 'couloir', 'bureau-1');
    const corridor = merged.rooms.find(room => room.id === 'couloir')!;
    expect(roomRects(corridor)).toHaveLength(2);
    expect(roomArea(corridor)).toBeCloseTo(32 + 16, 6);
    expect(merged.doors.some(door => door.id === 'porte-bureau-1')).toBe(false);
    expect(checkFloorPlan(merged)).toEqual([]);
    expect(() => mergeRooms(officeFloorPlan(), 'bureau-1', 'bureau-3')).toThrow(/ne se touchent pas/);
  });
});

describe('formes de pièce', () => {
  const L = { version: 1 as const, height: 2.6, wall: 0.15, doors: [], rooms: [{
    ...singleRoomPlan().rooms[0]!, x: 0, z: 0, width: 6, depth: 3, parts: [{ x: 0, z: 3, width: 3, depth: 3 }],
  }] };

  it('une pièce en L n’a pas de mur entre ses parties ; un sol et un plafond par partie', () => {
    expect(checkFloorPlan(L)).toEqual([]);
    const segments = planSegments(floorPlanSchema.parse(L));
    expect(segments.every(segment => segment.before !== segment.after)).toBe(true);
    // No wall on the line z = 3 between x = 0 and 3 (inside the L), a wall from 3 to 6.
    expect(segments.some(segment => segment.axis === 'x' && segment.line === 3 && segment.from < 3 - 1e-6)).toBe(false);
    expect(segments.some(segment => segment.axis === 'x' && segment.line === 3 && segment.from >= 3 - 1e-6)).toBe(true);
    const entities = floorPlanEntities(L);
    expect(entities.filter(entity => entity.structure === 'floor').map(entity => entity.id)).toEqual(['plan-floor-piece-1', 'plan-floor-piece-1-p2']);
    expect(roomAt(L, 1, 5)?.id).toBe('piece-1');
  });

  it('des parties disjointes ou qui se chevauchent sont refusées', () => {
    const apart = { ...L, rooms: [{ ...L.rooms[0]!, parts: [{ x: 7, z: 0, width: 2, depth: 2 }] }] };
    expect(checkFloorPlan(apart)[0]).toMatch(/en morceaux/);
    const over = { ...L, rooms: [{ ...L.rooms[0]!, parts: [{ x: 1, z: 1, width: 2, depth: 3 }] }] };
    expect(checkFloorPlan(over)[0]).toMatch(/se chevauchent/);
  });

  it('le stylo agrandit une pièce depuis l’intérieur, et l’entaille depuis l’extérieur', () => {
    const plan = singleRoomPlan(6, 4);
    // From inside (x −3..3, z −2..2) to the south-east, beyond the south wall: an L.
    const grow = interpretStroke(plan, [1, 1], [3, 4], options);
    expect(grow.kind).toBe('grow');
    if (grow.kind !== 'grow') return;
    expect(grow.rects).toEqual([{ x: 1, z: 2, width: 2, depth: 2 }]);
    expect(roomArea(grow.plan.rooms[0]!)).toBeCloseTo(28, 6);
    // From outside the north-east corner into the room: a notch, the room becomes an L.
    const notch = interpretStroke(plan, [4, -3], [1, 0], options);
    expect(notch.kind).toBe('notch');
    if (notch.kind !== 'notch') return;
    expect(notch.rects).toEqual([{ x: 1, z: -2, width: 2, depth: 2 }]);
    expect(roomArea(notch.plan.rooms[0]!)).toBeCloseTo(20, 6);
    expect(checkFloorPlan(notch.plan)).toEqual([]);
    // A notch that would cut the room in two is refused.
    expect(interpretStroke(plan, [-1, -3], [1, 3], options)).toMatchObject({ kind: 'invalid' });
  });

  it('les angles cliqués un à un tracent une pièce de toute forme orthogonale', () => {
    const corners: [number, number][] = [[10, 0], [16, 0], [16, 2], [12, 2], [12, 6], [10, 6]];
    const stroke = interpretPolygon(officeFloorPlan(), corners, {});
    expect(stroke.kind).toBe('room');
    if (stroke.kind !== 'room') return;
    expect(roomArea(stroke.plan.rooms.at(-1)!)).toBeCloseTo(12 + 8, 6);
    expect(checkFloorPlan(stroke.plan)).toEqual([]);
    // The last side closes itself on the first corner, with the corner it needs.
    expect(closePath([[0, 0], [4, 0], [4, 3]])).toEqual([[0, 0], [4, 0], [4, 3], [0, 3]]);
    expect(polygonProblem([[0, 0], [4, 0], [4, 4], [2, 4], [2, -1], [0, -1]])).toMatch(/croise/);
    expect(interpretPolygon(officeFloorPlan(), [[-6, -3], [-2, -3], [-2, 0], [-6, 0]], {})).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/chevaucherait/) });
  });

  it('un U se découpe en trois rectangles au plus ; les rectangles se soustraient et se regroupent', () => {
    const U = polygonRects([[0, 0], [1, 0], [1, 3], [2, 3], [2, 0], [3, 0], [3, 4], [0, 4]]);
    expect(U.reduce((sum, item) => sum + item.width * item.depth, 0)).toBeCloseTo(12 - 3, 6);
    expect(U.length).toBeLessThanOrEqual(3);
    expect(subtract({ x: 0, z: 0, width: 4, depth: 4 }, { x: 1, z: 1, width: 2, depth: 2 })).toHaveLength(4);
    expect(normalize([{ x: 0, z: 0, width: 2, depth: 1 }, { x: 2, z: 0, width: 1, depth: 1 }])).toEqual([{ x: 0, z: 0, width: 3, depth: 1 }]);
  });

  it('déplacer un mur d’une pièce en L ne déplace que ce mur ; diviser un L le coupe sur toute sa traversée', () => {
    // The wall x = 3 from z = 3 to 6 (east side of the lower arm) moves to x = 4.
    const moved = moveWall(L, { axis: 'z', line: 3, from: 3, to: 6 }, 4);
    expect(roomArea(moved.rooms[0]!)).toBeCloseTo(27 + 3, 6);
    expect(checkFloorPlan(moved)).toEqual([]);
    const split = splitRoom(L, 'piece-1', 'x', 1.5);
    expect(split.rooms.map(roomArea)).toEqual([expect.closeTo(9, 6), expect.closeTo(18, 6)]);
    expect(checkFloorPlan(split)).toEqual([]);
  });
});
