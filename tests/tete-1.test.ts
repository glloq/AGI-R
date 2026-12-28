// Lot TETE-1 (greg, 2026-12-28) : tête levée, le cou se penche et son vérin télescopique sort juste assez pour toucher le bouton.
import { readFileSync } from 'node:fs';
import { Vector3, type Vector3Tuple } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, test } from 'vitest';
import { HAND_ZONE, HEAD_TICKS, HEAD_ZONE, headGets } from '../src/content/hand-traits';
import { handIssues } from '../src/content/level-checks';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { BETA_ROBOT_FILE, BetaRobot, STRIKE_SECONDS } from '../src/rendering/robot-beta';
import { World } from '../src/runtime/world';

interface Inside {
  headTo(point: Vector3): { gap: number };
  readonly pitch: { localToWorld(point: Vector3): Vector3 };
  readonly group: { updateMatrixWorld(force: boolean): void };
}
const LIFT = 0.02;
async function robot(run: (drawn: BetaRobot, inside: Inside, pass: (seconds: number, turn?: number) => void) => void) {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const real = performance.now.bind(performance);
  let clock = 1000;
  performance.now = () => clock;
  const drawn = new BetaRobot(gltf.scene);
  const pass = (seconds: number, turn = 0) => {
    for (let left = seconds; left > 1e-6; left -= 1 / 60) {
      clock += Math.min(left, 1 / 60) * 1000;
      drawn.update([0, 0, 0], turn, 0);
      drawn.pointHead(LIFT, 0, 0);
    }
    (drawn as unknown as Inside).group.updateMatrixWorld(true);
  };
  try {
    drawn.mode('tall');
    drawn.snap();
    pass(0.1);
    run(drawn, drawn as unknown as Inside, pass);
  } finally {
    performance.now = real;
    drawn.dispose();
  }
}
/** The middle of the front of the head (world). */
const front = (inside: Inside) => inside.pitch.localToWorld(new Vector3(0, 0, -0.094));

test('la tête touche le bouton quand le jeu agit, de près, de loin, en haut et de côté, puis revient', async () => {
  expect(STRIKE_SECONDS.out * 30).toBeCloseTo(HEAD_TICKS);
  await robot((drawn, inside, pass) => {
    const rest = front(inside);
    for (const at of [[0, 0.34, -0.22], [0, 0.3, -0.48], [0, 0.6, -0.3], [0.2, 0.35, -0.3], [-0.35, 0.3, -0.05], [0, 0.2, -0.4]] as Vector3Tuple[]) {
      drawn.strike(1, Math.atan2(-at[0], -at[2]), at);
      pass(STRIKE_SECONDS.out);
      expect(front(inside).distanceTo(new Vector3(...at)), at.join(' ')).toBeLessThan(0.02);
      pass(STRIKE_SECONDS.back + 0.1);
      expect(front(inside).distanceTo(rest)).toBeLessThan(0.002);
    }
  });
});

test('un code : la tête reste près des touches entre deux coups', async () => {
  await robot((drawn, inside, pass) => {
    const at = new Vector3(0, 0.34, -0.4), rest = front(inside).distanceTo(at);
    drawn.strike(4, 0, [at.x, at.y, at.z]);
    pass(STRIKE_SECONDS.out);
    for (let tap = 1; tap < 4; tap++) {
      pass(STRIKE_SECONDS.again / 2);
      expect(front(inside).distanceTo(at)).toBeGreaterThan(0.03);
      expect(front(inside).distanceTo(at)).toBeLessThan(rest * 0.6);
      pass(STRIKE_SECONDS.again / 2);
      expect(front(inside).distanceTo(at)).toBeLessThan(0.02);
    }
  });
});

test('la portée de la tête est celle du modèle : plus loin et plus haut que les bras', async () => {
  await robot((_drawn, inside) => {
    HEAD_ZONE.forEach((told, band) => {
      if (band < 2) return;
      for (const y of [band * 0.1, band * 0.1 + 0.05, band * 0.1 + 0.095]) expect(inside.headTo(new Vector3(0, y, -told)).gap, `${y} m`).toBeLessThan(0.02);
      expect(told).toBeGreaterThan(HAND_ZONE.tall[band] ?? 0);
    });
  });
  expect(headGets(0.52, 0.25, 0.35)).toBe(true);
  expect(headGets(0.6, 0.25, 0.35)).toBe(false);
});

const button = (y: number) => ({ id: 'bouton', label: 'Bouton', color: '#cc3333', solid: false, position: [0, y, 0], size: [0.1, 0.1, 0.06], mechanism: { type: 'switch', initial: false } });
const room = (y: number, trainee: boolean) => {
  const shell = createClosedRoom('tete', 'Tête', { width: 5, depth: 5, height: 2.6 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 1], spawnHeading: 0, settings: { robotModes: { allowed: ['tall'] }, ...(trainee ? { trainee } : {}) }, entities: [...shell.entities, button(y)] });
};

test.each([
  [0.3, 0.52, true, true], [0.3, 0.52, false, false],
  [0.66, 0.2, true, true], [0.66, 0.2, false, false],
  [0.3, 0.62, true, false], [0.85, 0.2, true, false],
] as const)('bouton à %f m de haut, à %f m, camisole %s : appuyé %s', (y, far, trainee, pressed) => {
  const world = new World(room(y, trainee));
  world.player[2] = 0.03 + far;
  expect(world.interact('bouton')).toBe(pressed);
});

test('Lab : en camisole, un bouton n’est signalé que trop haut pour la tête', () => {
  expect(handIssues(room(0.66, true))).toEqual([]);
  expect(handIssues(room(0.66, false))).toHaveLength(1);
  const [issue] = handIssues(room(0.9, true));
  expect(issue?.text).toMatch(/la tête de R-01/);
  expect(issue).toMatchObject({ lower: { height: 0.6 } });
});
