import { expect, test } from 'vitest';
import { Box3, InstancedMesh, type Mesh } from 'three';
import { GROUSERS, loopCorners, LOWPOLY_ROBOT_BUDGET, LowPolyRobot, TRACK_LOOP, TRACK_PERIMETER, trackLoopPoint } from '../src/rendering/robot-lowpoly';
import { robotDimensions } from '../src/runtime/robot';

test('le R-01 low poly garde le gabarit du robot avec moins de 600 triangles', () => {
  const robot = new LowPolyRobot();
  expect(robot.triangles).toBeLessThanOrEqual(LOWPOLY_ROBOT_BUDGET);
  // An eighth of the detailed model (4 777 triangles) at most.
  expect(robot.triangles).toBeLessThan(4777 / 8);
  robot.group.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(robot.group);
  expect(bounds.min.y).toBeGreaterThanOrEqual(-1e-6);
  expect(bounds.max.y).toBeCloseTo(robotDimensions.height, 1);
  expect(bounds.max.x - bounds.min.x).toBeLessThanOrEqual(2 * robotDimensions.radius + 0.02);
  // The head rises with the neck and the eyes look forward (-Z).
  robot.pointHead(0.1, 0, 0);
  robot.group.updateMatrixWorld(true);
  expect(new Box3().setFromObject(robot.group).max.y).toBeGreaterThan(bounds.max.y + 0.09);
  robot.dispose();
});

test('remplacé par le modèle importé, le R-01 low poly rend toutes ses formes à la carte graphique', () => {
  const robot = new LowPolyRobot();
  const left = new Set<unknown>();
  robot.group.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    left.add(mesh.geometry);
    mesh.geometry.addEventListener('dispose', () => left.delete(mesh.geometry));
  });
  expect(left.size).toBeGreaterThan(0);
  robot.freeShapes();
  expect(left.size).toBe(0);
  robot.dispose();
});

test('chenilles : bande à facettes autour des roues, crampons posés à plat tout autour et tournés vers l’extérieur', () => {
  expect(TRACK_PERIMETER).toBeGreaterThan(4 * TRACK_LOOP.HALF);
  const corners = loopCorners();
  // Every point of the run lies on a side of the outline, its normal pointing out of the loop.
  for (let i = 0; i < 200; i++) {
    const place = trackLoopPoint(i * TRACK_PERIMETER / 200);
    const onSide = corners.some((a, k) => {
      const b = corners[(k + 1) % corners.length]!;
      const cross = (b[0] - a[0]) * (place.y - a[1]) - (b[1] - a[1]) * (place.z - a[0]);
      const within = (place.z - a[0]) * (b[0] - a[0]) + (place.y - a[1]) * (b[1] - a[1]) >= -1e-9 &&
        Math.hypot(place.z - a[0], place.y - a[1]) <= Math.hypot(b[0] - a[0], b[1] - a[1]) + 1e-9;
      return Math.abs(cross) < 1e-9 && within;
    });
    expect(onSide).toBe(true);
    const centre = place.z < 0 ? -TRACK_LOOP.HALF : TRACK_LOOP.HALF;
    const outwardZ = Math.abs(place.z) <= TRACK_LOOP.HALF ? 0 : place.z - centre;
    expect(Math.cos(place.angle) * place.y + Math.sin(place.angle) * outwardZ).toBeGreaterThan(0);
  }
  // The top run comes first and runs forwards (−Z); the loop repeats.
  expect(trackLoopPoint(0)).toMatchObject({ y: TRACK_LOOP.RADIUS, angle: 0 });
  expect(trackLoopPoint(0.01).z).toBeLessThan(trackLoopPoint(0).z);
  expect(trackLoopPoint(TRACK_PERIMETER + 0.02).z).toBeCloseTo(trackLoopPoint(0.02).z, 9);
});

