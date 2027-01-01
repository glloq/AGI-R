import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, floorPlanEntities as planEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { collisionBodies } from '../src/content/collision-bodies';
import { DUCT, ductRamps, wallHoles } from '../src/content/floor-plan-ducts';
import { interpretDuct, setDuctHeight, setDuctLayout } from '../src/content/floor-plan-ops';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type Entity, type FloorPlan } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { PLAN_PRESETS } from '../src/content/floor-plan-presets';
import { World } from '../src/runtime/world';
import { outsideDuctPlan } from './fixtures/scenes/outside-duct-lab';
import { climbingDuctPlan } from './fixtures/scenes/climbing-duct-lab';

/** Two rooms (x −3..3 and 3..7, z −2.5..2.5), a low passage of 60 × 50 cm at x = 3, z = 1.5. */
const twoRooms = (ducts: FloorPlan['ducts'] = [], width = 0.6): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({
    ...base,
    rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }],
    doors: [{ id: 'porte-1', x: 3, z: 1.5, kind: 'crawl', width, height: DUCT.height }],
    ducts,
  });
};
const box = (entity: Entity) => ({
  min: entity.position.map((value, axis) => value - entity.size[axis]! / 2),
  max: entity.position.map((value, axis) => value + entity.size[axis]! / 2),
});
const overlap = (a: Entity, b: Entity) => {
  const [p, q] = [box(a), box(b)];
  return [0, 1, 2].every(axis => Math.min(p.max[axis]!, q.max[axis]!) - Math.max(p.min[axis]!, q.min[axis]!) > 1e-6);
};


/**
 * The plan's entities with each duct shell (PL-18: walls and roof of a side in one entity) split
 * into its boxes, named as before: « Toit » (a shell thick) or « Paroi ».
 */
function floorPlanEntities(...args: Parameters<typeof planEntities>): Entity[] {
  return planEntities(...args).flatMap(entity => (entity.label.startsWith('Coque') || (entity.label.startsWith('Toit') && entity.colliders) ? collisionBodies([entity]).map(body => {
    const rest = { ...body } as Entity;
    delete rest.colliders;
    return { ...rest, label: `${Math.abs(body.size[1] - DUCT.shell) < 1e-6 ? 'Toit' : 'Paroi'}${entity.label.slice('Coque'.length)}` } as Entity;
  }) : [entity]));
}

