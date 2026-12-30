import { expect, it } from 'vitest';
import { classifierGame } from '../src/apps/mini-games/classifier';
import { NO_INPUT } from '../src/apps/mini-games/arcade';
import { accepts, classifierRound, hypotheses } from '../src/content/classifier';
import { createClosedRoom } from '../src/content/room-builder';
import { insertPrefab } from '../src/content/prefabs';
import { roomSchema } from '../src/content/room-migrations';
import { gameLevel } from '../src/content/game-export';
import { ALL_MINI_GAME_IDS, catalogue, MINI_GAMES, MINI_GAME_IDS } from '../src/content/mini-games';
import { GENERATIONS } from '../src/content/mini-game-generations';
import { miniGameIcon } from '../src/content/mini-game-icons';
import { MINI_GAME_RULES } from '../src/content/mini-game-rules';

it('ARC-01 · catalogue publié et partition historique', () => {
  expect(new Set(MINI_GAME_IDS).size).toBe(18);
  expect(new Set(ALL_MINI_GAME_IDS).size).toBe(28);
  expect(GENERATIONS.map(g => MINI_GAME_IDS.filter(id => MINI_GAMES[id].generation === g).length)).toEqual([4, 8, 6, 0]);
  expect(GENERATIONS.map(catalogue)).toEqual([['lights', 'wheels', 'sliding', 'maze', 'sequence', 'black-box', 'beams'], ['target', 'pairs', 'sequence', 'shooter', 'dodge', 'paddle', 'snake', 'bricks'], ['pipes', 'crates', 'crossing', 'rhythm', 'detector', 'tunnel', 'fault-finder', 'synchronizer', 'factory-flow', 'inspection-cms', 'relay-bench', 'interlock'], ['classifier', 'microcode']]);
  for (const id of ALL_MINI_GAME_IDS) {
    expect(miniGameIcon(id)).toContain('<svg');
    expect(MINI_GAME_RULES[id].rule).toBeTruthy();
  }
});

it('ARC-01 · export, relecture et rejet des combinaisons incompatibles', () => {
  const room = insertPrefab(createClosedRoom('arcade', 'Arcade', { width: 8, depth: 8, height: 3 }), 'arcade-cabinet', [1, 0, 1]);
  const withGrid = (grid: object) => ({ ...room, entities: room.entities.map(e => e.mechanism?.type === 'terminal'
    ? { ...e, mechanism: { ...e.mechanism, grid: { size: 4, seed: 32, ...grid } } } : e) });
  for (const grid of [{ generation: 'g0', game: 'maze', choice: ['maze', 'sliding', 'wheels'], reset: true },
    { game: 'sliding', choice: ['maze', 'wheels', 'pipes', 'sliding'] }, { generation: 'g0', game: 'lights', window: { size: 'large', accent: '#ffb000' } }, { game: 'paddle', choice: ['pipes', 'snake'] }, ...GENERATIONS.flatMap(generation => catalogue(generation).map(game => ({ generation, game }))),
    { generation: 'g0', game: 'black-box', choice: ['lights', 'black-box'] }, { generation: 'g2', game: 'pipes', choice: ['pipes', 'fault-finder'] }]) {
    const level = gameLevel(roomSchema.parse(withGrid(grid)));
    const read = roomSchema.parse(JSON.parse(JSON.stringify(level.room)));
    expect(read.entities.find(e => e.mechanism?.type === 'terminal')?.mechanism).toMatchObject({ grid });
  }
  for (const grid of [{ game: 'relay-bench' }, { game: 'relay-bench', generation: 'g1' }, { game: 'beams' }, { game: 'inspection-cms' }, { game: 'beams', generation: 'g2' }, { game: 'inspection-cms', generation: 'g0' }, { game: 'factory-flow' }, { game: 'factory-flow', generation: 'g1' }, { game: 'synchronizer' }, { game: 'synchronizer', generation: 'g3' }, { game: 'microcode' }, { game: 'microcode', generation: 'g1' }, { game: 'black-box' }, { generation: 'g0', game: 'fault-finder' }, { generation: 'g2', game: 'pipes', window: { frame: 'arcade' } }, { game: 'classifier' }, { generation: 'g0', game: 'pipes' }, { generation: 'g2', game: 'snake' }, { generation: 'g1', game: 'crates' },
    { generation: 'g1', game: 'paddle', choice: ['paddle', 'lights'] }, { generation: 'g3', game: 'classifier', choice: ['classifier', 'classifier'] }]) {
    expect(() => roomSchema.parse(withGrid(grid))).toThrow();
  }
});

for (const level of [-1, 0, 1, 2, 3, 4]) {
  it('Classifier · règle unique et six inédits au niveau ' + level, () => {
    const rules = hypotheses(level);
    expect(new Set(rules.map(r => r.mask)).size).toBe(rules.length);
    for (const rule of rules) for (let seed = 1; seed <= 32; seed++) {
      const { yes, no, trials } = classifierRound(level, seed, rule);
      const matches = rules.filter(r => yes.every(i => accepts(r, i)) && no.every(i => !accepts(r, i)));
      const all = [...yes, ...no, ...trials];
      if (matches.length !== 1 || matches[0] !== rule || new Set(all).size !== all.length ||
          trials.length !== 6 || trials.filter(i => accepts(rule, i)).length !== 3) throw new Error(rule.label + ' / ' + seed);
    }
    for (const win of [true, false]) {
      const s = classifierGame.init(level, 19);
      expect(s.round).toEqual(classifierRound(level, 19));
      s.phase = 'play';
      for (const i of s.round.trials) {
        const key = accepts(s.round.rule, i) === win ? 'a' : 'r';
        for (const k of [key, 'enter']) classifierGame.step(s, { ...NO_INPUT, pressed: new Set([k]) }, 0.04);
      }
      expect(s.phase).toBe(win ? 'won' : 'lost');
    }
  });
}