test('chenilles : les crampons avancent avec le robot, en sens contraires quand il tourne sur place, sans dépasser le budget', () => {
  const robot = new LowPolyRobot();
  let meshes = 0;
  robot.group.traverse(object => { if ((object as Mesh).isMesh) meshes++; });
  // Same draw calls as before: hull, LEDs, 2 tracks, 2 grouser sets, neck, head, eyes, jaws. The
  // overheat LED behind the head (lot ROBOT) is made at the first overheat only.
  expect(meshes).toBe(10);
  expect(robot.group.getObjectByName('overheat-led')).toBeUndefined();
  robot.warn(true);
  expect(robot.group.getObjectByName('overheat-led')?.visible).toBe(true);
  robot.warn(false);
  expect(robot.group.getObjectByName('overheat-led')?.visible).toBe(false);
  expect(GROUSERS * 2).toBeGreaterThanOrEqual(32);
  robot.update([0, 0, 0], 0);
  robot.update([0, 0, -0.03], 0);
  expect(robot.beltPhases[0]).toBeCloseTo(0.03, 6);
  expect(robot.beltPhases[1]).toBeCloseTo(0.03, 6);
  // Turning on the spot (0.2 rad): the left belt runs back, the right one forward, by the same
  // length (phases are kept modulo the loop length).
  robot.update([0, 0, -0.03], 0.2);
  const moved = (side: number) => ((robot.beltPhases[side]! - 0.03) % TRACK_PERIMETER + TRACK_PERIMETER) % TRACK_PERIMETER;
  expect(moved(0)).toBeCloseTo(TRACK_PERIMETER - 0.034, 6);
  expect(moved(1)).toBeCloseTo(0.034, 6);
  robot.dispose();
});

test('libère les matrices de ses chenilles instanciées', () => {
  const robot = new LowPolyRobot();
  const instanced: InstancedMesh[] = [];
  robot.group.traverse(object => { if (object instanceof InstancedMesh) instanced.push(object); });
  expect(instanced).toHaveLength(2);
  // Three.js frees an instanced mesh's matrix buffer on its own « dispose » event only.
  const freed = new Set<InstancedMesh>();
  for (const mesh of instanced) mesh.addEventListener('dispose', () => freed.add(mesh));
  robot.dispose();
  expect(freed.size).toBe(2);
});

test('silhouette (pelure d’oignon) : quatre boîtes orientées qui enveloppent la coque, la tête et les chenilles, et suivent la pose', async () => {
  const { NEUTRAL_MOOD } = await import('../src/runtime/robot-mood');
  const robot = new LowPolyRobot();
  const rest = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } } as Parameters<LowPolyRobot['setPose']>[0];
  robot.setPose(rest);
  robot.express(NEUTRAL_MOOD);
  robot.pointHead(0, 0, 0);
  const points = robot.outline();
  // Four boxes of twelve edges, two ends of three numbers each.
  expect(points.length).toBe(4 * 12 * 6);
  const ys = points.filter((_, index) => index % 3 === 1);
  robot.group.updateMatrixWorld(true);
  const bounds = new Box3().setFromObject(robot.group);
  // The outline hugs the model: from (near) its feet to (near) the top of its head.
  expect(Math.min(...ys)).toBeCloseTo(bounds.min.y, 1);
  expect(Math.max(...ys)).toBeCloseTo(bounds.max.y, 1);
  // A head turned a quarter turn and lifted 10 cm: the head box (second) moves, the hull (first) does not.
  const box = (list: number[], index: number) => list.slice(index * 72, index * 72 + 72);
  robot.setPose(rest);
  robot.express(NEUTRAL_MOOD);
  robot.pointHead(0.1, Math.PI / 2, 0);
  const turned = robot.outline();
  expect(box(turned, 0)).toEqual(box(points, 0));
  const top = (list: number[]) => Math.max(...list.filter((_, index) => index % 3 === 1));
  expect(top(box(turned, 1)) - top(box(points, 1))).toBeCloseTo(0.1, 3);
  // The hull lifted 3 cm by a mood: its box rises by as much, the tracks stay.
  robot.setPose(rest);
  robot.express({ ...NEUTRAL_MOOD, lift: 0.03 });
  robot.pointHead(0, 0, 0);
  const lifted = robot.outline();
  expect(top(box(lifted, 0)) - top(box(points, 0))).toBeCloseTo(0.03, 4);
  expect(box(lifted, 2)).toEqual(box(points, 2));
  robot.dispose();
});

test('aucun matériau partagé entre un mesh instancié et un mesh simple (le programme changerait deux fois par image)', () => {
  const robot = new LowPolyRobot();
  const instanced = new Set<unknown>();
  const plain = new Set<unknown>();
  robot.group.traverse(object => {
    const mesh = object as Mesh;
    if (mesh.isMesh) (mesh instanceof InstancedMesh ? instanced : plain).add(mesh.material);
  });
  expect(instanced.size).toBeGreaterThan(0);
  for (const material of instanced) expect(plain.has(material)).toBe(false);
  robot.dispose();
});
