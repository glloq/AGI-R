import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Axis, type Mesher, type RGB, type Vec3 } from './mesher';
import { motors } from './fittings';
import { bankAt, curveStations } from '../../content/belt-curve';
import { CURVE_SEGMENTS, CONVEYOR_RAIL, conveyorBed, conveyorStations, conveyorTrim } from '../../content/conveyor-frame';
import {
  alarm, black, darkSteel, fitted, glass, hazard, paper, shades, skin, steel, white, type Builder,
} from './parts';

/*
 * Lot 2 of the kit (lot OP-7, docs/61): laboratory and optics props, clocks, radios,
 * gauges. Out of the kit always loaded, each loaded
 * on demand (`decor-lots.ts`) by a room that uses one of them: the campaign downloads none.
 */

/** Microscope: lamp in the foot, stage, objective, and an eyepiece tube leaning towards the user. */
const microscope: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const m = Math.min(w, d);
  put(body, [-0.45, 0.45], [0, 0.1], [-0.5, 0.5], white);
  put(body, [-0.12, 0.12], [0.1, 0.8], [-0.44, -0.2], white);
  put(body, [-0.14, 0.14], [0.66, 0.82], [-0.44, 0.18], white);
  put(body, [-0.36, 0.36], [0.36, 0.41], [-0.2, 0.4], darkSteel);
  body.prism([0, 0, 0.08 * d], 1, y0 + 0.48 * h, y0 + 0.66 * h, 0.07 * m, 6, steel, 0.16 * m);
  body.frustum([0, y0 + 0.91 * h, -0.14 * d], [0.2 * w, 0.18 * h, 0.2 * d], [0.13 * w, 0.13 * d], black, [0, 0.1 * d]);
  body.prism([0, y0 + 0.28 * h, -0.32 * d], 0, -0.24 * w, 0.24 * w, 0.14 * m, 6, darkSteel);
  put(light, [-0.12, 0.12], [0.1, 0.15], [-0.02, 0.2], rgb('#fff6c0'));
};

const beakerRack: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.04 * h, 0], [w, 0.08 * h, d], steel);
  body.box([0, y0 + 0.5 * h, 0], [w, 0.05 * h, d], steel);
  const colors = ['#7fe8ff', '#9be564', '#f7b267', '#e56b6f'];
  for (let i = 0; i < 4; i++) {
    const x = -0.36 * w + i * 0.24 * w;
    const r = Math.min(0.08 * w, 0.4 * d);
    body.prism([x, 0, 0], 1, y0 + 0.08 * h, y0 + 0.9 * h, r, 6, glass);
    body.prism([x, 0, 0], 1, y0 + 0.08 * h, y0 + 0.45 * h, 0.85 * r, 6, rgb(colors[i]!));
  }
};

const computerTower: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, 0], [w, h, 0.96 * d], c.base);
  body.box([0, 0.2 * h, 0.47 * d], [0.7 * w, 0.4 * h, 0.06 * d], c.dark);
  for (let i = 0; i < 6; i++) body.box([0, -0.05 * h - i * 0.06 * h, 0.485 * d], [0.7 * w, 0.02 * h, 0.03 * d], black);
  light.box([0.25 * w, 0.42 * h, 0.49 * d], [0.12 * w, 0.03 * h, 0.02 * d], rgb('#7cff3a'));
};

/** Pillar drill: a table clamped on the column, the head with its spindle and chuck, a feed lever. */
const drillPress: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  put(body, [-0.5, 0.5], [0, 0.05], [-0.5, 0.3], darkSteel);
  body.prism([0, 0, -0.32 * d], 1, y0 + 0.05 * h, y0 + 0.8 * h, 0.07 * m, 6, steel);
  put(body, [-0.11, 0.11], [0.38, 0.44], [-0.42, -0.1], darkSteel);
  put(body, [-0.28, 0.28], [0.42, 0.45], [-0.2, 0.3], steel);
  put(body, [-0.22, 0.22], [0.78, 0.98], [-0.46, 0.18], c.base);
  body.frustum([0, y0 + 0.99 * h, -0.14 * d], [0.44 * w, 0.02 * h, 0.64 * d], [0.36 * w, 0.54 * d], c.dark);
  body.prism([0, 0, 0.04 * d], 1, y0 + 0.66 * h, y0 + 0.78 * h, 0.05 * m, 6, steel);
  body.prism([0, 0, 0.04 * d], 1, y0 + 0.58 * h, y0 + 0.66 * h, 0.03 * m, 6, darkSteel, 0.06 * m);
  put(body, [0.22, 0.46], [0.84, 0.87], [0.02, 0.07], black);
  put(body, [0.4, 0.5], [0.82, 0.89], [0, 0.09], hazard);
};

