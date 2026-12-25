import { beforeAll, describe, expect, it } from 'vitest';
import { loadStudioDecor } from '../src/apps/studio-decor';
import { withRobotStart } from '../src/apps/robot-settings';
import { complexeRoom } from '../src/content/maps/complexe';
import { COMPLEXE_CODE, UP } from '../src/content/maps/complexe/commun';
import { SCORES } from '../src/content/maps/complexe/parties/45-scores-projetes';
import { at, settle } from './complexe-kit';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { statIds } from '../src/content/play-stats';
import { stepText } from '../src/content/reaction-words';
import { roomDocumentSchema } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { DEFAULT_SCORE_LINES, SCORE_ROWS, scoreRows } from '../src/content/score-board';
import { screenKey } from '../src/runtime/console-screen';
import { PlayStats, type StatsSource } from '../src/runtime/play-stats';
import { World } from '../src/runtime/world';
import { worldSnapshotSchema } from '../src/runtime/world-snapshot';
import { flatScreenView } from '../src/runtime/zia-screen';
import { createPiece } from '../src/content/pieces';

beforeAll(loadStudioDecor);

const source = (patch: Partial<StatsSource>): StatsSource => ({
  player: [0, 0, 0], time: 0, fall: 0, battery: 1, boosting: false, holding: false, objectives: 0, room: undefined, ziaMessages: 0, ...patch,
});
const all = new Set(statIds);

describe('tableau des scores (lot Z-13)', () => {
  it('compte le temps de chaque pièce et la batterie restante', () => {
    const stats = new PlayStats(all);
    stats.observe(source({ time: 0, room: 'a' }));
    stats.observe(source({ time: 10, room: 'a', battery: 0.9 }));
    stats.observe(source({ time: 25, room: 'b', battery: 0.42 }));
    expect(stats.state.roomTimes).toEqual({ a: 10, b: 15 });
    expect(stats.value('battery-left')).toBeCloseTo(42);
    const copy = new PlayStats(all);
    copy.restore(stats.snapshot());
    expect(copy.state).toEqual(stats.state);
  });

  it('lignes de greg d’abord (temps par pièce, la plus longue en tête), puis des compteurs au hasard, toujours les mêmes pour une graine', () => {
    const input = { values: { time: 95, 'zia-babble': 3, bumps: 7, 'battery-left': 64, jumps: 2 }, roomTimes: { a: 20, b: 75 }, roomNames: { a: 'Accueil', b: 'Étage' }, recorded: all, seed: 12 };
    const rows = scoreRows(undefined, input);
    expect(rows.slice(0, 6)).toEqual([
      ['Temps total', '1 min 35 s'], ['· Étage', '1 min 15 s'], ['· Accueil', '20 s'], ['Messages pour rien', '3'], ['Chocs', '7'], ['Batterie restante', '64 %'],
    ]);
    expect(rows).toHaveLength(SCORE_ROWS);
    expect(scoreRows(undefined, input)).toEqual(rows);
    expect(scoreRows({ random: false }, input)).toHaveLength(6);
    // The author's lines, in their order; a counter the level does not record is never shown.
    expect(scoreRows({ lines: ['jumps', 'bumps'], random: false }, { ...input, recorded: new Set(['jumps'] as const) })).toEqual([['Sauts', '2']]);
    expect(DEFAULT_SCORE_LINES).toContain('zia-babble');
  });

  it('schéma : un écran plat montre le tableau sans image ; l’action vise un tableau posé', () => {
    const room = complexeValidesRoom();
    expect(roomDocumentSchema.safeParse(room).success).toBe(true);
    const board = room.entities.find(entity => entity.id === 'tableau-scores')!;
    expect(board.screen?.show).toBe('scores');
    const wrong = { ...room, reactions: [...(room.reactions ?? []), { id: 'faux', label: 'Faux', when: [{ on: 'level-starts' }], do: [{ do: 'scores', board: 'absent' }] }] };
    expect(roomDocumentSchema.safeParse(wrong).success).toBe(false);
    expect(stepText(room, { do: 'scores', board: 'tableau-scores' })).toContain('Tableau des scores');
    // The Catalogue's « Tableau des scores »: a large flat screen set to the board.
    const made = createPiece(room, 'scores:video-conference-screen', 2, 2);
    expect(made.screen).toEqual({ show: 'scores' });
    expect(made.model).toBe('video-conference-screen');
  });

  it('dans Complexe : noir loin, allumé à l’approche, suit la partie ; le code le rallume ; sauvegardé', () => {
    const world = new World(roomSchema.parse(withRobotStart(complexeValidesRoom(), 'direct')));
    const board = world.room.entities.find(entity => entity.id === 'tableau-scores')!;
    for (let t = 0; t < 30; t++) world.step(0, 0, 1 / 30);
    expect(world.scoreBoardRows(board)).toBeUndefined();
    expect(flatScreenView(board, world.player, world.seconds).mode).toBe('off');
    // R-01 upstairs by the hatch.
    world.player[0] = 7.4;
    world.player[1] = board.position[1] - 1.6;
    world.player[2] = 3;
    world.step(0, 0, 1 / 30);
    const lit = world.stats.board('tableau-scores');
    expect(lit).toBeDefined();
    const rows = world.scoreBoardRows(board)!;
    expect(rows[0]![0]).toBe('Temps total');
    const view = flatScreenView(board, world.player, world.seconds, 'neutral', rows);
    expect(view.mode).toBe('scores');
    expect(view.title).toBe('Résultats de R-01');
    expect(screenKey(view)).toContain('Temps total');
    // Réponse 660 : allumé, E le lit en grand (dark, it is not a target).
    world.player[2] = 5.6;
    world.heading = 0;
    expect(world.interactables().some(entity => entity.id === 'tableau-scores')).toBe(true);
    world.player[2] = 3;
    // The code at the terminal: the board comes on again.
    for (let t = 0; t < 45; t++) world.step(0, 0, 1 / 30);
    world.showScores('tableau-scores');
    expect(world.stats.board('tableau-scores')).toBeGreaterThan(lit!);
    expect(worldSnapshotSchema.safeParse(world.snapshot()).success).toBe(true);
    expect(world.snapshot().stats?.boards?.['tableau-scores']).toBe(world.stats.board('tableau-scores'));
  });

  it('dans Complexe : projeté en grand sur le mur sud de l’étage, noir loin, allumé près du terminal, rallumé par le code (docs/178)', () => {
    const world = new World(roomSchema.parse(withRobotStart(complexeRoom(), 'direct')));
    const projector = world.room.entities.find(entity => entity.id === SCORES)!;
    settle(world, 1);
    expect(world.scoreBoardRows(projector)).toBeUndefined();
    at(world, 7.9, 3.4);
    world.player[1] = UP;
    settle(world, 1);
    expect(world.scoreBoardRows(projector)![0]![0]).toBe('Temps total');
    const lit = world.stats.board(SCORES)!;
    expect(world.submitAnswer('terminal', COMPLEXE_CODE)).toBe('accepted');
    settle(world, 1);
    expect(world.stats.board(SCORES)).toBeGreaterThan(lit);
  });

  it('écrire à ZIA pour rien : compté quand aucun mot-clé ne répond', () => {
    const world = new World(complexeValidesRoom());
    world.zia.setNetwork(3);
    world.apply({ type: 'zia-type', text: 'Quel est le code ?' });
    expect(world.stats.value('zia-babble')).toBe(0);
    world.apply({ type: 'zia-type', text: 'blablabla' });
    expect(world.stats.value('zia-babble')).toBe(1);
    expect(world.stats.value('zia-answers')).toBe(2);
  });
});
