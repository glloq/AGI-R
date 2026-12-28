import { makeMesh, type EditableMesh } from './mesh';

/*
 * What shows something off (docs/206): a plinth, square or round, and a curtain drawn more or less
 * open. Shapes of the forms library. The faces without a colour of their own take the object's:
 * the author paints the cloth and the plinth like any form.
 *
 * Local frame: x across, y up, z to the front, centred on the origin like every primitive.
 */

type Params = Readonly<Record<string, number>>;
type P3 = readonly [number, number, number];
type Faces = EditableMesh['faces'][number][];

const pick = (value: number | undefined, count: number) => Math.min(count - 1, Math.max(0, Math.round(value ?? 0)));

/** Several pieces of mesh in one; `color` undefined = the object's colour. */
class Joined {
  private readonly positions: number[] = [];
  private readonly faces: Faces = [];

  add(points: readonly P3[], polygons: readonly (readonly number[])[], color?: number) {
    const from = this.positions.length / 3;
    for (const point of points) this.positions.push(...point);
    for (const face of makeMesh([], polygons, 0, color).faces) this.faces.push({ ...face, id: this.faces.length, verts: face.verts.map(v => v + from) });
  }
  box([x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], [z0, z1]: readonly [number, number], color?: number) {
    this.add([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
      [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]], color);
  }
  /** An upright drum on an ellipse. */
  drum(rx: number, rz: number, [y0, y1]: readonly [number, number], sides: number, color?: number) {
    const ring = (y: number) => Array.from({ length: sides }, (_, k): P3 => { const a = 2 * Math.PI * k / sides; return [rx * Math.cos(a), y, rz * Math.sin(a)]; });
    const next = (k: number) => (k + 1) % sides, order = Array.from({ length: sides }, (_, k) => k);
    this.add([...ring(y0), ...ring(y1)], [...order.map(k => [k, sides + k, sides + next(k), next(k)]), order, order.map(k => sides + k).reverse()], color);
  }
  get mesh(): EditableMesh {
    return { positions: this.positions, faces: this.faces, nextFace: this.faces.length };
  }
}

/** The finishes of a plinth: its body, its top and its foot. The first is all in the object's colour. */
const PLINTHS: readonly { body?: number; top?: number; foot?: number }[] = [
  {}, { top: 0xe8ecef, foot: 0x2c343a }, { body: 0x8a5d33, top: 0xa8743f, foot: 0x6e4826 }, { body: 0x23272c, top: 0xc9992e, foot: 0xc9992e },
];

/** A plinth: a body between a foot and a top a little wider than it. */
export function buildPlinth(p: Params): EditableMesh {
  const w = p.w ?? 0.6, d = p.d ?? 0.6, h = p.h ?? 0.5, look = PLINTHS[pick(p.style, PLINTHS.length)]!, out = new Joined();
  const top = Math.min(0.05, h * 0.2), foot = Math.min(0.06, h * 0.2), inset = Math.min(0.025, w * 0.08, d * 0.08);
  const part = (y0: number, y1: number, back: number, color?: number) => {
    const [x, z, y] = [w / 2 - back, d / 2 - back, [y0 - h / 2, y1 - h / 2] as const];
    if (pick(p.kind, 2)) out.drum(x, z, y, 20, color);
    else out.box([-x, x], y, [-z, z], color);
  };
  part(0, foot, 0, look.foot);
  part(foot, h - top, inset, look.body);
  part(h - top, h, 0, look.top);
  return out.mesh;
}

/** Depth of a cloth's folds (m), hanging flat and gathered. */
const FOLD = [0.03, 0.055] as const;
/** Width a gathered cloth keeps, as a share of the one it covers. */
const GATHERED = 0.18;

/** How a curtain's cloths lie: [from, to] along x. */
export function curtainCloths(p: Params): (readonly [number, number])[] {
  const w = p.w ?? 2, open = Math.min(1, Math.max(0, p.open ?? 0)), side = pick(p.side, 3);
  const wide = (side ? w : w / 2) * (1 - open * (1 - GATHERED));
  return side === 1 ? [[-w / 2, -w / 2 + wide]] : side === 2 ? [[w / 2 - wide, w / 2]] : [[-w / 2, -w / 2 + wide], [w / 2 - wide, w / 2]];
}

/** A curtain: one or two cloths in folds, as many folds open as shut, on a rod or not. */
export function buildCurtain(p: Params): EditableMesh {
  const w = p.w ?? 2, h = p.h ?? 2.2, open = Math.min(1, Math.max(0, p.open ?? 0)), out = new Joined();
  const rod = (p.rod ?? 1) >= 0.5, top = h / 2 - (rod ? 0.035 : 0), deep = (FOLD[0] + (FOLD[1] - FOLD[0]) * open) / 2, thick = 0.006;
  const cloths = curtainCloths(p), folds = Math.min(16, Math.max(2, Math.round((pick(p.side, 3) ? w : w / 2) / 0.17)));
  for (const [x0, x1] of cloths) {
    // Two sheets back to back, four columns a fold: out, across, in, across.
    const columns = folds * 4, at = (k: number, back: boolean): readonly [number, number] => [x0 + (x1 - x0) * k / columns, deep * Math.sin(k * Math.PI / 2 + Math.PI / 4) * Math.SQRT2 * 0.9 - (back ? thick : 0)];
    const points: P3[] = [];
    for (const back of [false, true]) for (const y of [-h / 2, top]) for (let k = 0; k <= columns; k++) { const [x, z] = at(k, back); points.push([x, y, z]); }
    const n = columns + 1, polygons: number[][] = [];
    for (let k = 0; k < columns; k++) {
      polygons.push([k, k + 1, n + k + 1, n + k], [2 * n + k + 1, 2 * n + k, 3 * n + k, 3 * n + k + 1]);
      polygons.push([k + 1, k, 2 * n + k, 2 * n + k + 1], [n + k, n + k + 1, 3 * n + k + 1, 3 * n + k]);
    }
    polygons.push([2 * n, 0, n, 3 * n], [n - 1, 3 * n - 1, 4 * n - 1, 2 * n - 1]);
    out.add(points, polygons);
  }
  if (rod) out.box([-w / 2, w / 2], [top, h / 2], [-0.035, 0.035], 0xc9992e);
  return out.mesh;
}
