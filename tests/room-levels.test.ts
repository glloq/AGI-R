// Lot PIECES-23 (greg 2026-12-27) : une pièce très haute sur laquelle donnent plusieurs étages, et une
// pièce posée en hauteur à côté d'une autre, sans étage vide.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, doorDrops, floorPlanEntities, floorPlanRoom, leadsNowhere, planSegments, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { storeyCount, storeyElevation, storeyPlan, tallRoomOf, withStorey } from '../src/content/floor-plan-storeys';
import { roomsOutOfReach } from '../src/content/level-play-checks';
import { movedPart, roomLevelsNote, roomOntoStoreys, roomTopStorey, setRoomCeiling, setRoomElevation, setStoreyHeight, storeyAtHeight } from '../src/content/room-levels';
import { roomSchema } from '../src/content/room-migrations';
import { floorPlanSchema, type FloorPlan, type FloorPlanInput } from '../src/content/room';
import { roomBeside } from '../src/content/rooms-in-view';
import { World } from '../src/runtime/world';

const ok = <T extends object>(made: T | { reason: string }): T => {
  if ('reason' in made) throw new Error(made.reason);
  return made;
};
/** A hall (x −3..3, z −2.5..2.5) alone. */
const hall = () => floorPlanSchema.parse(singleRoomPlan(6, 5, 2.6));
/** A room drawn east of the hall on `storey`, joined to it by a passage. */
function beside(plan: FloorPlan, storey = 0): { plan: FloorPlan; id: string; linked: string[] } {
  const made = roomBeside(storeyPlan(plan, storey), [3.1, -2.5], [7, 2.5], 0.05, 'passage');
  if (!made || 'reason' in made) throw new Error(made?.reason ?? 'rien');
  const next = withStorey(plan, storey, made.plan);
  return { plan: next, id: next.rooms.at(-1)!.id, linked: made.linked };
}
function play(plan: FloorPlanInput, at: readonly [number, number, number]) {
  const world = new World(roomSchema.parse(floorPlanRoom(floorPlanSchema.parse(plan), 'essai', 'Essai')));
  [world.player[0], world.player[1], world.player[2]] = at;
  return world;
}
const run = (world: World, dx: number, dz: number, seconds: number) => { for (let tick = 0; tick < seconds * 30; tick++) world.step(dx, dz, 1 / 30); };

describe('pièce très haute : « Monte jusqu’à »', () => {
  const tall = () => ok(roomOntoStoreys(hall(), 'piece-1', 2));

  it('ajoute les étages qui manquent, en un volume jusqu’au plafond du dernier', () => {
    const { plan, added } = tall();
    expect(added).toBe(2);
    expect(storeyCount(plan)).toBe(3);
    expect(checkFloorPlan(plan)).toEqual([]);
    expect(storeyElevation(plan, 2)).toBeCloseTo(5.52);
    expect(plan.rooms).toHaveLength(1);
    expect(plan.rooms[0]!.height).toBeCloseTo(8.12);
    expect(roomTopStorey(plan, plan.rooms[0]!)).toBe(2);
    expect(roomLevelsNote(plan, plan.rooms[0]!)).toBe('monte jusqu’à « Étage 2 »');
    const slabs = floorPlanEntities(plan).filter(item => item.structure === 'floor' || item.structure === 'ceiling');
    expect(slabs.map(item => Math.abs(Math.round(item.position[1])))).toEqual([0, 8]);
  });

  it('des pièces à chaque étage donnent dessus par un passage, sans rien d’autre à régler', () => {
    let { plan } = tall();
    for (const storey of [0, 1, 2]) {
      const made = beside(plan, storey);
      expect(made.linked).toHaveLength(1);
      expect(checkFloorPlan(made.plan)).toEqual([]);
      plan = made.plan;
    }
    expect(plan.rooms.map(room => room.storey ?? 0)).toEqual([0, 0, 1, 2]);
    expect(plan.doors.map(door => door.storey ?? 0)).toEqual([0, 1, 2]);
    for (const door of plan.doors) {
      const own = storeyPlan(plan, door.storey ?? 0);
      const here = own.doors.find(item => item.id === door.id)!;
      expect(leadsNowhere(own, here)).toBe(false);
      expect(doorDrops(own, here, planSegments(own))).toHaveLength(door.storey ? 1 : 0);
    }
    expect(roomsOutOfReach(floorPlanRoom(plan, 'e', 'E')).map(room => room.id)).toEqual([]);
  });

  it('joué : R-01 sort de l’étage 2, tombe dans le hall ; un garde-corps le retient', () => {
    const made = beside(tall().plan, 2);
    const door = made.plan.doors[0]!;
    const top = storeyElevation(made.plan, 2);
    const world = play(made.plan, [5, top, door.z]);
    run(world, -1, 0, 0.5);
    expect(world.player[1]).toBeCloseTo(top, 1);
    run(world, -1, 0, 5);
    expect(world.player[1]).toBeLessThan(0.1);
    expect(world.player[0]).toBeLessThan(3);
    const railed = { ...made.plan, doors: [{ ...door, rail: true as const }] };
    expect(checkFloorPlan(railed)).toEqual([]);
    const held = play(railed, [5, top, door.z]);
    run(held, -1, 0, 5);
    expect(held.player[1]).toBeCloseTo(top, 1);
  });

  it('revient à son étage, garde la hauteur des étages, et refuse sous une pièce', () => {
    const { plan } = tall();
    const back = ok(roomOntoStoreys(plan, 'piece-1', 0));
    expect(back.plan.rooms[0]!.height).toBeUndefined();
    expect(roomTopStorey(back.plan, back.plan.rooms[0]!)).toBe(0);
    expect(storeyCount(back.plan)).toBe(1);
    const over = floorPlanSchema.parse({ ...back.plan, storeys: [{ label: 'Rez', height: 2.6 }, { label: 'Étage 1' }], rooms: [...back.plan.rooms, { ...back.plan.rooms[0]!, id: 'dessus', label: 'Dessus', storey: 1 }] });
    expect(roomOntoStoreys(over, 'piece-1', 1)).toEqual({ reason: expect.stringContaining('« Dessus » est au-dessus d’elle') });
    expect(setRoomCeiling(over, 'piece-1', 5)).toEqual({ reason: expect.stringContaining('« Dessus »') });
  });

  it('à peine plus haute que son étage, elle passe quand même', () => {
    const { plan } = tall();
    for (const [height, storeys] of [[2.6, 1], [2.9, 2], [3.4, 2], [4.4, 2], [5.6, 3]] as const) {
      const made = ok(setRoomCeiling(plan, 'piece-1', height)).plan;
      expect(checkFloorPlan(made)).toEqual([]);
      expect(storeyCount(made)).toBe(storeys);
    }
  });

  it('sa partie haute reste à elle : reconnue, jamais déplacée depuis l’étage', () => {
    const { plan } = tall();
    const own = storeyPlan(plan, 1);
    expect(own.rooms.map(room => tallRoomOf(plan, room.id)?.id)).toEqual(['piece-1']);
    expect(movedPart(plan, 1, own)).toBeUndefined();
    expect(movedPart(plan, 1, { ...own, rooms: own.rooms.map(room => ({ ...room, width: 4 })) })).toContain('monte depuis « Rez-de-chaussée »');
    expect(withStorey(plan, 1, own)).toEqual(plan);
  });
});

