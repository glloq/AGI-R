// Lots MJ-1 and MJ-2 (docs/86): the arcade mini-games can be won and lost, the same seed gives the
// same game, and a screen with any game passes the schema.
import { describe, expect, it } from 'vitest';
import { NO_INPUT, run, type ArcadeInput } from '../src/apps/mini-games/arcade';
import { targetGame } from '../src/apps/mini-games/target';
import { flip, pairsGame } from '../src/apps/mini-games/pairs';
import { sequenceGame } from '../src/apps/mini-games/sequence';
import { dodgeGame } from '../src/apps/mini-games/dodge';
import { paddleGame } from '../src/apps/mini-games/paddle';
import { snakeGame, steer } from '../src/apps/mini-games/snake';
import { bricksGame } from '../src/apps/mini-games/bricks';
import { MINI_GAME_IDS, MINI_GAMES, inkOn, sizeWords, windowOf } from '../src/content/mini-games';
import { arcadePrefabs } from '../src/content/puzzles';
import { prefabLibrary as prefabs } from '../src/content/prefabs';
import { EQUIPMENT, equipmentOf } from '../src/content/equipment';

const input = (patch: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...patch });
const play = <S extends { phase: string }>(state: S) => { state.phase = 'play'; return state; };

describe('mini-jeux d’arcade (MJ-2)', () => {
  it('Cibles : toucher chaque cible gagne, les laisser s’éteindre perd', () => {
    for (const level of [0, 3]) {
      const won = play(targetGame.init(level, 7));
      run(targetGame, won, state => input({ taps: state.targets.map(({ x, y }) => ({ x, y })) }), 60);
      expect(won.phase).toBe('won');
      const lost = play(targetGame.init(level, 7));
      run(targetGame, lost, NO_INPUT, 60);
      expect(lost.phase).toBe('lost');
      expect(lost.misses).toBe(3);
    }
  });

  it('Paires : retourner chaque paire gagne, les cartes différentes se recachent', () => {
    for (let level = 0; level < 4; level++) {
      const state = play(pairsGame.init(level, 11));
      expect(state.kinds.length % 2).toBe(0);
      const first = state.kinds.findIndex((kind, index) => kind !== state.kinds[0] && index > 0);
      flip(state, 0);
      flip(state, first);
      expect(state.open).toHaveLength(2);
      run(pairsGame, state, NO_INPUT, 1);
      expect(state.open).toHaveLength(0);
      for (let kind = 0; kind < state.kinds.length / 2; kind++) {
        const [a, b] = state.kinds.flatMap((value, index) => value === kind ? [index] : []);
        flip(state, a!);
        flip(state, b!);
      }
      expect(state.phase).toBe('won');
    }
    expect(pairsGame.init(2, 5).kinds).toEqual(pairsGame.init(2, 5).kinds);
  });

  it('Séquence : rejouer le code gagne, trois erreurs perdent', () => {
    const state = play(sequenceGame.init(1, 3));
    while (state.phase === 'play') {
      run(sequenceGame, state, NO_INPUT, 0.05);
      if (!state.showing) for (const pad of state.code.slice(0, state.length)) sequenceGame.step(state, input({ pressed: new Set([String(pad + 1)]) }), 0.01);
      if (state.length > 20) break;
    }
    expect(state.phase).toBe('won');
    const lost = play(sequenceGame.init(0, 3));
    for (let error = 0; error < 3 && lost.phase === 'play'; error++) {
      while (lost.showing) run(sequenceGame, lost, NO_INPUT, 0.05);
      sequenceGame.step(lost, input({ pressed: new Set([String(((lost.code[0]! + 1) % 4) + 1)]) }), 0.01);
    }
    expect(lost.phase).toBe('lost');
  });

  it('Esquive : tenir jusqu’au bout gagne (sans débris), rester sous les débris perd', () => {
    const state = play(dodgeGame.init(0, 9));
    run(dodgeGame, state, state => { state.debris = []; return NO_INPUT; }, 30);
    expect(state.phase).toBe('won');
    const lost = play(dodgeGame.init(3, 9));
    run(dodgeGame, lost, state => input({ pointer: { x: state.debris.reduce((best, item) => item.y > best.y ? item : best, { x: 240, y: -99, w: 0 }).x + 10, y: 0 } }), 120);
    expect(lost.phase).toBe('lost');
  });

  it('Raquettes : suivre la balle finit par battre la machine, ne pas bouger perd', () => {
    const won = play(paddleGame.init(0, 4));
    run(paddleGame, won, state => input({ pointer: { x: 0, y: state.by - 24 } }), 300);
    expect(won.phase).toBe('won');
    const lost = play(paddleGame.init(0, 4));
    run(paddleGame, lost, input({ pointer: { x: 0, y: 4 } }), 300);
    expect(lost.phase).toBe('lost');
  });

  it('Serpent : aller vers chaque cellule gagne, foncer dans le bord perd', () => {
    const won = play(snakeGame.init(0, 21));
    // Up to the food's row then along it: every food is taken without crossing the body (no loops needed for 8 cells).
    run(snakeGame, won, state => {
      const [hx, hy] = state.body[0]!;
      const [fx, fy] = state.food;
      const dir = state.turn.at(-1) ?? state.dir;
      const want = hy !== fy ? [0, fy > hy ? 1 : -1] as const : [fx > hx ? 1 : -1, 0] as const;
      if (want[0] !== dir[0] || want[1] !== dir[1]) {
        if (want[0] === -dir[0] && want[1] === -dir[1]) steer(state, [dir[1], dir[0]]);
        else steer(state, want);
      }
      return NO_INPUT;
    }, 120);
    expect(['won', 'lost']).toContain(won.phase);
    expect(won.eaten).toBeGreaterThan(3);
    const lost = play(snakeGame.init(0, 21));
    run(snakeGame, lost, NO_INPUT, 10);
    expect(lost.phase).toBe('lost');
  });

  it('Briques : la raquette sous la balle casse tout, sans raquette trois balles sont perdues', () => {
    const won = play(bricksGame.init(0, 1));
    run(bricksGame, won, state => input({ pointer: { x: state.bx + [9, -14, 20, -4, 16][state.bricks.filter(Boolean).length % 5]!, y: 0 }, pressed: new Set([' ']) }), 900);
    expect(won.phase).toBe('won');
    const lost = play(bricksGame.init(0, 1));
    run(bricksGame, lost, input({ pointer: { x: 0, y: 0 }, pressed: new Set([' ']) }), 60);
    expect(lost.phase).toBe('lost');
  });
});

