// Plan sur plusieurs étages (PL-5, docs/57 § 2.6) : un seul fichier, 3 étages au plus.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyCount, storeyElevation, storeyFall, storeyLabel, storeyPlan, withStorey } from '../src/content/floor-plan-storeys';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

function twoStoreys(): FloorPlan {
  const ground = floorPlanSchema.parse(singleRoomPlan(6, 5));
  const room = ground.rooms[0]!;
  return floorPlanSchema.parse({
    ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage' }],
    rooms: [room, { ...room, id: 'haut', label: 'Bureau du haut', storey: 1 }],
  });
}

describe('étages (PL-5)', () => {
  it('un plan sans étages en a un seul ; les noms par défaut', () => {
    const plan = floorPlanSchema.parse(singleRoomPlan(6, 5));
    expect(storeyCount(plan)).toBe(1);
    expect(storeyLabel(plan, 0)).toBe('Rez-de-chaussée');
    expect(storeyLabel(plan, 1)).toBe('Étage 1');
    expect(storeyPlan(plan, 0).rooms).toHaveLength(1);
  });

  it('un étage vide (« + Étage ») : signalé tant qu’il n’a pas de pièce, sans rien construire', () => {
    const ground = floorPlanSchema.parse(singleRoomPlan(6, 5));
    const plan = withStorey({ ...ground, storeys: [{ label: 'Rez-de-chaussée' }, { label: 'Étage 1' }] }, 1, { ...ground, rooms: [] });
    expect(storeyCount(plan)).toBe(2);
    expect(storeyPlan(plan, 1).rooms).toHaveLength(0);
    expect(checkFloorPlan(plan)).toEqual(['Étage 1 : aucune pièce : dessinez-en une, ou retirez l’étage.']);
    expect(floorPlanEntities(plan).length).toBe(floorPlanEntities(ground).length);
  });

  it('chaque étage est posé sur le plafond du dessous, sans face commune', () => {
    const plan = twoStoreys();
    expect(storeyElevation(plan, 0)).toBe(0);
    expect(storeyElevation(plan, 1)).toBeCloseTo(plan.height + 0.15 + 0.01, 6);
    const entities = floorPlanEntities(plan);
    const ids = entities.map(entity => entity.id);
    expect(new Set(ids).size).toBe(ids.length);
    const ceiling = entities.find(entity => entity.id === `plan-ceiling-${plan.rooms[0]!.id}`)!;
    const floor = entities.find(entity => entity.id === 'plan-floor-haut')!;
    const top = ceiling.position[1] + ceiling.size[1] / 2;
    const bottom = floor.position[1] - floor.size[1] / 2;
    expect(bottom).toBeGreaterThan(ceiling.position[1] - ceiling.size[1] / 2);
    expect(Math.abs(top - (floor.position[1] + floor.size[1] / 2))).toBeGreaterThan(0.005);
    // The upper storey's walls stand above the ground storey's.
    const walls = entities.filter(entity => entity.structure === 'wall');
    expect(walls.some(entity => entity.position[1] > plan.height)).toBe(true);
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(() => floorPlanRoom(plan, 'deux-etages', 'Deux étages')).not.toThrow();
  });

  it('modifier un étage garde les autres ; un id déjà pris ailleurs reçoit un suffixe', () => {
    const plan = twoStoreys();
    const upper = storeyPlan(plan, 1);
    expect(upper.rooms.map(room => room.id)).toEqual(['haut']);
    const ground = plan.rooms[0]!;
    const edited = { ...upper, rooms: [...upper.rooms, { ...ground, x: ground.x + 20 }] };
    const merged = withStorey(plan, 1, edited);
    expect(merged.rooms.filter(room => room.storey === 1).map(room => room.id)).toEqual(['haut', `${ground.id}-e1`]);
    expect(merged.rooms.find(room => room.id === ground.id)!.storey).toBeUndefined();
    // Back to the same plan: unchanged.
    expect(withStorey(plan, 1, storeyPlan(plan, 1))).toEqual(plan);
  });

  it('au plus 8 étages (PIECES-16) ; un problème d’un étage est nommé avec lui', () => {
    const plan = twoStoreys();
    expect(floorPlanSchema.safeParse({ ...plan, storeys: 'abcdefgh'.split('').map(label => ({ label })) }).success).toBe(true);
    expect(floorPlanSchema.safeParse({ ...plan, storeys: 'abcdefghi'.split('').map(label => ({ label })) }).success).toBe(false);
    const clash = { ...plan, rooms: [...plan.rooms, { ...plan.rooms[1]!, id: 'haut-2' }] };
    expect(checkFloorPlan(clash).every(problem => problem.startsWith('Étage : '))).toBe(true);
    expect(checkFloorPlan(clash).length).toBeGreaterThan(0);
  });
});