describe('conduits de ventilation (PL-10)', () => {
  it('schéma v63 : un plan v62 sans conduit migre sans changement', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(63);
    const room = floorPlanRoom(twoRooms(), 'conduit', 'Conduit');
    const old = { ...structuredClone(room), schemaVersion: 62 } as Record<string, unknown>;
    delete (old.floorPlan as Record<string, unknown>).ducts;
    const migrated = roomSchema.parse(migrateRoom(old));
    expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(migrated.floorPlan!.ducts).toEqual([]);
  });

  it('un conduit droit d’une pièce à l’autre par un passage bas : parois, toit et volume, sans chevauchement', () => {
    const plan = twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]] }]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const duct = entities.filter(item => item.id.startsWith('plan-duct-c1-'));
    const walls = duct.filter(item => item.structure === 'wall');
    // Two side walls up to the top of the roof, and the roof between them on each side of the low
    // passage crossed: each wall in one shell, the roof apart (PL-18, CONDUITS-13c: the editor hides
    // the roof and cuts away one wall).
    expect(walls).toHaveLength(4);
    expect(planEntities(plan).filter(item => item.id.startsWith('plan-duct-c1-') && item.structure === 'wall')).toHaveLength(3);
    const solid = entities.filter(item => item.solid && item.structure);
    for (const wall of walls) for (const other of solid.filter(item => item !== wall)) expect(overlap(wall, other), `${wall.id} / ${other.id}`).toBe(false);
    const zone = duct.find(item => item.mechanism?.type === 'zone')!;
    expect(zone.mechanism).toEqual({ type: 'zone', duct: true });
    expect(zone.solid).toBe(false);
    expect(box(zone).min[0]).toBeCloseTo(1, 6);
    expect(box(zone).max[0]).toBeCloseTo(5, 6);
    expect(roomSchema.parse(floorPlanRoom(plan, 'conduit', 'Conduit')).floorPlan!.ducts).toHaveLength(1);
  });

  it('un conduit en L : les parois se ferment au coin sans se chevaucher ni boucher l’intérieur', () => {
    const plan = twoRooms([{ id: 'c1', points: [[1, -1], [1, 1.5], [5, 1.5]] }]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const walls = floorPlanEntities(plan).filter(item => item.id.startsWith('plan-duct-') && item.structure === 'wall');
    for (const a of walls) for (const b of walls.filter(item => item !== a)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    // The inside of the corner is free: nothing solid at robot height there.
    expect(walls.some(wall => { const { min, max } = box(wall); return min[0]! < 1 && max[0]! > 1 && min[2]! < 1.5 && max[2]! > 1.5 && min[1]! < 0.2; })).toBe(false);
  });

  it('perce un mur sans passage bas ; refuse une porte à battant, un passage trop étroit, un côté en biais, un pilier sur le chemin', () => {
    const problem = (plan: FloorPlan) => checkFloorPlan(plan).join(' ');
    // A plain wall (PL-16): the duct makes its own hole.
    expect(problem(twoRooms([{ id: 'c1', points: [[1, -1], [5, -1]] }]))).toBe('');
    expect(problem(floorPlanSchema.parse({ ...twoRooms([{ id: 'c1', points: [[1, -1], [5, -1]] }]), doors: [{ id: 'p', x: 3, z: -1, kind: 'door', width: 0.9, height: 2 }] }))).toMatch(/traverse la porte p : un battant/);
    // Through a plain passage: allowed.
    expect(problem(floorPlanSchema.parse({ ...twoRooms([{ id: 'c1', points: [[1, -1], [5, -1]] }]), doors: [{ id: 'p', x: 3, z: -1, kind: 'passage', width: 0.9, height: 2 }] }))).toBe('');
    expect(problem(twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]] }], 0.5))).toMatch(/plus large/);
    expect(problem(twoRooms([{ id: 'c1', points: [[1, 1], [2, 2]] }]))).toMatch(/biais/);
    // An end drawn away from every room: a dead end (greg 2026-12-10), no longer refused.
    expect(interpretDuct(twoRooms(), [[-4, 1.5], [1, 1.5]])).toMatchObject({ kind: 'duct', plan: { ducts: [{ capped: [true, false] }] } });
    expect(problem(twoRooms([{ id: 'c1', points: [[1, -2.5], [5, -2.5]] }]))).toMatch(/longe un mur/);
    const pillared = floorPlanSchema.parse({ ...twoRooms([{ id: 'c1', points: [[-2, 1.5], [1, 1.5]] }]), pillars: [{ id: 'p', x: 0, z: 1.5, size: 0.3 }] });
    expect(problem(pillared)).toMatch(/pilier/);
  });

  it('une trappe à un bout : un battant qui monte sur un signal, sans volume d’approche', () => {
    const entities = floorPlanEntities(twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false] }]));
    const hatch = entities.find(item => item.id === 'plan-duct-c1-hatch-1')!;
    expect(hatch.mechanism).toEqual({ type: 'door', travel: [0, 0.323, 0] });
    expect(hatch.position).toEqual([1, DUCT.height / 2, 1.5]);
    expect(entities.some(item => item.id === 'plan-duct-c1-hatch-2')).toBe(false);
  });

  it('le conduit est trop bas pour R-01 debout : il y entre replié (compact), et en ressort replié', () => {
    const base = floorPlanRoom(twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]] }]), 'conduit', 'Conduit');
    const room = roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } } });
    // Standing up, in front of the mouth (x = 1), facing it: the roof stops it.
    const standing = new World(room);
    standing.player[0] = 0.5;
    standing.player[2] = 1.5;
    const east = -Math.PI / 2;
    (standing as unknown as { heading: number }).heading = east;
    for (let i = 0; i < 60; i++) standing.step(1, 0, 1 / 30);
    expect(standing.player[0]).toBeLessThan(1 - 0.1);
    expect(standing.inDuct).toBe(false);
    // Folded up: it goes in, the view is held, it cannot stand up inside.
    const folded = new World(room);
    folded.player[0] = 0.5;
    folded.player[2] = 1.5;
    (folded as unknown as { heading: number }).heading = east;
    expect(folded.apply({ type: 'mode', mode: 'compact' })).toBe(true);
    for (let i = 0; i < 30 && !folded.inDuct; i++) folded.step(1, 0, 1 / 30);
    expect(folded.inDuct).toBe(true);
    expect(folded.modeRefusal('tall')).toBe('space');
    for (let i = 0; i < 240 && folded.player[0] < 5.6; i++) folded.step(1, 0, 1 / 30);
    expect(folded.player[0]).toBeGreaterThan(5.4);
    expect(folded.inDuct).toBe(false);
    expect(folded.body.mode).toBe('compact');
  });

  it('l’outil Conduits perce les murs qu’il traverse, sans porte à poser (PL-16)', () => {
    const base = singleRoomPlan(6, 5);
    const plan = floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }], doors: [] });
    const result = interpretDuct(plan, [[1, -1], [1, -1], [5, -1]], [false, true]);
    expect(result.kind).toBe('duct');
    if (result.kind !== 'duct') return;
    expect(result.plan.doors).toEqual([]);
    expect(result.plan.ducts).toEqual([{ id: 'conduit-1', points: [[1, -1], [5, -1]], hatch: [false, true] }]);
    // The wall at x = 3: open inside the duct (60 × 34 cm), standing above and beside it.
    const walls = floorPlanEntities(result.plan).filter(item => item.id.startsWith('plan-wall-'));
    const solidAt = (x: number, y: number, z: number) => walls.some(wall => { const { min, max } = box(wall); return min[0]! < x && max[0]! > x && min[1]! < y && max[1]! > y && min[2]! < z && max[2]! > z; });
    expect(solidAt(3, 0.15, -1)).toBe(false);
    expect(solidAt(3, 0.6, -1)).toBe(true);
    expect(solidAt(3, 0.15, -1.5)).toBe(true);
    expect(solidAt(3, 0.15, -0.5)).toBe(true);
    expect(interpretDuct(result.plan, [[2, -2], [2, 0]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/^Le conduit croise/) });
  });

  it('« Appliquer » le plan garde le volume du conduit et ce qui est câblé à sa trappe', () => {
    const room = floorPlanRoom(twoRooms(), 'conduit', 'Conduit');
    const applied = applyFloorPlan(room, twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false] }]));
    expect(applied.entities.some(item => item.id === 'plan-duct-c1-zone-1')).toBe(true);
    const wired = { ...applied, entities: [...applied.entities, { id: 'bouton', label: 'Bouton', position: [0, 0.5, 0], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: true, mechanism: { type: 'switch', initial: false } }],
      links: [...applied.links, { from: 'bouton', to: 'plan-duct-c1-hatch-1' }] } as typeof applied;
    const again = applyFloorPlan(roomSchema.parse(wired), twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false] }]));
    expect(again.links).toContainEqual(expect.objectContaining({ from: 'bouton', to: 'plan-duct-c1-hatch-1' }));
  });
});

describe('hauteur des conduits (PL-10b-1)', () => {
  it('schéma v65 : un conduit de 45 cm ; R-01 debout y passe, sans se replier', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(65);
    const tall = floorPlanSchema.parse({ ...twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], height: 0.45 }]), doors: [{ id: 'porte-1', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: 0.45 }] });
    expect(checkFloorPlan(tall)).toEqual([]);
    const roof = floorPlanEntities(tall).find(item => item.label.startsWith('Toit'))!;
    expect(roof.position[1] - roof.size[1] / 2).toBeCloseTo(0.45, 3);
    const base = floorPlanRoom(tall, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } } }));
    world.player[0] = 0.5;
    world.player[2] = 1.5;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 240 && world.player[0] < 5.6; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(5.4);
    expect(world.body.mode).toBe('tall');
  });

  it('un passage bas trop bas est refusé par la validation, relevé par l’outil', () => {
    // A 45 cm duct through the 34 cm passage of twoRooms.
    expect(checkFloorPlan(twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], height: 0.45 }])).join(' ')).toMatch(/plus haut que le passage bas/);
    const made = interpretDuct(twoRooms(), [[1, 1.5], [5, 1.5]], undefined, 0.45);
    expect(made).toMatchObject({ kind: 'duct', passages: 0 });
    if (made.kind !== 'duct') return;
    expect(made.plan.doors[0]).toMatchObject({ kind: 'crawl', height: 0.45 });
    expect(made.plan.ducts[0]).toMatchObject({ height: 0.45 });
  });

  it('changer la hauteur d’un conduit garde son identifiant et relève ses passages', () => {
    const plan = twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false] }]);
    const next = setDuctHeight(plan, 'c1', 0.45);
    expect('plan' in next).toBe(true);
    if (!('plan' in next)) return;
    expect(next.plan.ducts).toEqual([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false], height: 0.45 }]);
    expect(next.plan.doors[0]).toMatchObject({ id: 'porte-1', height: 0.45 });
    const back = setDuctHeight(next.plan, 'c1', DUCT.height);
    expect('plan' in back && back.plan.ducts[0]).toEqual({ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false] });
  });
});

