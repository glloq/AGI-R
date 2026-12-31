// Lot MAINS-6 : une commande répond à portée de bras, selon la forme, et la main la touche.
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, test } from 'vitest';
import { handGesture, handGets, HAND_ZONE, USE_TICKS } from '../src/content/hand-traits';
import { handIssues, levelIssues } from '../src/content/level-checks';
import { withLowered } from '../src/content/level-review';
import { ports, type Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import type { RobotModeId } from '../src/content/robot-modes';
import { BETA_ROBOT_FILE, BetaRobot, type ArmPose } from '../src/rendering/robot-beta';
import { USE_SECONDS, useSteps } from '../src/rendering/robot-grip';
import { World } from '../src/runtime/world';
import { loadLabScenes } from './lab-scenes';

const button = (y: number, extra: object = {}) => ({ id: 'bouton', label: 'Bouton', color: '#cc3333', solid: false, position: [0, y, 0], size: [0.1, 0.1, 0.06], mechanism: { type: 'switch', initial: false }, ...extra });
function room(things: readonly object[], modes: readonly RobotModeId[] = ['compact', 'tall', 'humanoid']) {
  const shell = createClosedRoom('mains', 'Mains', { width: 5, depth: 5, height: 2.6 });
  return roomSchema.parse({ ...shell, spawn: [0, 0, 1], spawnHeading: 0, settings: { robotModes: { allowed: modes } }, entities: [...shell.entities, ...things] });
}
/** R-01 `far` metres from the face of the control. */
const before = (mode: RobotModeId, far: number, y = 0.3, extra: object = {}, modes?: readonly RobotModeId[]) => {
  const world = new World(room([button(y, extra)], modes));
  world.body.mode = mode;
  world.player[2] = 0.03 + far;
  return world;
};
const press = (world: World) => world.interact('bouton');

test('chaque mécanisme actionné avec E a son geste, ou dit qu’il n’en a pas', () => {
  const none: readonly string[] = ['exit', 'terminal', 'ai-console', 'push-block', 'clerk', 'z-pet'];
  for (const type of Object.keys(ports) as (keyof typeof ports)[]) {
    const gesture = handGesture({ mechanism: { type } as never });
    expect(gesture !== undefined, type).toBe(ports[type].interactive === true && !none.includes(type));
  }
  expect(handGesture({ mechanism: { type: 'timed-button', seconds: 2 }, model: 'pull-handle' })).toBe('pull');
});

test.each([
  ['tall', 0.44, 0.3, true], ['tall', 0.5, 0.3, false], ['tall', 0.3, 0.75, false],
  ['humanoid', 0.48, 0.3, true], ['humanoid', 0.55, 0.3, false], ['humanoid', 0.4, 0.9, true], ['humanoid', 0.3, 1.4, false],
  ['compact', 0.34, 0.2, true],
] as const)('%s, à %f m, commande à %f m de haut : %s', (mode, far, y, reached) => {
  expect(press(before(mode, far, y))).toBe(reached);
});

test('replié, R-01 se redresse d’abord ; seul compact permis, il n’appuie sur aucun bouton', () => {
  const world = before('compact', 0.3, 0.2);
  expect(world.handFor(world.room.entities.at(-1)!)).toEqual({ gesture: 'press', stand: 'tall' });
  const high = before('compact', 0.4, 0.9);
  expect(high.handFor(high.room.entities.at(-1)!)).toEqual({ gesture: 'press', stand: 'humanoid' });
  const lever = { mechanism: { type: 'lever', axis: 'x', detents: [0, 1] } };
  const pulled = before('compact', 0.3, 0.2, lever);
  expect(pulled.handFor(pulled.room.entities.at(-1)!)).toEqual({ gesture: 'flip', stand: 'tall' });
  const only = before('compact', 0.4, 0.3, lever, ['compact']);
  expect(only.handFor(only.room.entities.at(-1)!)).toEqual({ gesture: 'flip' });
  expect(press(only)).toBe(true);
  const folded = before('compact', 0.3, 0.2, {}, ['compact']);
  expect(press(folded)).toBe(false);
  expect(folded.handRefusal()).toMatchObject({ press: 'folded' });
});

test('hors de portée, le monde dit pourquoi : trop loin, ou trop haut et la forme qui l’atteint', () => {
  expect(before('tall', 0.7).handRefusal()).toMatchObject({ entity: { id: 'bouton' }, high: false });
  expect(before('tall', 0.3, 0.9).handRefusal()).toMatchObject({ high: true, form: 'humanoid' });
  expect(before('tall', 0.3, 0.9, {}, ['tall']).handRefusal()).toEqual(expect.not.objectContaining({ form: 'humanoid' }));
  expect(before('tall', 2).handRefusal()).toBeUndefined();
});

test('Lab : une commande trop haute pour les formes permises est signalée', () => {
  const said = (y: number, modes: readonly RobotModeId[]) => levelIssues(room([button(y)], modes)).filter(issue => /trop haut/.test(issue.text)).map(issue => issue.text);
  expect(said(0.4, ['tall'])).toEqual([]);
  expect(said(0.9, ['tall'])[0]).toMatch(/permettez l’humanoïde/);
  expect(said(0.9, ['tall', 'humanoid'])).toEqual([]);
  expect(said(1.6, ['tall', 'humanoid'])[0]).toMatch(/baissez-le/);
});

// FINITION-6: a button placed on a wall is its child; the check said nothing of it.
test('Lab : une commande trop haute posée sur un mur est signalée, et se baisse d’un clic', () => {
  const base = room([{ ...button(0.65), parent: 'mur' }, { id: 'mur', label: 'Mur', solid: true, structure: 'wall', position: [0, 1.3, -0.12], size: [2, 2.6, 0.15], color: '#888888' }], ['tall']);
  const [issue] = handIssues(base);
  expect(issue).toMatchObject({ entity: 'bouton', lower: { height: 0.5 } });
  expect(handIssues(withLowered(base, issue!.lower!))).toEqual([]);
});

test('aucune commande des salles livrées n’est trop haute pour les formes de sa salle', { timeout: 30_000 }, async () => {
  const lost: string[] = [];
  for (const { key, room } of await loadLabScenes()) lost.push(...handIssues(room as Room).map(issue => `${key} : ${issue.text}`));
  expect(lost).toEqual([]);
});

const robot = async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  return new BetaRobot(gltf.scene);
};
interface Inside {
  handFor(side: 'L' | 'R', pose: ArmPose): [number, number, number];
  bentFrame(bend: number): { clone(): never };
  handPoint(side: 'L' | 'R'): Vector3;
  hullFrame(): never;
}

