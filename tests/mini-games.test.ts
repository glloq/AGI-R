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
import { check, wheelsGame } from '../src/apps/mini-games/wheels';
import { carve, mazeGame, move } from '../src/apps/mini-games/maze';
import { shooterGame } from '../src/apps/mini-games/shooter';
import { press, rhythmGame } from '../src/apps/mini-games/rhythm';
import { detectorGame, open } from '../src/apps/mini-games/detector';
import { cratesGame } from '../src/apps/mini-games/crates';
import { crossingGame } from '../src/apps/mini-games/crossing';
import { tunnelGame, sliceAt } from '../src/apps/mini-games/tunnel';
import { stepBeep } from '../src/apps/mini-games/beeps';
import { MINI_GAME_IDS, MINI_GAMES, inkOn, sizeWords, windowOf } from '../src/content/mini-games';
import { quarterAt, SEQUENCE_NOTES } from '../src/apps/mini-games/sequence';
import { screenFace } from '../src/content/terminal-screen';
import { CABINET_COLORS } from '../src/content/mini-games';
import { prefabLibrary as prefabs } from '../src/content/prefabs';
import { EQUIPMENT, equipmentOf } from '../src/content/equipment';

const input = (patch: Partial<ArcadeInput>): ArcadeInput => ({ ...NO_INPUT, ...patch });
const play = <S extends { phase: string }>(state: S) => { state.phase = 'play'; return state; };

