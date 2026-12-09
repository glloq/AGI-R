import { expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { EngineClock, type RenderRate } from '../src/core/clock';
import { World } from '../src/runtime/world';

it('rejette les références, producteurs multiples et versions invalides', () => {
  expect(roomSchema.safeParse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION + 1 }).success).toBe(false);
  expect(roomSchema.safeParse({ ...fixture, links: [{ from: 'missing', to: 'gate' }] }).success).toBe(false);
  expect(roomSchema.safeParse({ ...fixture, links: [fixture.links[0], fixture.links[0]] }).success).toBe(false);
});

it('bloque le robot devant la porte et transmet le signal de l’interrupteur', () => {
  const world = new World(fixture);
  expect(world.interact('control')).toBe(false);
  for (let i = 0; i < 100; i++) world.step(0, -1, 1 / 30);
  expect(world.player[2]).toBeGreaterThan(-0.65);
  for (let i = 0; i < 15; i++) world.step(0, 1, 1 / 30);
  for (let i = 0; i < 20; i++) world.step(1, 0, 1 / 30);
  const changes: string[] = [];
  world.events.subscribe(event => { if (event.kind === 'signal') changes.push(event.entity); });
  expect(world.interact('control')).toBe(true);
  expect(world.active('gate')).toBe(true);
  expect(world.active('indicator')).toBe(true);
  for (let i = 0; i < 20; i++) world.step(-1, 0, 1 / 30);
  for (let i = 0; i < 75; i++) world.step(0, -1, 1 / 30);
  expect(world.player[2]).toBeLessThan(-1.5);
  expect(changes).toEqual(['control', 'gate', 'indicator']);
});

it('bloque une interaction à portée lorsqu’une cloison coupe la ligne de vue', () => {
  const world = new World({
    ...fixture,
    spawn: [1.075, 0, 0.85],
    entities: [...fixture.entities, {
      id: 'test-wall', label: 'Obstacle', position: [1.075, 0.5, 0.565],
      size: [0.6, 1, 0.06], color: '#000000', solid: true,
    }],
  });
  expect(world.nearestInteractable()).toBeUndefined();
  expect(world.interact('control')).toBe(false);
});

it('transmet un angle avec ratio et refuse les liaisons cycliques ou de type incompatible', async () => {
  const { default: room } = await import('./fixtures/scenes/angle-lab.json');
  const world = new World(room);
  for (let step = 0; step < 12; step++) {
    expect(world.interact('crank')).toBe(true);
    expect(world.angle('mirror')).toBeCloseTo(((step + 1) % 12) * Math.PI / 3);
  }
  expect(roomSchema.safeParse({ ...room, links: [...room.links, { from: 'mirror', to: 'crank' }] }).success).toBe(false);
  expect(roomSchema.safeParse({ ...room, links: [{ from: 'crank', to: 'crank' }] }).success).toBe(false);
});


it('suit la même trajectoire de simulation aux deux cadences de rendu', () => {
  function walk(rate: RenderRate) {
    const world = new World(fixture);
    const clock = new EngineClock();
    for (let frame = 0; frame < 144 * 4; frame++) {
      clock.advance(frame * 1000 / 144, rate, seconds => world.step(0, -1, seconds));
    }
    return { player: world.player, ticks: clock.ticks };
  }
  expect(walk(20)).toEqual(walk(30));
});

it('transfère un module unique entre le sol, le robot et un socle qui ouvre la porte', async () => {
  const { default: room } = await import('./fixtures/scenes/socket-lab.json');
  const world = new World(room);
  const item = world.room.entities.find(entity => entity.id === 'module')!;
  expect(world.visible(item)).toBe(true);
  expect(world.interact('module')).toBe(true);
  expect(world.carriedItem).toBe('module');
  expect(world.visible(item)).toBe(false);
  expect(world.interact('module')).toBe(false);
  for (let i = 0; i < 34; i++) world.step(0.5, -1, 1 / 30);
  expect(world.interact('socket')).toBe(true);
  expect(world.carriedItem).toBeNull();
  expect(world.visible(item)).toBe(false);
  expect(world.active('gate')).toBe(true);
  expect(world.interact('socket')).toBe(true);
  expect(world.carriedItem).toBe('module');
  expect(world.active('gate')).toBe(false);
});