describe('conduits posés en hauteur (PL-10b-2)', () => {
  const raised = (elevation: number, top = DUCT.height + elevation) => floorPlanSchema.parse({
    ...twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], elevation }]),
    doors: [{ id: 'porte-1', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: top }],
  });
  const walk = (plan: FloorPlan) => {
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -0.6;
    world.player[2] = 1.5;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    let highest = 0;
    let inside = false;
    for (let i = 0; i < 600 && world.player[0] < 6.3; i++) {
      world.step(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
      inside ||= world.inDuct;
    }
    return { world, highest, inside };
  };

  it('schéma v66 : sur un socle, avec une rampe à chaque bouche (jusqu’à 30 cm) ; R-01 monte, traverse et redescend', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(66);
    const plan = raised(0.25);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const ramps = entities.filter(item => item.shape === 'ramp');
    expect(ramps.map(item => [item.id, item.slope])).toEqual([['plan-duct-c1-ramp-1', '+x'], ['plan-duct-c1-ramp-2', '-x']]);
    expect(ramps[0]!.size[1] / ramps[0]!.size[0]).toBeLessThanOrEqual(0.3);
    const roof = entities.find(item => item.label.startsWith('Toit'))!;
    expect(roof.position[1] - roof.size[1] / 2).toBeCloseTo(0.25 + DUCT.height, 3);
    expect(entities.some(item => item.label.startsWith('Socle'))).toBe(true);
    // The passage is filled under the duct: a sill as high as the slab.
    const sill = entities.find(item => item.label.startsWith('Seuil'))!;
    expect(sill.position[1] + sill.size[1] / 2).toBeCloseTo(0.25, 3);
    const zone = entities.find(item => item.id === 'plan-duct-c1-zone-1')!;
    expect(zone.position[1] - zone.size[1] / 2).toBeCloseTo(0.25, 3);
    const { world, highest, inside } = walk(plan);
    expect(inside).toBe(true);
    expect(highest).toBeCloseTo(0.25, 2);
    expect(world.player[0]).toBeGreaterThan(6.2);
    expect(world.player[1]).toBeCloseTo(0, 3);
  });

  it('au-dessus de 30 cm, des marches ; R-01 replié les monte', () => {
    const plan = raised(0.5);
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(ductRamps(plan.ducts[0]!).map(ramp => [ramp.stairs, ramp.rect.width])).toEqual([[true, 1], [true, 1]]);
    const { world, highest, inside } = walk(plan);
    expect(inside).toBe(true);
    expect(highest).toBeCloseTo(0.5, 2);
    expect(world.player[0]).toBeGreaterThan(6.2);
  });

  it('refuse une rampe qui n’a pas la place, un passage trop bas ; l’outil ouvre le passage jusqu’au toit', () => {
    // 1 m: stairs of 2 m, from x = 5 to 7, into the east wall.
    expect(checkFloorPlan(raised(1)).join(' ')).toMatch(/n’a pas la place de sa volée de marches/);
    expect(checkFloorPlan(raised(0.25, DUCT.height)).join(' ')).toMatch(/ouvrez-le à 59 cm/);
    const made = interpretDuct(twoRooms(), [[1, 1.5], [5, 1.5]], undefined, DUCT.height, 0.25);
    expect(made).toMatchObject({ kind: 'duct', passages: 0 });
    if (made.kind !== 'duct') return;
    expect(made.plan.doors[0]).toMatchObject({ kind: 'crawl', height: 0.59 });
    expect(made.plan.ducts[0]).toEqual({ id: 'conduit-1', points: [[1, 1.5], [5, 1.5]], elevation: 0.25 });
    const lowered = setDuctLayout(made.plan, 'conduit-1', { elevation: 0 });
    expect('plan' in lowered && lowered.plan.ducts[0]).toEqual({ id: 'conduit-1', points: [[1, 1.5], [5, 1.5]] });
  });

  it('une téléportation relie deux conduits posés à la même hauteur seulement', async () => {
    const { portalPlacement } = await import('../src/content/floor-plan-ducts');
    const path = (dz: number): [number, number][] => [[0, dz], [0, dz + 1], [1, dz + 1], [1, dz + 2]];
    const ducts = [{ id: 'a', points: path(0), elevation: 0.25 }, { id: 'b', points: path(5) }] as FloorPlan['ducts'];
    expect(portalPlacement(ducts, { from: 'a', to: 'b' })).toMatchObject({ reason: expect.stringMatching(/posés à des hauteurs différentes/) });
    expect(portalPlacement([ducts[0]!, { ...ducts[1]!, elevation: 0.25 }], { from: 'a', to: 'b' })).not.toHaveProperty('reason');
  });
});

describe('scène « Plan : conduits surélevés » (PL-10b-2)', () => {
  it('plan sans problème ; R-01 replié passe par les marches, debout par la rampe', async () => {
    const { raisedDuctPlan, raisedDuctLabRoom } = await import('./fixtures/scenes/raised-duct-lab');
    expect(checkFloorPlan(floorPlanSchema.parse(raisedDuctPlan()))).toEqual([]);
    const room = roomSchema.parse(raisedDuctLabRoom());
    const cross = (z: number, mode: 'compact' | 'tall') => {
      const world = new World(roomSchema.parse({ ...room, settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: mode } } }));
      world.player[0] = -3.2;
      world.player[2] = z;
      (world as unknown as { heading: number }).heading = -Math.PI / 2;
      for (let i = 0; i < 600 && world.player[0] < 4.2; i++) world.step(1, 0, 1 / 30);
      return world.player[0];
    };
    expect(cross(1.5, 'compact')).toBeGreaterThan(4.1);
    expect(cross(3.5, 'tall')).toBeGreaterThan(4.1);
    // Standing, the 34 cm duct stops it.
    expect(cross(1.5, 'tall')).toBeLessThan(0);
  });
});

