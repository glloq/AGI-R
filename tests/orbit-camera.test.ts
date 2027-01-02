import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { adjustOrbit, defaultOrbit, interiorReach, orbitDirection, ORBIT_LIMITS, orbitLook, placeOrbit, roomInterior, tightness } from '../src/runtime/orbit-camera';
import { World } from '../src/runtime/world';
import reference from '../src/content/reference.json';

const inside = (point: number[], interior: NonNullable<ReturnType<typeof roomInterior>>) =>
  point.every((value, axis) => value >= interior.min[axis]! - 1e-9 && value <= interior.max[axis]! + 1e-9);

test('la caméra orbitale reste dans la pièce fermée sous tous les angles', () => {
  const world = new World(createClosedRoom('closed', 'Fermée', { width: 4, depth: 3, height: 2.4 }));
  const interior = roomInterior(world.room)!;
  expect(interior.max[1]).toBeLessThan(2.4);
  expect(interior.min[0]).toBeGreaterThan(-2);
  const obstruction = (a: [number, number, number], b: [number, number, number], m: number) => world.obstruction(a, b, m);
  for (const target of [[0, 0.34, 0], [1.7, 0.34, 1.2], [-1.75, 0.34, -1.3]] as [number, number, number][]) {
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 0.4) {
      for (const pitch of [ORBIT_LIMITS.minPitch, 0.3, 0.8, ORBIT_LIMITS.maxPitch]) {
        const placed = placeOrbit(target, { yaw, pitch, distance: ORBIT_LIMITS.maxDistance }, interior, obstruction);
        expect(inside(placed.position, interior), `${target} ${yaw} ${pitch}`).toBe(true);
        expect(placed.distance).toBeLessThanOrEqual(ORBIT_LIMITS.maxDistance);
      }
    }
  }
});

test('le dézoom s’arrête au mur et le zoom avant réagit immédiatement', () => {
  const world = new World(createClosedRoom('closed', 'Fermée', { width: 4, depth: 4, height: 2.4 }));
  const interior = roomInterior(world.room)!;
  const eye: [number, number, number] = [0, 0.34, 0];
  const fits = (orbit: ReturnType<typeof defaultOrbit>) => interiorReach(eye, orbitDirection(orbit), interior);
  let orbit = { yaw: 0, pitch: 0.3, distance: 1 };
  for (let i = 0; i < 40; i++) orbit = adjustOrbit(orbit, { distance: 0.25 }, fits);
  const limit = fits(orbit);
  expect(orbit.distance).toBeCloseTo(Math.max(ORBIT_LIMITS.minDistance, limit), 6);
  const closer = adjustOrbit(orbit, { distance: -0.25 }, fits);
  expect(closer.distance).toBeCloseTo(orbit.distance - 0.25, 6);
  for (let i = 0; i < 40; i++) orbit = adjustOrbit(orbit, { distance: -0.25 }, fits);
  expect(orbit.distance).toBe(ORBIT_LIMITS.minDistance);
  expect(adjustOrbit(orbit, { pitch: 10 }, fits).pitch).toBe(ORBIT_LIMITS.maxPitch);
  expect(adjustOrbit(orbit, { pitch: -10 }, fits).pitch).toBe(ORBIT_LIMITS.minPitch);
});

test('un obstacle derrière le robot : la caméra le contourne ou se rapproche, sans jamais le traverser', () => {
  const world = new World(reference);
  const interior = roomInterior(world.room);
  const obstruction = (a: [number, number, number], b: [number, number, number], m: number) => world.obstruction(a, b, m);
  for (const target of [[0, 0.34, -0.4], [0.5, 0.34, 0.2], [-0.8, 0.34, -1.5]] as [number, number, number][]) {
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 0.5) {
      const placed = placeOrbit(target, { yaw, pitch: 0.1, distance: 3 }, interior, obstruction);
      // The segment from the robot to the camera is clear (up to the 3 cm safety gap).
      expect(world.obstruction(target, placed.position, 0.04), `${target} ${yaw}`).toBe(1);
    }
  }
});

test('si monter ne suffit pas, la caméra pivote légèrement avant de se rapprocher', () => {
  // A thin pole straight behind the robot, as high as the room: rising never clears it.
  const pole = (_: unknown, end: [number, number, number]) => Math.abs(Math.atan2(end[0], end[2])) < 0.08 ? 0.2 : 1;
  const placed = placeOrbit([0, 0.34, 0], { yaw: 0, pitch: 0.3, distance: 1 }, undefined, pole);
  expect(placed.distance).toBeCloseTo(1, 6);
  expect(Math.abs(placed.yaw)).toBeCloseTo(0.15, 6);
  expect(placed.pitch).toBeCloseTo(0.3, 6);
  // Nothing fits at all: the closest safe distance, never through the obstacle.
  const wall = () => 0.3;
  const blocked = placeOrbit([0, 0.34, 0], { yaw: 0, pitch: 0.3, distance: 1 }, undefined, wall);
  expect(blocked.distance).toBeCloseTo(0.27, 6);
});