describe('pièce posée en hauteur : « Posée à »', () => {
  const high = (value = 2.5) => {
    const made = beside(hall());
    return { ...ok(setRoomElevation(made.plan, made.id, value)), id: made.id };
  };

  it('sol, murs et plafond montent ensemble ; la pièce d’à côté monte assez pour son passage, sans étage', () => {
    const { plan, raised, id } = high();
    expect(storeyCount(plan)).toBe(1);
    expect(raised).toEqual([plan.rooms[0]!.label]);
    expect(plan.rooms[0]!.height).toBe(5);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const floor = entities.find(item => item.id.startsWith(`plan-floor-${id}`))!;
    expect(floor.position[1] + floor.size[1] / 2).toBeCloseTo(2.5);
    expect(entities.find(item => item.id === `plan-ceiling-${id}`)!.position[1]).toBeCloseTo(5.175);
    // No stairs by itself at that height, a wall under the opening.
    expect(entities.some(item => item.id.startsWith('plan-step-'))).toBe(false);
    const sill = entities.find(item => item.id === `plan-sill-${plan.doors[0]!.id}`)!;
    expect(sill.position[1] + sill.size[1] / 2).toBeCloseTo(2.5);
  });

  it('joué : R-01 roule en haut, tombe dans la pièce d’à côté ; d’en bas, il ne passe pas dessous', () => {
    const { plan } = high();
    const z = plan.doors[0]!.z;
    const world = play(plan, [5, 2.5, z]);
    run(world, -1, 0, 0.5);
    expect(world.player[1]).toBeCloseTo(2.5, 1);
    run(world, -1, 0, 5);
    expect(world.player[1]).toBeLessThan(0.1);
    run(world, 1, 0, 5);
    expect(world.player[0]).toBeLessThan(3);
  });

  it('des marches sur demande y montent, et R-01 les prend', () => {
    const { plan } = high(1.5);
    const door = plan.doors[0]!;
    const steps = { ...plan, doors: [{ ...door, climb: true }] };
    expect(checkFloorPlan(steps)).toEqual([]);
    const world = play(steps, [-2.7, 0, door.z]);
    run(world, 1, 0, 8);
    expect(world.player[0]).toBeGreaterThan(3.5);
    expect(world.player[1]).toBeCloseTo(1.5, 1);
  });

  it('revient au sol ; refusée à la hauteur d’un étage déjà là', () => {
    const { plan, id } = high();
    expect(ok(setRoomElevation(plan, id, 0)).plan.rooms.find(room => room.id === id)).not.toHaveProperty('elevation');
    const up = ok(roomOntoStoreys(beside(hall()).plan, 'piece-1', 1)).plan;
    expect(setRoomElevation(up, up.rooms[1]!.id, 2.5)).toEqual({ reason: expect.stringContaining('mettez-la à cet étage') });
  });

  it('ce qui est posé dans la pièce monte avec elle', () => {
    const before = beside(hall());
    const base = floorPlanRoom(before.plan, 'e', 'E');
    const crate = { id: 'caisse', label: 'Caisse', solid: true, color: '#888888', position: [5, 0.25, 0], size: [0.5, 0.5, 0.5] };
    const room = roomSchema.parse({ ...base, entities: [...base.entities, crate, { ...crate, id: 'en-bas', position: [0, 0.25, 0] }] });
    const after = rebuiltByPlan(room, ok(setRoomElevation(before.plan, before.id, 2)).plan);
    expect(after.entities.find(item => item.id === 'caisse')!.position[1]).toBeCloseTo(2.25);
    expect(after.entities.find(item => item.id === 'en-bas')!.position[1]).toBeCloseTo(0.25);
  });
});

