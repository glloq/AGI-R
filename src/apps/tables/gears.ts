/* Lot TABLES-1: the gear table in the common window (rules: content/tables/gears.ts). */
import { gearSlot, gears, speedWords, speeds, teethAt, type GearsPuzzle } from '../../content/tables/gears';
import { gearOutline } from '../../geometry/primitives';
import { hollow, shade } from './art';
import { mix } from '../mini-games/stage';
import { BOARD, INK, LIT, disc, line, pad, plate, text, type Box, type TableView } from './bench-game';

/** Pixels a tooth: the radius of a gear is its teeth times this, the gap between two shafts their teeth together. */
const scale = (puzzle: GearsPuzzle) => Math.min(4.5, 430 / puzzle.gaps.reduce((sum, gap) => sum + gap, 0), 104 / Math.max(...puzzle.tiles.map(kind => Number(kind.slice(5)))));
const shaftX = (puzzle: GearsPuzzle, shaft: number) => {
  const k = scale(puzzle), total = puzzle.gaps.reduce((sum, gap) => sum + gap, 0);
  return BOARD.x + BOARD.w / 2 - total * k / 2 + puzzle.gaps.slice(0, shaft).reduce((sum, gap) => sum + gap, 0) * k;
};
/** The train as it is built, and under it the places of each shaft: in front, behind. */
const TRAIN = BOARD.y + 150;
const placeY = (puzzle: GearsPuzzle, layer: number) => BOARD.y + (puzzle.layers > 1 ? 307 + layer * 42 : 322);
const BRASS = ['#d9a441', '#93a4b0'];

/** A gear of the kit's generator, turned by `phase`. */
function gear(g: CanvasRenderingContext2D, teeth: number, x: number, y: number, radius: number, phase: number, color: string) {
  g.beginPath();
  gearOutline(teeth, radius, radius * 0.82).forEach(([px, py], at) => {
    const c = Math.cos(phase), s = Math.sin(phase);
    g[at ? 'lineTo' : 'moveTo'](x + px * c - py * s, y + px * s + py * c);
  });
  g.closePath();
  g.fillStyle = shade(g, y - radius, 2 * radius, mix(color, '#ffffff', 0.28), mix(color, '#000000', 0.3)); g.fill();
  g.strokeStyle = '#2a2118'; g.lineWidth = 1.5; g.stroke();
  // The turned web of a big gear: a groove, and the holes that lighten it.
  if (radius > 34) {
    disc(g, x, y, radius * 0.64, mix(color, '#000000', 0.22), mix(color, '#000000', 0.5), 1.5);
    for (let hole = 0; hole < 5; hole++) disc(g, x + Math.cos(phase + hole * Math.PI * 0.4) * radius * 0.42, y + Math.sin(phase + hole * Math.PI * 0.4) * radius * 0.42, radius * 0.13, '#2a2118');
  }
  disc(g, x, y, Math.max(4, radius * 0.2), '#2a2118', mix(color, '#ffffff', 0.3), radius > 34 ? 3 : 1);
}