/**
 * Conveyor (lot TAPIS-1): parametric in metres, cheap. One bed under the belt and a pair of thin
 * legs every 1,6 m at most, whatever the length; the moving belt itself is the scrolling picture
 * of BeltVisual laid on the bed (no rubber block nor stripes under it any more). A bed too low for
 * legs comes down to the floor (a skirt).
 * Lot CONVOYEURS-1 (docs/132): a piece of a line drawn by points. `legs` (its mechanism): the bed
 * is the whole box and its legs go that far under it, down to the floor; on a ramp (`slope`) the
 * bed follows the slope. `sides`: guide bars, mesh guards or solid sides along both edges. Every
 * part is a box or a convex block: under 500 triangles at 8 m (the kit's budget is 600).
 * Lot TAPIS-2: side rails, a core set back from the drums, cross-bars between tall legs.
 */
const bareConveyor: Builder = (parts, spec) => {
  if (spec.mechanism?.type === 'conveyor' && spec.mechanism.curve) return curvedConveyor(parts, spec);
  const { body } = parts;
  const { size: [w, h, d], color, mechanism, slope, fittings } = spec;
  const c = shades(color);
  const y0 = -h / 2;
  const belt = mechanism?.type === 'conveyor' ? mechanism : undefined;
  const alongX = slope ? slope[1] === 'x' : belt ? belt.axis === 'x' : w >= d;
  const run = alongX ? w : d;
  const across = alongX ? d : w;
  const legs = belt?.legs;
  // The belt's surface at `u` along the run (−run/2 to run/2): the top, or the slope.
  const rising = slope ? (slope[0] === '+' ? 1 : -1) : 0;
  const surface = (u: number) => (slope ? y0 + h * (rising > 0 ? u / run + 0.5 : 0.5 - u / run) : h / 2);
  const bed = conveyorBed(h, legs, slope !== undefined) ?? h;
  const floor = y0 - (legs ?? 0);
  const place = (u: number, y: number, v: number): Vec3 => (alongX ? [u, y, v] : [v, y, u]);
  /** A block following the surface: from `u0` to `u1` along, `v0` to `v1` across, `below` to `above` the surface. */
  const strip = (u0: number, u1: number, v0: number, v1: number, below: number, above: number, tone: RGB) => {
    if (!slope) {
      const y = (surface(0) + below + surface(0) + above) / 2;
      body.box(place((u0 + u1) / 2, y, (v0 + v1) / 2), alongX ? [u1 - u0, above - below, v1 - v0] : [v1 - v0, above - below, u1 - u0], tone);
      return;
    }
    const corners: Vec3[] = [];
    for (let i = 0; i < 8; i++) {
      const bits = [i & 1, (i >> 1) & 1, (i >> 2) & 1];
      const u = (alongX ? bits[0] : bits[2]) ? u1 : u0;
      const v = (alongX ? bits[2] : bits[0]) ? v1 : v0;
      corners.push(place(u, surface(u) + (bits[1] ? above : below), v));
    }
    body.hexahedron(corners, tone);
  };
  // Lot TAPIS-2: two side rails a little proud of the belt that runs between them, over a dark
  // core set back at both ends, where the belt goes round its drum (lower under the rollers).
  const block = conveyorBed(h, legs, slope !== undefined) === undefined;
  const rail = CONVEYOR_RAIL(across);
  const rollers = belt?.look === 'rollers';
  // At a corner of its line: nothing where the other piece draws the square, no lip where the belt goes on.
  const trim = conveyorTrim(belt?.sidesOpen, across);
  const [from, to] = [trim[0] - run / 2, run / 2 - trim[1]];
  const passage = belt?.sidesOpen ?? [0, 0, 0, 0];
  for (const s of [-1, 1]) {
    const [v0, v1] = s < 0 ? [-across / 2, rail - across / 2] : [across / 2 - rail, across / 2];
    const a = Math.max(from, passage[s < 0 ? 0 : 2]! - run / 2);
    const b = Math.min(to, run / 2 - passage[s < 0 ? 1 : 3]!);
    if (b - a > 0.01) strip(a, b, v0, v1, -bed, 0.008, c.base);
    if (a - from > 0.01) strip(from, Math.min(a, to), v0, v1, -bed, 0, c.base);
    if (to - b > 0.01 && b > from) strip(Math.max(b, from), to, v0, v1, -bed, 0, c.base);
  }
  const back = block || !belt ? 0 : Math.min(bed / 2, (to - from) / 4);
  const deep = rollers ? Math.min(0.04, bed * 0.7) : 0;
  strip(from + back, to - back, rail - across / 2, across / 2 - rail, -bed, -deep, belt ? darkSteel : c.dark);
  const { leg, inset, stations } = conveyorStations(run, across, belt?.sidesOpen);
  for (const t of stations) {
    const top = surface(t) - bed;
    if (top - floor < 0.01) continue;
    for (const s of [-1, 1]) body.box(place(t, (top + floor) / 2, s * (across / 2 - inset)), [leg, top - floor, leg], darkSteel);
    // A cross-bar holds a tall pair together.
    const bar = across - 2 * inset - leg;
    if (top - floor > 0.3 && bar > 0.05) body.box(place(t, floor + 0.35 * (top - floor), 0), alongX ? [0.03, 0.03, bar] : [bar, 0.03, 0.03], darkSteel);
  }
  const dress = belt?.sides;
  if (!dress) return;
  const edge = across / 2;
  // At a corner of its line, a side stays open where the belt goes on (`sidesOpen`).
  const open = belt?.sidesOpen ?? [0, 0, 0, 0];
  for (const s of [-1, 1]) {
    const [v0, v1] = s < 0 ? [-edge - 0.02, -edge + 0.005] : [edge - 0.005, edge + 0.02];
    const a = -run / 2 + open[s < 0 ? 0 : 2]!;
    const b = run / 2 - open[s < 0 ? 1 : 3]!;
    if (b - a < 0.05) continue;
    if (dress === 'wall') {
      // Solid sides, 12 cm over the belt.
      strip(a, b, v0, v1, -bed, 0.12, c.dark);
    } else if (dress === 'guide') {
      // A low guide bar on short posts, at each pair of legs.
      strip(a, b, v0 - 0.01, v1 + 0.01, 0.05, 0.08, steel);
      for (const t of stations) if (t > a + 0.01 && t < b - 0.01) strip(t - 0.015, t + 0.015, v0, v1, 0, 0.05, darkSteel);
    } else {
      // Mesh guards: two rails and bars at most every 40 cm (ten a side at most).
      strip(a, b, v0, v1, 0.26, 0.29, steel);
      strip(a, b, v0, v1, 0.01, 0.04, steel);
      // Fewer when its motor is drawn too: the budget of a model stays the same.
      const bars = Math.min(fittings?.length ? 6 : 10, Math.max(2, Math.ceil((b - a) / 0.4) + 1));
      for (let i = 0; i < bars; i++) {
        const t = a + 0.01 + i * (b - a - 0.02) / (bars - 1);
        strip(t - 0.008, t + 0.008, v0 + 0.004, v1 - 0.004, 0.04, 0.26, darkSteel);
      }
    }
  }
};

