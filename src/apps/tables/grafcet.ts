/* Lot TABLES-1: the Grafcet table in the common window (rules: content/tables/grafcet.ts). */
import { TRAVEL, grafcet, isAction, run, type GrafcetPuzzle } from '../../content/tables/grafcet';
import { BAD, BOARD, GOOD, INK, LIT, line, pad, plate, text, type Box, type TableView } from './bench-game';

/** The chart on the left: a step every `unit`, its action on its right, its condition under it. */
const unit = (puzzle: GrafcetPuzzle) => Math.min(62, 344 / (puzzle.steps + 1));
const stepY = (puzzle: GrafcetPuzzle, step: number) => BOARD.y + 16 + unit(puzzle) * (step + 0.28);
const STEP_X = BOARD.x + 70;
const ACTION = '#4f9be0', CONDITION = '#e8894f';

/** An action (blue) or a condition (orange): its name on a plate. */
function chip(g: CanvasRenderingContext2D, kind: string, x: number, y: number, w: number, h: number) {
  const action = isAction(kind);
  plate(g, x, y, w, h, action ? ACTION : CONDITION);
  text(g, action ? kind.replace('-', '−') : kind, x, y + 1, '#ffffff', `bold ${Math.round(Math.min(15, h * 0.62))}px sans-serif`);
}

export const view: TableView<GrafcetPuzzle> = {
  kind: 'grafcet', rules: grafcet, ownTiles: true,
  slot(puzzle, slot): Box {
    const u = unit(puzzle), high = Math.min(30, u * 0.46);
    return slot > puzzle.steps ? { x: STEP_X + 78, y: stepY(puzzle, slot - puzzle.steps), w: 64, h: high }
      : { x: STEP_X + 62, y: stepY(puzzle, slot) + u * 0.5, w: 56, h: high };
  },
  board(g, puzzle, bench, _reading, look) {
    const u = unit(puzzle), box = Math.min(28, u * 0.44), cycle = run(puzzle, bench);
    // The chart: steps joined by a line, a bar across for each transition, and the way back to the top.
    const top = stepY(puzzle, 0), last = stepY(puzzle, puzzle.steps) + u * 0.5;
    line(g, [[STEP_X, top], [STEP_X, last + 12], [STEP_X - 44, last + 12], [STEP_X - 44, top - box / 2 - 8], [STEP_X, top - box / 2 - 8], [STEP_X, top]], '#b9c8d8', 2);
    for (let step = 0; step <= puzzle.steps; step++) {
      const y = stepY(puzzle, step), stuck = cycle.stuck === step;
      g.fillStyle = stuck ? '#5a2f2a' : '#1a2636'; g.fillRect(STEP_X - box / 2, y - box / 2, box, box);
      g.strokeStyle = stuck ? BAD : '#b9c8d8'; g.lineWidth = 2; g.strokeRect(STEP_X - box / 2, y - box / 2, box, box);
      // The waiting step has a double frame, as on a real chart.
      if (!step) g.strokeRect(STEP_X - box / 2 + 4, y - box / 2 + 4, box - 8, box - 8);
      text(g, String(step), STEP_X, y + 1, INK, `bold ${Math.round(box * 0.5)}px sans-serif`);
      line(g, [[STEP_X - 12, y + u * 0.5], [STEP_X + 12, y + u * 0.5]], '#b9c8d8', 4);
      if (step) line(g, [[STEP_X + box / 2, y], [STEP_X + 46, y]], '#b9c8d8', 2);
      else { g.textAlign = 'left'; text(g, 'attente', STEP_X + box / 2 + 8, y, '#9fb2c6', '11px sans-serif'); g.textAlign = 'center'; }
    }
    for (let slot = 0; slot < 2 * puzzle.steps + 1; slot++) {
      const place = this.slot(puzzle, slot), tile = bench.at.indexOf(slot);
      if (tile < 0) pad(g, place, look.held >= 0, slot > puzzle.steps ? ACTION : CONDITION);
      else chip(g, puzzle.tiles[tile]!, place.x, place.y, place.w, place.h);
    }
    // The machine: one diagram a cylinder, the travel asked (line) and the travel obtained (filled).
    const x0 = BOARD.x + 300, wide = 320, instants = Math.max(puzzle.want.length, Math.min(cycle.line.length, puzzle.want.length + 8)), step = wide / instants;
    const high = Math.min(84, 300 / puzzle.cylinders), first = BOARD.y + BOARD.h / 2 - puzzle.cylinders * high / 2;
    text(g, `${puzzle.machine ? `Cycle ${puzzle.machine.of}` : 'Diagramme des vérins'} : voulu (trait) et obtenu (plein)`, x0 + wide / 2, first - (puzzle.machine ? 16 : 6), INK, 'bold 12px sans-serif', wide);
    for (let cylinder = 0; cylinder < puzzle.cylinders; cylinder++) {
      const base = first + (cylinder + 1) * high - 12, up = high - 34;
      g.fillStyle = '#1a2636'; g.fillRect(x0, base - up - 6, wide, up + 12);
      g.textAlign = 'right';
      text(g, 'ABC'[cylinder]!, x0 - 22, base - up / 2, INK, 'bold 16px sans-serif');
      text(g, 'sorti', x0 - 4, base - up, '#9fb2c6', '10px sans-serif');
      text(g, 'rentré', x0 - 4, base, '#9fb2c6', '10px sans-serif');
      const name = puzzle.machine?.names[cylinder];
      if (name) { g.textAlign = 'left'; text(g, name, x0, base - up - 14, '#9fb2c6', '11px sans-serif'); }
      g.textAlign = 'center';
      const y = (out: number) => base - up * out / TRAVEL;
      cycle.line.slice(0, instants).forEach((out, instant) => {
        const wrong = out[cylinder] !== puzzle.want[instant]?.[cylinder];
        g.fillStyle = wrong ? BAD : GOOD;
        g.globalAlpha = 0.75;
        g.fillRect(x0 + instant * step, y(out[cylinder]!), step - 1, base - y(out[cylinder]!) + 3);
        g.globalAlpha = 1;
      });
      line(g, puzzle.want.flatMap((out, instant) => [[x0 + instant * step, y(out[cylinder]!)], [x0 + (instant + 1) * step, y(out[cylinder]!)]] as const), LIT, 2.5);
    }
  },
  tile: (g, puzzle, tile, x, y, size) => chip(g, puzzle.tiles[tile]!, x, y, size * 0.98, Math.min(size * 0.62, 30)),
  words(puzzle, tile) {
    const kind = puzzle.tiles[tile]!, name = puzzle.machine?.names['ABC'.indexOf(kind[0]!.toUpperCase())];
    // A machine names what each cylinder moves.
    const who = `le vérin ${kind[0]!.toUpperCase()}${name ? ` (${name})` : ''}`;
    if (isAction(kind)) return `Action ${kind.replace('-', '−')} : ${who} ${kind[1] === '+' ? 'sort' : 'rentre'} tant que l’étape est active.`;
    return kind === 'dcy' ? 'Condition dcy : le bouton de départ du cycle.' : kind === 't' ? 'Condition t : vraie après trois instants dans l’étape.'
      : `Condition ${kind} : ${who} est ${kind[1] === '1' ? 'sorti' : 'rentré'}.`;
  },
  color: (puzzle, tile) => isAction(puzzle.tiles[tile]!) ? ACTION : CONDITION,
};