export const view: TableView<GearsPuzzle> = {
  kind: 'gears', rules: gears, ownTiles: true,
  slot(puzzle, slot): Box {
    const shaft = Math.floor(slot / puzzle.layers), reach = Math.min(...[puzzle.gaps[shaft - 1], puzzle.gaps[shaft]].filter(gap => gap !== undefined)) * scale(puzzle);
    return { x: shaftX(puzzle, shaft), y: placeY(puzzle, slot % puzzle.layers), w: Math.max(38, Math.min(66, reach - 6)), h: 38 };
  },
  board(g, puzzle, bench, _reading, look) {
    const k = scale(puzzle), { speed, jam } = speeds(puzzle, bench), last = puzzle.shafts - 1;
    // The gears behind first, those in front over them. Each meshes with the one on its left: a tooth of one in a gap of the other.
    for (let layer = puzzle.layers - 1; layer >= 0; layer--) {
      let phase = 0, before = 0;
      for (let shaft = 0; shaft < puzzle.shafts; shaft++) {
        const teeth = teethAt(puzzle, bench, gearSlot(puzzle, shaft, layer));
        if (teeth) {
          const step = 2 * Math.PI / teeth;
          if (before && before + teeth === puzzle.gaps[shaft - 1]) {
            const stepBefore = 2 * Math.PI / before;
            // The tooth of the left gear nearest the contact, and the gap of this one facing it.
            const lead = ((phase + 0.35 * stepBefore) % stepBefore + stepBefore + stepBefore / 2) % stepBefore - stepBefore / 2;
            phase = Math.PI - lead * before / teeth - 0.85 * step;
          } else phase = -0.35 * step;
          gear(g, teeth, shaftX(puzzle, shaft), TRAIN, teeth * k, phase, BRASS[layer]!);
        }
        before = teeth;
      }
    }
    for (let shaft = 0; shaft < puzzle.shafts; shaft++) {
      const x = shaftX(puzzle, shaft), [n] = speed[shaft]!;
      disc(g, x, TRAIN, 5, '#f1e4cf', '#2a2118', 2);
      text(g, shaft === 0 ? 'Moteur ↻' : shaft === last ? 'Sortie' : `Axe ${shaft + 1}`, x, BOARD.y + 262, shaft === last ? LIT : INK, 'bold 12px sans-serif', 84);
      text(g, jam ? 'bloqué' : n ? `${speedWords(speed[shaft]!)} ${n > 0 ? '↻' : '↺'}` : shaft ? 'à l’arrêt' : '', x, BOARD.y + 278, jam ? '#ff7a6b' : '#e6d2b8', '11px sans-serif', 84);
      if (shaft < last) {
        const next = shaftX(puzzle, shaft + 1), y = BOARD.y + 24;
        line(g, [[x, y], [next, y]], '#8a7a66', 1.5);
        line(g, [[x, y - 5], [x, y + 5]], '#8a7a66', 1.5);
        line(g, [[next, y - 5], [next, y + 5]], '#8a7a66', 1.5);
        plate(g, (x + next) / 2, y, 58, 18, '#5a4a3a');
        text(g, `${puzzle.gaps[shaft]} dents`, (x + next) / 2, y + 1, INK, '11px sans-serif', 54);
      }
    }
    // The places: one a shaft in front, one behind; a gear laid there shows in the train above.
    for (let layer = 0; layer < puzzle.layers; layer++) {
      if (puzzle.layers > 1) { g.textAlign = 'right'; text(g, layer ? 'Derrière' : 'Devant', shaftX(puzzle, 0) - 44, placeY(puzzle, layer), BRASS[layer]!, 'bold 12px sans-serif'); g.textAlign = 'center'; }
      for (let shaft = 0; shaft < puzzle.shafts; shaft++) {
        const place = this.slot(puzzle, gearSlot(puzzle, shaft, layer)), teeth = teethAt(puzzle, bench, gearSlot(puzzle, shaft, layer));
        hollow(g, place.x, place.y, place.w, place.h, '#9a846855');
        if (!teeth) { pad(g, place, look.held >= 0, '#9a8468'); continue; }
        gear(g, teeth, place.x - 9, place.y, 9 + teeth / 32 * 7, 0, BRASS[layer]!);
        text(g, String(teeth), place.x + 14, place.y + 1, INK, 'bold 12px sans-serif');
      }
    }
  },
  tile(g, puzzle, tile, x, y, size) {
    const teeth = Number(puzzle.tiles[tile]!.slice(5));
    gear(g, teeth, x, y - size * 0.03, size * (0.2 + teeth / 32 * 0.14), 0, BRASS[0]!);
    text(g, String(teeth), x + size * 0.36, y - size * 0.4, INK, 'bold 11px sans-serif');
  },
  words: (puzzle, tile) => `Roue de ${puzzle.tiles[tile]!.slice(5)} dents.`,
  form: () => 'gear',
  // On the 3D table the gear is on its shaft, at its real size, and not on its place under the train.
  stand(puzzle, tile, slot): Box {
    const size = Number(puzzle.tiles[tile]!.slice(5)) * scale(puzzle) * 2;
    return { x: shaftX(puzzle, Math.floor(slot / puzzle.layers)), y: TRAIN, w: size, h: size };
  },
  color: () => BRASS[0]!,
};