describe('pièce posée en hauteur dans un niveau à étages (niveau d’essai, docs/219)', () => {
  /** A hall over three storeys of 2.6 m, a duct from its floor to a room of the first storey. */
  const tall = () => beside(ok(roomOntoStoreys(hall(), 'piece-1', 2)).plan, 1).plan;
  const drawn = (plan: FloorPlan) => {
    const made = roomBeside(storeyPlan(plan, 0), [-2, 2.6], [2, 6], 0.05, 'door');
    if (!made || 'reason' in made) throw new Error(made?.reason ?? 'rien');
    const next = withStorey(plan, 0, made.plan);
    return { plan: next, id: next.rooms.at(-1)!.id };
  };

  it('son étage prend la hauteur qu’il faut, le hall et l’étage du dessus montent d’autant', () => {
    for (const value of [1, 1.5, 2]) {
      const before = drawn(tall());
      const made = ok(setRoomElevation(before.plan, before.id, value));
      expect(checkFloorPlan(made.plan)).toEqual([]);
      const grown = made.lifted! - 2.6;
      expect(grown).toBeGreaterThan(0);
      expect(storeyElevation(made.plan, 1)).toBeCloseTo(storeyElevation(before.plan, 1) + grown);
      const hallOf = (plan: FloorPlan) => plan.rooms.find(room => room.id === 'piece-1')!;
      expect(hallOf(made.plan).height).toBeCloseTo(hallOf(before.plan).height! + grown);
      expect(roomTopStorey(made.plan, hallOf(made.plan))).toBe(2);
    }
  });

  it('trop près de l’étage du dessus : refusée si elle existe déjà, tracée à cet étage si elle est nouvelle', () => {
    const before = drawn(tall());
    expect(setRoomElevation(before.plan, before.id, 2.5)).toEqual({ reason: expect.stringContaining('mettez-la à cet étage') });
    expect(storeyAtHeight(before.plan, 0, 1.5)).toEqual({ storey: 0, elevation: 1.5 });
    expect(storeyAtHeight(before.plan, 0, 2.5)).toEqual({ storey: 1, elevation: 0 });
    expect(storeyAtHeight(before.plan, 0, 4)).toEqual({ storey: 1, elevation: 1.24 });
    expect(storeyAtHeight(hall(), 0, 4)).toEqual({ storey: 0, elevation: 4 });
  });

  it('hauteur d’un étage changée : un conduit qui monte à l’étage du dessus y arrive toujours', () => {
    const plan = tall();
    const up = storeyElevation(plan, 1);
    const withDuct = floorPlanSchema.parse({ ...plan, ducts: [{ id: 'conduit-1', points: [[-2.4, 1.5], [-2.4, -1.8], [2, -1.8], [2, 1.5], [5, 1.5]], levels: [0, 0.9, 2.2, up, up] }] });
    const problems = checkFloorPlan(withDuct);
    expect(problems).toEqual([]);
    const made = ok(setStoreyHeight(withDuct, 0, 2.8)).plan;
    expect(made.ducts[0]!.levels).toEqual([0, 0.9, 2.2, storeyElevation(made, 1), storeyElevation(made, 1)]);
    expect(checkFloorPlan(made)).toEqual([]);
  });
});

describe('pièce tracée en partant d’un mur (niveau d’essai, docs/219)', () => {
  it('garde le passage choisi, que le trait commence sur le mur, juste dedans ou juste dehors', () => {
    for (const x of [2.8, 3, 3.2]) {
      const made = roomBeside(hall(), [x, -2], [7, 2], 0.05, 'door');
      expect(made && 'linked' in made ? made.linked : made).toEqual(['piece-1']);
      expect(made!.rect.x).toBeCloseTo(3);
    }
  });
  it('d’un mur vers l’intérieur, ou du milieu de la pièce : au stylo du plan de décider', () => {
    expect(roomBeside(hall(), [3, -2], [0, 2], 0.05, 'door')).toBeUndefined();
    expect(roomBeside(hall(), [1, -2], [7, 2], 0.05, 'door')).toBeUndefined();
  });
});
