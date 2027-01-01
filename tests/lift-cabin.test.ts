// Lot ASC-1 (greg 2026-12-20) : l'ascenseur à étages est une cabine fermée derrière des portes
// d'ascenseur, avec un bouton d'appel et un voyant « présent » à chaque palier.
import { expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyElevation, storeyHeight } from '../src/content/floor-plan-storeys';
import { addCore, coreNeeds } from '../src/content/stair-cores';
import { complexePlan } from '../src/content/maps/complexe/commun';
import { floorPlanSchema } from '../src/content/room';
import { addStoreyOnTop } from '../src/content/rooms-in-view';
import { World } from '../src/runtime/world';

function level() {
  let base = singleRoomPlan(6, 5, 2.6);
  // A room on each storey, beside the shaft.
  for (let storey = 1; storey <= 2; storey++) {
    const added = addStoreyOnTop(base);
    if ('reason' in added) throw new Error(added.reason);
    base = added.plan;
  }
  const room = base.rooms[0]!;
  const need = coreNeeds('lift', 'robot');
  const made = addCore(base, { kind: 'lift', climber: 'robot', from: 0, to: 2, rect: { x: room.x + room.width, z: room.z + 1, width: need.length, depth: need.across }, link: 'passage' } as never);
  if ('reason' in made) throw new Error(made.reason);
  return { plan: made.plan, room: floorPlanRoom(made.plan, 'ascenseur-cabine', 'Test') };
}

it('pose des portes d’ascenseur, une cabine, un bouton et un voyant à chaque palier', () => {
  const { plan, room } = level();
  const doors = plan.doors.filter(door => door.look === 'elevator');
  expect(doors).toHaveLength(3);
  expect(doors.every(door => door.motion === 'slide2' && door.auto === false)).toBe(true);
  const deck = room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const config = deck.mechanism?.type === 'elevator' ? deck.mechanism : undefined;
  expect(config?.landings).toHaveLength(3);
  // A landing door, its lamp, and the cabin's own two leaves (ASC-2, ASC-3) on every floor's list.
  expect(config?.landings?.every(ids => ids.length === 4)).toBe(true);
  // ASC-3: its doors close by themselves after 6 s; carpet on its floor.
  expect(config?.doorTime).toBe(6);
  expect(deck.surface?.material).toBe('carpet');
  // Three walls in two parts (trim up to 1,2 m, metal above), a front round the doorway and its two
  // leaves (ASC-3: the landing's lift doors, doubled), a sill (ASC-5), a mirror, the panel and its buttons, a roof and its light.
  const cabin = room.entities.filter(entity => entity.parent === deck.id);
  expect(cabin).toHaveLength(19);
  expect(cabin.filter(entity => entity.solid)).toHaveLength(11);
  const leaves = cabin.filter(entity => entity.mechanism?.type === 'door');
  expect(leaves).toHaveLength(2);
  expect(leaves.every(leaf => leaf.model === 'elevator-doors')).toBe(true);
  // Facing the door from inside (towards −x here), the panel is on the right (−z), the mirror behind.
  expect(leaves[0]!.position[0]).toBeLessThan(deck.position[0] - 0.85);
  const panel = cabin.find(entity => entity.id.endsWith('-panneau'))!;
  expect(panel.position[2]).toBeLessThan(deck.position[2] - 0.3);
  const mirror = cabin.find(entity => entity.id.endsWith('-miroir'))!;
  expect(mirror.position[0]).toBeGreaterThan(deck.position[0] + 0.8);
  expect(cabin.filter(entity => entity.id.includes('-bouton-'))).toHaveLength(3);
  expect(cabin.find(entity => entity.id.endsWith('-plafonnier'))?.surface?.emission).toBeGreaterThan(0);
  // The leaves slide apart along the wall, behind the front (out of the cabin's doorway).
  expect(leaves.map(leaf => leaf.mechanism?.type === 'door' ? Math.sign(leaf.mechanism.travel[2]) : 0).sort()).toEqual([-1, 1]);
  // ASC-2: no floor or ceiling left in the shaft between the bottom and the top.
  const shaft = plan.rooms.filter(item => item.core)[0]!;
  const inShaft = (entity: (typeof room.entities)[number]) => (entity.structure === 'floor' || entity.structure === 'ceiling') && !entity.mechanism &&
    Math.abs(entity.position[0] - (shaft.x + shaft.width / 2)) < shaft.width / 2 && Math.abs(entity.position[2] - (shaft.z + shaft.depth / 2)) < shaft.depth / 2;
  const slabs = room.entities.filter(inShaft).map(entity => entity.position[1]);
  expect(slabs.every(y => y < 0.05 || y > storeyElevation(plan, 2) + 0.5)).toBe(true);
  // The call buttons are outside the shaft, on the landing.
  for (const call of config?.calls ?? []) {
    const button = room.entities.find(entity => entity.id === call)!;
    expect(button.position[0]).toBeLessThan(deck.position[0] - deck.size[0] / 2);
  }
});

