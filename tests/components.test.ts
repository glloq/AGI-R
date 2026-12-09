import { expect, it } from 'vitest';
import slider from './fixtures/scenes/slider-lab.json';
import terminal from './fixtures/scenes/terminal-lab.json';
import optics from './fixtures/legacy-v1/optics-lab.json';
import { World } from '../src/runtime/world';
import { roomSchema } from '../src/content/room-migrations';

it('valide les réponses locales et respecte la portée', () => {
  const world = new World(terminal);
  expect(world.submitAnswer('terminal', 'sans rapport')).toBe('incorrect');
  expect(world.active('gate')).toBe(false);
  expect(world.submitAnswer('terminal', ' RÉTROACTION ')).toBe('accepted');
  expect(world.active('gate')).toBe(true);
  world.player[2] = -2;
  expect(world.submitAnswer('terminal', 'boucle')).toBe('unavailable');
});

it('déplace une coulisse proportionnellement, avec butée et retour commandé', () => {
  const world = new World(slider);
  const gate = world.room.entities.find(entity => entity.id === 'gate')!;
  expect(world.interact('crank')).toBe(true);
  expect(world.position(gate)[1]).toBeCloseTo(1.05);
  expect(world.interact('crank')).toBe(true);
  expect(world.position(gate)[1]).toBeCloseTo(1.6);
  expect(world.interact('crank')).toBe(true);
  expect(world.position(gate)[1]).toBeCloseTo(1.6);
  world.player[0] = -0.65;
  expect(world.interact('selector')).toBe(true);
  expect(world.position(gate)[1]).toBeCloseTo(0.5);
});

it('refuse une rétroaction sans mémoire du détecteur vers son miroir', () => {
  const selector = {
    id: 'selector', label: 'Sélecteur', color: '#000000', solid: false,
    size: [0.1, 0.1, 0.1], position: [0, 1, 0], mechanism: { type: 'angle-select' },
  };
  // Former angle selector (v1 fixture): the cycle survives the migration and is still refused.
  expect(() => new World(roomSchema.parse({
    ...optics, entities: [...optics.entities, selector],
    links: [
      { from: 'receiver', to: 'selector', input: 'select' },
      { from: 'selector', to: 'mirror' },
    ],
  }))).toThrow(/Cycle combinatoire/);
});

it('allume un projecteur et libère son faisceau avec un obstacle mobile', async () => {
  const { default: room } = await import('./fixtures/scenes/shutter-lab.json');
  const world = new World(room);
  expect(world.beams).toHaveLength(0);
  world.player[0] = -0.55;
  expect(world.interact('power')).toBe(true);
  expect(world.beams).toHaveLength(1);
  expect(world.active('receiver')).toBe(false);
  world.player[0] = 0.55;
  expect(world.interact('crank')).toBe(true);
  expect(world.active('receiver')).toBe(true);
  expect(() => new World({ ...room, links: [
    { from: 'receiver', to: 'projector' }, room.links[1],
  ] })).toThrow(/Cycle combinatoire/);
});

it('temporise un signal continu, mémorise sa sortie et privilégie la remise à zéro', async () => {
  const { default: room } = await import('./fixtures/scenes/relay-lab.json');
  const world = new World(room);
  const step = (ticks: number) => {
    for (let i = 0; i < ticks; i++) world.step(0, 0, 1 / 30);
  };
  world.player[0] = -0.425;
  expect(world.interact('enable')).toBe(true);
  step(30);
  expect(world.interact('enable')).toBe(true);
  step(1);
  expect(world.interact('enable')).toBe(true);
  step(59);
  expect(world.active('timer')).toBe(false);
  step(1);
  expect(world.active('timer')).toBe(true);
  expect(world.active('gate')).toBe(false);
  step(1);
  expect(world.active('gate')).toBe(true);
  world.player[0] = 0.425;
  expect(world.interact('reset')).toBe(true);
  step(1);
  expect(world.active('gate')).toBe(false);
  world.player[0] = -0.425;
  expect(world.interact('enable')).toBe(true);
  step(30);
  expect(world.active('timer')).toBe(false);
  expect(world.active('gate')).toBe(false);
});

