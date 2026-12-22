import { mount as relay, relayGame } from '../src/apps/mini-games/relay-bench';
import { mount as detector, detectorGame } from '../src/apps/mini-games/detector';
import { mount as crates, cratesGame } from '../src/apps/mini-games/crates';
import { mount as pairs, pairsGame } from '../src/apps/mini-games/pairs';
import { mount as sequence, sequenceGame } from '../src/apps/mini-games/sequence';
import { mount as target, sightGame } from '../src/apps/mini-games/target';
import { mount as maze, mazeGame } from '../src/apps/mini-games/maze';
import { mount as wheels, wheelsGame } from '../src/apps/mini-games/wheels';
import { accepts, classifierRound } from '../src/content/classifier';
import { beep } from '../src/apps/mini-games/beeps';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import { World } from '../src/runtime/world';
import { afterEach, expect, it, vi } from 'vitest';
import { mount as classifier, classifierGame } from '../src/apps/mini-games/classifier';
import { mount as paddle, paddleGame } from '../src/apps/mini-games/paddle';
import { paletteOf } from '../src/apps/mini-games/stage';

vi.mock('../src/apps/layout', () => ({ soundEnabled: () => true }));
vi.mock('../src/apps/mini-games/beeps', async original => ({
  ...await original<typeof import('../src/apps/mini-games/beeps')>(), beep: vi.fn(),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function harness(game: 'relay-bench' | 'classifier' | 'paddle' | 'crates' | 'detector' | 'wheels' | 'maze' | 'pairs' | 'sequence' | 'target', session: object | undefined, win = vi.fn(() => true)) {
  let now = 0, serial = 0;
  const frames = new Map<number, FrameRequestCallback>();
  vi.stubGlobal('performance', { now: () => now });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.set(++serial, callback);
    return serial;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  function advance(seconds: number) {
    for (let i = 0; i < seconds * 60; i++) {
      now += 1000 / 60;
      for (const [id, callback] of [...frames]) {
        frames.delete(id);
        callback(now);
      }
    }
  }
  const g = new Proxy({ measureText: () => ({ width: 12 }) }, { get: (target, key) => Reflect.get(target, key) ?? (() => undefined) });
  const canvas = Object.assign(new EventTarget(), {
    dataset: {} as Record<string, string>, isConnected: true, setAttribute: vi.fn(), focus: vi.fn(),
    getContext: () => g, getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 360 }),
  });
  const doc = Object.assign(new EventTarget(), { hidden: false, createElement: () => canvas });
  vi.stubGlobal('document', doc);
  const storage = { getItem: vi.fn(() => '{"other":3}'), setItem: vi.fn() };
  vi.stubGlobal('localStorage', storage);
  const status = vi.fn();
  const draw = game === 'relay-bench' ? vi.spyOn(relayGame, 'draw') : game === 'pairs' ? vi.spyOn(pairsGame, 'draw') : game === 'sequence' ? vi.spyOn(sequenceGame, 'draw')
    : game === 'target' ? vi.spyOn(sightGame, 'draw') : game === 'crates' ? vi.spyOn(cratesGame, 'draw') : game === 'detector' ? vi.spyOn(detectorGame, 'draw') : game === 'wheels' ? vi.spyOn(wheelsGame, 'draw') : game === 'maze' ? vi.spyOn(mazeGame, 'draw')
    : game === 'classifier' ? vi.spyOn(classifierGame, 'draw') : vi.spyOn(paddleGame, 'draw');
  const mount = { 'relay-bench': relay, classifier, paddle, crates, detector, wheels, maze, pairs, sequence, target }[game];
  const generation = game === 'relay-bench' || game === 'detector' || game === 'crates' ? 'g2' : game === 'classifier' ? 'g3' : game === 'wheels' || game === 'maze' ? 'g0' : 'g1';
  const board = mount({ id: 'cabinet', session, solved: false, status, win, palette: paletteOf(undefined, generation),
    settings: { game, generation, size: 4, seed: 19 } });
  const key = (key: string, repeat = false) => canvas.dispatchEvent(Object.assign(new Event('keydown'), { key, repeat }));
  const tap = (clientX: number, clientY: number, button = 0) => canvas.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX, clientY, pointerType: button ? 'mouse' : 'touch', button }));
  return { board, doc, canvas, key, tap, draw, status, advance, frames, win, storage };
}

