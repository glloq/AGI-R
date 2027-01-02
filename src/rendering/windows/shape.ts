import type { Entity } from '../../content/room';
import { hidesBehind } from '../../content/windows';
import { mix, rgb, type Mesher, type RGB, type Vec3 } from '../kit/mesher';

/*
 * The shape of a window (docs/259), in its own axes: centred, `w` along its wall, `d` the thickness of the
 * wall, +z towards the room it is turned to. Every bar keeps its width whatever the size of the window.
 */

export interface WindowBox { readonly w: number; readonly h: number; readonly d: number }
/** Its size along its wall, whichever way the wall runs. */
export const boxOfWindow = ({ size, yaw }: Pick<Entity, 'size' | 'yaw'>): WindowBox => (yaw === 1 || yaw === 3 ? { w: size[2], h: size[1], d: size[0] } : { w: size[0], h: size[1], d: size[2] });

/** How far the casing covers the wall round the opening, stands out of it, and enters the opening (m). */
const CASING = { over: 0.05, proud: 0.015, into: 0.035 } as const;
/** Sides of a porthole. */
const ROUND = 20;
/** A pane about this wide at most (m). */
const PANE: Readonly<Record<string, readonly [number, number]>> = { plain: [0.7, 9], frosted: [0.7, 9], blinds: [9, 9], panes: [0.4, 0.4], bay: [1.3, 9], band: [1.1, 9] };

const around = (k: number, w: number, h: number): readonly [number, number] => [Math.cos(k / ROUND * 2 * Math.PI) * w / 2, Math.sin(k / ROUND * 2 * Math.PI) * h / 2];

/** The cells between the bars: how many across and up. */
export function panesOf(look: string, { w, h }: WindowBox): readonly [number, number] {
  const [wide, tall] = PANE[look] ?? [9, 9];
  return [Math.max(1, Math.ceil(w / wide - 0.2)), Math.max(1, Math.ceil(h / tall - 0.2))];
}

/** What is made of wood, paint or metal: the casing, the sill board, the bars. */
export function windowFrame(m: Mesher, entity: Pick<Entity, 'size' | 'yaw' | 'color' | 'window'>) {
  const box = boxOfWindow(entity), { w, h, d } = box, { look } = entity.window!;
  const colour = rgb(entity.color), dark = mix(colour, [0, 0, 0], 0.35), { over, proud, into } = CASING;
  const deep = d + 2 * proud;
  if (look === 'porthole') return porthole(m, box, colour, dark);
  const side = over + into, along = w / 2 + over - side / 2, top = h / 2 + over - side / 2;
  for (const way of [-1, 1]) m.box([way * along, 0, 0], [side, h - 2 * into, deep], colour);
  m.box([0, top, 0], [w + 2 * over, side, deep], colour);
  // The sill board stands a little further out, on both faces.
  m.box([0, -top, 0], [w + 2 * over + 0.04, side, deep + 0.06], colour);
  const inner = { w: w - 2 * into, h: h - 2 * into };
  if (look === 'bars') {
    const count = Math.max(2, Math.round(inner.w / 0.13));
    for (let k = 1; k < count; k++) { const x = -inner.w / 2 + inner.w * k / count; m.tube([x, -inner.h / 2, 0], [x, inner.h / 2, 0], 0.011, 6, dark); }
    m.box([0, 0, 0], [inner.w, 0.035, 0.014], dark);
    return;
  }
  const [cols, rows] = panesOf(look, box), thin = look === 'plain' || look === 'frosted' ? 0.05 : look === 'panes' ? 0.022 : 0.035;
  for (let k = 1; k < cols; k++) m.box([-inner.w / 2 + inner.w * k / cols, 0, 0], [thin, inner.h, 0.045], colour);
  for (let k = 1; k < rows; k++) m.box([0, -inner.h / 2 + inner.h * k / rows, 0], [inner.w, thin, 0.04], colour);
  if (look === 'blinds') {
    const count = Math.max(3, Math.round(inner.h / 0.075)), lean = 0.6, half: Vec3 = [inner.w / 2 - 0.01, 0.0015, 0.026];
    for (let k = 0; k < count; k++) m.orientedBox([0, -inner.h / 2 + inner.h * (k + 0.5) / count, d / 2 - 0.02], [[1, 0, 0], [0, Math.cos(lean), -Math.sin(lean)], [0, Math.sin(lean), Math.cos(lean)]], half, mix(colour, [1, 1, 1], 0.2));
    m.box([0, inner.h / 2 - 0.015, d / 2 - 0.02], [inner.w, 0.03, 0.04], colour);
  }
}