/**
 * A belt that turns (docs/223): a quarter of a ring. The same rails, core, legs and dressings as the
 * straight one, bent; only their faces that can be seen (no caps between two segments), so that the
 * budget of a model holds with twelve segments.
 */
function curvedConveyor({ body }: Parameters<Builder>[0], { size, color, mechanism }: Parameters<Builder>[1]) {
  if (mechanism?.type !== 'conveyor' || !mechanism.curve) return;
  const { curve, sides: dress, legs, look } = mechanism;
  const c = shades(color);
  const [outer, h] = size;
  const { inner, bank = 0 } = curve;
  const base = h / 2 - bank;
  const [cx, cz] = curve.centre;
  const segments = dress ? CURVE_SEGMENTS.dressed : CURVE_SEGMENTS.bare;
  const at = (r: number, t: number, over: number): Vec3 => [cx * (outer / 2 - r * Math.cos(t)), base + over + bankAt(inner, outer, bank, Math.max(inner, r), t), cz * (outer / 2 - r * Math.sin(t))];
  const bed = conveyorBed(h - bank, legs, false) ?? h - bank;
  const flat = -h / 2 - base;
  /** A ring between two radii, from `below` to `above` the surface; its underside only when it is seen. */
  const ring = (r0: number, r1: number, below: number, above: number, tone: RGB, under = false, ends = true) => {
    const first = body.prims.length;
    const start = body.triangles;
    for (let i = 0; i < segments; i++) {
      const [t0, t1] = [i / segments * Math.PI / 2, (i + 1) / segments * Math.PI / 2];
      const m = (t0 + t1) / 2;
      const out: Vec3 = [-cx * Math.cos(m), 0, -cz * Math.sin(m)];
      body.quad(at(r0, t0, above), at(r1, t0, above), at(r1, t1, above), at(r0, t1, above), tone, [0, 1, 0]);
      body.quad(at(r1, t0, below), at(r1, t0, above), at(r1, t1, above), at(r1, t1, below), tone, out);
      if (r0 > 0.01) body.quad(at(r0, t0, below), at(r0, t0, above), at(r0, t1, above), at(r0, t1, below), tone, [-out[0], 0, -out[2]]);
      if (under) body.quad(at(r0, t0, below), at(r1, t0, below), at(r1, t1, below), at(r0, t1, below), tone, [0, -1, 0]);
    }
    if (ends) for (const [t, out] of [[0, [0, 0, cz]], [Math.PI / 2, [cx, 0, 0]]] as [number, Vec3][]) body.quad(at(r0, t, below), at(r1, t, below), at(r1, t, above), at(r0, t, above), tone, out);
    // One part: shaded as a whole, not segment by segment.
    body.prims.splice(first, Infinity, { start, end: body.triangles, solid: false });
  };
  const rail = CONVEYOR_RAIL(outer - inner);
  const raised = legs !== undefined;
  // Under a bank, the rails of a low one go down to the floor.
  ring(outer - rail, outer, raised ? -bed : flat, 0.008, c.base, false, false);
  if (inner > rail) ring(inner, inner + rail, raised ? -bed : flat, 0.008, c.base, false, false);
  const [low, high] = [inner > rail ? inner + rail : inner, outer - rail];
  const top = look === 'rollers' ? -Math.min(0.04, bed * 0.7) : bank ? -0.015 : 0;
  // A banked belt is twisted: its bed is cut along the middle as the belt is, and stays clear under it.
  for (const [r0, r1] of bank ? [[low, (low + high) / 2], [(low + high) / 2, high]] as const : [[low, high]] as const) ring(r0, r1, -bed, top, darkSteel, raised, false);
  if (raised) {
    const { leg, radii, angles } = curveStations(size, curve);
    for (const t of angles) for (const r of radii) {
      const [x, top, z] = at(r, t, -bed);
      const floor = -h / 2 - legs;
      if (top - floor > 0.01) body.box([x, (top + floor) / 2, z], [leg, top - floor, leg], darkSteel);
    }
  }
  if (!dress) return;
  for (const edge of [inner, outer]) {
    if (edge < 0.05) continue;
    const [r0, r1] = edge === inner ? [edge - 0.02, edge + 0.005] : [edge - 0.005, edge + 0.02];
    if (dress === 'wall') { ring(r0, r1, -bed, 0.12, c.dark); continue; }
    const [low, high] = dress === 'guide' ? [0.05, 0.08] : [0.26, 0.29];
    ring(r0, r1, low, high, steel);
    // Its posts: closer together round the outside.
    const posts = Math.max(2, Math.min(edge === inner ? 3 : 5, Math.ceil(edge * Math.PI / 2 / 0.4) + 1));
    for (let i = 0; i < posts; i++) {
      const [x, y, z] = at(edge + (edge === inner ? -0.01 : 0.01), (0.04 + 0.92 * i / (posts - 1)) * Math.PI / 2, 0);
      body.box([x, y + low / 2, z], [0.016, low, 0.016], darkSteel);
    }
  }
}