test('la vue par défaut est une troisième personne proche, à l’échelle du robot', () => {
  const orbit = defaultOrbit();
  const placed = placeOrbit([0, 0.34, 0], orbit, undefined, () => 1);
  expect(placed.distance).toBeLessThan(1);
  expect(placed.position[1]).toBeLessThan(0.7);
  expect(placed.position[2]).toBeGreaterThan(0.75);
});

test('près d’un mur la caméra monte pour garder sa distance au lieu de se coller au robot', () => {
  const world = new World(createClosedRoom('closed', 'Fermée', { width: 6, depth: 6, height: 2.4 }));
  const interior = roomInterior(world.room)!;
  const target: [number, number, number] = [0, 0.34, 2.4];
  const orbit = { yaw: 0, pitch: 0.4, distance: 1.6 };
  // Closer to the wall than the requested distance: rising keeps it.
  const placed = placeOrbit(target, orbit, interior, () => 1);
  expect(placed.pitch).toBeGreaterThan(orbit.pitch);
  expect(placed.distance).toBeGreaterThan(1.2);
  expect(inside(placed.position, interior)).toBe(true);
  const open = placeOrbit([0, 0.34, 0], orbit, interior, () => 1);
  expect(open.pitch).toBe(orbit.pitch);
  expect(open.distance).toBeCloseTo(1.6, 6);
});

test('vers le bas, la caméra descend puis le regard se lève vers le plafond, et revient dans l’ordre inverse', () => {
  const fits = () => 10;
  let orbit = defaultOrbit();
  orbit = adjustOrbit(orbit, { pitch: -0.7 }, fits);
  expect(orbit.pitch).toBe(ORBIT_LIMITS.minPitch);
  expect(orbit.tilt).toBeCloseTo(0.7 - (0.25 - ORBIT_LIMITS.minPitch), 6);
  orbit = adjustOrbit(orbit, { pitch: -5 }, fits);
  expect(orbit.tilt).toBe(ORBIT_LIMITS.maxTilt);
  // Raising first lowers the gaze, then the camera.
  orbit = adjustOrbit(orbit, { pitch: 0.5 }, fits);
  expect(orbit.tilt).toBeCloseTo(ORBIT_LIMITS.maxTilt - 0.5, 6);
  expect(orbit.pitch).toBe(ORBIT_LIMITS.minPitch);
  orbit = adjustOrbit(orbit, { pitch: 1 }, fits);
  expect(orbit.tilt).toBe(0);
  expect(orbit.pitch).toBeCloseTo(ORBIT_LIMITS.minPitch + 1 - (ORBIT_LIMITS.maxTilt - 0.5), 6);
});

test('un point visé juste au-dessus d’une boîte ne colle pas la caméra contre lui', () => {
  const room = createClosedRoom('box', 'Boîte', { width: 6, depth: 6, height: 2.5 });
  const world = new World({ ...room, entities: [...room.entities,
    { id: 'crate', label: 'Caisse', position: [0, 0.35, 0], size: [0.6, 0.7, 0.9], color: '#996633', solid: true }] });
  const placed = placeOrbit([0, 0.75, 0], { yaw: 0, pitch: 0.65, distance: 2, tilt: 0 }, roomInterior(world.room), (a, b, m) => world.obstruction(a, b, m));
  expect(placed.distance).toBeGreaterThan(1);
});

test('dos au mur, la caméra forcée vers le haut regarde devant le robot, qui reste visible', () => {
  const target: [number, number, number] = [0, 0.34, 0];
  const orbit = defaultOrbit();
  // Free placement: the camera looks at the robot.
  expect(orbitLook(target, { pitch: orbit.pitch, distance: 0.85 }, orbit)).toEqual(target);
  // Forced to a near-vertical view: the gaze moves ahead (−Z for yaw 0) by a bounded amount.
  const placed = { pitch: 1.4, distance: 0.85 };
  const look = orbitLook(target, placed, orbit);
  expect(look[2]).toBeLessThan(-0.2);
  expect(look[0]).toBeCloseTo(0, 9);
  expect(look[1]).toBe(target[1]);
  // The robot stays about 22° from the gaze: inside a 60° field of view.
  const camera = [0, target[1] + placed.distance * Math.sin(placed.pitch), placed.distance * Math.cos(placed.pitch)];
  const toRobot = target.map((value, axis) => value - camera[axis]!);
  const toLook = look.map((value, axis) => value - camera[axis]!);
  const cos = toRobot.reduce((sum, value, axis) => sum + value * toLook[axis]!, 0) / Math.hypot(...toRobot) / Math.hypot(...toLook);
  expect(Math.acos(cos)).toBeCloseTo(0.38, 2);
});