describe('hauteur libre, habillage et lumière des conduits (PL-10c)', () => {
  it('schéma v68 : hauteur de 23 cm à 1,5 m ; à 23 cm R-01 replié n’entre pas, à 60 cm il passe debout', async () => {
    const { clampDuctHeight, ductFit } = await import('../src/content/floor-plan-ducts');
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(68);
    expect(() => floorPlanSchema.parse(twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], height: 0.2 }]))).toThrow();
    expect([clampDuctHeight(10), clampDuctHeight(60), clampDuctHeight(300)]).toEqual([0.23, 0.6, 1.5]);
    expect([ductFit(0.23), ductFit(0.34), ductFit(0.6)]).toEqual(['closed', 'folded', 'standing']);
    const made = (height: number) => {
      const result = interpretDuct(twoRooms(), [[1, 1.5], [5, 1.5]], undefined, height);
      if (result.kind !== 'duct') throw new Error(result.kind);
      return result.plan;
    };
    expect(made(0.6).ducts[0]).toMatchObject({ height: 0.6 });
    const cross = (plan: FloorPlan, mode: 'compact' | 'tall') => {
      const base = floorPlanRoom(plan, 'conduit', 'Conduit');
      const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: mode } } }));
      world.player[0] = 0.5;
      world.player[2] = 1.5;
      (world as unknown as { heading: number }).heading = -Math.PI / 2;
      for (let i = 0; i < 300 && world.player[0] < 5.6; i++) world.step(1, 0, 1 / 30);
      return world.player[0];
    };
    expect(cross(made(0.6), 'tall')).toBeGreaterThan(5.4);
    expect(cross(made(0.23), 'compact')).toBeLessThan(1);
  });

  it('un habillage parmi cinq métaux, un fond métallique, des réglettes par tronçon', () => {
    const plan = twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], look: 'galva', light: true }]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const wall = entities.find(item => item.label.startsWith('Paroi'))!;
    expect(wall.surface).toMatchObject({ material: 'duct-sheet' });
    const plate = entities.find(item => item.label.startsWith('Fond'))!;
    expect(plate.position[1] + plate.size[1] / 2).toBeCloseTo(0.01, 6);
    expect(entities.filter(item => item.id.startsWith('plan-duct-c1-light-'))).toHaveLength(1);
    const chosen = interpretDuct(twoRooms(), [[1, 1.5], [5, 1.5]], undefined, DUCT.height, 0, { look: 'inox', light: true });
    expect(chosen.kind === 'duct' && chosen.plan.ducts[0]).toEqual({ id: 'conduit-1', points: [[1, 1.5], [5, 1.5]], look: 'inox', light: true });
  });
});

describe('conduits hors des pièces (PL-10d)', () => {
  /** Two rooms 2 m apart: x −3..3 and 5..9, z −2.5..2.5, no opening. */
  const apart = () => {
    const base = singleRoomPlan(6, 5);
    return floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 5, width: 4 }], doors: [] });
  };
  const drive = (plan: FloorPlan, legs: readonly { way: readonly [number, number]; until: (p: number[]) => boolean }[], start: readonly [number, number] = [0.5, 1.5]) => {
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = start[0];
    world.player[2] = start[1];
    let inside = false;
    for (const leg of legs) {
      for (let i = 0; i < 600 && !leg.until(world.player); i++) {
        world.step(leg.way[0], leg.way[1], 1 / 30);
        inside ||= world.inDuct;
      }
    }
    return { world, inside };
  };

  it('d’une pièce à l’autre par dehors : deux murs percés sans clapet, un fond continu ; R-01 replié passe', () => {
    const result = interpretDuct(apart(), [[1, 1.5], [7, 1.5]]);
    expect(result).toMatchObject({ kind: 'duct' });
    if (result.kind !== 'duct') return;
    expect(checkFloorPlan(result.plan)).toEqual([]);
    const entities = floorPlanEntities(result.plan);
    // No robot flap shuts the passages: the duct is behind them.
    expect(entities.some(item => item.id.startsWith('plan-door-'))).toBe(false);
    const plates = entities.filter(item => item.id.startsWith('plan-duct-') && item.structure === 'floor');
    expect(Math.min(...plates.map(item => box(item).min[0]!))).toBeLessThanOrEqual(1);
    expect(Math.max(...plates.map(item => box(item).max[0]!))).toBeGreaterThanOrEqual(7);
    expect(plates.reduce((sum, item) => sum + item.size[0]!, 0)).toBeCloseTo(6, 3);
    const { world, inside } = drive(result.plan, [{ way: [1, 0], until: p => p[0]! > 7.6 }]);
    expect(inside).toBe(true);
    expect(world.player[0]).toBeGreaterThan(7.5);
    expect(world.player[1]).toBeGreaterThan(-0.05);
  });

  it('en U par dehors, d’un mur à l’autre d’une même pièce ou de deux pièces côte à côte ; R-01 suit les coudes', () => {
    const base = singleRoomPlan(6, 5);
    const plan = floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Est', x: 3, width: 4 }], doors: [] });
    const result = interpretDuct(plan, [[1, 0], [1, -4], [5, -4], [5, 0]], [true, true]);
    expect(result).toMatchObject({ kind: 'duct' });
    if (result.kind !== 'duct') return;
    expect(checkFloorPlan(result.plan)).toEqual([]);
    // The hatches shut both mouths: without them, R-01 goes through.
    const open = floorPlanSchema.parse({ ...result.plan, ducts: result.plan.ducts.map(duct => ({ ...duct, hatch: undefined })) });
    const through = drive(open, [
      { way: [0, -1], until: p => p[2]! < -3.9 },
      { way: [1, 0], until: p => p[0]! > 4.95 },
      { way: [0, 1], until: p => p[2]! > 0.5 },
    ], [1, 0.5]);
    expect(through.inside).toBe(true);
    expect(through.world.player[0]).toBeGreaterThan(4.7);
    expect(through.world.player[2]).toBeGreaterThan(0.4);
  });

  it('la scène « conduits par dehors » est valide, sans clapet ; R-01 replié prend le conduit du nord', () => {
    const plan = floorPlanSchema.parse(outsideDuctPlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(floorPlanEntities(plan).some(item => item.id.startsWith('plan-door-'))).toBe(false);
    const { world, inside } = drive(plan, [
      { way: [0, -1], until: p => p[2]! < -1.4 },
      { way: [1, 0], until: p => p[0]! > 3.95 },
      { way: [0, 1], until: p => p[2]! > 2 },
    ], [-2, 2]);
    expect(inside).toBe(true);
    expect(world.player[0]).toBeGreaterThan(3.7);
    expect(world.player[2]).toBeGreaterThan(1.9);
  });
});