/** The belt, then its motor; a very long one that has no room left for it in the budget of a model goes without. */
const conveyor: Builder = (parts, spec) => {
  bareConveyor(parts, spec);
  const { fittings, mechanism, slope, size } = spec;
  if (fittings?.length && mechanism?.type === 'conveyor' && !mechanism.curve && parts.body.triangles < 480) motors(parts.body, fittings, size, mechanism.axis, slope);
};

/** Optical table: a breadboard top ruled as a grid, on four legs. */
const opticalTable: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const lip = Math.min(skin, 0.01 * h);
  body.box([0, y0 + 0.94 * h - lip / 2, 0], [w, 0.12 * h - lip, d], darkSteel);
  for (let i = 1; i < 6; i++) body.face([-w / 2 + i * w / 6, 0, 0], [0.01 * w, h, 0.96 * d], 1, 1, black);
  for (let i = 1; i < 4; i++) body.face([0, 0, -d / 2 + i * d / 4], [0.96 * w, h, 0.012 * d], 1, 1, black);
  const leg = 0.12 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w / 2 - leg), y0 + 0.44 * h, z * (d / 2 - leg)], [leg, 0.88 * h, leg], steel);
  }
};

const laserEmitter: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, -0.35 * h, 0], [0.6 * w, 0.3 * h, 0.8 * d], darkSteel);
  body.box([0, 0.1 * h, -0.05 * d], [w, 0.6 * h, 0.8 * d], c.base);
  body.prism([0, 0.1 * h, 0], 2, 0.35 * d, 0.5 * d - skin, 0.2 * Math.min(w, h), 8, black);
  light.disc([0, 0.1 * h, 0.5 * d], 2, 0.1 * Math.min(w, h), 8, rgb('#ff3b3b'), 1);
};

const lensMount: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.04 * h, 0], [w, 0.08 * h, d], darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.08 * h, y0 + 0.55 * h, 0.12 * Math.min(w, d), 6, steel);
  body.prism([0, y0 + 0.75 * h, 0], 2, -0.2 * d, 0.2 * d, 0.45 * Math.min(w, h * 0.5), 10, darkSteel);
  body.prism([0, y0 + 0.75 * h, 0], 2, -0.1 * d, 0.1 * d, 0.36 * Math.min(w, h * 0.5), 10, glass);
};

/** Brass key lying flat: ring bow, shank and two bits. */
const key: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.prism([-0.3 * w, 0, 0], 1, -h / 2, h / 2, 0.2 * Math.min(w, 2 * d), 8, c.base);
  body.box([0.15 * w, 0, 0], [0.6 * w, 0.6 * h, 0.2 * d], c.light);
  body.box([0.38 * w, 0, 0.22 * d], [0.06 * w, 0.6 * h, 0.25 * d], c.light);
  body.box([0.26 * w, 0, 0.18 * d], [0.05 * w, 0.6 * h, 0.17 * d], c.light);
};

