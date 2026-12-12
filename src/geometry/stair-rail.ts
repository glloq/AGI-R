import { makeMesh, type EditableMesh } from './mesh';

/*
 * The railing of a flight of stairs (greg 2026-12-11, answers 285-286): bars that follow the slope
 * instead of stretched cubes. Local frame: the run along X (rising towards +X), up Y, the bars'
 * thickness along Z; centred on the origin like every primitive. `kind` 0: a railing (top and
 * middle rails, posts about every metre); 1 or 2: a handrail on brackets towards a wall at +Z or −Z.
 */

const BAR = 0.04;
const POST_EVERY = 1;
const STEEL = 0x8c949a;
const HANDRAIL = 0x6e4826;

/** A bar between two points of the XY plane, `thick` high, across Z from z0 to z1. */
function bar(x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, thick: number, color: number): EditableMesh {
  const positions = [x0, y0, z0, x1, y1, z0, x1, y1 + thick, z0, x0, y0 + thick, z0, x0, y0, z1, x1, y1, z1, x1, y1 + thick, z1, x0, y0 + thick, z1];
  return makeMesh(positions, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]], 0, color);
}

function join(meshes: readonly EditableMesh[]): EditableMesh {
  const positions: number[] = [];
  const faces: EditableMesh['faces'][number][] = [];
  for (const mesh of meshes) {
    const offset = positions.length / 3;
    positions.push(...mesh.positions);
    for (const face of mesh.faces) faces.push({ ...face, id: faces.length, verts: face.verts.map(v => v + offset) });
  }
  return { positions, faces, nextFace: faces.length };
}

/** Its parts' sizes: run `l`, rise `h`, height of the rail over the nosing line `r`, thickness. */
function frame(p: Readonly<Record<string, number>>) {
  const l = Math.max(0.2, p.l ?? 3);
  const h = Math.max(0, p.h ?? 1.5);
  const r = Math.max(0.3, p.r ?? 0.9);
  const kind = Math.round(p.kind ?? 0);
  const handrail = kind >= 1;
  const wall = kind === 2 ? -1 : 1;
  const depth = handrail ? 0.08 : BAR;
  const height = h + r + BAR;
  // The nosing line at x (local), from the bottom of the box.
  const line = (x: number) => -height / 2 + (x + l / 2) / l * h;
  return { l, h, r, handrail, wall, depth, height, line };
}

export function buildStairRail(p: Readonly<Record<string, number>>): EditableMesh {
  const { l, r, handrail, wall, depth, line } = frame(p);
  const [x0, x1] = [-l / 2, l / 2];
  const [z0, z1] = [-depth / 2, depth / 2];
  if (handrail) {
    // The rail on the stairs' side, brackets back to the wall (+Z, or −Z) at each end and every metre.
    const [rail0, rail1, back0, back1] = wall > 0 ? [z0, z0 + BAR, z0 + BAR, z1] : [z1 - BAR, z1, z0, z1 - BAR];
    const parts = [bar(x0, line(x0) + r, x1, line(x1) + r, rail0, rail1, BAR, HANDRAIL)];
    const count = Math.max(2, Math.ceil(l / POST_EVERY) + 1);
    for (let k = 0; k < count; k++) {
      const x = x0 + 0.05 + (l - 0.1) * k / (count - 1);
      parts.push(bar(x - 0.01, line(x) + r - 0.02, x + 0.01, line(x) + r - 0.02, back0, back1, 0.02, STEEL));
    }
    return join(parts);
  }
  const parts = [bar(x0, line(x0) + r, x1, line(x1) + r, z0, z1, BAR, STEEL), bar(x0, line(x0) + r / 2, x1, line(x1) + r / 2, z0, z1, BAR * 0.6, STEEL)];
  const count = Math.max(2, Math.ceil(l / POST_EVERY) + 1);
  for (let k = 0; k < count; k++) {
    const x = Math.min(x1 - BAR, x0 + (l - BAR) * k / (count - 1));
    // A post from the nosing line up to the top rail (its foot at the lower of its two edges).
    const foot = line(x);
    parts.push(bar(x, foot, x + BAR, foot, z0, z1, r + BAR, STEEL));
  }
  return join(parts);
}

/**
 * Collision boxes of a railing as fractions of its box: steps along the slope from under the
 * nosing line to over the top rail (none for a handrail: it lies along a wall).
 */
export function stairRailColliders(p: Readonly<Record<string, number>>) {
  const { l, h, r, handrail, height } = frame(p);
  if (handrail) return [];
  const count = Math.max(1, Math.min(12, Math.ceil(l / 0.5)));
  const round = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000;
  return Array.from({ length: count }, (_, k) => {
    const [a, b] = [k / count, (k + 1) / count];
    // From the nosing line at its low edge to the top rail at its high edge.
    return { min: [round(a), round(a * h / height), 0] as [number, number, number], max: [round(b), round((b * h + r + 0.04) / height), 1] as [number, number, number] };
  });
}