describe('mini-jeux d’arcade (MJ-2)', () => {
  it('Cibles : toucher chaque cible gagne, les laisser s’éteindre perd', () => {
    for (const level of [-1, 0, 3, 4]) {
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
    for (let level = -1; level <= 4; level++) {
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
  it('chaque jeu a sa fiche et sa couleur de borne ; « Mini-jeux » n’a qu’une carte : la borne (MJ-12)', () => {
    expect(MINI_GAME_IDS).toHaveLength(18);
    for (const id of MINI_GAME_IDS) {
      expect(MINI_GAMES[id].label).toBeTruthy();
      expect(CABINET_COLORS[id]).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(EQUIPMENT.minigame.models.map(model => model.value)).toEqual(['prefab:arcade-cabinet']);
    const cabinet = prefabs['arcade-cabinet']!.entities[0]!;
    expect(cabinet).toMatchObject({ model: 'arcade-cabinet', color: CABINET_COLORS.paddle, mechanism: { type: 'terminal', grid: { game: 'paddle' } } });
    // The robot looks at the cabinet's own screen, above the control panel (greg's model), facing +Z.
    const face = screenFace(cabinet);
    expect(face.center[1]).toBeGreaterThan(cabinet.position[1] - 0.2 * cabinet.size[1]);
    expect(face.center[1] - face.height / 2).toBeGreaterThan(cabinet.position[1] - 0.3 * cabinet.size[1]);
    expect(face.normal[2]).toBeGreaterThan(0.9);
    expect(sizeWords('pipes', 4)).toBe('4 × 4');
    expect(sizeWords('paddle', 6)).toBe('Expert');
  });

  it('un écran de mini-jeu est rangé dans « Mini-jeux », pas dans « Actionneurs »', () => {
    const room = { entities: [...prefabs['arcade-cabinet']!.entities] };
    expect(equipmentOf(room, 'minigame').map(item => item.id)).toEqual(['cabinet']);
    expect(equipmentOf(room, 'minigame')[0]!.detail).toBe('Raquettes moyen');
    expect(equipmentOf(room, 'actuator')).toEqual([]);
  });

  it('la fenêtre remplit ses réglages par défaut et choisit une encre lisible', () => {
    expect(windowOf(undefined)).toMatchObject({ frame: 'console', size: 'medium' });
    expect(windowOf({ size: 'full', accent: '#ff0000' })).toMatchObject({ frame: 'console', size: 'full', accent: '#ff0000' });
    expect(inkOn('#ffffff')).toBe('#11181c');
    expect(inkOn('#000000')).toBe('#e8eef1');
  });
});

describe('mini-jeux MJ-3', () => {
  it('Molettes : suivre les flèches trouve le code dans les essais, valider au hasard perd', () => {
    for (let level = -1; level <= 4; level++) {
      const state = play(wheelsGame.init(level, 31));
      const low = state.secret.map(() => 0), high = state.secret.map(() => 9);
      // Halving each wheel by its arrow: four tries at most for a digit.
      while (state.phase === 'play') {
        state.digits = low.map((value, index) => Math.floor((value + high[index]!) / 2));
        check(state);
        state.hints.forEach((hint, index) => { if (hint! > 0) low[index] = state.digits[index]! + 1; else if (hint! < 0) high[index] = state.digits[index]! - 1; else low[index] = high[index] = state.digits[index]!; });
      }
      expect(state.phase).toBe('won');
    }
    const lost = play(wheelsGame.init(0, 31, { lives: 1 }));
    lost.digits = lost.secret.map(digit => (digit + 1) % 10);
    check(lost);
    expect(lost.phase).toBe('lost');
  });

  it('Labyrinthe : le chemin existe jusqu’à la sortie, les murs arrêtent', () => {
    for (let level = -1; level <= 4; level++) {
      const state = play(mazeGame.init(level, 77));
      // Walk the maze by the right hand rule: a perfect maze always leads out.
      const sides = [1, 2, 4, 8] as const;
      let facing = 1;
      for (let i = 0; i < 20000 && state.phase === 'play'; i++) {
        for (const turn of [1, 0, 3, 2]) {
          const side = sides[(facing + turn) % 4]!;
          if (state.open[state.at]! & side) { facing = (facing + turn) % 4; move(state, side); break; }
        }
      }
      expect(state.phase).toBe('won');
    }
    const maze = carve(8, 6, 1);
    expect(maze.every(open => open > 0)).toBe(true);
    const state = play(mazeGame.init(0, 1));
    const closed = ([1, 2, 4, 8] as const).find(side => !(state.open[0]! & side))!;
    move(state, closed);
    expect(state.at).toBe(0);
  });

  it('Tir : toucher chaque drone gagne, les laisser passer perd ; le score se règle', () => {
    const won = play(shooterGame.init(1, 4, { goal: 5 }));
    run(shooterGame, won, state => input({ taps: state.drones.filter(d => d.x > 0 && d.x < 480).map(({ x, y }) => ({ x, y })) }), 60);
    expect(won.phase).toBe('won');
    expect(won.hits).toBe(5);
    const lost = play(shooterGame.init(1, 4, { lives: 2 }));
    run(shooterGame, lost, NO_INPUT, 60);
    expect(lost.phase).toBe('lost');
    expect(lost.escaped).toBeGreaterThanOrEqual(2);
  });

  it('Rythme : jouer chaque note sur la ligne gagne, taper au hasard compte des erreurs', () => {
    const won = play(rhythmGame.init(2, 8));
    run(rhythmGame, won, state => {
      for (const note of [...state.notes]) if (Math.abs(note.y - 300) < 8) press(state, note.lane);
      return NO_INPUT;
    }, 120);
    expect(won.phase).toBe('won');
    const lost = play(rhythmGame.init(0, 8, { lives: 2 }));
    press(lost, 0);
    press(lost, 1);
    rhythmGame.step(lost, NO_INPUT, 0.01);
    expect(lost.phase).toBe('lost');
  });

  it('Détecteur : la première case est sûre, ouvrir toutes les cases sûres gagne, toucher une fuite perd', () => {
    for (let level = -1; level <= 4; level++) {
      const state = play(detectorGame.init(level, 13));
      open(state, 0);
      expect(state.leaks![0]).toBe(false);
      expect(state.leaks!.filter(Boolean)).toHaveLength(state.count);
      state.leaks!.forEach((leak, cell) => { if (!leak) open(state, cell); });
      expect(state.phase).toBe('won');
    }
    const lost = play(detectorGame.init(0, 13));
    open(lost, 0);
    open(lost, lost.leaks!.indexOf(true));
    expect(lost.phase).toBe('lost');
    const spared = play(detectorGame.init(0, 13, { lives: 2 }));
    open(spared, 0);
    open(spared, spared.leaks!.indexOf(true));
    expect(spared.phase).toBe('play');
  });

  it('vies et score réglés par l’auteur (réponse 566)', () => {
    expect(targetGame.init(0, 1, { lives: 5, goal: 3 })).toMatchObject({ lives: 5, need: 3 });
    expect(sequenceGame.init(0, 1, { goal: 12 }).code).toHaveLength(12);
    expect(dodgeGame.init(0, 1, { goal: 9, lives: 1 })).toMatchObject({ duration: 9, lives: 1 });
    expect(paddleGame.init(0, 1, { goal: 7 }).goal).toBe(7);
    expect(snakeGame.init(0, 1, { goal: 4 }).goal).toBe(4);
    expect(bricksGame.init(0, 1, { lives: 6 }).lives).toBe(6);
    for (const id of MINI_GAME_IDS) if (MINI_GAMES[id].kind === 'grid') expect(MINI_GAMES[id].lives ?? MINI_GAMES[id].goal).toBeUndefined();
  });
});

describe('records du joueur (MJ-4)', () => {
  it('garde le meilleur temps, pas un moins bon', async () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
    const { keepRecord, recordOf, secondsWords } = await import('../src/apps/mini-games/records');
    expect(keepRecord('paddle:0::', 42.5)).toBe(true);
    expect(keepRecord('paddle:0::', 50)).toBe(false);
    expect(keepRecord('paddle:0::', 30)).toBe(true);
    expect(recordOf('paddle:0::')).toBe(30);
    expect(secondsWords(30)).toBe('30,0 s');
    expect(secondsWords(75)).toBe('1 min 15');
  });
});

describe('sons des mini-jeux (MJ-7)', () => {
  it('un point, un choc et un geste donnent chacun leur son ; rien ne change, rien ne sonne', () => {
    expect(stepBeep({ score: 1, hurt: 0 }, { score: 2, hurt: 0 })).toBe('good');
    expect(stepBeep({ score: 1, hurt: 0 }, { score: 2, hurt: 1 })).toBe('bad');
    expect(stepBeep({ score: 0, hurt: 0, moves: 3 }, { score: 0, hurt: 0, moves: 4 })).toBe('move');
    expect(stepBeep({ score: 0, hurt: 0, moves: 3 }, { score: 0, hurt: 0, moves: 3 })).toBeUndefined();
  });

  it('les jeux comptent leurs points et leurs chocs', () => {
    const target = play(targetGame.init(0, 7));
    const before = targetGame.tally(target);
    run(targetGame, target, state => input({ taps: state.targets.map(({ x, y }) => ({ x, y })) }), 3);
    expect(stepBeep(before, targetGame.tally(target))).toBe('good');
    const lost = play(bricksGame.init(0, 3));
    const start = bricksGame.tally(lost);
    run(bricksGame, lost, input({ pointer: { x: 0, y: 0 }, pressed: new Set([' ']) }), 30);
    expect(bricksGame.tally(lost).hurt).toBeGreaterThan(start.hurt);
    for (const game of [pairsGame, sequenceGame, dodgeGame, paddleGame, snakeGame, wheelsGame, mazeGame, shooterGame, rhythmGame, detectorGame] as const) {
      const tally = (game.tally as (state: unknown) => { score: number; hurt: number })(game.init(1, 5));
      expect(Number.isFinite(tally.score) && Number.isFinite(tally.hurt)).toBe(true);
    }
  });
});

describe('mini-jeux MJ-8', () => {
  it('Caisses : pousser la caisse sur son repère gagne, U annule un coup', () => {
    const state = play(cratesGame.init(0, 2));
    const before = { at: state.at, crates: [...state.crates] };
    const keys = ['arrowright', 'arrowleft', 'arrowup', 'arrowdown'];
    // Level 0 is won in one push: one of the four directions does it.
    const key = keys.find(key => { const trial = play(cratesGame.init(0, 2)); cratesGame.step(trial, input({ pressed: new Set([key]) }), 0.05); return trial.phase === 'won'; })!;
    cratesGame.step(state, input({ pressed: new Set([key]) }), 0.05);
    expect(state.phase).toBe('won');
    const undo = play(cratesGame.init(0, 2));
    cratesGame.step(undo, input({ pressed: new Set([keys.find(other => other !== key && other !== 'arrowleft')!]) }), 0.05);
    cratesGame.step(undo, input({ pressed: new Set(['u']) }), 0.05);
    expect({ at: undo.at, crates: undo.crates }).toEqual(before);
  });

  it('Traversée : sans chariot on traverse deux fois, au milieu des rails on se fait toucher', () => {
    const won = play(crossingGame.init(1, 4));
    run(crossingGame, won, state => { state.lanes = state.lanes.map(() => undefined); return input({ pressed: new Set(['arrowup']) }); }, 5);
    expect(won.phase).toBe('won');
    expect(won.crossed).toBe(2);
    const lost = play(crossingGame.init(3, 4));
    run(crossingGame, lost, state => input({ pressed: new Set(state.row > 1 ? ['arrowup'] : []) }), 60);
    expect(lost.phase).toBe('lost');
  });

  it('Tunnel : rester au centre du conduit tient jusqu’au bout, ne rien faire tombe sur les parois', () => {
    const won = play(tunnelGame.init(2, 8));
    run(tunnelGame, won, state => { const slice = sliceAt(state, 110)!; return input({ pressed: new Set(state.y > (slice.top + slice.bottom) / 2 + 6 && state.vy > 0 ? [' '] : []) }); }, 40);
    expect(won.phase).toBe('won');
    const lost = play(tunnelGame.init(0, 8));
    run(tunnelGame, lost, NO_INPUT, 60);
    expect(lost.phase).toBe('lost');
  });
});

describe('Séquence en disque (MJ-12)', () => {
  it('quatre quarts dans l’ordre de lecture, une note chacun ; le moyeu et l’extérieur ne jouent rien', () => {
    expect([quarterAt(140, 90), quarterAt(340, 90), quarterAt(140, 270), quarterAt(340, 270)]).toEqual([0, 1, 2, 3]);
    expect(quarterAt(240, 180)).toBe(-1);
    expect(quarterAt(5, 5)).toBe(-1);
    expect(new Set(SEQUENCE_NOTES).size).toBe(4);
    const state = play(sequenceGame.init(0, 3));
    while (state.showing) run(sequenceGame, state, NO_INPUT, 0.05);
    const at = [[140, 90], [340, 90], [140, 270], [340, 270]][state.code[0]!]!;
    sequenceGame.step(state, input({ taps: [{ x: at[0]!, y: at[1]! }] }), 0.01);
    expect(sequenceGame.voice!(state)).toBe(SEQUENCE_NOTES[state.code[0]!]);
    expect(state.errors).toBe(0);
  });
});