describe('conduits qui montent et descendent (PL-14a)', () => {
  /** Three rooms in a row (x −3..3, 3..7, 7..12, z −2.5..2.5), no opening. */
  const three = () => {
    const base = singleRoomPlan(6, 5);
    return floorPlanSchema.parse({ ...base, rooms: [...base.rooms, { ...base.rooms[0]!, id: 'piece-2', label: 'Milieu', x: 3, width: 4 }, { ...base.rooms[0]!, id: 'piece-3', label: 'Est', x: 7, width: 5 }], doors: [] });
  };
  const drive = (plan: FloorPlan, until: number) => {
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -2.6;
    world.player[2] = 1.5;
    let [highest, inside] = [0, false];
    for (let i = 0; i < 900 && world.player[0] < until; i++) {
      world.step(1, 0, 1 / 30);
      highest = Math.max(highest, world.player[1]);
      inside ||= world.inDuct;
    }
    return { world, highest, inside };
  };

  it('schéma v70 : une hauteur à chaque point ; un point entre deux côtés alignés reste', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(70);
    const result = interpretDuct(three(), [[-2, 1.5], [5, 1.5], [11.4, 1.5]], undefined, DUCT.height, 0, { levels: [0, 0.5, 0] });
    expect(result).toMatchObject({ kind: 'duct' });
    if (result.kind !== 'duct') return;
    expect(result.plan.ducts[0]).toEqual({ id: 'conduit-1', points: [[-2, 1.5], [5, 1.5], [11.4, 1.5]], levels: [0, 0.5, 0] });
    expect(checkFloorPlan(result.plan)).toEqual([]);
    // The holes in the walls it crosses follow its height there: past its climb, from under its slab (0.45 m) to over its roof.
    expect([3, 7].map(line => wallHoles(result.plan.ducts, 'z', line, -2.5, 2.5))).toEqual([[{ from: 1.15, to: 1.85, bottom: 0.45, top: 0.89 }], [{ from: 1.15, to: 1.85, bottom: 0.45, top: 0.89 }]]);
  });

  it('monte au milieu d’un côté par des marches, redescend ; les parois suivent ; R-01 replié passe d’une salle à l’autre', () => {
    const result = interpretDuct(three(), [[-2, 1.5], [5, 1.5], [11.4, 1.5]], undefined, DUCT.height, 0, { levels: [0, 0.5, 0] });
    if (result.kind !== 'duct') throw new Error(result.kind === 'invalid' ? result.reason : 'conduit');
    expect(checkFloorPlan(result.plan)).toEqual([]);
    const entities = floorPlanEntities(result.plan);
    const climbs = entities.filter(item => item.id.startsWith('plan-duct-conduit-1-climb-'));
    expect(climbs.map(item => [item.id, item.shape, item.slope])).toEqual([['plan-duct-conduit-1-climb-1', 'stairs', '+x'], ['plan-duct-conduit-1-climb-2', 'stairs', '-x']]);
    expect(climbs[0]!.size[1]).toBe(0.5);
    // At x = 5 the inside floor is at 0.5 m: a socle under it, a roof at 0.84.
    const at5 = entities.filter(item => item.id.startsWith('plan-duct-') && box(item).min[0]! <= 5 && box(item).max[0]! >= 5 && box(item).min[2]! < 1.5 && box(item).max[2]! > 1.5);
    expect(at5.some(item => item.label.startsWith('Socle') && item.size[1] === 0.5)).toBe(true);
    expect(at5.some(item => item.label.startsWith('Toit') && Math.abs(item.position[1] - (0.84 + DUCT.shell / 2)) < 1e-6)).toBe(true);
    const walls = entities.filter(item => item.id.startsWith('plan-duct-') && item.structure === 'wall');
    for (const a of walls) for (const b of walls.filter(item => item !== a)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    const { world, highest, inside } = drive(result.plan, 11.6);
    expect(inside).toBe(true);
    expect(highest).toBeGreaterThan(0.45);
    expect(world.player[0]).toBeGreaterThan(11.5);
    expect(world.player[1]).toBeLessThan(0.05);
  });

  it('refuse une pente dans un mur, un côté trop court, une sortie par le sol d’un conduit qui monte', () => {
    const problem = (plan: FloorPlan) => checkFloorPlan(plan).join(' ');
    const base = interpretDuct(three(), [[-2, 1.5], [5, 1.5], [11.4, 1.5]]);
    if (base.kind !== 'duct') throw new Error('conduit');
    // From x = 1 to 5 the middle is x = 3: the wall between the first two rooms.
    expect(problem({ ...base.plan, ducts: [{ ...base.plan.ducts[0]!, points: [[1, 1.5], [5, 1.5]], levels: [0, 0.3] }] })).toMatch(/dans un mur/);
    expect(problem({ ...base.plan, ducts: [{ ...base.plan.ducts[0]!, points: [[4, 1.5], [5, 1.5], [11.4, 1.5]], levels: [0, 0.3, 0.3] }] })).toMatch(/trop court/);
    expect(problem({ ...base.plan, ducts: [{ ...base.plan.ducts[0]!, levels: [0, 0.5] }] })).toMatch(/une hauteur pour chacun/);
  });

  it('la scène « conduit en pente » est valide ; R-01 replié la traverse', () => {
    const plan = floorPlanSchema.parse(climbingDuctPlan());
    expect(checkFloorPlan(plan)).toEqual([]);
    const { world, highest, inside } = drive(plan, 11.6);
    expect(inside).toBe(true);
    expect(highest).toBeGreaterThan(0.45);
    expect(world.player[0]).toBeGreaterThan(11.5);
  });
});

describe('ventilateurs dans les conduits (PL-14b)', () => {
  const fanned = (fans: number[] = [0]) => twoRooms([{ id: 'c1', points: [[-2, 1.5], [5, 1.5]], fans }]);
  const play = (plan: FloorPlan, stopped = false) => {
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    return new World(roomSchema.parse({
      ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } },
      entities: [...base.entities, { id: 'arret', label: 'Arrêt du ventilateur', position: [0, 0.4, -2], size: [0.1, 0.1, 0.1], color: '#cccccc', solid: false, mechanism: { type: 'switch', initial: stopped } }],
      links: [...base.links, { from: 'arret', to: 'plan-duct-c1-fan-1', input: 'in' }],
    }));
  };
  const east = (world: World, until: number) => {
    for (let i = 0; i < 600 && world.player[0] < until; i++) world.step(1, 0, 1 / 30);
  };

  it('un ventilateur au milieu du côté, en travers ; refus sur une pente, un côté trop court, près d’un mur', () => {
    const plan = fanned();
    expect(checkFloorPlan(plan)).toEqual([]);
    const fan = floorPlanEntities(plan).find(item => item.id === 'plan-duct-c1-fan-1')!;
    expect(fan).toMatchObject({ model: 'fan', solid: true, position: [1.5, DUCT.height / 2, 1.5], mechanism: { type: 'door', swing: { hinge: '+z', toward: '+x' } } });
    const problem = (plan: FloorPlan) => checkFloorPlan(plan).join(' ');
    expect(problem(twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], fans: [0] }]))).toMatch(/trop près d’un mur/);
    expect(problem(twoRooms([{ id: 'c1', points: [[-2, 1.5], [5, 1.5]], fans: [1] }]))).toMatch(/côté qu’il n’a pas/);
    expect(problem(twoRooms([{ id: 'c1', points: [[-2, 1.5], [-1, 1.5], [5, 1.5]], fans: [0] }]))).toMatch(/trop court/);
  });

  it('le ventilateur arrête R-01 ; arrêté par un signal, il s’écarte contre la paroi et R-01 passe', () => {
    const blocked = play(fanned());
    blocked.player[0] = -2.6;
    blocked.player[2] = 1.5;
    east(blocked, 5.6);
    expect(blocked.player[0]).toBeLessThan(1.5);
    // The switch on: the fan stopped, swung against the duct's wall.
    const open = play(fanned(), true);
    open.player[0] = -2.6;
    open.player[2] = 1.5;
    for (let i = 0; i < 30; i++) open.step(0, 0, 1 / 30);
    east(open, 5.6);
    expect(open.player[0]).toBeGreaterThan(5.5);
  });
});