/** Wall lock plate with a keyhole that lights up when the key is in. */
/** Lock: a thick escutcheon whose keyhole is a real opening, down to a dark floor. */
const keyhole: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.2 * d], [w, h, 0.6 * d], darkSteel);
  const [z0, z1] = [0.1 * d, 0.5 * d - skin];
  const [pw, ph] = [0.8 * w, 0.85 * h];
  const r = 0.15 * Math.min(w, h);
  const [top, neck, foot] = [0.1 * h + r, 0.1 * h - r, -0.26 * h];
  // The plate is built around the opening: two sides, a lintel, a sill and the two cheeks of the slot.
  const piece = (x0: number, x1: number, y0: number, y1: number) =>
    body.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], c.base);
  piece(-pw / 2, -r, -ph / 2, ph / 2);
  piece(r, pw / 2, -ph / 2, ph / 2);
  piece(-r, r, top, ph / 2);
  piece(-r, r, -ph / 2, foot);
  // The slot flares towards the bottom, as on a real keyhole.
  for (const side of [-1, 1]) {
    body.hexahedron([z0, z1].flatMap(z => [foot, neck].flatMap(y =>
      [side * r, side * (y === foot ? 0.7 : 0.3) * r].map((x): Vec3 => [x, y, z]))), c.dark);
  }
  body.face([0, (top + foot) / 2, z0], [2 * r, top - foot, 2 * skin], 2, 1, black);
  light.face([0, 0.34 * h, z1], [0.3 * w, 0.05 * h, 2 * skin], 2, 1, c.light);
};

/* ---------- Bureau, technique et signalétique (docs/38) ---------- */

/** A flat bar in the plane z = `z`, from the centre along the clock angle `angle` (clockwise from up). */
function hand(m: Mesher, center: Vec3, angle: number, length: number, width: number, thick: number, color: RGB) {
  const u: Vec3 = [Math.sin(angle), Math.cos(angle), 0];
  const v: Vec3 = [-Math.cos(angle), Math.sin(angle), 0];
  m.orientedBox([center[0] + u[0] * length / 2, center[1] + u[1] * length / 2, center[2] + thick / 2], [u, v, [0, 0, 1]],
    [length / 2, width / 2, thick / 2], color);
}

/** Time clock: a wall cabinet with its dial (twenty past seven), a card in the top slot and a punch slot. */
const timeClock: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.86], [-0.5, 0.2], c.base);
  body.frustum([0, y0 + 0.9 * h, -0.15 * d], [w, 0.08 * h, 0.7 * d], [0.9 * w, 0.6 * d], c.dark);
  body.face([0, y0 + 0.94 * h + skin, -0.15 * d], [0.36 * w, 0, 0.1 * d], 1, 1, black);
  put(body, [-0.13, 0.13], [0.72, 1], [-0.17, -0.13], paper);
  // Dial on a bezel standing out of the front.
  const r = 0.3 * Math.min(w, h);
  const dial: Vec3 = [0, y0 + 0.6 * h, 0];
  body.prism(dial, 2, 0.2 * d, 0.4 * d, r, 12, darkSteel);
  body.disc([dial[0], dial[1], 0.4 * d + skin], 2, 0.86 * r, 12, white, 1);
  hand(body, [dial[0], dial[1], 0.4 * d + 2 * skin], 7.33 / 12 * 2 * Math.PI, 0.5 * r, 0.08 * r, 0.004, black);
  hand(body, [dial[0], dial[1], 0.4 * d + 2 * skin], 20 / 60 * 2 * Math.PI, 0.78 * r, 0.06 * r, 0.004, black);
  // Punch slot and its ready light.
  body.face([0, y0 + 0.22 * h, 0.2 * d + skin], [0.5 * w, 0.03 * h, 0], 2, 1, black);
  light.face([0.36 * w, y0 + 0.22 * h, 0.2 * d + skin], [0.06 * w, 0.04 * h, 0], 2, 1, rgb('#5bd16b'));
};

/** Time card rack: a board with five pocket rows; eight cards, two pockets empty (a clue by absence). */
const timecardRack: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const lip = skin / d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], c.base);
  const empty = new Set([3, 6]);
  for (let row = 0; row < 5; row++) {
    const y = 0.04 + 0.19 * row;
    put(body, [-0.48, 0.48], [y, y + 0.06], [-0.1, 0.5 - lip], c.dark);
    for (let column = 0; column < 2; column++) {
      const x = column ? 0.24 : -0.24;
      body.face([x * w, (y + 0.03 - 0.5) * h, 0.5 * d], [0.2 * w, 0.03 * h, 0], 2, 1, white);
      const index = row * 2 + column;
      if (empty.has(index)) continue;
      const top = y + 0.06 + [0.1, 0.12, 0.08, 0.11, 0.09][(index * 3) % 5]!;
      put(body, [x - 0.19, x + 0.19], [y + 0.01, top], [-0.1, 0.1], index === 5 ? rgb('#f2b8b8') : paper);
    }
  }
};