for (const game of ['relay-bench', 'classifier', 'paddle', 'maze', 'crates', 'detector', 'wheels'] as const) {
  it(game + ' · dix secondes à 60 Hz sans entrée', () => {
    const { board, key, draw, status, advance, frames } = harness(game, {});
    advance(10);
    expect(draw).toHaveBeenCalledTimes(1);
    key('Enter');
    draw.mockClear();
    status.mockClear();
    advance(10);
    expect([draw.mock.calls.length, status.mock.calls.length, frames.size]).toEqual(game !== 'paddle' ? [0, 0, 0] : [300, 300, 1]);
    key('p');
    draw.mockClear();
    advance(10);
    expect(draw).not.toHaveBeenCalled();
    board.dispose();
    expect(frames.size).toBe(0);
  });
}

function solve({ key, tap }: ReturnType<typeof harness>) {
  const round = classifierRound(1, 19);
  for (const [i, card] of round.trials.entries()) {
    const yes = accepts(round.rule, card);
    if (i % 2) {
      tap(yes ? 120 : 350, 315);
      tap(220, 325);
    } else {
      key(yes ? 'A' : 'R');
      key('Enter');
    }
  }
}

it('Classifier · temps actif, retour de pause, son, record et voyant unique', () => {
  const room = insertPrefab(createClosedRoom('arcade', 'Arcade', { width: 8, depth: 8, height: 3 }), 'arcade-cabinet', [0, 0, 0]);
  const id = 'arcade-cabinet-1-cabinet', lamp = 'arcade-cabinet-1-lamp';
  const world = new World({ ...room, entities: room.entities.map(e => e.id === id && e.mechanism?.type === 'terminal'
    ? { ...e, mechanism: { ...e.mechanism, grid: { generation: 'g3', game: 'classifier', size: 4, seed: 19 } } } : e) });
  world.player[0] = 0;
  world.player[2] = 0.7;
  const h = harness('classifier', world, vi.fn(() => world.submitAnswer(id, 'raquettes') === 'accepted'));
  const { board, key, doc, draw, advance, canvas, storage, win } = h;
  key('Enter');
  advance(20);
  key('p');
  board.restart();
  expect(canvas.dataset.miniPaused).toBeUndefined();
  key('Enter');
  advance(10);
  key('p');
  advance(12);
  key('p');
  advance(2);
  doc.hidden = true;
  doc.dispatchEvent(new Event('visibilitychange'));
  advance(30);
  key('p');
  expect(canvas.dataset.miniPaused).toBe('true');
  doc.hidden = false;
  doc.dispatchEvent(new Event('visibilitychange'));
  h.tap(100, 320);
  advance(1);
  canvas.dispatchEvent(new Event('blur'));
  advance(9);
  key('p');
  draw.mockClear();
  key('a', true);
  key('x');
  h.tap(10, 20);
  expect(draw).not.toHaveBeenCalled();
  expect(world.active(lamp)).toBe(false);
  solve(h);
  expect(draw).toHaveBeenCalledTimes(12);
  expect(canvas.dataset.miniPhase).toBe('won');
  expect(vi.mocked(beep).mock.calls.map(([kind]) => kind)).toEqual([...Array(6).fill('good'), 'win']);
  expect(storage.setItem).toHaveBeenCalledWith('agi-r.mini-records', '{"other":3,"classifier:1::":13}');
  for (let i = 0; i < 10; i++) world.step(0, 0, 1 / 30);
  expect(world.active(lamp)).toBe(true);
  key('Enter', true);
  expect(canvas.dataset.miniPhase).toBe('won');
  key('Enter');
  solve(h);
  expect(win).toHaveBeenCalledTimes(1);
  board.dispose();
});

it('Classifier · essai isolé, redémarrage, démontage pendant le jeu', () => {
  const h = harness('classifier', undefined);
  h.key('Enter');
  solve(h);
  expect(h.canvas.dataset.miniPhase).toBe('won');
  expect(h.storage.setItem).not.toHaveBeenCalled();
  h.board.restart();
  h.key('Enter');
  h.board.dispose();
  h.draw.mockClear();
  h.doc.hidden = true;
  h.doc.dispatchEvent(new Event('visibilitychange'));
  h.doc.hidden = false;
  h.key('a');
  h.tap(120, 320);
  expect(h.draw).not.toHaveBeenCalled();
  expect(h.frames.size).toBe(0);
});