it('ouvre le palier où attend la cabine, ferme avant de partir et emporte ses parois', () => {
  const { plan, room } = level();
  const world = new World(room);
  const deck = world.room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const config = deck.mechanism?.type === 'elevator' ? deck.mechanism : undefined;
  const landing = (ids: readonly string[]) => ids.filter(id => !id.includes('-porte-'));
  const [bottom, , top] = config!.landings!.map(landing);
  const door = world.room.entities.find(entity => entity.parent === deck.id && entity.mechanism?.type === 'door')!;
  const wall = world.room.entities.find(entity => entity.parent === deck.id && entity.solid)!;
  const surface = () => world.position(deck)[1] + deck.size[1] / 2;
  const tick = (count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
  expect(bottom!.every(id => world.active(id))).toBe(true);
  expect(top!.some(id => world.active(id))).toBe(false);
  expect(world.active(door.id)).toBe(true);
  // R-01 drives in: the cabin no longer leaves by itself, it waits for its panel.
  world.player.splice(0, 3, deck.position[0], surface(), deck.position[2]);
  tick(30 * 5);
  expect(surface()).toBeCloseTo(deck.position[1] + deck.size[1] / 2, 3);
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 2 })).toBe(true);
  tick(15);
  // Doors shut at once, the cabin still waits for them to close.
  expect(bottom!.some(id => world.active(id))).toBe(false);
  expect(world.active(door.id)).toBe(false);
  expect(surface()).toBeCloseTo(deck.position[1] + deck.size[1] / 2, 3);
  const wallStart = world.position(wall)[1];
  // ASC-2: R-01 turned to face the cabin's door while it travels.
  // Square to the wall of its doors (here −x): heading π/2.
  const facing = () => Math.PI / 2;
  tick(60);
  expect(Math.abs(Math.atan2(Math.sin(world.heading - facing()), Math.cos(world.heading - facing())))).toBeLessThan(0.05);
  expect(world.liftRide).toBeDefined();
  tick(30 * 13);
  expect(surface()).toBeCloseTo(storeyElevation(plan, 2), 2);
  expect(world.player[1]).toBeCloseTo(surface(), 2);
  expect(world.position(wall)[1] - wallStart).toBeCloseTo(storeyElevation(plan, 2), 2);
  expect(top!.every(id => world.active(id))).toBe(true);
  expect(bottom!.some(id => world.active(id))).toBe(false);
  expect(world.active(door.id)).toBe(true);
  expect(world.liftRide).toBeUndefined();
});

it('referme ses portes après un moment, garde le voyant, rouvre à l’appel et jamais sur R-01 (ASC-3)', () => {
  const { room } = level();
  const world = new World(room);
  const deck = world.room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const config = deck.mechanism?.type === 'elevator' ? deck.mechanism : undefined;
  const bottom = config!.landings![0]!;
  const doors = bottom.filter(id => !id.includes('-voyant-'));
  const lamp = bottom.find(id => id.includes('-voyant-'))!;
  const tick = (seconds: number) => { for (let i = 0; i < seconds * 30; i++) world.drive(0, 0, 1 / 30); };
  // R-01 in the middle of the cabin, its panel at hand.
  world.player.splice(0, 3, deck.position[0], deck.position[1] + deck.size[1] / 2, deck.position[2]);
  tick(5);
  expect(doors.every(id => world.active(id))).toBe(true);
  tick(1.5);
  // Shut by their timer: the cabin is still there, its lamp says so.
  expect(doors.some(id => world.active(id))).toBe(false);
  expect(world.active(lamp)).toBe(true);
  // Called at its own floor: they open again for another 6 s.
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 0 })).toBe(true);
  tick(0.2);
  expect(doors.every(id => world.active(id))).toBe(true);
  // R-01 in the doorway (between the landing door and the cabin): they stay open past the time.
  const landing = world.room.entities.find(entity => entity.id === bottom.find(id => id.startsWith('plan-door-')))!;
  const leaf = world.room.entities.find(entity => entity.id === doors.find(id => id.includes('-porte-')))!;
  world.player.splice(0, 3, (landing.position[0] + leaf.position[0]) / 2, 0, deck.position[2]);
  tick(8);
  expect(doors.some(id => world.active(id))).toBe(true);
});

it('garde la gaine éclairée même découpée dans une pièce noire (ASC-3)', async () => {
  const { darkRooms } = await import('../src/content/engine-settings');
  const { litShafts } = await import('../src/content/room-rects');
  const { plan, room } = level();
  // The rooms dark, as the shaft that copied their light.
  const dim = { ...plan, rooms: plan.rooms.map(item => ({ ...item, light: 'dark' as const })) };
  const shafts = dim.rooms.map(item => item.core !== undefined);
  expect(darkRooms(dim, room.entities).filter((dark, index) => shafts[index] && dark)).toEqual([]);
  expect(litShafts(dim).rooms.filter(item => item.core).map(item => item.light as string)).toEqual(['warm', 'warm', 'warm']);
  expect(litShafts(dim).rooms.filter(item => !item.core).every(item => item.light === 'dark')).toBe(true);
});