test('la caméra d’édition accepte une vue de dessus au-delà de la limite du jeu', () => {
  const placed = placeOrbit([0, 0, 0], { yaw: 0, pitch: 1.55, distance: 7, tilt: 0 }, undefined, () => 1);
  expect(placed.pitch).toBeCloseTo(1.55, 9);
  expect(placed.distance).toBeCloseTo(7, 9);
  expect(placed.position[1]).toBeGreaterThan(6.9);
});

test('les vues prédéfinies de l’éditeur cadrent toute la salle', async () => {
  const { cameraPreset, roomBounds } = await import('../src/apps/editor-camera-bar');
  const room = createClosedRoom('p', 'Vues', { width: 6, depth: 4, height: 2.5 });
  const bounds = roomBounds(room);
  expect(bounds.width).toBeCloseTo(6.3, 6);
  expect(bounds.height).toBeCloseTo(2.65, 6);
  const plan = cameraPreset(room, 'plan');
  // Seen from above with a 60° field: the half-height at the floor covers the longest side.
  expect(plan.orbit.distance * Math.tan(Math.PI / 6)).toBeGreaterThan(6.3 / 2);
  expect(plan.orbit.pitch).toBeGreaterThan(1.5);
  expect(cameraPreset(room, 'robot').focus[2]).toBeCloseTo(room.spawn[2], 6);
});

test('le curseur du zoom de l’éditeur suit la taille de la salle, en échelle logarithmique', async () => {
  const { cameraPreset, zoomRange, zoomToSlider, sliderToZoom } = await import('../src/apps/editor-camera-bar');
  const small = createClosedRoom('s', 'Petite', { width: 6, depth: 4, height: 2.5 });
  const large = createClosedRoom('l', 'Grande', { width: 12, depth: 10, height: 4 });
  const smallRange = zoomRange(small);
  const largeRange = zoomRange(large);
  // A larger room reaches further, both well short of the editor's 60 m limit.
  expect(smallRange.max).toBeLessThan(largeRange.max);
  expect(largeRange.max).toBeLessThan(60);
  expect(smallRange.min).toBeCloseTo(0.4, 9);
  // The overview sits in the lower part of the slider, never past its bottom.
  for (const room of [small, large]) {
    const range = zoomRange(room);
    const overview = zoomToSlider(cameraPreset(room, 'three-quarter').orbit.distance, range);
    expect(overview).toBeGreaterThan(0.05);
    expect(overview).toBeLessThan(0.3);
  }
  // Top: closest; bottom: farthest; the two conversions agree.
  expect(sliderToZoom(1, smallRange)).toBeCloseTo(smallRange.min, 9);
  expect(sliderToZoom(0, smallRange)).toBeCloseTo(smallRange.max, 9);
  expect(zoomToSlider(sliderToZoom(0.37, largeRange), largeRange)).toBeCloseTo(0.37, 9);
  expect(zoomToSlider(500, largeRange)).toBe(0);
});

test('JOUEUR-2 : un passage étroit se mesure dans tous les sens, un seul mur n’en est pas un', () => {
  // Two walls `width` apart along a line turned by `angle`, R-01 `aside` from the middle.
  const corridor = (width: number, angle = 0, aside = 0) => (start: number[], end: number[]) => {
    const across = (end[0]! - start[0]!) * Math.cos(angle) + (end[2]! - start[2]!) * Math.sin(angle);
    if (Math.abs(across) < 1e-9) return 1;
    return Math.min(1, (across > 0 ? width / 2 - aside : width / 2 + aside) / Math.abs(across));
  };
  expect(tightness([0, 0.3, 0], () => 1)).toBe(0);
  expect(tightness([0, 0.3, 0], corridor(0.8))).toBe(1);
  expect(tightness([0, 0.3, 0], corridor(0.8, 0.39))).toBe(1);
  expect(tightness([0, 0.3, 0], corridor(2))).toBe(0);
  // Against one side or in the middle, the same passage is as tight: the camera does not breathe.
  expect(tightness([0, 0.3, 0], corridor(1.1, 0, 0.3))).toBeCloseTo(tightness([0, 0.3, 0], corridor(1.1)), 6);
  // Against a wall of a large room.
  expect(tightness([0, 0.3, 0], corridor(6, 0, 2.75))).toBe(0);
});
