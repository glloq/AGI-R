import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { NO_INPUT } from '../src/apps/mini-games/arcade';
import {
  angleOf, canSolveAboveCoverage, cellOf, INTERLOCK_AXES, INTERLOCK_HEIGHT, INTERLOCK_LEVELS,
  INTERLOCK_SPECS, INTERLOCK_WIDTH, interlockBoard, interlockStart, solveInterlock,
} from '../src/apps/mini-games/interlock-core';
import { interlockGame, turnInterlock, undoInterlock } from '../src/apps/mini-games/interlock';

describe('INTERLOCK – exact coverage and complete legal component', () => {
  for (const [index, spec] of INTERLOCK_SPECS.entries()) {
    it(spec.name + ': every reachable orientation is safe, reversible and leads to a unique solution', () => {
      const board = interlockBoard(index), proof = solveInterlock(board);
      expect(proof.distances.size).toBe(spec.states);
      expect(proof.goals).toEqual([spec.target]);
      expect(proof.distances.get(spec.start)).toBe(spec.optimum);
      const total = board.pieces.reduce((sum, p) => sum + p.shape.length, 0);
      expect(board.target.size).toBe(total);
      for (const [state, distance] of proof.distances) {
        if (!board.validState(state) || board.covered(state) > total || board.occupancy(state).filter(i => i >= 0).length !== total) throw Error('Invalid state ' + state);
        if (board.won(state) !== (distance === 0)) throw Error('Incorrect win ' + state);
        if (distance > 0) {
          const hint = proof.hint(state);
          if (!hint || proof.distances.get(board.move(state, ...hint)) !== distance - 1) throw Error('Hint does not decrease distance ' + state);
        }
        // Independent occupancy oracle, not the precomputed compatibility masks.
        const occupied = board.occupancy(state);
        for (let axis = 0; axis < INTERLOCK_AXES; axis++) for (const dir of [-1, 1] as const) {
          const r = (angleOf(state, axis) + dir + 4) & 3;
          const destination = board.cells[axis]![r]!;
          const legal = destination.every(([x, y]) => x >= 0 && x < INTERLOCK_WIDTH && y >= 0 && y < INTERLOCK_HEIGHT &&
            (occupied[cellOf(x, y)] === -1 || occupied[cellOf(x, y)] === axis));
          const next = board.move(state, axis, dir);
          if ((next >= 0) !== legal) throw Error('Compatibility mismatch ' + state + ' / ' + axis);
          if (next >= 0) {
            if (!proof.distances.has(next) || !board.validState(next) || board.move(next, axis, dir === 1 ? -1 : 1) !== state) throw Error('Dead end / irreversible move ' + state);
          } else {
            const obstruction = board.obstruction(state, axis, dir);
            if (!obstruction.edge && obstruction.blockers.length === 0) throw Error('Unexplained obstruction ' + state);
          }
        }
      }
    });
  }

  it('Maître: two missing cells, 44 moves, at least seven more cells have to be exposed', () => {
    const board = interlockBoard(2), start = board.spec.start;
    const covered = board.covered(start);
    expect(board.target.size - covered).toBe(2);
    expect(canSolveAboveCoverage(board, start, covered - 6)).toBe(false);
    expect(canSolveAboveCoverage(board, start, covered - 7)).toBe(true);
  });

  it('All six difficulty levels and every selectable start are certified at the advertised distance', () => {
    INTERLOCK_LEVELS.forEach((preset, i) => {
      const board = interlockBoard(preset.board), proof = solveInterlock(board);
      const chosen = new Set<number>();
      for (let seed = 0; seed < preset.starts.length; seed++) {
        const start = interlockStart(i - 1, seed);
        chosen.add(start.state);
        expect(start.board).toBe(board);
        expect(start.optimum).toBe(preset.optimum);
        expect(proof.distances.get(start.state)).toBe(preset.optimum);
        expect(interlockStart(i - 1, seed).state).toBe(start.state);
      }
      expect(chosen).toEqual(new Set(preset.starts));
    });
  });

  it('All selectable starts are won through actual board taps, without bypassing game.step', () => {
    INTERLOCK_LEVELS.forEach((preset, level) => {
      for (let seed = 0; seed < preset.starts.length; seed++) {
        const state = interlockGame.init(level - 1, seed);
        state.phase = 'play';
        const solution = solveInterlock(state.board);
        for (let step = 0; step < preset.optimum; step++) {
          const [axis, direction] = solution.hint(state.at)!;
          const p = state.board.pieces[axis]!;
          // Board cell size 42; board origin x=51, y=6 in the shared 480×360 canvas.
          interlockGame.step(state, { ...NO_INPUT, taps: [{ x: 51 + (p.x + .5) * 42, y: 6 + (p.y + .5) * 42, alt: direction === -1 }] }, 0);
        }
        expect(state.phase).toBe('won');
        expect(state.history.length).toBe(preset.optimum);
      }
    });
  });

  it('Blocked rotations do not count; undo returns to the exact previous legal state', () => {
    const state = interlockGame.init(4, 0);
    state.phase = 'play';
    const initial = state.at;
    let attempted = false;
    for (let axis = 0; axis < INTERLOCK_AXES; axis++) {
      if (state.board.move(initial, axis, 1) < 0) {
        turnInterlock(state, axis, 1);
        expect(state.at).toBe(initial);
        expect(state.history).toHaveLength(0);
        expect(state.blocked).toBeDefined();
        attempted = true;
        break;
      }
    }
    expect(attempted).toBe(true);
    const [axis, dir] = solveInterlock(state.board).hint(initial)!;
    turnInterlock(state, axis, dir);
    expect(state.at).not.toBe(initial);
    expect(undoInterlock(state)).toBe(true);
    expect(state.at).toBe(initial);
    expect(state.history).toHaveLength(0);
    expect(state.blocked).toBeUndefined();
  });

  it('The approved standalone V3 and runtime agree on every reachable move', () => {
    const source = readFileSync('prototypes/mosaique-mecanique/AGI-R-INTERLOCK-V3.html', 'utf8');
    const script = /<script id="interlock-core">([\s\S]*?)<\/script>/.exec(source)?.[1];
    if (!script) throw Error('Standalone core missing');
    // Execute only this checked-in, original pure prototype code in an isolated test context.
    const prototype = runInNewContext(script + ';interlockCore', {}) as {
      build(index: number): {
        solver: { dist: ReadonlyMap<number, number> };
        covered(state: number): number;
        move(state: number, axis: number, direction: -1 | 1): number;
      };
    };
    for (let index = 0; index < INTERLOCK_SPECS.length; index++) {
      const current = interlockBoard(index), old = prototype.build(index);
      const proof = solveInterlock(current);
      expect(old.solver.dist.size).toBe(proof.distances.size);
      for (const [state, distance] of proof.distances) {
        if (old.solver.dist.get(state) !== distance || old.covered(state) !== current.covered(state)) throw Error('Coverage mismatch ' + state);
        for (let i = 0; i < INTERLOCK_AXES; i++) for (const d of [-1, 1] as const) {
          if (current.move(state, i, d) !== old.move(state, i, d)) throw Error('Transition mismatch ' + state);
        }
      }
    }
  });
});