// ASC-4 (greg 2027-01-01) : de l'étage de ZIA (4,5 m sous plafond, plan de 2,8 m) à un étage ajouté au-dessus.
it('une gaine qui part d’un étage plus haut que le plan monte jusqu’à l’étage du dessus, et la cabine s’y ouvre', () => {
  const added = addStoreyOnTop(floorPlanSchema.parse(complexePlan()));
  if ('reason' in added) throw new Error(added.reason);
  const need = coreNeeds('lift', 'robot');
  const made = addCore(added.plan, { kind: 'lift', climber: 'robot', from: 1, to: 2, rect: { x: -need.length, z: 1, width: need.length, depth: need.across }, link: 'passage' } as never);
  if ('reason' in made) throw new Error(made.reason);
  const { plan } = made;
  expect(checkFloorPlan(plan)).toEqual([]);
  const room = floorPlanRoom(plan, 'ascenseur-zia', 'Test');
  const [low, top] = [storeyElevation(plan, 1), storeyElevation(plan, 2)];
  // The outer wall of the shaft has no hole between the two floors (but the slab's thickness).
  const outer = room.entities.filter(entity => entity.structure === 'wall' && Math.abs(entity.position[0] + need.length) < 0.1 && Math.abs(entity.position[2] - (1 + need.across / 2)) < entity.size[2] / 2);
  expect(Math.max(...outer.filter(entity => entity.position[1] < top).map(entity => entity.position[1] + entity.size[1] / 2))).toBeGreaterThan(low + storeyHeight(plan, 1) - 0.01);
  const deck = room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const config = deck.mechanism?.type === 'elevator' ? deck.mechanism : undefined;
  const world = new World({ ...room, spawn: [deck.position[0], deck.position[1] + 0.05, deck.position[2]] });
  const tick = (count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
  tick(30);
  expect(world.liftPanel?.floors).toHaveLength(2);
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 1 })).toBe(true);
  tick(30 * 14);
  expect(world.player[1]).toBeCloseTo(top, 2);
  const door = config!.landings![1]!.find(id => id.startsWith('plan-door-'))!;
  expect(world.active(door)).toBe(true);
});

// ASC-5 (greg 2027-01-01) : « un trou entre l'entrée et la cage d'ascenseur et le sol n'est pas au même niveau ».
it('le sol de la cabine est celui de chaque étage, un seuil ferme l’entrée, même au-dessus d’une pièce', () => {
  const added = addStoreyOnTop(floorPlanSchema.parse(complexePlan()));
  if ('reason' in added) throw new Error(added.reason);
  const need = coreNeeds('lift', 'robot');
  // East of ZIA's storey: over the red room of the ground floor.
  const made = addCore(added.plan, { kind: 'lift', climber: 'robot', from: 1, to: 2, rect: { x: 9, z: 0.5, width: need.length, depth: need.across }, link: 'passage' } as never);
  if ('reason' in made) throw new Error(made.reason);
  const { plan } = made;
  const room = floorPlanRoom(plan, 'ascenseur-seuil', 'Test');
  const world = new World(room);
  const deck = world.room.entities.find(entity => entity.mechanism?.type === 'elevator')!;
  const surface = () => world.position(deck)[1] + deck.size[1] / 2;
  expect(surface()).toBeCloseTo(storeyElevation(plan, 1), 4);
  // What is at floor level across each doorway, from the landing to the cabin: no gap over 1 cm.
  const gap = (floor: number) => {
    const z = 0.5 + need.across / 2;
    const spans = world.room.entities.filter(entity => !['ceiling', 'wall'].includes(entity.structure ?? '') && !entity.model && Math.abs(world.position(entity)[1] + entity.size[1] / 2 - floor) < 0.002 && Math.abs(world.position(entity)[2] - z) < entity.size[2] / 2)
      .map(entity => [world.position(entity)[0] - entity.size[0] / 2, world.position(entity)[0] + entity.size[0] / 2] as const).sort((a, b) => a[0] - b[0]);
    let at = 8.9, most = 0;
    for (const [from, to] of spans) { if (to <= at || from > 9.5) continue; most = Math.max(most, from - at); at = to; }
    expect(at).toBeGreaterThan(9.5);
    return most;
  };
  expect(gap(storeyElevation(plan, 1))).toBeLessThan(0.01);
  const tick = (count: number) => { for (let i = 0; i < count; i++) world.drive(0, 0, 1 / 30); };
  world.player.splice(0, 3, deck.position[0], surface(), deck.position[2]);
  tick(5);
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 1 })).toBe(true);
  tick(30 * 13);
  expect(surface()).toBeCloseTo(storeyElevation(plan, 2), 4);
  expect(gap(storeyElevation(plan, 2))).toBeLessThan(0.01);
  // And back down into its pit.
  expect(world.apply({ type: 'call-lift', entity: deck.id, stop: 0 })).toBe(true);
  tick(30 * 13);
  expect(surface()).toBeCloseTo(storeyElevation(plan, 1), 4);
});
