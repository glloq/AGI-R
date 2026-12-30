// JEUX-3 (docs/115) : six niveaux par mini-jeu, de « Découverte » à « Maître » ; les écrans
// enregistrés avant (tailles 3 à 6) gardent le même jeu, et chaque niveau se joue.
import { describe, expect, it } from 'vitest';
import { NO_INPUT, run, type ArcadeGame, type ArcadeState } from '../src/apps/mini-games/arcade';
import { targetGame } from '../src/apps/mini-games/target';
import { pairsGame } from '../src/apps/mini-games/pairs';
import { sequenceGame } from '../src/apps/mini-games/sequence';
import { dodgeGame } from '../src/apps/mini-games/dodge';
import { paddleGame } from '../src/apps/mini-games/paddle';
import { snakeGame } from '../src/apps/mini-games/snake';
import { bricksGame } from '../src/apps/mini-games/bricks';
import { wheelsGame } from '../src/apps/mini-games/wheels';
import { mazeGame } from '../src/apps/mini-games/maze';
import { shooterGame } from '../src/apps/mini-games/shooter';
import { rhythmGame } from '../src/apps/mini-games/rhythm';
import { detectorGame } from '../src/apps/mini-games/detector';
import { interlockGame } from '../src/apps/mini-games/interlock';
import { cratesGame } from '../src/apps/mini-games/crates';
import { crossingGame } from '../src/apps/mini-games/crossing';
import { tunnelGame, sliceAt } from '../src/apps/mini-games/tunnel';
import { LEVEL_WORDS, MINI_GAME_SIZES, levelOf, sizeWords } from '../src/content/mini-games';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';

const GAMES: Record<string, ArcadeGame<ArcadeState>> = {
  target: targetGame, pairs: pairsGame, sequence: sequenceGame, dodge: dodgeGame, paddle: paddleGame, snake: snakeGame,
  bricks: bricksGame, wheels: wheelsGame, maze: mazeGame, shooter: shooterGame, rhythm: rhythmGame, detector: detectorGame,
  interlock: interlockGame, crates: cratesGame, crossing: crossingGame, tunnel: tunnelGame,
} as unknown as Record<string, ArcadeGame<ArcadeState>>;

describe('JEUX-3 : niveaux des mini-jeux', () => {
  it('six tailles, les anciennes gardent leur niveau', () => {
    expect(MINI_GAME_SIZES).toEqual([2, 3, 4, 5, 6, 7]);
    expect(LEVEL_WORDS).toHaveLength(MINI_GAME_SIZES.length);
    expect([3, 4, 5, 6].map(levelOf)).toEqual([0, 1, 2, 3]);
    expect(levelOf(2)).toBe(-1);
    expect(levelOf(7)).toBe(4);
    expect(MINI_GAME_SIZES.map(size => sizeWords('paddle', size))).toEqual(['Découverte', 'Facile', 'Moyen', 'Difficile', 'Expert', 'Maître']);
    expect(sizeWords('pipes', 7)).toBe('7 × 7');
  });

  it('le schéma accepte 2 à 7 et refuse au-delà', () => {
    const room = insertPrefab(roomSchema.parse(createClosedRoom('t', 'T', { width: 6, depth: 6, height: 3 })), 'puzzle-pipes', [0, 0, 0]);
    const screen = (size: number) => ({ ...room, entities: room.entities.map(entity => entity.mechanism?.type === 'terminal' && entity.mechanism.grid ? { ...entity, mechanism: { ...entity.mechanism, grid: { ...entity.mechanism.grid, game: 'paddle', size } } } : entity) });
    for (const size of MINI_GAME_SIZES) expect(roomSchema.safeParse(screen(size)).success, String(size)).toBe(true);
    expect(roomSchema.safeParse(screen(1)).success).toBe(false);
    expect(roomSchema.safeParse(screen(8)).success).toBe(false);
  });

  it('chaque jeu se lance à chaque niveau, ligne d’état lisible, du plus simple au plus dur', () => {
    for (const [id, game] of Object.entries(GAMES)) for (const size of MINI_GAME_SIZES) {
      const state = game.init(levelOf(size), 5);
      const status = game.status(state);
      expect(status, `${id} ${size}`).not.toMatch(/NaN|undefined|Infinity/);
      state.phase = 'play';
      run(game, state, NO_INPUT, 2);
      expect(game.status(state), `${id} ${size}`).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('Maître est plus dur qu’Expert, Découverte plus simple que Facile', () => {
    const at = (game: ArcadeGame<ArcadeState>, size: number) => game.init(levelOf(size), 3) as unknown as Record<string, unknown>;
    expect((at(pairsGame, 7).kinds as number[]).length).toBeGreaterThan((at(pairsGame, 6).kinds as number[]).length);
    expect((at(pairsGame, 2).kinds as number[]).length).toBeLessThan((at(pairsGame, 3).kinds as number[]).length);
    expect((at(wheelsGame, 7).secret as number[]).length).toBe(7);
    expect((at(wheelsGame, 2).secret as number[]).length).toBe(2);
    expect(at(mazeGame, 7).cols).toBeGreaterThan(at(mazeGame, 6).cols as number);
    expect(at(detectorGame, 2).count).toBeLessThan(at(detectorGame, 3).count as number);
    expect((at(cratesGame, 2).crates as number[]).length).toBe(1);
    expect((at(cratesGame, 7).crates as number[]).length).toBe(4);
    expect(at(targetGame, 7).need).toBeGreaterThan(at(targetGame, 6).need as number);
    expect((at(sequenceGame, 2).code as number[]).length).toBeLessThan((at(sequenceGame, 3).code as number[]).length);
  });

  it('Tunnel en Maître : conduit d’Expert plus long avec 2 chocs, gagnable par un pilote qui vise le centre', () => {
    for (const seed of [0, 1, 2]) {
      const state = tunnelGame.init(4, seed);
      state.phase = 'play';
      run(tunnelGame, state, current => { const slice = sliceAt(current, 110)!; return { ...NO_INPUT, pressed: new Set(current.y > (slice.top + slice.bottom) / 2 + 6 && current.vy > 0 ? [' '] : []) }; }, 60);
      expect(state.phase, String(seed)).toBe('won');
    }
  });
});