describe('escalier entre deux étages (PL-6a)', () => {
  it('monte du sol du rez-de-chaussée au sol de l’étage ; trémie découpée dans les dalles ; garde-corps sur trois côtés', async () => {
    const { stairsShape } = await import('../src/content/floor-plan-storeys');
    const base = twoStoreys();
    const room = base.rooms[0]!;
    // Along +x from the west part of the room.
    const plan = floorPlanSchema.parse({ ...base, rooms: base.rooms.map(item => ({ ...item, width: 10 })), stairs: [{ id: 'esc', x: room.x + 1, z: room.z + 1, direction: '+x' }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const shape = stairsShape(plan, plan.stairs[0]!);
    expect(shape.rise).toBeCloseTo(storeyElevation(plan, 1), 6);
    expect(shape.run).toBeGreaterThanOrEqual(shape.rise / 0.5 - 1e-6);
    const entities = floorPlanEntities(plan);
    const stairs = entities.find(entity => entity.id === 'plan-stairs-esc')!;
    expect(stairs).toMatchObject({ shape: 'stairs', slope: '+x', solid: false });
    expect(stairs.position[1] - stairs.size[1] / 2).toBeCloseTo(0, 6);
    expect(stairs.position[1] + stairs.size[1] / 2).toBeCloseTo(storeyElevation(plan, 1), 6);
    // No slab over the stairs: neither the ceiling under the storey nor its floor.
    const over = entities.filter(entity => (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.shape && entity.position[1] > 1 && entity.position[1] < storeyElevation(plan, 1) + 0.5).filter(entity => {
      const [x, , z] = entity.position;
      const [w, , d] = entity.size;
      return x + w / 2 > shape.rect.x + 0.01 && x - w / 2 < shape.rect.x + shape.rect.width - 0.01 && z + d / 2 > shape.rect.z + 0.01 && z - d / 2 < shape.rect.z + shape.rect.depth - 0.01;
    });
    expect(over).toEqual([]);
    // Three rails on the storey, and the gap between the ceiling under it and its floor lined on four sides (greg 2026-12-12).
    const guard = entities.find(entity => entity.id === 'plan-stairs-esc-garde-corps')!;
    expect(guard.colliders).toHaveLength(3 + 4);
    const slabs = entities.filter(entity => (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.shape && entity.position[1] > 1);
    const lowest = Math.min(...slabs.map(entity => entity.position[1] - entity.size[1] / 2));
    expect(guard.position[1] - guard.size[1] / 2).toBeCloseTo(lowest, 3);
    expect(guard.position[1] + guard.size[1] / 2).toBeCloseTo(storeyElevation(plan, 1) + 0.9, 3);
    const ids = entities.map(entity => entity.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('refusé sans étage au-dessus, ou s’il n’arrive dans aucune pièce', () => {
    const one = floorPlanSchema.parse({ ...floorPlanSchema.parse(singleRoomPlan(6, 5)), stairs: [{ id: 'esc', x: -2, z: 0, direction: '+x' }] });
    expect(checkFloorPlan(one).some(problem => problem.startsWith('Escalier esc : il n’y a pas d’étage'))).toBe(true);
    const base = twoStoreys();
    const room = base.rooms[0]!;
    const short = floorPlanSchema.parse({ ...base, stairs: [{ id: 'esc', x: room.x + 1, z: room.z + 1, direction: '-x' }] });
    expect(checkFloorPlan(short).some(problem => problem.includes('arrivée'))).toBe(true);
  });

  it('une téléportation d’un conduit du rez-de-chaussée vers un conduit de l’étage : porte levée, cible qui monte (PL-6b)', () => {
    const base = twoStoreys();
    const plan = floorPlanSchema.parse({
      ...base,
      ducts: [
        { id: 'bas', points: [[-2, 0], [2, 0]], capped: [false, true] },
        { id: 'haut', storey: 1, points: [[-2, 1], [2, 1]] },
      ],
      portals: [{ id: 'monte', from: 'bas', fromEnd: 1, to: 'haut' }],
    });
    expect(checkFloorPlan(plan).filter(problem => problem.includes('monte'))).toEqual([]);
    const gate = floorPlanEntities(plan).find(entity => entity.id === 'plan-portal-monte')!;
    expect(gate).toBeDefined();
    expect(gate.position[1]).toBeLessThan(storeyElevation(plan, 1));
    const mechanism = gate.mechanism as { type: 'teleport'; target: [number, number, number] };
    expect(mechanism.target[1]).toBeCloseTo(storeyElevation(plan, 1), 4);
    // The edited storeys keep it: the plan of one storey leaves it out, the whole plan keeps it.
    expect(storeyPlan(plan, 0).portals).toEqual([]);
    expect(withStorey(plan, 0, storeyPlan(plan, 0)).portals).toHaveLength(1);
  });

  it('joué : R-01 debout entre dans le conduit du bas et ressort dans celui de l’étage (PL-6b)', () => {
    const base = twoStoreys();
    const plan = floorPlanSchema.parse({
      ...base,
      ducts: [
        { id: 'bas', points: [[-2, 0], [2, 0]], capped: [false, true], height: 0.45 },
        { id: 'haut', storey: 1, points: [[-2, 1], [2, 1]], height: 0.45 },
      ],
      portals: [{ id: 'monte', from: 'bas', fromEnd: 1, to: 'haut' }],
    });
    const made = floorPlanRoom(plan, 'etages', 'Étages');
    const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } } }));
    world.player[0] = -2.6;
    world.player[2] = 0;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 300 && world.player[1] < 1; i++) world.step(1, 0, 1 / 30);
    expect(world.player[1]).toBeGreaterThan(storeyElevation(plan, 1) - 0.1);
    expect(Math.abs(world.player[2] - 1)).toBeLessThan(0.3);
  });

  it('une chute : le bout fermé d’un conduit de l’étage au-dessus du conduit du bas ; dalles et toit percés, puits (PL-6c)', () => {
    const base = twoStoreys();
    const plan = floorPlanSchema.parse({
      ...base,
      ducts: [
        { id: 'haut', storey: 1, points: [[-2, 0], [1, 0]], capped: [false, true] },
        { id: 'bas', points: [[-1, -2], [-1, 1], [2, 1], [2, -1]] },
      ],
      portals: [{ id: 'chute', from: 'haut', fromEnd: 1, to: 'bas' }],
    });
    // The end at x 1 is over nothing of « bas » (x 0,35 to 0,95, z −0,3 to 0,3): a teleport.
    expect(storeyFall(plan, plan.portals[0]!)).toBeUndefined();
    const over = floorPlanSchema.parse({ ...plan, ducts: [{ ...plan.ducts[0]!, points: [[-2, 1], [2.3, 1]] }, plan.ducts[1]!] });
    // Now over the side of « bas » along z at x 2 (z −1 to 1)? No: over its side along x, z 1.
    const fall = storeyFall(over, over.portals[0]!)!;
    expect(fall).toBeDefined();
    expect(checkFloorPlan(over).filter(problem => problem.includes('chute'))).toEqual([]);
    const entities = floorPlanEntities(over);
    expect(entities.find(entity => entity.id === 'plan-portal-chute')).toBeUndefined();
    const shaft = entities.find(entity => entity.id === 'plan-fall-chute')!;
    expect(shaft.position[1] - shaft.size[1] / 2).toBeCloseTo(fall.bottom, 4);
    expect(shaft.position[1] + shaft.size[1] / 2).toBeCloseTo(storeyElevation(over, 1), 4);
    // Nothing flat closes the hole between the two ducts.
    const [cx, cz] = [fall.hole.x + fall.hole.width / 2, fall.hole.z + fall.hole.depth / 2];
    const closing = entities.filter(entity => entity.solid !== false && !entity.colliders && Math.abs(entity.position[0] - cx) < entity.size[0] / 2 && Math.abs(entity.position[2] - cz) < entity.size[2] / 2 &&
      entity.position[1] - entity.size[1] / 2 < fall.top + 0.01 && entity.position[1] + entity.size[1] / 2 > fall.bottom);
    expect(closing.map(entity => entity.id)).toEqual([]);
  });

  it('joué : R-01 roule au bout du conduit de l’étage et tombe dans celui du bas, sans pouvoir remonter (PL-6c)', () => {
    const base = twoStoreys();
    const plan = floorPlanSchema.parse({
      ...base,
      ducts: [
        { id: 'haut', storey: 1, points: [[-2, 1], [2.3, 1]], capped: [false, true], height: 0.45 },
        { id: 'bas', points: [[-1, -2], [-1, 1], [2, 1], [2, -1]], height: 0.45 },
      ],
      portals: [{ id: 'chute', from: 'haut', fromEnd: 1, to: 'bas' }],
    });
    const made = floorPlanRoom(plan, 'chute', 'Chute');
    const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['compact', 'tall'], start: 'tall' } } }));
    const upstairs = storeyElevation(plan, 1);
    world.player[0] = -2.6;
    world.player[1] = upstairs;
    world.player[2] = 1;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 400 && world.player[1] > upstairs - 1; i++) world.step(1, 0, 1 / 30);
    for (let i = 0; i < 60; i++) world.step(0, 0, 1 / 30);
    expect(world.player[1]).toBeLessThan(0.05);
    expect(Math.abs(world.player[2] - 1)).toBeLessThan(0.3);
    expect(world.player[0]).toBeGreaterThan(1.4);
  });

  /** A room of 10 m with human or robot stairs rising +x from its west part, played in `mode`. */
  function climb(stairs: Record<string, unknown>, mode: 'tall' | 'humanoid' | 'compact') {
    const base = twoStoreys();
    const room = base.rooms[0]!;
    const plan = floorPlanSchema.parse({ ...base, rooms: base.rooms.map(item => ({ ...item, width: 10 })), stairs: [{ id: 'esc', x: room.x + 1, z: room.z + 1, direction: '+x', ...stairs }] });
    expect(checkFloorPlan(plan)).toEqual([]);
    const made = floorPlanRoom(plan, 'esc', 'Escalier');
    const world = new World(roomSchema.parse({ ...made, settings: { ...made.settings, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: mode } } }));
    return { plan, room, world, entity: made.entities.find(entity => entity.id === 'plan-stairs-esc')! };
  }

  it('marches humaines : 17 cm, plus court ; l’humanoïde monte, le tank reste en bas (ES-2)', () => {
    const human = climb({ steps: 'human' }, 'humanoid');
    expect(human.entity.riser).toBeGreaterThan(0.15);
    expect(human.entity.riser).toBeLessThanOrEqual(0.17);
    const robot = climb({}, 'humanoid');
    expect(robot.entity.riser).toBeUndefined();
    expect(human.entity.size[0]).toBeLessThan(robot.entity.size[0]);
    const up = storeyElevation(human.plan, 1);
    for (const [mode, reaches] of [['humanoid', true], ['tall', false]] as const) {
      const { world, room } = climb({ steps: 'human' }, mode);
      world.player[0] = room.x + 0.4;
      world.player[2] = room.z + 1;
      (world as unknown as { heading: number }).heading = -Math.PI / 2;
      for (let i = 0; i < 400 && world.player[1] < up - 0.01; i++) world.step(1, 0, 1 / 30);
      if (reaches) expect(world.player[1]).toBeCloseTo(up, 2);
      else expect(world.player[1]).toBeLessThan(0.08);
    }
  });

  it('dessous ouvert : R-01 passe sous la volée là où elle est assez haute, pas sous son pied (ES-1)', () => {
    for (const [open, under] of [[true, true], [false, false]] as const) {
      const { world, room, entity } = climb({ steps: 'human', open }, 'tall');
      expect(entity.open === true).toBe(open);
      // Across the flight (along z), 3 m up the run: the underside is far above the tank.
      world.player[0] = room.x + 4;
      world.player[2] = room.z + 2.6;
      for (let i = 0; i < 120; i++) world.step(0, -1, 1 / 30);
      expect(world.player[2] < room.z + 0.6).toBe(under);
      expect(world.player[1]).toBeLessThan(0.08);
    }
    // At its foot (the underside under the tank's head), the flight still stops it.
    const { world, room } = climb({ steps: 'human', open: true }, 'tall');
    world.player[0] = room.x + 1.4;
    world.player[2] = room.z + 2.6;
    for (let i = 0; i < 120; i++) world.step(0, -1, 1 / 30);
    expect(world.player[2]).toBeGreaterThan(room.z + 1.4);
  });
});