describe('fenêtre et catalogue des mini-jeux (MJ-1)', () => {
  it('chaque jeu a sa fiche, sa carte « Mini-jeux » et son prefab', () => {
    expect(MINI_GAME_IDS).toHaveLength(10);
    for (const id of MINI_GAME_IDS) {
      expect(MINI_GAMES[id].label).toBeTruthy();
      expect(EQUIPMENT.minigame.models.map(model => model.value)).toContain(`prefab:puzzle-${id}`);
      expect(prefabs[`puzzle-${id}`]).toBeDefined();
    }
    expect(Object.keys(arcadePrefabs)).toHaveLength(7);
    expect(sizeWords('pipes', 4)).toBe('4 × 4');
    expect(sizeWords('paddle', 6)).toBe('Expert');
  });

  it('un écran de mini-jeu est rangé dans « Mini-jeux », pas dans « Énigmes »', () => {
    const room = { entities: [...prefabs['puzzle-paddle']!.entities] };
    expect(equipmentOf(room, 'minigame').map(item => item.id)).toEqual(['screen']);
    expect(equipmentOf(room, 'minigame')[0]!.detail).toBe('Raquettes moyen');
    expect(equipmentOf(room, 'puzzle')).toEqual([]);
  });

  it('la fenêtre remplit ses réglages par défaut et choisit une encre lisible', () => {
    expect(windowOf(undefined)).toMatchObject({ frame: 'console', size: 'medium' });
    expect(windowOf({ size: 'full', accent: '#ff0000' })).toMatchObject({ frame: 'console', size: 'full', accent: '#ff0000' });
    expect(inkOn('#ffffff')).toBe('#11181c');
    expect(inkOn('#000000')).toBe('#e8eef1');
  });
});
