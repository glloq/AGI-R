// Lot CONDUITS-25 (docs/117 § 26, greg 2026-12-29) : au pied d'une montée trop forte, R-01 restait bloqué ;
// dans une forte descente, il décollait et sortait du conduit ; les néons restaient droits dans les pentes.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { ductRoofAt, levelAlong } from '../src/content/floor-plan-ducts';
import { conduitsRoom, UPSTAIRS } from '../src/content/maps/conduits';
import { floorPlanSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { RoomLightMask } from '../src/rendering/room-mask';
import { robotSight } from '../src/runtime/photo-sight';
import { suspensionPose } from '../src/runtime/suspension';
import { World } from '../src/runtime/world';

/** Un conduit droit : un palier haut, une pente de `run` m, un palier bas à x > -1 + run. */
function steep(run: number, up: number, more: Record<string, unknown> = {}) {
  const plan = floorPlanSchema.parse({ ...singleRoomPlan(16, 6, 5), ducts: [{ id: 'c', points: [[-5, 0], [-1, 0], [-1 + run, 0], [6, 0]], levels: [up, up, 0, 0], incline: true, rampless: [true, true], ...more }] });
  expect(checkFloorPlan(plan)).toEqual([]);
  const base = floorPlanRoom(plan, 'pente', 'Pente');
  return { duct: plan.ducts![0]!, room: roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }) };
}
const start = (world: World, x: number, y: number, heading: number) => {
  [world.player[0], world.player[1], world.player[2]] = [x, y, 0];
  world.heading = heading;
};
const degrees = (run: number, up: number) => `${Math.round(Math.atan(up / (run - 0.7)) * 180 / Math.PI)}°`;
const SLOPES = [[2, 0.8], [2, 1.5], [1.5, 1.1], [2, 3]] as const;

describe.each(SLOPES.map(([run, up]) => [degrees(run, up), run, up] as const))('pente de %s', (_, run, up) => {
  it('poussé contre la montée, R-01 peut toujours reculer', () => {
    for (const height of [0.3, 0.34]) {
      for (const turn of [0, 0.3, -0.5]) {
        const world = new World(steep(run, up, { height }).room);
        start(world, 3, 0, Math.PI / 2 + turn);
        for (let i = 0; i < 150; i++) world.drive(1, 0, 1 / 30);
        // Tourné vers la montée, il repart en arrière jusqu'au palier du bas.
        world.heading = Math.PI / 2;
        for (let i = 0; i < 200; i++) world.drive(-1, 0, 1 / 30);
        expect(world.player[0], `${height} ${turn}`).toBeGreaterThan(run);
      }
    }
  });

  it('en descente, avant ou arrière, il reste sur la pente, son œil sous le toit, et ressort en bas', () => {
    const { duct, room } = steep(run, up);
    const side = (x: number) => (x < -1 ? 0 : x < -1 + run ? 1 : 2);
    for (const way of [1, -1]) {
      const world = new World(room);
      start(world, -2, up, way * -Math.PI / 2);
      for (let i = 0; i < 300 && world.player[0] < 5; i++) {
        world.drive(way, 0, 1 / 30);
        const { eye } = robotSight(world, { height: world.body.head, yaw: 0, pitch: 0 });
        expect(world.airborne).toBe(false);
        expect(eye[1]!).toBeGreaterThan(levelAlong(duct, side(eye[0]!), eye[0]!) + 0.05);
        expect(eye[1]!).toBeLessThan(ductRoofAt(duct, side(eye[0]!), eye[0]!));
      }
      expect(world.player[0]).toBeGreaterThanOrEqual(5);
    }
  });

  it('son néon suit la pente, sous le toit', () => {
    const { duct, room } = steep(run, up, { light: true });
    const lamp = room.entities.find(entity => entity.id === 'plan-duct-c-light-2')!;
    const lean = lamp.mechanism?.type === 'light' ? lamp.mechanism.lean! : 0;
    expect(lean).toBeCloseTo(-Math.atan(up / (run - 0.7)), 3);
    for (const end of [-0.5, 0, 0.5]) {
      const along = lamp.position[0] + end * lamp.size[0] * Math.cos(lean);
      const gap = ductRoofAt(duct, 1, along) - (lamp.position[1] + end * lamp.size[0] * Math.sin(lean));
      expect(gap).toBeGreaterThan(0.015);
      expect(gap).toBeLessThan(0.1);
    }
  });
});

it('replié sur une pente, la coque se penche autant que les chenilles', () => {
  const { room } = steep(2, 1.5);
  const world = new World(room);
  start(world, -0.3, 1.5, -Math.PI / 2);
  for (let i = 0; i < 12; i++) world.drive(0, 0, 1 / 30);
  expect(world.lying).toBe(true);
  const pose = suspensionPose(world.trackSamples(), world.player[1], false, 1, world.lying);
  expect(pose.chassis.pitch).toBeCloseTo(-Math.atan(1.5 / 1.3), 1);
});

it('vue de dehors : le toit en pente arrête la caméra, l’intérieur reste libre', () => {
  const { duct, room } = steep(2, 1.5);
  const world = new World(room);
  const inside = (x: number) => [x, (levelAlong(duct, 1, x) + ductRoofAt(duct, 1, x)) / 2, 0] as [number, number, number];
  expect(world.obstruction(inside(-0.4), inside(0.4), 0, undefined, 'camera')).toBe(1);
  expect(world.obstruction(inside(0), [0, 3, 0], 0, undefined, 'camera')).toBeLessThan(1);
});

it('carte « Conduits » : vu d’en bas, le haut du toboggan n’est plus coupé', () => {
  const room = roomSchema.parse(conduitsRoom());
  const mask = new RoomLightMask(room.floorPlan, undefined, false, room.entities);
  expect(mask.cutAbove(0, 12, 8)).toBeLessThan(UPSTAIRS + 0.1);
  expect(mask.cutAbove(0, 22, -1.6)).toBeGreaterThan(UPSTAIRS + 0.34);
});