test('la table de portée est celle du modèle, à 2 cm près, et ne promet rien de plus', async () => {
  const drawn = await robot();
  const inside = drawn as unknown as Inside;
  for (const mode of ['tall', 'humanoid'] as const) {
    drawn.mode(mode);
    drawn.deploy(true);
    drawn.snap();
    drawn.update([0, 0, 0], 0, 0);
    const limits = drawn.armLimits('R');
    const reach: number[] = HAND_ZONE[mode].map(() => 0);
    const steps = (joint: 'plate' | 'elbow' | 'shoulder', by: number) => {
      const [from, to] = limits[joint]!, count = Math.max(1, Math.round((to - from) / by));
      return Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);
    };
    for (const bend of [0, 1]) {
      const frame = inside.bentFrame(bend).clone();
      for (const shoulder of steps('shoulder', 30)) for (const plate of steps('plate', 6)) for (const elbow of steps('elbow', 6)) {
        const point = new Vector3(...inside.handFor('R', { plate, elbow, shoulder, reach: limits.reach![1], ram: limits.ram![1], wrist: 0 })).applyMatrix4(frame);
        const band = Math.floor(point.y / 0.1);
        if (band >= 0 && band < reach.length && Math.abs(point.x) < 0.25) reach[band] = Math.max(reach[band]!, -point.z);
      }
    }
    HAND_ZONE[mode].forEach((told, band) => {
      expect(told, `${mode}, ${band * 10} cm`).toBeLessThanOrEqual(reach[band]! + 0.02);
      if (mode === 'tall') expect(told).toBeGreaterThanOrEqual(reach[band]! - 0.02);
    });
  }
  drawn.dispose();
});