/** A plate flush with the wall on both faces, its round hole, and a bolted ring. */
function porthole(m: Mesher, { w, h, d }: WindowBox, colour: RGB, dark: RGB) {
  const z = d / 2 + 0.012, hole = [w * 0.82, h * 0.82] as const, ring = [w * 0.96, h * 0.96] as const;
  // From the hole to the edge of a square a little wider than the opening.
  const edge = ([x, y]: readonly [number, number]): readonly [number, number] => {
    const far = Math.max(Math.abs(x) / (w / 2 + 0.03), Math.abs(y) / (h / 2 + 0.03));
    return [x / far, y / far];
  };
  for (let k = 0; k < ROUND; k++) {
    const a = around(k, ...hole), b = around(k + 1, ...hole), c = around(k, ...ring), e = around(k + 1, ...ring), out = [edge(a), edge(b)] as const;
    m.quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], -z], [a[0], a[1], -z], dark, [-(a[0] + b[0]), -(a[1] + b[1]), 0]);
    for (const way of [1, -1] as const) {
      const face = way * z, up = way * (z + 0.02);
      m.quad([a[0], a[1], face], [b[0], b[1], face], [out[1][0], out[1][1], face], [out[0][0], out[0][1], face], mix(colour, [0, 0, 0], 0.18), [0, 0, way]);
      m.quad([a[0], a[1], up], [b[0], b[1], up], [e[0], e[1], up], [c[0], c[1], up], colour, [0, 0, way]);
      m.quad([c[0], c[1], face], [e[0], e[1], face], [e[0], e[1], up], [c[0], c[1], up], colour, [c[0] + e[0], c[1] + e[1], 0]);
      m.quad([a[0], a[1], face], [b[0], b[1], face], [b[0], b[1], up], [a[0], a[1], up], dark, [-(a[0] + b[0]), -(a[1] + b[1]), 0]);
      if (k % 4 === 0) { const [x, y] = around(k + 2, w * 0.89, h * 0.89); m.box([x, y, way * (z + 0.026)], [0.026, 0.026, 0.014], dark); }
    }
    // The edge of the plate, over the wall.
    m.quad([out[0][0], out[0][1], z], [out[1][0], out[1][1], z], [out[1][0], out[1][1], -z], [out[0][0], out[0][1], -z], dark, [out[0][0] + out[1][0], out[0][1] + out[1][1], 0]);
  }
}

/** Flat pieces with a colour and how much they cover (r, g, b, a), and the corner each vertex is at (0 to 1). */
export interface Sheet { readonly positions: number[]; readonly normals: number[]; readonly colors: number[]; readonly places: number[] }
const sheet = (): Sheet => ({ positions: [], normals: [], colors: [], places: [] });

function lay(into: Sheet, points: readonly (readonly [number, number])[], z: number, colour: readonly number[], { w, h }: WindowBox, facing = 1) {
  for (let k = 1; k + 1 < points.length; k++) for (const [x, y] of [points[0]!, points[k]!, points[k + 1]!]) {
    into.positions.push(x, y, z);
    into.normals.push(0, 0, facing);
    into.colors.push(...colour);
    into.places.push(x / w + 0.5, y / h + 0.5);
  }
}
const outline = (look: string, { w, h }: WindowBox): (readonly [number, number])[] => (look === 'porthole' ? Array.from({ length: ROUND }, (_, k) => around(k, w * 0.84, h * 0.84))
  : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]);

/** The glass: a faint colour, and slanted strokes as on a drawing. Nothing between bars; frosted, nothing shows through. */
export function windowGlass(entity: Pick<Entity, 'size' | 'yaw' | 'window'>): Sheet {
  const box = boxOfWindow(entity), { look, glass, view } = entity.window!, made = sheet();
  if (look === 'bars') return made;
  const tint = rgb(glass ?? (look === 'frosted' ? '#dfe9ec' : '#bfe0ea'));
  // With nothing behind, the painted view is frosted itself: it glows as the daylight would.
  if (hidesBehind({ pane: look })) { if (!view) lay(made, outline(look, box), 0, [...tint, 0.97], box); return made; }
  lay(made, outline(look, box), 0, [...tint, glass ? 0.3 : 0.09], box);
  const size = Math.min(box.w, box.h), lean = size * 0.3, high = size * (look === 'porthole' ? 0.5 : 0.72);
  for (const [at, wide] of [[-0.16, 0.1], [0.05, 0.035]] as const) {
    const x = at * size, half = wide * size / 2;
    lay(made, [[x - half - lean / 2, -high / 2], [x + half - lean / 2, -high / 2], [x + half + lean / 2, high / 2], [x - half + lean / 2, high / 2]], 0.004, [1, 1, 1, 0.13], box);
  }
  return made;
}

/** The painted view behind a window with nothing behind it: on the outer face of its wall, turned to the room. */
export function windowView(entity: Pick<Entity, 'size' | 'yaw' | 'window'>): Sheet {
  const box = boxOfWindow(entity), made = sheet();
  lay(made, outline('plain', box), -box.d / 2 + 0.004, [1, 1, 1, 1], box);
  return made;
}