/** Shortwave radio: speaker grille, lit tuning scale with its needle, two knobs, carry handle, folded aerial. */
const shortwaveRadio: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const front = 0.44 * d;
  put(body, [-0.5, 0.5], [0, 0.8], [-0.5, 0.44], c.base);
  body.face([0, y0 + 0.4 * h, front + skin], [0.94 * w, 0.72 * h, 0], 2, 1, steel);
  body.face([-0.24 * w, y0 + 0.4 * h, front + 2 * skin], [0.4 * w, 0.6 * h, 0], 2, 1, black);
  for (const y of [0.22, 0.34, 0.46, 0.58]) body.face([-0.24 * w, y0 + y * h, front + 3 * skin], [0.36 * w, 0.025 * h, 0], 2, 1, darkSteel);
  light.face([0.24 * w, y0 + 0.58 * h, front + 2 * skin], [0.4 * w, 0.2 * h, 0], 2, 1, rgb('#f4e2a1'));
  body.face([0.2 * w, y0 + 0.58 * h, front + 3 * skin], [0.008 * w, 0.18 * h, 0], 2, 1, alarm);
  const k = Math.min(w, h, d);
  for (const x of [0.14, 0.34]) body.prism([x * w, y0 + 0.24 * h, 0], 2, front, 0.5 * d, 0.1 * Math.min(w, h), 8, black);
  // Handle on two posts, aerial folded along the back.
  for (const x of [-0.42, 0.37]) put(body, [x, x + 0.05], [0.8, 0.92], [-0.15, -0.05], c.dark);
  put(body, [-0.44, 0.44], [0.92, 0.98], [-0.17, -0.03], c.dark);
  body.prism([0, y0 + 0.83 * h, -0.4 * d], 0, -0.32 * w, 0.48 * w, 0.03 * k, 6, steel);
  body.prism([0, y0 + 0.83 * h, -0.4 * d], 0, 0.5 * w - 0.12 * k, 0.5 * w - skin, 0.065 * k, 6, darkSteel);
};

/** Cassette recorder: cassette window with two reels, a row of piano keys (record in red, play pressed), carry handle. */
const cassetteRecorder: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const top = y0 + 0.7 * h;
  put(body, [-0.5, 0.5], [0, 0.7], [-0.5, 0.5], c.base);
  body.face([-0.17 * w, top + skin, -0.12 * d], [0.6 * w, 0, 0.5 * d], 1, 1, black);
  body.face([-0.17 * w, top + 2 * skin, -0.12 * d], [0.44 * w, 0, 0.22 * d], 1, 1, rgb('#4a5560'));
  for (const x of [-0.3, -0.04]) body.disc([x * w, top + 3 * skin, -0.12 * d], 1, 0.07 * Math.min(w, d), 8, white, 1);
  // Speaker grille on the right.
  body.face([0.3 * w, top + skin, -0.12 * d], [0.32 * w, 0, 0.5 * d], 1, 1, darkSteel);
  for (const z of [-0.3, -0.18, -0.06, 0.06]) body.face([0.3 * w, top + 2 * skin, z * d], [0.28 * w, 0, 0.04 * d], 1, 1, black);
  // Six keys along the front edge.
  for (let i = 0; i < 6; i++) {
    const x = -0.44 + i * 0.09;
    put(body, [x, x + 0.075], [0.55, i === 1 ? 0.8 : 0.9], [0.24, 0.46], i === 0 ? alarm : steel);
  }
  light.face([0.36 * w, top + skin, 0.35 * d], [0.05 * w, 0, 0.06 * d], 1, 1, alarm);
  // Handle at the back.
  for (const x of [-0.36, 0.31]) put(body, [x, x + 0.05], [0.7, 0.92], [-0.46, -0.38], c.dark);
  put(body, [-0.38, 0.38], [0.92, 1], [-0.47, -0.37], c.dark);
};

/** Dictaphone lying on its back: microphone grille, mini-cassette window, three keys and the record light. */
const dictaphone: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const top = y0 + 0.75 * h;
  body.frustum([0, y0 + 0.375 * h, 0], [w, 0.75 * h, d], [0.9 * w, 0.96 * d], c.base);
  body.face([0, top + skin, -0.34 * d], [0.7 * w, 0, 0.18 * d], 1, 1, black);
  for (const z of [-0.39, -0.34, -0.29]) body.face([0, top + 2 * skin, z * d], [0.6 * w, 0, 0.015 * d], 1, 1, c.dark);
  body.face([0, top + skin, -0.04 * d], [0.66 * w, 0, 0.3 * d], 1, 1, rgb('#4a5560'));
  for (const x of [-0.16, 0.16]) body.disc([x * w, top + 2 * skin, -0.04 * d], 1, 0.12 * Math.min(w, d), 6, white, 1);
  for (const [x, tint] of [[-0.25, alarm], [0, steel], [0.25, steel]] as const) put(body, [x - 0.1, x + 0.1], [0.6, 1], [0.22, 0.34], tint);
  light.face([0, top + skin, 0.42 * d], [0.12 * w, 0, 0.04 * d], 1, 1, alarm);
};

