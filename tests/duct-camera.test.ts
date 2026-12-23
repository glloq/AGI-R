// greg 2026-12-23 : « valider la caméra dans les conduits pour être sûr que ça ne sort pas hors
// limite en mode compact ». R-01 replié roule d'un bout à l'autre de chaque conduit et s'appuie
// contre ses parois : son œil et sa lampe restent dedans, et rien de ce qui est dessiné n'est plus
// près que la limite proche de la caméra (la vue s'ouvrait à travers la paroi).
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { floorPlanSchema, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import { FOLDED_NEAR, leanPitch } from '../src/runtime/head-sight';
import { robotLampEmitter } from '../src/runtime/lighting';
import { robotSight } from '../src/runtime/photo-sight';
import { FOLDED_AIM, ROBOT_MODES } from '../src/runtime/robot-body';
import { World } from '../src/runtime/world';

type P = [number, number];
type Vec3 = [number, number, number];
interface Case { readonly points: P[]; readonly levels: number[]; readonly more?: Record<string, unknown> }
const straight: P[] = [[-4, 0], [4, 0]];
const corner: P[] = [[-4, 0], [0, 0], [0, 4]];
const cases: Record<string, Case> = {
  'droit': { points: straight, levels: [0, 0] },
  'droit, 30 cm de haut': { points: straight, levels: [0, 0], more: { height: 0.3 } },
  'coin': { points: corner, levels: [0, 0, 0] },
  'coin, 50 cm de large': { points: corner, levels: [0, 0, 0], more: { width: 0.5 } },
  'pente douce': { points: straight, levels: [0, 1] },
  'pente, 30 cm de haut': { points: [[-2, 0], [2, 0]], levels: [0, 1], more: { height: 0.3 } },
  'pente la plus raide': { points: [[-2.4, 0], [0, 0], [3, 0]], levels: [0, 0, 1.3] },
  'coin puis pente': { points: [[-4, 0], [0, 0], [0, 3.5]], levels: [0, 0, 0.9] },
  'rampe au milieu d’un côté': { points: straight, levels: [0, 0.3], more: { incline: undefined } },
};

/** What the game draws of the duct, as triangles. */
function drawn(entities: readonly Entity[]) {
  const positions: number[] = [];
  for (const entity of entities) {
    if (!entity.id.startsWith('plan-duct-') || !entity.surface) continue;
    for (const patch of surfacePatches(entity)) patch.positions.forEach((value, index) => positions.push(value + entity.position[index % 3]!));
  }
  const mesh = new Mesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3)), new MeshBasicMaterial({ side: DoubleSide }));
  mesh.updateMatrixWorld();
  return mesh;
}

const ray = new Raycaster();
function hit(mesh: Mesh, from: readonly number[], way: Vector3, far: number) {
  ray.set(new Vector3(...from as Vec3), way);
  ray.far = far;
  return ray.intersectObject(mesh)[0]?.distance;
}
const between = (mesh: Mesh, from: readonly number[], to: readonly number[]) => {
  const way = new Vector3(...to as Vec3).sub(new Vector3(...from as Vec3));
  const far = way.length();
  return hit(mesh, from, way.normalize(), far);
};