test('la main touche la commande une demi-seconde après E, puis revient ; prise des deux mains, la tête reste', async () => {
  expect(USE_SECONDS.contact * 30).toBe(USE_TICKS);
  for (const gesture of ['press', 'flip', 'turn', 'wind', 'pull', 'insert', 'take'] as const) expect(useSteps(gesture)[0]!.at).toBe(USE_SECONDS.contact);
  const real = performance.now.bind(performance);
  let clock = 1000;
  performance.now = () => clock;
  const drawn = await robot();
  const inside = drawn as unknown as Inside;
  const run = (seconds: number) => { for (let t = 0; t < seconds - 1e-6; t += 1 / 60) { clock += 1000 / 60; drawn.update([0, 0, 0], 0, 0); drawn.crouch(0); } };
  try {
    drawn.restless(true);
    for (const [mode, at] of [['tall', [0.12, 0.3, -0.38]], ['humanoid', [0.12, 0.8, -0.42]], ['humanoid', [-0.12, 0.3, -0.42]]] as const) {
      drawn.mode(mode);
      drawn.deploy(true);
      drawn.snap();
      run(3);
      const hand = () => inside.handPoint(at[0] > 0 ? 'R' : 'L').applyMatrix4(inside.hullFrame()).distanceTo(new Vector3(...at));
      const rest = hand();
      expect(drawn.operate({ gesture: 'press', at: [...at] })).toBe(true);
      run(USE_SECONDS.contact);
      // The fingers go a few centimetres past the middle of the hand.
      expect(hand()).toBeLessThan(0.07);
      run(1);
      expect(hand()).toBeCloseTo(rest, 1);
    }
    // Behind the hull, or folded: no hand.
    expect(drawn.operate({ gesture: 'press', at: [0, 0.3, 0.4] })).toBe(false);
    drawn.grip({ kind: 'take', id: 'a', at: [0, 0.2, -0.4], size: [0.4, 0.4, 0.4], by: 'both' });
    run(1.5);
    expect(drawn.operate({ gesture: 'press', at: [0.12, 0.8, -0.4] })).toBe(false);
    drawn.mode('compact');
    expect(drawn.operate({ gesture: 'press', at: [0.12, 0.2, -0.3] })).toBe(false);
  } finally {
    performance.now = real;
    drawn.dispose();
  }
});

test('la hauteur se lit par tranche, à la taille du robot', () => {
  expect(handGets('tall', 0.44, 0.25, 0.35)).toBe(true);
  expect(handGets('tall', 0.44, 0.55, 0.65)).toBe(false);
  expect(handGets('tall', 0.8, 0.5, 0.7, 2)).toBe(true);
});

const jacketed = (mode: RobotModeId, modes: readonly RobotModeId[], extra: object = {}) => {
  const base = room([button(0.3, extra)], modes);
  const world = new World({ ...base, settings: { ...base.settings, trainee: true } });
  world.body.mode = mode;
  world.player[2] = 0.03 + 0.4;
  return world;
};

test('en camisole, la tête appuie sur les boutons, levée seulement (greg, 24 décembre)', () => {
  const what = (world: World) => world.handFor(world.room.entities.at(-1)!);
  const raised = jacketed('tall', ['tall', 'humanoid']);
  expect(what(raised)).toEqual({ gesture: 'press', head: true });
  expect(press(raised)).toBe(true);
  // Folded, it raises its head first; where it may not, no button answers.
  expect(what(jacketed('compact', ['tall']))).toEqual({ gesture: 'press', head: true, stand: 'tall' });
  expect(press(jacketed('compact', ['compact']))).toBe(false);
  const upright = jacketed('humanoid', ['tall', 'humanoid']);
  expect(press(upright)).toBe(false);
  expect(upright.handRefusal()).toMatchObject({ press: 'head' });
  // Hands free: the hand, never the head.
  expect(what(before('tall', 0.4))).toEqual({ gesture: 'press' });
});

test.each(['compact', 'tall'] as const)('en camisole, %s : un levier répond comme avant, sans que R-01 se relève', mode => {
  const world = jacketed(mode, ['tall'], { mechanism: { type: 'lever', axis: 'x', detents: [-0.5, 0.5] } });
  expect(world.handFor(world.room.entities.at(-1)!)?.stand).toBeUndefined();
  expect(press(world)).toBe(true);
  expect(world.body.mode).toBe(mode);
});

test('Lab : un bouton qu’aucune forme permise ne presse est signalé', () => {
  const said = (modes: readonly RobotModeId[], trainee?: true) => { const base = room([button(0.3)], modes); return handIssues({ ...base, settings: { ...base.settings, ...(trainee ? { trainee } : {}) } }).map(issue => issue.text); };
  expect(said(['compact'])[0]).toMatch(/replié/);
  expect(said(['humanoid'], true)[0]).toMatch(/camisole/);
  expect(said(['tall'], true)).toEqual([]);
});

test('un interrupteur posé sur un socle plus haut que les yeux répond jusqu’au contact, pas derrière un mur', () => {
  const block = { id: 'socle', label: 'Socle', color: '#888888', solid: true, position: [0, 0.2, 0], size: [0.4, 0.4, 0.4] };
  const top = button(0.445, { size: [0.22, 0.09, 0.22] });
  const wall = { id: 'mur', label: 'Mur', color: '#888888', solid: true, position: [0, 0.5, 0.25], size: [1, 1, 0.05] };
  const offered = (z: number, things: readonly object[]) => {
    const world = new World(room([block, top, ...things]));
    world.body.mode = 'tall';
    world.player[2] = z;
    return world.interactables().some(entity => entity.id === 'bouton');
  };
  for (const z of [0.47, 0.45, 0.43, 0.41]) expect(offered(z, []), `à ${z} m`).toBe(true);
  expect(offered(0.45, [wall])).toBe(false);
});