/** Key cabinet without its door: twelve numbered hooks on three rows, eight keys with coloured tags. */
const keyCabinet: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const back = -0.35;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, back], c.dark);
  put(body, [-0.5, -0.45], [0, 1], [back, 0.5], c.base);
  put(body, [0.45, 0.5], [0, 1], [back, 0.5], c.base);
  put(body, [-0.45, 0.45], [0.93, 1], [back, 0.5], c.base);
  put(body, [-0.45, 0.45], [0, 0.07], [back, 0.5], c.base);
  const tags = [alarm, hazard, rgb('#2a6f97'), rgb('#3f8f4a')];
  const missing = new Set([2, 5, 9, 11]);
  for (let row = 0; row < 3; row++) {
    const hy = 0.8 - row * 0.27;
    for (let column = 0; column < 4; column++) {
      const x = -0.3 + column * 0.2;
      const index = row * 4 + column;
      body.face([x * w, (hy + 0.06 - 0.5) * h, back * d + skin], [0.1 * w, 0.04 * h, 0], 2, 1, white);
      put(body, [x - 0.012, x + 0.012], [hy - 0.015, hy + 0.015], [back, 0.05], steel);
      if (missing.has(index)) continue;
      // Blade hanging from the hook, tag below it.
      body.face([x * w, (hy - 0.07 - 0.5) * h, -0.08 * d], [0.035 * w, 0.11 * h, 0], 2, 1, rgb('#c9b26a'));
      put(body, [x - 0.05, x + 0.05], [hy - 0.22, hy - 0.11], [-0.2, -0.04], tags[index % tags.length]!);
    }
  }
};

/** Pressure gauge on its stem and nut: white dial, ticks, red zone and a needle in the safe range. */
const pressureGauge: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const r = 0.5 * Math.min(w, h);
  const y0 = -h / 2;
  const dial: Vec3 = [0, h / 2 - r, 0];
  // The dial face leaves room in front for the needle and its cap, whatever the depth.
  const face = Math.min(0.4 * d, 0.5 * d - 4 * skin - 0.006);
  body.prism(dial, 2, -0.5 * d, 0.5 * face, r, 12, c.base);
  body.prism(dial, 2, 0.5 * face, face, r, 12, steel);
  body.disc([dial[0], dial[1], face + skin], 2, 0.86 * r, 12, white, 1);
  const at = (angle: number, radius: number, z: number): Vec3 => [dial[0] + Math.sin(angle) * radius, dial[1] + Math.cos(angle) * radius, z];
  const sweep = 0.75 * Math.PI;
  // Red zone: the last quarter of the scale, in two facets.
  for (let i = 0; i < 2; i++) {
    const a = sweep * (0.5 + i * 0.25);
    const b = sweep * (0.75 + i * 0.25);
    body.quad(at(a, 0.6 * r, face + 2 * skin), at(a, 0.8 * r, face + 2 * skin), at(b, 0.8 * r, face + 2 * skin), at(b, 0.6 * r, face + 2 * skin), alarm, [0, 0, 1]);
  }
  for (let i = 0; i <= 4; i++) {
    const a = -sweep + i * sweep / 2;
    const s = 0.025;
    body.quad(at(a - s, 0.66 * r, face + 3 * skin), at(a - s, 0.8 * r, face + 3 * skin), at(a + s, 0.8 * r, face + 3 * skin), at(a + s, 0.66 * r, face + 3 * skin), black, [0, 0, 1]);
  }
  hand(body, [dial[0], dial[1], face + 4 * skin], 0.15 * Math.PI, 0.72 * r, 0.06 * r, 0.003, black);
  body.prism(dial, 2, face + 4 * skin, face + 4 * skin + 0.005, 0.1 * r, 6, black);
  // Stem and hexagon nut below the dial.
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.2 * h, dial[1] - 0.8 * r, Math.min(0.12 * r, 0.15 * d), 6, steel);
  body.prism([0, 0, -0.1 * d], 1, y0, y0 + 0.2 * h, Math.min(0.26 * r, 0.35 * d), 6, rgb('#b08d3a'));
};

/** Cast-iron radiator: rounded sections on two feet, joined by hidden hubs, its pipe going into the floor. */
const castIronRadiator: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const count = Math.max(4, Math.round(w / 0.08));
  const pitch = 0.92 / count;
  const half = 0.36 * pitch;
  const centers = Array.from({ length: count }, (_, i) => -0.46 + (i + 0.5) * pitch);
  put(body, [centers[0]!, centers[count - 1]!], [0.14, 0.22], [-0.25, 0.25], c.dark);
  put(body, [centers[0]!, centers[count - 1]!], [0.8, 0.88], [-0.25, 0.25], c.dark);
  for (const x of centers) {
    put(body, [x - half, x + half], [0.08, 0.92], [-0.42, 0.42], c.base);
    body.frustum([x * w, y0 + 0.96 * h, 0], [2 * half * w, 0.08 * h, 0.84 * d], [2 * half * w, 0.4 * d], c.base);
  }
  for (const x of [centers[1]!, centers[count - 2]!]) put(body, [x - 0.6 * half, x + 0.6 * half], [0, 0.08], [-0.3, 0.3], c.dark);
  const pipe = Math.min(0.018, 0.04 * w, 0.2 * d, 0.05 * h);
  const px = 0.5 * w - 1.2 * pipe;
  body.prism([px, 0, -0.1 * d], 1, y0, y0 + 0.2 * h, pipe, 6, steel);
  body.prism([0, y0 + 0.17 * h, -0.1 * d], 0, px - 2.4 * pipe, px, 0.8 * pipe, 6, steel);
};