/** Drives R-01 folded along the duct; the worst of what its camera and its lamp meet. */
function travel({ points, levels, more }: Case) {
  const plan = floorPlanSchema.parse({ ...singleRoomPlan(16, 16), ducts: [{ id: 'c', points, levels, incline: true, rampless: [true, true], ...more }] });
  expect(checkFloorPlan(plan)).toEqual([]);
  const base = floorPlanRoom(plan, 'conduit', 'Conduit');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  const mesh = drawn(world.room.entities);
  // The look leans with the slope without a jolt: its largest change from one tick to the next.
  let tilt: number | undefined;
  const worst = { jolt: 0, out: 0, lampOut: 0, roof: Infinity, depth: Infinity, arrived: false };
  const body = () => [world.player[0], world.player[1] + 0.15, world.player[2]];
  const look = () => {
    const height = world.body.head;
    const { eye } = robotSight(world, { height, yaw: 0, pitch: 0 });
    if (between(mesh, body(), eye) !== undefined) worst.out++;
    worst.roof = Math.min(worst.roof, hit(mesh, eye, new Vector3(0, 1, 0), 3) ?? Infinity);
    for (const yaw of [-FOLDED_AIM.yaw, 0, FOLDED_AIM.yaw]) {
      for (const pitch of [-FOLDED_AIM.down, 0, 0.7, FOLDED_AIM.pitch]) {
        const lamp = robotLampEmitter(world.player, world.heading, height - world.headDip, [yaw, leanPitch(pitch, world.headTilt), 0], ROBOT_MODES.compact.ahead);
        if (between(mesh, eye, lamp.origin) !== undefined) worst.lampOut++;
        // The picture at its widest (65°, 21:9): how deep is the nearest thing drawn in it.
        const sight = robotSight(world, { height, yaw, pitch });
        const [ahead, up] = [new Vector3(...sight.direction), new Vector3(...sight.up)];
        const right = ahead.clone().cross(up);
        const tall = Math.tan(65 * Math.PI / 360);
        for (const x of [-1, 0, 1]) {
          for (const y of [-1, 0, 1]) {
            const way = ahead.clone().addScaledVector(right, x * tall * 21 / 9).addScaledVector(up, y * tall);
            const slant = way.length();
            worst.depth = Math.min(worst.depth, (hit(mesh, sight.eye, way.normalize(), 1) ?? Infinity) / slant);
          }
        }
      }
    }
  };
  const way = [Math.sign(points[1]![0] - points[0]![0]), Math.sign(points[1]![1] - points[0]![1])];
  [world.player[0], world.player[1], world.player[2]] = [points[0]![0] + way[0]! * 0.3, levels[0]!, points[0]![1] + way[1]! * 0.3];
  world.heading = Math.atan2(-way[0]!, -way[1]!);
  const goal = points.at(-1)!;
  for (let tick = 0; tick < 1500 && !worst.arrived; tick++) {
    // The next point not yet passed, along the duct.
    const target = points.slice(1).find((point, k) => {
      const axis = Math.abs(points[k]![1] - point[1]) < 1e-6 ? 0 : 1;
      return (point[axis] - world.player[axis * 2]!) * Math.sign(point[axis] - points[k]![axis]) > 0.05;
    }) ?? goal;
    const want = Math.atan2(-(target[0] - world.player[0]), -(target[1] - world.player[2]));
    const turn = Math.atan2(Math.sin(want - world.heading), Math.cos(want - world.heading));
    world.heading += Math.max(-0.2, Math.min(0.2, turn));
    world.drive(Math.abs(turn) > 0.6 ? 0 : 1, 0, 1 / 30);
    if (tilt !== undefined) worst.jolt = Math.max(worst.jolt, Math.abs(world.headTilt - tilt));
    tilt = world.headTilt;
    if (tick % 3 === 0) look();
    const left = Math.hypot(goal[0] - world.player[0], goal[1] - world.player[2]);
    // Against each wall, straight and at an angle, well inside the duct.
    if (tick % 40 === 20 && left > 1) {
      const [place, heading] = [[...world.player], world.heading];
      for (const side of [-3, -2, -1, 1, 2, 3]) {
        world.heading = heading + side * Math.PI / 6;
        for (let i = 0; i < 12; i++) world.drive(1, 0, 1 / 30);
        look();
        for (let i = 0; i < 12; i++) world.drive(0, 0, 1 / 30);
        [world.player[0], world.player[1], world.player[2]] = place as Vec3;
      }
      world.heading = heading;
      tilt = undefined;
    }
    worst.arrived = left < 0.6;
  }
  return worst;
}

describe('caméra de R-01 replié dans un conduit', () => {
  for (const [name, item] of Object.entries(cases)) {
    it(`${name} : l’œil et la lampe restent dedans, à l’aller et au retour`, () => {
      for (const way of [item, { ...item, points: [...item.points].reverse(), levels: [...item.levels].reverse() }]) {
        const worst = travel(way);
        expect(worst).toMatchObject({ out: 0, lampOut: 0, arrived: true });
        expect(worst.jolt * 180 / Math.PI).toBeLessThan(5);
        expect(worst.roof).toBeGreaterThan(0.045);
        expect(worst.depth).toBeGreaterThan(FOLDED_NEAR);
      }
    });
  }
});

it('la tête repliée ne descend et ne s’incline que sur une pente', () => {
  const plan = floorPlanSchema.parse({ ...singleRoomPlan(16, 16), ducts: [{ id: 'c', points: [[-2, 0], [2, 0]], levels: [0, 1], incline: true, rampless: [true, true] }] });
  const base = floorPlanRoom(plan, 'conduit', 'Conduit');
  const world = new World(roomSchema.parse({ ...base, settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall'], start: 'compact' } } }));
  [world.player[0], world.player[1], world.player[2]] = [0, 0, 4];
  world.drive(0, 0, 1 / 30);
  expect(world.headDip).toBe(0);
  expect(world.headTilt).toBe(0);
  // In the middle of the slope: down it, the eye goes down; up it, hardly.
  [world.player[0], world.player[1], world.player[2]] = [0, 0.6, 0];
  for (let i = 0; i < 30; i++) world.drive(0, 0, 1 / 30);
  world.heading = Math.PI / 2;
  expect(world.headDip).toBeGreaterThan(0.09);
  // 1 m over 3.3 m: the look follows the slope both ways, the player's own aim added to it.
  expect(Math.abs(world.headTilt + Math.atan(1 / 3.3))).toBeLessThan(0.01);
  expect(world.body.aim[1]).toBe(0);
  const level = robotSight(world, { height: world.body.head, yaw: 0, pitch: -world.headTilt });
  expect(level.direction[1]).toBeCloseTo(0, 6);
  world.heading = -Math.PI / 2;
  expect(world.headDip).toBeLessThan(0.02);
  expect(Math.abs(world.headTilt - Math.atan(1 / 3.3))).toBeLessThan(0.01);
});