it('transporte simultanément deux modules et les affecte aux bons socles', async () => {
  const { default: room } = await import('./fixtures/scenes/inventory-lab.json');
  const world = new World(room);
  world.player.splice(0, 3, -0.4, 0, 1.5);
  expect(world.interact('amber')).toBe(true);
  world.player.splice(0, 3, 0.55, 0, 0.6);
  expect(world.interact('blue-socket')).toBe(false);
  world.player.splice(0, 3, 0.4, 0, 1.5);
  expect(world.interact('blue')).toBe(true);
  expect(world.carriedCount).toBe(2);
  world.player.splice(0, 3, -0.55, 0, 0.6);
  expect(world.interact('amber-socket')).toBe(true);
  expect(world.carriedCount).toBe(1);
  expect(world.active('gate')).toBe(false);
  world.player.splice(0, 3, 0.55, 0, 0.6);
  expect(world.interact('blue-socket')).toBe(true);
  expect(world.carriedCount).toBe(0);
  expect(world.active('gate')).toBe(true);
  expect(world.interact('blue-socket')).toBe(true);
  expect(world.carriedCount).toBe(1);
  expect(world.active('gate')).toBe(false);
});

it('refuse un cinquième module sans le consommer', async () => {
  const { default: room } = await import('./fixtures/scenes/inventory-lab.json');
  const items = Array.from({ length: 5 }, (_, i) => ({
    id: `item-${i}`, label: `Module ${i}`, position: [i * 2, 0.34, 0],
    size: [0.1, 0.1, 0.1], color: '#88cbdf', solid: false, mechanism: { type: 'item' },
  }));
  const world = new World({ ...room, entities: items, links: [] });
  for (let i = 0; i < 4; i++) {
    world.player.splice(0, 3, i * 2, 0, 0);
    expect(world.interact(`item-${i}`)).toBe(true);
  }
  world.player.splice(0, 3, 8, 0, 0);
  expect(world.interact('item-4')).toBe(false);
  expect(world.carriedCount).toBe(4);
  expect(world.visible(world.room.entities[4]!)).toBe(true);
});

it('détecte le robot orienté à portée et exige une ligne de vue', async () => {
  const { default: room } = await import('./fixtures/scenes/facing-lab.json');
  const world = new World(room);
  world.step(0, 0, 1 / 30);
  expect(world.active('target')).toBe(false);
  world.player[2] = 0.95;
  world.heading = Math.PI / 2;
  world.step(0, 0, 1 / 30);
  expect(world.active('target')).toBe(false);
  world.heading = 0;
  for (let i = 0; i < 31; i++) world.step(0, 0, 1 / 30);
  expect(world.active('target')).toBe(true);
  expect(world.active('gate')).toBe(true);
  world.heading = Math.PI;
  world.step(0, 0, 1 / 30);
  expect(world.active('target')).toBe(false);
  expect(world.active('gate')).toBe(true);

  const blocked = new World({ ...room, spawn: [0, 0, 0.95], entities: [...room.entities, {
    id: 'screen', label: 'Écran', position: [0, 0.4, 0.5], size: [0.5, 0.8, 0.1],
    solid: true, color: '#000000',
  }] });
  blocked.step(0, 0, 1 / 30);
  expect(blocked.active('target')).toBe(false);
});

it('les traits des mécanismes restent cohérents avec leurs ports', async () => {
  const { mechanismTraits } = await import('../src/content/mechanism-traits');
  const { ports } = await import('../src/content/room');
  for (const [type, traits] of Object.entries(mechanismTraits)) {
    const descriptor = ports[type as keyof typeof ports];
    if (traits.initial) expect(descriptor.output, type).toBeDefined();
    if (traits.showsState) expect(descriptor.output ?? descriptor.inputs?.in, type).toBe('boolean');
  }
  expect(Object.keys(mechanismTraits).sort()).toEqual(Object.keys(ports).sort());
});
