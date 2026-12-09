import { describe, expect, it } from 'vitest';
import { applyFloorPlan, checkFloorPlan, doorClimbs, floorPlanEntities, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema, ROOM_SCHEMA_VERSION, type FloorPlan } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';

/** Two rooms (x −3..3 and 3..7, z −2.5..2.5), an opening at x = 3, z = 0; the east one raised. */
const raised = (raise: number, door: Partial<FloorPlan['doors'][number]> = {}): FloorPlan => {
  const base = singleRoomPlan(6, 5);
  return floorPlanSchema.parse({
    ...base,
    rooms: [...base.rooms, { ...base.rooms[0]!, id: 'estrade', label: 'Estrade', x: 3, width: 4, raise }],
    doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage', width: 0.9, height: 2.1, ...door }],
  });
};

describe('sol de pièce surélevé (PL-10b-3a)', () => {
  it('schéma v67 : le sol monte, un seuil remplit l’ouverture, une rampe (≤ 30 cm) monte depuis la pièce basse', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(67);
    const plan = raised(0.3);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const floor = entities.find(item => item.id === 'plan-floor-estrade')!;
    expect(floor.position[1] + floor.size[1] / 2).toBeCloseTo(0.3, 6);
    const low = entities.find(item => item.id === 'plan-floor-piece-1')!;
    expect(low.position[1] + low.size[1] / 2).toBeCloseTo(0, 6);
    const sill = entities.find(item => item.id === 'plan-sill-porte-1')!;
    expect(sill.position[1] + sill.size[1] / 2).toBeCloseTo(0.3, 6);
    const ramp = entities.find(item => item.id === 'plan-step-porte-1-1')!;
    expect(ramp).toMatchObject({ shape: 'ramp', slope: '+x', solid: false });
    expect(ramp.size[1] / ramp.size[0]).toBeLessThanOrEqual(0.3);
    // In the low room, against the wall.
    expect(ramp.position[0] + ramp.size[0] / 2).toBeCloseTo(3 - plan.wall / 2, 6);
    const lintel = entities.find(item => item.id === 'plan-lintel-porte-1')!;
    expect(lintel.position[1] - lintel.size[1] / 2).toBeCloseTo(2.4, 6);
    expect(doorClimbs(plan)).toHaveLength(1);
  });

  it('au-dessus de 30 cm, des marches ; une porte à battant monte avec le seuil ; R-01 monte et entre', () => {
    const plan = raised(0.5, { kind: 'door', height: 2 });
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    expect(entities.find(item => item.id === 'plan-step-porte-1-1')).toMatchObject({ shape: 'stairs' });
    const leaf = entities.find(item => item.id === 'plan-door-porte-1')!;
    expect(leaf.position[1] - leaf.size[1] / 2).toBeCloseTo(0.5, 6);
    const zone = entities.find(item => item.id === 'plan-zone-porte-1')!;
    expect(zone.position[1] - zone.size[1] / 2).toBeCloseTo(0.5, 6);
    const world = new World(roomSchema.parse(floorPlanRoom(plan, 'estrade', 'Estrade')));
    world.player[0] = 0.5;
    world.player[1] = 0;
    world.player[2] = 0;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 400 && world.player[0] < 4.5; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(4.4);
    expect(world.player[1]).toBeCloseTo(0.5, 2);
  });

  it('refuse une porte qui dépasse alors le haut des murs, des marches sans la place, un conduit dans la pièce surélevée', () => {
    expect(checkFloorPlan(raised(0.75, { height: 2.1 })).join(' ')).toMatch(/posée sur un sol surélevé de 75 cm, dépasse/);
    // 1 m: stairs of 2 m into the west room, which is wide enough; a pillar in the way.
    const pillar = { ...raised(1, { height: 1.4 }), pillars: [{ id: 'p', x: 2, z: 0, size: 0.3 }] };
    expect(checkFloorPlan(floorPlanSchema.parse(pillar)).join(' ')).toMatch(/touche un pilier/);
    const narrow = floorPlanSchema.parse({ ...raised(1, { height: 1.4 }), rooms: [{ ...raised(1).rooms[0]!, x: 1.5, width: 1.5 }, raised(1).rooms[1]!] });
    expect(checkFloorPlan(narrow).join(' ')).toMatch(/n’a pas la place de sa volée de marches/);
    const ducted = floorPlanSchema.parse({ ...raised(0.3), ducts: [{ id: 'c', points: [[4, -1.5], [6, -1.5]] }] });
    expect(checkFloorPlan(ducted).join(' ')).toMatch(/a son départ dans un sol surélevé de 30 cm/);
  });

  it('« Appliquer » : ce qui est posé au sol de la pièce monte avec lui, le départ de R-01 aussi', () => {
    const flat = floorPlanRoom(raised(0.3, { height: 2 }), 'estrade', 'Estrade');
    const box = { id: 'caisse', label: 'Caisse', position: [5, 0.5, 1], size: [0.4, 0.4, 0.4], color: '#888888', solid: true };
    const sign = { id: 'panneau', label: 'Panneau', position: [5, 1.4, -2.4], size: [0.6, 0.4, 0.02], color: '#888888', solid: false };
    const room = roomSchema.parse({ ...flat, spawn: [5, 0.3, 0], entities: [...flat.entities, box, sign] });
    const higher = applyFloorPlan(room, raised(0.5, { height: 2 }));
    expect(higher.entities.find(item => item.id === 'caisse')!.position[1]).toBeCloseTo(0.7, 6);
    expect(higher.entities.find(item => item.id === 'panneau')!.position[1]).toBeCloseTo(1.4, 6);
    expect(higher.spawn[1]).toBeCloseTo(0.5, 6);
  });
});