it('Classifier · une erreur sonne une fois et une défaite ne crée pas de record', () => {
  const h = harness('classifier', {});
  const round = classifierRound(1, 19);
  h.key('Enter');
  for (const card of round.trials) {
    const wrong = accepts(round.rule, card) ? 'r' : 'a';
    h.key(wrong);
    h.key(wrong, true);
    h.key('Enter');
  }
  expect(h.canvas.dataset.miniPhase).toBe('lost');
  expect(vi.mocked(beep).mock.calls.map(([kind]) => kind)).toEqual([...Array(6).fill('bad'), 'lose']);
  expect(h.win).not.toHaveBeenCalled();
  expect(h.storage.setItem).not.toHaveBeenCalled();
  h.board.dispose();
});

it('G0 · la répétition du labyrinthe ne tourne que pendant le maintien', () => {
  const h = harness('maze', {});
  const step = vi.spyOn(mazeGame, 'step');
  h.key('Enter');
  h.key('ArrowRight');
  h.key('ArrowRight', true);
  expect(step).toHaveBeenCalledTimes(1);
  expect(h.frames.size).toBe(1);
  h.advance(0.2);
  expect(step.mock.calls.at(-1)![0].repeat).toBeGreaterThan(0);
  h.advance(0.1);
  expect(step.mock.calls.at(-1)![0].repeat).toBeLessThanOrEqual(0.11);
  h.canvas.dispatchEvent(Object.assign(new Event('keyup'), { key: 'ArrowRight' }));
  expect(h.frames.size).toBe(0);
  step.mockClear();
  h.advance(10);
  expect(step).not.toHaveBeenCalled();
  h.key('ArrowDown');
  h.key('p');
  expect(h.frames.size).toBe(0);
  h.key('p');
  h.key('ArrowDown');
  h.board.restart();
  expect(h.frames.size).toBe(0);
  h.key('Enter');
  h.key('ArrowLeft');
  h.board.dispose();
  expect(h.frames.size).toBe(0);
});

it('G0 · une touche par cran, réflexion comptée sans la pause', () => {
  const h = harness('wheels', {});
  h.key('Enter');
  h.advance(3);
  h.key('ArrowUp');
  h.key('ArrowUp', true);
  h.key('p');
  h.advance(4);
  h.key('p');
  h.advance(2);
  const state = h.draw.mock.calls.at(-1)![1];
  if (!('digits' in state)) throw new Error('Molettes attendues');
  expect(state.digits[0]).toBe(1);
  for (const digit of state.secret) h.key(String(digit));
  h.key('Enter');
  expect(h.win).toHaveBeenCalledTimes(1);
  expect(JSON.parse(h.storage.setItem.mock.calls[0]![1])).toMatchObject({ 'wheels:1::': 5 });
  h.board.dispose();
});

for (const game of ['pairs', 'sequence', 'target'] as const) {
  it('G1 · horloge et démontage de ' + game, () => {
    const h = harness(game, undefined);
    h.advance(10);
    expect(h.frames.size).toBe(0);
    h.key('Enter');
    if (game === 'pairs') {
      const cards = pairsGame.init(1, 19).kinds;
      h.key('Enter');
      const other = cards.findIndex(value => value !== cards[0]);
      h.tap(67 + (other % 4) * 115, 52 + Math.floor(other / 4) * 85);
      expect(h.frames.size).toBe(1);
      h.advance(0.7);
      expect(h.frames.size).toBe(1);
    }
    if (game !== 'target') {
      h.advance(2);
      expect(h.frames.size).toBe(0);
      h.draw.mockClear();
      h.advance(10);
      expect(h.draw).not.toHaveBeenCalled();
      if (game === 'sequence') {
        h.key(String(sequenceGame.init(1, 19).code[0]! + 1));
        expect(h.frames.size).toBe(1);
      }
    } else {
      h.advance(0.5);
      expect(h.frames.size).toBe(1);
    }
    h.key('p');
    expect(h.frames.size).toBe(0);
    h.key('p');
    h.board.dispose();
    expect(h.frames.size).toBe(0);
    expect(h.storage.setItem).not.toHaveBeenCalled();
  });
}

it('Détecteur · clic droit et barre tactile marquent sans ouvrir', () => {
  const h = harness('detector', {});
  h.key('Enter');
  h.tap(240, 180, 2);
  expect(h.canvas.dataset.miniStatus).toContain('Marquées : 1');
  h.tap(240, 15);
  h.tap(240, 180);
  expect(h.canvas.dataset.miniStatus).toContain('Marquées : 0');
  expect(h.frames.size).toBe(0);
  h.board.dispose();
});