it('propage un seuil et deux inversions dans l’ordre des dépendances', async () => {
  const { default: room } = await import('./fixtures/legacy-v1/angle-lab.json');
  const operator = (id: string, mechanism: unknown) => ({
    id, label: id, position: [8, 2, 8], size: [0.1, 0.1, 0.1], color: '#000000', solid: false, mechanism,
  });
  const entities = [
    operator('sink', { type: 'lamp' }),
    operator('invert-two', { type: 'not' }),
    operator('invert-one', { type: 'not' }),
    operator('threshold', { type: 'threshold', radians: 0.5 }),
    ...room.entities,
  ];
  const links = [
    { from: 'invert-two', to: 'sink' },
    { from: 'invert-one', to: 'invert-two' },
    { from: 'threshold', to: 'invert-one' },
    { from: 'crank', to: 'threshold' },
    ...room.links,
  ];
  // Former threshold and inverters (v1 fixture), through the migrations.
  const world = new World(roomSchema.parse({ ...room, entities, links }));
  expect(world.active('sink')).toBe(false);
  expect(world.interact('crank')).toBe(true);
  expect(world.active('sink')).toBe(true);
  const cycle = [
    { from: 'invert-two', to: 'invert-one' },
    { from: 'invert-one', to: 'invert-two' },
  ];
  expect(() => new World(roomSchema.parse({ ...room, entities, links: cycle }))).toThrow(/Cycle combinatoire/);
});

it('réfléchit le rayon vers le détecteur et tient compte d’un obstacle', async () => {
  const { default: room } = await import('./fixtures/scenes/optics-lab.json');
  const world = new World(room);
  expect(world.active('indicator')).toBe(false);
  expect(world.interact('crank')).toBe(true);
  expect(world.active('receiver')).toBe(true);
  expect(world.active('indicator')).toBe(true);
  expect(world.beams[1]?.[1][0]).toBeCloseTo(1.165);
  const blocked = new World({ ...room, entities: [...room.entities, {
    id: 'screen', label: 'Écran opaque', position: [0.6, 0.5, -0.5], size: [0.1, 0.5, 0.3], color: '#000000', solid: true,
  }] });
  expect(blocked.interact('crank')).toBe(true);
  expect(blocked.active('receiver')).toBe(false);
  expect(blocked.beams[1]?.[1][0]).toBeCloseTo(0.55);
});

it('annule le retrait du module si la porte se refermerait sur le robot', async () => {
  const { default: room } = await import('./fixtures/scenes/socket-lab.json');
  const entities = room.entities.map(entity => entity.id === 'socket'
    ? { ...entity, position: [0.55, 0.4, -0.75] }
    : entity);
  const world = new World({ ...room, entities });
  expect(world.interact('module')).toBe(true);
  for (let i = 0; i < 60; i++) world.step(0, -1, 1 / 30);
  expect(world.interact('socket')).toBe(true);
  for (let i = 0; i < 7; i++) world.step(0, -1, 1 / 30);
  expect(world.player[2]).toBeLessThan(-0.7);
  expect(world.nearestInteractable()?.id).toBe('socket');
  expect(world.interact('socket')).toBe(false);
  expect(world.carriedItem).toBeNull();
  expect(world.active('socket')).toBe(true);
  expect(world.active('gate')).toBe(true);
});

it('compose deux commandes et expire le bouton au temps de simulation', async () => {
  const { default: room } = await import('./fixtures/scenes/timed-lab.json');
  const world = new World(room);
  world.player[0] = 0.425;
  expect(world.interact('pulse')).toBe(true);
  expect(world.active('gate')).toBe(false);
  world.player[0] = -0.425;
  expect(world.interact('enable')).toBe(true);
  expect(world.active('gate')).toBe(true);
  for (let tick = 0; tick < 119; tick++) world.step(0, 0, 1 / 30);
  expect(world.active('gate')).toBe(true);
  world.player[2] = -0.9;
  world.player[0] = 0;
  world.step(0, 0, 1 / 30);
  expect(world.active('gate')).toBe(true);
  world.player[2] = -1.5;
  world.step(0, 0, 1 / 30);
  expect(world.active('gate')).toBe(false);
  expect(world.active('enable')).toBe(true);
});

it('valide chaque port individuellement et détecte un cycle par la seconde entrée', async () => {
  const { default: room } = await import('./fixtures/scenes/timed-lab.json');
  expect(roomSchema.safeParse(room).success).toBe(true);
  expect(roomSchema.safeParse({
    ...room, links: [...room.links, { from: 'enable', to: 'interlock', input: 'a' }],
  }).success).toBe(false);
  expect(roomSchema.safeParse({
    ...room, links: [...room.links, { from: 'enable', to: 'interlock', input: 'e' }],
  }).success).toBe(false);
  expect(() => new World({
    ...room, links: [{ from: 'enable', to: 'interlock', input: 'a' },
      { from: 'interlock', to: 'interlock', input: 'b' }],
  })).toThrow(/Cycle combinatoire/);
});