describe('scène « Plan : sols surélevés » (PL-10b-3a)', () => {
  it('plan sans problème ; l’interrupteur est posé sur le sol du contrôle ; R-01 monte les marches et passe la porte', async () => {
    const { raisedFloorPlan, raisedFloorLabRoom } = await import('./fixtures/scenes/raised-floor-lab');
    const { planElementOf } = await import('../src/content/floor-plan-element');
    expect(checkFloorPlan(floorPlanSchema.parse(raisedFloorPlan()))).toEqual([]);
    const room = roomSchema.parse(raisedFloorLabRoom());
    const lever = room.entities.find(item => item.id === 'interrupteur-controle')!;
    expect(lever.position[1] - lever.size[1] / 2).toBeGreaterThanOrEqual(0.75 - 1e-6);
    const plan = floorPlanSchema.parse(raisedFloorPlan());
    expect(planElementOf(plan, room.entities.find(item => item.id === 'plan-step-porte-controle-1')!)).toEqual({ kind: 'door', id: 'porte-controle' });
    expect(planElementOf(plan, room.entities.find(item => item.id === 'plan-sill-passage-estrade')!)).toEqual({ kind: 'door', id: 'passage-estrade' });
    const world = new World(room);
    world.player[0] = -1.5;
    world.player[2] = 1.5;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 600 && world.player[0] < 3; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(2.9);
    expect(world.player[1]).toBeCloseTo(0.75, 2);
  });
});