describe('ventilateurs : réglages gardés (PL-14b)', () => {
  it('changer la hauteur d’un conduit garde ses ventilateurs', () => {
    const plan = twoRooms([{ id: 'c1', points: [[-2, 1.5], [5, 1.5]], fans: [0] }]);
    const next = setDuctLayout(plan, 'c1', { height: 0.45 });
    expect('plan' in next && next.plan.ducts[0]).toMatchObject({ id: 'c1', height: 0.45, fans: [0] });
  });
});

describe('embranchements (PL-14c)', () => {
  /** One room of 8 × 6 m (x −4..4, z −3..3): a duct along x at z = 1, a branch from z = −2 down onto it. */
  const room = (ducts: FloorPlan['ducts']) => floorPlanSchema.parse({ ...singleRoomPlan(8, 6), ducts });
  const main = { id: 'c1', points: [[-3, 1], [3, 1]] as [number, number][] };

  it('l’outil pose la fin d’un conduit sur un autre : un embranchement, sans trappe ni bouche, la paroi ouverte', () => {
    const result = interpretDuct(room([main]), [[0, -2], [0, 0.85]], [true, true]);
    expect(result.kind).toBe('duct');
    if (result.kind !== 'duct') return;
    expect(result.plan.ducts[1]!.points).toEqual([[0, -2], [0, 1]]);
    expect(checkFloorPlan(result.plan)).toEqual([]);
    const entities = floorPlanEntities(result.plan);
    // A hatch at the free end only.
    expect(entities.some(item => item.id === 'plan-duct-conduit-2-hatch-1')).toBe(true);
    expect(entities.some(item => item.id === 'plan-duct-conduit-2-hatch-2')).toBe(false);
    // No wall of either duct inside the other's inside, nothing overlapping.
    const walls = entities.filter(item => item.id.startsWith('plan-duct-') && item.structure === 'wall');
    for (const a of walls) for (const b of walls.filter(item => item !== a)) expect(overlap(a, b), `${a.id} / ${b.id}`).toBe(false);
    const insideAt = (x: number, z: number) => walls.some(wall => { const { min, max } = box(wall); return min[0]! < x && max[0]! > x && min[2]! < z && max[2]! > z && min[1]! < 0.2; });
    expect(insideAt(0, 0.68)).toBe(false);
    expect(insideAt(0, 1)).toBe(false);
    expect(insideAt(0, 1.32)).toBe(true);
  });

  it('R-01 replié prend l’embranchement puis le conduit principal', () => {
    const plan = room([main, { id: 'c2', points: [[0, -2], [0, 1]] }]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = 0;
    world.player[2] = -2.6;
    let inside = false;
    for (let i = 0; i < 600 && world.player[2] < 0.95; i++) { world.step(0, 1, 1 / 30); inside ||= world.inDuct; }
    for (let i = 0; i < 600 && world.player[0] < 3.5; i++) world.step(1, 0, 1 / 30);
    expect(inside).toBe(true);
    expect(world.player[0]).toBeGreaterThan(3.4);
  });

  it('refuse un embranchement d’une autre hauteur, trop près d’un coude', () => {
    const problem = (ducts: FloorPlan['ducts']) => checkFloorPlan(room(ducts)).join(' ');
    expect(problem([main, { id: 'c2', points: [[0, -2], [0, 1]], height: 0.45 }])).toMatch(/même hauteur intérieure/);
    expect(problem([main, { id: 'c2', points: [[0, -2], [0, 1]], elevation: 0.25 }])).toMatch(/autre hauteur|croise/);
    // On the main duct's end: not a branch, the ducts cross.
    expect(problem([main, { id: 'c2', points: [[2.9, -2], [2.9, 1]] }])).toMatch(/croise/);
  });
});

describe('impasses qui téléportent (PL-14d)', () => {
  /** One room of 8 × 6 m: a duct along x at z = 1, a branch from it down to a dead end at z = −2.4. */
  const room = (ducts: FloorPlan['ducts'], portals: FloorPlan['portals'] = []) => floorPlanSchema.parse({ ...singleRoomPlan(8, 6), ducts, portals });
  const main = { id: 'c1', points: [[-3, 1], [3, 1]] as [number, number][] };
  const branch = { id: 'c2', points: [[0, 1], [0, -2.4]] as [number, number][], capped: [false, true] as [boolean, boolean] };
  const play = (plan: FloorPlan) => {
    const base = floorPlanRoom(plan, 'conduit', 'Conduit');
    return new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  };

  it('un bout fermé : une paroi au fond, pas de bouche ni de trappe', () => {
    const plan = room([main, branch]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const cap = entities.filter(item => item.id.startsWith('plan-duct-c2') && item.label.startsWith('Fond de l’impasse'));
    expect(cap.length).toBeGreaterThan(0);
    expect(entities.some(item => item.id === 'plan-duct-c2-hatch-2')).toBe(false);
    // Without a teleport, R-01 stops at the closed end.
    const world = play(plan);
    world.player[0] = 0;
    world.player[2] = 0.5;
    for (let i = 0; i < 300; i++) world.step(0, -1, 1 / 30);
    expect(world.player[2]).toBeGreaterThan(-2.4);
  });

  it('R-01 qui entre dans l’impasse ressort au point choisi du réseau, tourné le long du conduit', () => {
    const plan = room([main, branch], [{ id: 'teleport-1', from: 'c2', to: 'c1', both: false, fromEnd: 1, at: [-2, 1.2] }]);
    expect(checkFloorPlan(plan)).toEqual([]);
    const gate = floorPlanEntities(plan).find(item => item.id === 'plan-portal-teleport-1')!;
    expect(gate).toMatchObject({ position: [0, DUCT.height / 2, -1.9], mechanism: { type: 'teleport', axis: 'z', direction: -1, target: [-2, 0, 1] } });
    const world = play(plan);
    world.player[0] = 0;
    world.player[2] = 0.5;
    let x = 0;
    for (let i = 0; i < 300 && world.player[0] > -1.5; i++) { world.step(0, -1, 1 / 30); x = world.player[0]; }
    expect(x).toBeLessThan(-1.5);
    expect(world.player[2]).toBeCloseTo(1, 0);
  });

  it('une impasse peut finir hors des pièces ; un bout ouvert, non', () => {
    const outside = (capped: [boolean, boolean]) => checkFloorPlan(floorPlanSchema.parse({ ...singleRoomPlan(8, 6), doors: [{ id: 'p', x: -1, z: -3, kind: 'crawl', width: 0.6, height: DUCT.height }], ducts: [{ id: 'c1', points: [[-1, 0], [-1, -5], [2, -5]], capped }] }));
    expect(outside([false, true])).toEqual([]);
    expect(outside([false, false]).join(' ')).toMatch(/hors des pièces/);
  });

  it('refuse un bout ouvert, une arrivée sur un coude, une autre hauteur', () => {
    const problem = (ducts: FloorPlan['ducts'], at: [number, number], fromEnd: 0 | 1 = 1) => checkFloorPlan(room(ducts, [{ id: 't', from: 'c2', to: 'c1', both: false, fromEnd, at }])).join(' ');
    expect(problem([main, { ...branch, capped: [false, false] }], [-2, 1])).toMatch(/pas une impasse/);
    expect(problem([main, branch], [-2.9, 1])).toMatch(/trop près d’un coude ou d’un bout/);
    expect(problem([{ ...main, elevation: 0.25 }, { id: 'c2', points: [[-1, -1], [-1, -2.4]], capped: [false, true] }], [-2, 1])).toMatch(/autre hauteur|hauteur/);
  });
});

describe('conduits tracés d’une pièce à l’autre (PL-16, retour de greg du 2026-12-09)', () => {
  const apartment = () => PLAN_PRESETS.find(item => item.id === 'apartment')!.make();

  it('de la chambre au séjour : le mur est percé, aucune porte ajoutée ; contre le battant d’une porte, refus expliqué', () => {
    const result = interpretDuct(apartment(), [[-4, 1.5], [1, 1.5]]);
    expect(result.kind).toBe('duct');
    if (result.kind !== 'duct') return;
    expect(result.plan.doors).toEqual(apartment().doors);
    expect(checkFloorPlan(result.plan)).toEqual([]);
    // Its walls would run through the bedroom door (z 0.05..0.95): refused, with the door named.
    expect(interpretDuct(apartment(), [[-4, 1], [1, 1]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/porte-chambre : un battant/) });
    // Through the plain passage of the living room (x −0.45..0.45): allowed.
    const through = interpretDuct(apartment(), [[0, -3], [0, 0]]);
    expect(through.kind === 'duct' && checkFloorPlan(through.plan)).toEqual([]);
  });

  it('un bout posé sur un mur ou juste avant : bouche murale sur la face du mur côté pièce (PL-25)', () => {
    // From the bedroom, out of the building to the west, back in to the north wall of the bedroom (z = −1.5).
    const result = interpretDuct(apartment(), [[-4, -0.5], [-6.5, -0.5], [-6.5, -2.5], [-3.5, -2.5], [-3.5, -1.55]]);
    expect(result.kind).toBe('duct');
    if (result.kind !== 'duct') return;
    const face = -1.5 + result.plan.wall / 2;
    expect(result.plan.ducts[0]!.points.at(-1)).toEqual([-3.5, face]);
    expect(checkFloorPlan(result.plan)).toEqual([]);
  });

  it('bouche murale (PL-25) : le mur percé à la taille de l’intérieur, la coque arrêtée derrière, encadrée, trappe dans le plan du mur', () => {
    const result = interpretDuct(apartment(), [[-4, -0.5], [-6.5, -0.5], [-6.5, -2.5], [-3.5, -2.5], [-3.5, -1.55]], [false, true]);
    if (result.kind !== 'duct') throw new Error('conduit refusé');
    const plan = result.plan;
    const half = plan.wall / 2;
    // The hole of the north wall of the bedroom: the inside only (60 cm wide, 34 cm high), and 9 mm
    // each side for the casing's edge (CONDUITS-24).
    const hole = wallHoles(plan.ducts, 'x', -1.5, -6, 0, plan.wall).find(item => item.mouth);
    expect(hole).toEqual({ from: -3.809, to: -3.191, bottom: 0, top: DUCT.height, mouth: true });
    const entities = planEntities(plan);
    // The shell stops at the far face of the wall: no box of it in the wall's thickness.
    const shell = collisionBodies(entities.filter(entity => entity.label.startsWith('Coque · conduit')));
    const span = (body: Entity, axis: number) => [body.position[axis]! - body.size[axis]! / 2, body.position[axis]! + body.size[axis]! / 2] as const;
    const inWall = shell.filter(body => span(body, 2)[1] > -1.5 - half + 0.001 && span(body, 2)[0] < -1.5 + half - 0.001 && span(body, 0)[1] > -3.85 && span(body, 0)[0] < -3.15);
    expect(inWall).toEqual([]);
    // Framed, its hatch flush with the room's face, inside the hole.
    const frame = entities.find(entity => entity.id.endsWith('-frame-2'));
    expect(frame?.structure).toBe('lintel');
    const hatch = entities.find(entity => entity.id.endsWith('-hatch-2'))!;
    expect(hatch.position[2]).toBeLessThan(-1.5 + half);
    expect(hatch.position[2]).toBeGreaterThan(-1.5);
    expect(checkFloorPlan(plan)).toEqual([]);
  });

  it('un embranchement part d’un conduit existant, même cliqué un peu à côté', () => {
    const first = interpretDuct(apartment(), [[-4, 1.5], [3.5, 1.5]]);
    if (first.kind !== 'duct') throw new Error('premier conduit refusé');
    const branch = interpretDuct(first.plan, [[1, 1.8], [1, -1]]);
    expect(branch.kind).toBe('duct');
    if (branch.kind !== 'duct') return;
    expect(branch.plan.ducts[1]!.points[0]).toEqual([1, 1.5]);
    expect(checkFloorPlan(branch.plan)).toEqual([]);
    expect(interpretDuct(first.plan, [[3.2, 1.5], [3.2, -1]])).toMatchObject({ kind: 'invalid', reason: expect.stringMatching(/^Embranchement trop près/) });
  });
});

describe('lumière des conduits (PL-25b) : données pour le rendu', () => {
  it('l’intérieur de chaque côté est une boîte noire ; les bouches s’ouvrent sur la pièce, avec leur trappe', async () => {
    const { ductDarkBoxes, ductOpenings } = await import('../src/content/floor-plan-ducts');
    const duct = { id: 'c', points: [[0, 3], [0, -2]] as [number, number][], hatch: [true, false] as [boolean, boolean] };
    expect(ductDarkBoxes(duct)).toEqual([{ x: 0, z: 0.5, halfX: DUCT.width / 2, halfZ: 2.5, bottom: 0, top: DUCT.height }]);
    expect(ductOpenings(duct)).toEqual([
      { duct: 'c', end: 0, x: 0, z: 3, axis: 'z', way: 1, bottom: 0, hatch: 'plan-duct-c-hatch-1' },
      { duct: 'c', end: 1, x: 0, z: -2, axis: 'z', way: -1, bottom: 0 },
    ]);
    // A dead end opens on nothing.
    expect(ductOpenings({ ...duct, capped: [false, true] })).toHaveLength(1);
  });
});

describe('trappe automatique (lot CD-3, réponse 385)', () => {
  const plan = (hatchAuto?: [boolean, boolean]) => twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false], ...(hatchAuto ? { hatchAuto } : {}) }]);
  const walk = (input: FloorPlan) => {
    const base = floorPlanRoom(input, 'conduit', 'Conduit');
    const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = -1.2;
    world.player[2] = 1.5;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 600 && world.player[0] < 5.6; i++) world.step(1, 0, 1 / 30);
    return world.player[0];
  };

  it('un volume d’approche d’un mètre autour du battant, câblé à lui ; rien sans hatchAuto', () => {
    const room = floorPlanRoom(plan([true, false]), 'conduit', 'Conduit');
    const zone = room.entities.find(item => item.id === 'plan-duct-c1-approach-1')!;
    expect(zone.mechanism).toEqual({ type: 'zone' });
    expect(zone.size[0]).toBeGreaterThanOrEqual(2);
    expect(room.links).toContainEqual(expect.objectContaining({ from: 'plan-duct-c1-approach-1', to: 'plan-duct-c1-hatch-1' }));
    const plain = floorPlanRoom(plan(), 'conduit', 'Conduit');
    expect(plain.entities.some(item => item.id.includes('approach'))).toBe(false);
    expect(plain.links.some(link => link.from.includes('approach'))).toBe(false);
  });

  it('« Appliquer » deux fois ne double pas le fil ; décocher retire volume et fil', () => {
    const once = applyFloorPlan(floorPlanRoom(twoRooms(), 'conduit', 'Conduit'), plan([true, false]));
    const twice = applyFloorPlan(once, plan([true, false]));
    expect(twice.links.filter(link => link.from === 'plan-duct-c1-approach-1')).toHaveLength(1);
    const off = applyFloorPlan(twice, plan());
    expect(off.entities.some(item => item.id === 'plan-duct-c1-approach-1')).toBe(false);
    expect(off.links.some(link => link.from === 'plan-duct-c1-approach-1')).toBe(false);
  });

  it('R-01 replié traverse : la trappe s’ouvre à son approche ; commandée sans signal, elle le bloque', () => {
    expect(walk(plan([true, false]))).toBeGreaterThan(5.5);
    expect(walk(plan())).toBeLessThan(1.2);
  });
});