it('compose les angles puis reconnaît une cible au passage par zéro', async () => {
  const { default: room } = await import('./fixtures/legacy-v1/angle-lab.json');
  const node = (id: string, mechanism: unknown) => ({
    id, label: id, position: [0, 2.5, 0], size: [0.2, 0.2, 0.2], solid: false, color: '#75a6bb', mechanism,
  });
  // Former angle engine (v1 fixture), through the migrations.
  const world = new World(roomSchema.parse({ ...room, entities: [
    ...room.entities,
    node('sum', { type: 'angle-sum' }),
    node('aligned', { type: 'angle-window', target: 2 * Math.PI, tolerance: 0.01 }),
    node('either', { type: 'or' }),
    node('exclusive', { type: 'xor' }),
  ], links: [
    { from: 'crank', to: 'sum', input: 'a', factor: 5 },
    { from: 'crank', to: 'sum', input: 'b', factor: 7 },
    { from: 'sum', to: 'mirror' },
    { from: 'sum', to: 'aligned' },
    { from: 'aligned', to: 'either', input: 'a' },
    { from: 'aligned', to: 'exclusive', input: 'a' },
    { from: 'either', to: 'exclusive', input: 'b' },
  ] }));
  expect(world.active('aligned')).toBe(true);
  expect(world.interact('crank')).toBe(true);
  expect(world.angle('mirror')).toBeCloseTo(2 * Math.PI);
  expect(world.active('aligned')).toBe(true);
  expect(world.active('either')).toBe(true);
  expect(world.active('exclusive')).toBe(false);
});

it('arme un compteur puis commande la porte par la position du robot sur une plaque', async () => {
  const { default: room } = await import('./fixtures/scenes/plate-lab.json');
  const world = new World(room);
  world.player[0] = -0.425;
  for (let press = 0; press < 2; press++) {
    expect(world.interact('enable')).toBe(true);
    expect(world.active('enable')).toBe(false);
  }
  expect(world.interact('enable')).toBe(true);
  expect(world.active('enable')).toBe(true);
  expect(world.active('gate')).toBe(false);
  world.player[0] = 0;
  world.player[2] = 0.4;
  world.step(0, 0, 1 / 30);
  expect(world.active('gate')).toBe(true);
  world.player[2] = -1.5;
  world.step(0, 0, 1 / 30);
  expect(world.active('gate')).toBe(false);
  world.player[0] = -0.425;
  world.player[2] = 1.7;
  expect(world.interact('enable')).toBe(true);
  expect(world.active('enable')).toBe(false);
});

it('laisse passer le robot sous un linteau à 40 cm et le bloque à 35 cm', () => {
  function underLintel(clearance: number) {
    const world = new World({
      ...fixture,
      spawn: [0, 0, 0.6],
      entities: [{
        id: 'lintel', label: 'Linteau', position: [0, clearance + 0.1, 0],
        size: [2, 0.2, 0.1], color: '#000000', solid: true,
      }],
      links: [],
    });
    for (let tick = 0; tick < 30; tick++) world.step(0, -1, 1 / 30);
    return world.player[2];
  }

  expect(underLintel(0.4)).toBeLessThan(0);
  expect(underLintel(0.35)).toBeGreaterThan(0);
});

it('une zone de déclenchement suit la présence du robot et survit à l’instantané', async () => {
  const { createClosedRoom } = await import('../src/content/room-builder');
  const shell = createClosedRoom('z', 'Zone', { width: 4, depth: 4, height: 2.5 });
  const room = { ...shell, spawn: [0, 0, 1.4] as [number, number, number], entities: [...shell.entities,
    { id: 'zone', label: 'Zone', position: [0, 0.5, -1] as [number, number, number], size: [1, 1, 1] as [number, number, number], color: '#4cd9ff', solid: false, mechanism: { type: 'zone' as const } }] };
  const world = new World(room);
  expect(world.active('zone')).toBe(false);
  for (let t = 0; t < 2; t += 1 / 30) world.drive(1, 0, 1 / 30);
  expect(world.player[2]).toBeLessThan(-0.6);
  expect(world.active('zone')).toBe(true);
  const restored = World.restore(room, JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(restored.active('zone')).toBe(true);
});