describe('conduit sous un sol surélevé, sortie par le sol (PL-10b-3b)', () => {
  /** West room on the ground, east room raised; a duct from the west room to under the east floor. */
  const under = (raise: number, hatch = false, end = 6) => floorPlanSchema.parse({
    ...raised(raise),
    doors: [{ id: 'porte-1', x: 3, z: 0, kind: 'passage', width: 0.9, height: 1.5 }, { id: 'bas', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: 0.34 }],
    ducts: [{ id: 'c1', points: [[1, 1.5], [end, 1.5]], ...(hatch ? { hatch: [false, true] } : {}) }],
  });
  const walk = (plan: FloorPlan, open = false) => {
    const base = floorPlanRoom(plan, 'sous', 'Sous');
    const extra = open ? { entities: [...base.entities, { id: 'bouton', label: 'Bouton', position: [-2, 0.5, -2], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: true, mechanism: { type: 'switch', initial: true } }], links: [...base.links, { from: 'bouton', to: 'plan-duct-c1-hatch-2' }] } : {};
    const world = new World(roomSchema.parse({ ...base, ...extra, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
    world.player[0] = 0.4;
    world.player[2] = 1.5;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 600 && world.player[0] < 6.6; i++) world.step(1, 0, 1 / 30);
    return world;
  };

  it('le sol est coupé le long du conduit (dalle de sol dessous, plancher mince dessus), des marches montent au sol de la pièce ; R-01 en sort', () => {
    const plan = under(0.5);
    expect(checkFloorPlan(plan)).toEqual([]);
    const entities = floorPlanEntities(plan);
    const stairs = entities.find(item => item.id === 'plan-duct-c1-stairs-2')!;
    expect(stairs).toMatchObject({ shape: 'stairs', slope: '+x' });
    expect(stairs.position[1] + stairs.size[1] / 2).toBeCloseTo(0.5, 6);
    // The floor's id stays on its largest piece, at the room's height.
    const floor = entities.find(item => item.id === 'plan-floor-estrade')!;
    expect(floor.position[1] + floor.size[1] / 2).toBeCloseTo(0.5, 6);
    expect(entities.some(item => /^plan-floor-estrade-b\d$/.test(item.id))).toBe(true);
    const deck = entities.filter(item => /^plan-floor-estrade-d\d$/.test(item.id));
    expect(deck.length).toBeGreaterThan(0);
    // No deck and no roof over the stairs.
    const over = (item: { position: number[]; size: number[] }) => Math.abs(item.position[0]! - 5.3) < item.size[0]! / 2 - 0.01 && Math.abs(item.position[2]! - 1.5) < item.size[2]! / 2;
    expect(deck.some(over)).toBe(false);
    expect(entities.filter(item => item.label.startsWith('Toit')).some(over)).toBe(false);
    // The low passage opens from the ground: no sill, no ramp.
    expect(entities.some(item => item.id === 'plan-sill-bas')).toBe(false);
    const world = walk(plan);
    expect(world.player[0]).toBeGreaterThan(6.5);
    expect(world.player[1]).toBeCloseTo(0.5, 2);
  });

  it('une trappe de sol ferme la sortie ; ouverte sur un signal, R-01 passe', () => {
    const plan = under(0.5, true);
    expect(checkFloorPlan(plan)).toEqual([]);
    const lid = floorPlanEntities(plan).find(item => item.id === 'plan-duct-c1-hatch-2')!;
    expect(lid).toMatchObject({ model: 'floor-hatch', structure: 'door', mechanism: { type: 'door', travel: [1.33, 0, 0] } });
    expect(lid.position[1] + lid.size[1] / 2).toBeLessThanOrEqual(0.5);
    expect(walk(plan).player[0]).toBeLessThan(6);
    expect(walk(plan, true).player[0]).toBeGreaterThan(6.5);
  });

  it('refuse un conduit enterré dans un sol trop bas, une sortie trop courte, un sol trop bas au-dessus de lui', () => {
    expect(checkFloorPlan(under(0.3)).join(' ')).toMatch(/a sa fin dans un sol surélevé de 30 cm/);
    expect(checkFloorPlan(under(1, false, 3.8)).join(' ')).toMatch(/trop court à sa fin/);
    // Through the raised room and out into a third room on the ground: 30 cm of floor over it is too little.
    const base = raised(0.3);
    const through = floorPlanSchema.parse({
      ...base,
      rooms: [...base.rooms, { ...base.rooms[0]!, id: 'est', label: 'Est', x: 7, width: 3 }],
      doors: [{ id: 'a', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: 0.34 }, { id: 'b', x: 7, z: 1.5, kind: 'crawl', width: 0.6, height: 0.34 }, { id: 'p', x: 3, z: -1, kind: 'passage', width: 0.9, height: 2 }],
      ducts: [{ id: 'c1', points: [[1, 1.5], [9, 1.5]] }],
    });
    expect(checkFloorPlan(through).join(' ')).toMatch(/passe dans un sol surélevé de 30 cm : il lui faut 44 cm/);
    expect(checkFloorPlan(floorPlanSchema.parse({ ...through, rooms: through.rooms.map(room => room.id === 'estrade' ? { ...room, raise: 0.5 } : room) }))).toEqual([]);
  });
});

describe('scène « Plan : sols surélevés » : le conduit sous le contrôle (PL-10b-3b)', () => {
  it('trappe ouverte, R-01 replié passe sous le sol et sort dans le contrôle', async () => {
    const { raisedFloorLabRoom } = await import('./fixtures/scenes/raised-floor-lab');
    const room = raisedFloorLabRoom();
    const open = roomSchema.parse({ ...room, settings: { ...room.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } },
      entities: room.entities.map(item => item.id === 'interrupteur-trappe' ? { ...item, mechanism: { ...item.mechanism, initial: true } } : item) });
    const world = new World(open);
    world.player[0] = -2;
    world.player[1] = 0;
    world.player[2] = 2.4;
    (world as unknown as { heading: number }).heading = -Math.PI / 2;
    for (let i = 0; i < 40; i++) world.step(0, 0, 1 / 30);
    for (let i = 0; i < 600 && world.player[0] < 4.8; i++) world.step(1, 0, 1 / 30);
    expect(world.player[0]).toBeGreaterThan(4.7);
    expect(world.player[1]).toBeCloseTo(0.75, 2);
  });
});