describe('trappe à clé ou disquette (lot CD-4, réponse 384)', () => {
  const plan = (key = 'cle') => twoRooms([{ id: 'c1', points: [[1, 1.5], [5, 1.5]], hatch: [true, false], hatchKey: [key, ''] }]);
  const withKey = () => roomSchema.parse({
    ...floorPlanRoom(twoRooms(), 'conduit', 'Conduit'),
    entities: [...floorPlanRoom(twoRooms(), 'conduit', 'Conduit').entities,
      { id: 'cle', label: 'Clé', position: [-1.5, 0.1, 1.5], size: [0.2, 0.1, 0.2], color: '#f2c230', solid: false, mechanism: { type: 'item' } }],
  });

  it('un lecteur à côté du battant, côté pièce, câblé à lui ; sans l’objet dans la salle, ni lecteur ni fil', () => {
    const applied = applyFloorPlan(withKey(), plan());
    const reader = applied.entities.find(item => item.id === 'plan-duct-c1-reader-1')!;
    expect(reader.mechanism).toEqual({ type: 'socket', item: 'cle' });
    expect(reader.position[0]).toBeLessThan(1);
    expect(Math.abs(reader.position[2] - 1.5)).toBeGreaterThan(0.3);
    expect(applied.links).toContainEqual(expect.objectContaining({ from: 'plan-duct-c1-reader-1', to: 'plan-duct-c1-hatch-1' }));
    expect(applied.entities.some(item => item.id === 'plan-duct-c1-approach-1')).toBe(false);
    const missing = applyFloorPlan(withKey(), plan('disquette'));
    expect(missing.entities.some(item => item.id === 'plan-duct-c1-reader-1')).toBe(false);
    expect(missing.links.some(link => link.from === 'plan-duct-c1-reader-1')).toBe(false);
    expect(floorPlanRoom(plan(), 'conduit', 'Conduit').entities.some(item => item.id === 'plan-duct-c1-reader-1')).toBe(false);
  });

  it('« Appliquer » deux fois garde le lecteur et un seul fil', () => {
    const twice = applyFloorPlan(applyFloorPlan(withKey(), plan()), plan());
    expect(twice.entities.some(item => item.id === 'plan-duct-c1-reader-1')).toBe(true);
    expect(twice.links.filter(link => link.from === 'plan-duct-c1-reader-1')).toHaveLength(1);
  });

  it('R-01 prend la clé, la pose dans le lecteur : la trappe s’ouvre et il traverse', () => {
    const applied = applyFloorPlan(withKey(), plan());
    const world = new World(roomSchema.parse({ ...applied, settings: { ...applied.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player.splice(0, 3, -1.2, 0, 1.5);
    expect(world.interact('cle')).toBe(true);
    const reader = applied.entities.find(item => item.id === 'plan-duct-c1-reader-1')!;
    world.player.splice(0, 3, reader.position[0] - 0.4, 0, reader.position[2]);
    expect(world.interact('plan-duct-c1-reader-1')).toBe(true);
    world.player.splice(0, 3, -0.6, 0, 1.5);
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 600 && world.player[0] < 5.6; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(5.5);
  });
});
