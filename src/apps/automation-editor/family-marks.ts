/**
 * The mark of each family of the palette (docs/44, B6): one shape and one colour, the same on the
 * button of the family and on the blocks it made, so a block is placed at a glance. The shape
 * says it alone: the colour is never the only sign.
 */
export interface FamilyMark { readonly color: string; /** A filled shape in a box of 10 × 10. */ readonly path: string; readonly name: string }

export const familyMarks: Readonly<Record<string, FamilyMark>> = {
  conditions: { color: '#9fd3ff', name: 'losange', path: 'M5 .5 9.5 5 5 9.5 .5 5Z' },
  memory: { color: '#f2b8d0', name: 'carré évidé', path: 'M1 1h8v8h-8ZM3.6 3.6v2.8h2.8v-2.8Z' },
  time: { color: '#f6d47a', name: 'cadran', path: 'M5 .5A4.5 4.5 0 1 0 9.5 5H5Z' },
  numbers: { color: '#d7a464', name: 'dièse', path: 'M2.5 .5h1.6v9h-1.6ZM5.9 .5h1.6v9h-1.6ZM.5 2.5h9v1.6h-9ZM.5 5.9h9v1.6h-9Z' },
  game: { color: '#a8e6a1', name: 'drapeau', path: 'M1.5 .5h1.4v9h-1.4ZM2.9 1h6.6l-2 2.5 2 2.5h-6.6Z' },
};

/** The mark as a small picture, for a button. */
export const markSvg = (family: string) => {
  const mark = familyMarks[family];
  return mark ? `<svg class="auto-mark" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path fill="${mark.color}" fill-rule="evenodd" d="${mark.path}"/></svg>` : '';
};

const shapes = new Map<string, Path2D>();
/** Draws the mark on the graph, `size` wide, its corner at (x, y). */
export function drawMark(context: CanvasRenderingContext2D, family: string, x: number, y: number, size: number) {
  const mark = familyMarks[family];
  if (!mark) return;
  let shape = shapes.get(family);
  if (!shape) shapes.set(family, shape = new Path2D(mark.path));
  context.save();
  context.translate(x, y);
  context.scale(size / 10, size / 10);
  context.fillStyle = mark.color;
  context.fill(shape, 'evenodd');
  context.restore();
}