/** Split air conditioner: a wall unit with a slanted lower face, its air outlet and two vanes, a display. */
const wallAc: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const front = 0.5 * d - skin;
  const split = 0.32 * h;
  body.box([0, (y0 + split + h / 2 - skin) / 2, (front - 0.5 * d) / 2], [w, h / 2 - skin - y0 - split, front + 0.5 * d], c.base);
  // Lower part, slanted from 0.05 d at the bottom to the front.
  const bottomFront = 0.05 * d;
  body.frustum([0, y0 + split / 2, (bottomFront - 0.5 * d) / 2], [w, split, bottomFront + 0.5 * d], [w, front + 0.5 * d],
    c.base, [0, (front - bottomFront) / 2]);
  const dy = split;
  const dz = front - bottomFront;
  const length = Math.hypot(dy, dz);
  const n: Vec3 = [0, -dz / length, dy / length];
  const onSlope = (x: number, s: number, lift: number): Vec3 => [x, y0 + s * dy + n[1] * lift, bottomFront + s * dz + n[2] * lift];
  const outlet = (s0: number, s1: number, x: number, lift: number, tint: RGB) =>
    body.quad(onSlope(-x, s0, lift), onSlope(x, s0, lift), onSlope(x, s1, lift), onSlope(-x, s1, lift), tint, n);
  outlet(0.15, 0.75, 0.44 * w, skin, darkSteel);
  outlet(0.3, 0.36, 0.42 * w, 2 * skin, c.dark);
  outlet(0.52, 0.58, 0.42 * w, 2 * skin, c.dark);
  // Top intake grille, front crease and display.
  body.face([0, h / 2 - skin, -0.1 * d], [0.9 * w, skin, 0.5 * d], 1, 1, c.dark);
  body.face([0, y0 + 0.62 * h, front], [w - 0.01, 0.02 * h, skin], 2, 1, c.dark);
  light.face([0.34 * w, y0 + 0.46 * h, front], [0.08 * w, 0.05 * h, skin], 2, 1, rgb('#6fd4e8'));
};

/** Floor marking tape: black base with yellow chevrons (the entity colour) at 45°. */
const floorTape: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const long: Axis = size[0] >= size[2] ? 0 : 2;
  const across: Axis = long === 0 ? 2 : 0;
  const L = size[long];
  const t = size[across];
  const h = size[1];
  const base: Vec3 = [...size];
  base[1] = h - skin;
  body.box([0, -skin / 2, 0], base, black);
  // A short or wide tape keeps its chevrons inside: slant and stripe shrink with the length.
  const slant = Math.min(t, 0.4 * L);
  const stripe = Math.min(t / 2, 0.2 * L);
  const count = Math.floor((0.96 * L - stripe - slant) / (2 * stripe)) + 1;
  const span = (count - 1) * 2 * stripe + stripe + slant;
  const point = (a: number, b: number): Vec3 => {
    const p: Vec3 = [0, h / 2, 0];
    p[long] = a;
    p[across] = b;
    return p;
  };
  for (let i = 0; i < count; i++) {
    const x = -span / 2 + i * 2 * stripe;
    body.quad(point(x, -t / 2), point(x + stripe, -t / 2), point(x + stripe + slant, t / 2), point(x + slant, t / 2), c.base, [0, 1, 0]);
  }
};

/** Emergency stop: yellow housing, red mushroom head (the indicator), clear guard lifted on its hinge. */
const emergencyStop: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const front = -0.05 * d;
  // Lot ACT-1 (greg 2026-12-21): the yellow box alone, without the glass guard over the button.
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.05], hazard);
  const k = Math.min(w, h);
  const at: Vec3 = [0, y0 + 0.55 * h, 0];
  body.prism(at, 2, front, 0.05 * d, 0.3 * k, 10, black);
  body.prism(at, 2, 0.05 * d, 0.15 * d, 0.18 * k, 8, steel);
  light.prism(at, 2, 0.15 * d, 0.45 * d, 0.4 * k, 10, c.base, 0.3 * k);
  body.face([0, y0 + 0.12 * h, front + skin], [0.7 * w, 0.06 * h, 0], 2, 1, black);
};

/* ---------- Lot 2 : bureau, atelier, technique, abandon (docs/38) ---------- */

export const decorLot2Builders: Partial<Record<KitAssetId, Builder>> = {
  microscope, 'beaker-rack': beakerRack, 'computer-tower': computerTower, 'drill-press': drillPress, conveyor, 'optical-table': opticalTable, 'laser-emitter': laserEmitter, 'lens-mount': lensMount, key, keyhole, 'time-clock': timeClock, 'timecard-rack': timecardRack, 'shortwave-radio': shortwaveRadio, 'cassette-recorder': cassetteRecorder, dictaphone, 'key-cabinet': keyCabinet, 'pressure-gauge': pressureGauge, 'cast-iron-radiator': castIronRadiator, 'wall-ac': wallAc, 'floor-tape': floorTape, 'emergency-stop': emergencyStop,
};
