import { isPort } from '../../content/fitting-kinds';
import { beltPlace, DESK, MOTOR, motorPlace, PLATE, STRIP, cabinetSize, sideOf, FOOT_HIGH, fittingPlace, type Fitting, type PortKind } from '../../content/fitting-place';
import type { Entity } from '../../content/room';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { black, darkSteel, hazard, skin, steel, white } from './parts';

/*
 * The options of a machine (docs/172), in the frame of its box: a closed electrical cabinet and the
 * points where cables and pipes plug in. They join the machine's one mesh, so an option costs a few
 * triangles and no draw. A point is a collar on the face with a coloured ring, and a stub that goes
 * back into the machine, for its shell stands a little inside its box.
 */

/** Radius of what plugs in (fittings.ts), and the colour of the ring. */
export const PORTS: Record<PortKind, { readonly radius: number; readonly tint: RGB }> = {
  power: { radius: 0.02, tint: hazard }, air: { radius: 0.02, tint: rgb('#3f86d6') }, water: { radius: 0.03, tint: rgb('#35a56a') },
  gas: { radius: 0.022, tint: rgb('#f2c230') }, extract: { radius: 0.105, tint: steel },
  drain: { radius: 0.038, tint: rgb('#6f7a80') }, vacuum: { radius: 0.022, tint: rgb('#8e7cc3') }, oil: { radius: 0.018, tint: rgb('#e8792b') }, data: { radius: 0.012, tint: rgb('#4cd9ff') },
};
/** How round each point is: the wide one the most, the thin new ones less, since a post holds one of each. */
const SIDES: Partial<Record<PortKind, number>> = { extract: 10, data: 4, vacuum: 5, oil: 5 };
/** How far the stub goes back in (m). */
const BACK = 0.16;

export function port(m: Mesher, kind: PortKind, at: Readonly<Vec3>, normal: Readonly<Vec3>, back = BACK) {
  const { radius, tint } = PORTS[kind];
  const axis = normal[0] ? 0 : normal[1] ? 1 : 2;
  const way = normal[axis]!;
  const collar = (from: number, to: number, r: number, color: RGB) => m.prism([...at], axis, at[axis]! + way * from, at[axis]! + way * to, r, SIDES[kind] ?? 6, color);
  if (kind === 'power' || kind === 'data') {
    // A socket: a square box with its lid.
    const side = kind === 'power' ? 0.09 : 0.06;
    const size: Vec3 = [side, side, side]; size[axis] = 0.05;
    const centre: Vec3 = [...at]; centre[axis] = at[axis]! + way * 0.005;
    m.box(centre, size, darkSteel);
  } else collar(-0.012, 0.018, radius * 1.45 + 0.012, darkSteel);
  collar(0.018, 0.036, radius + 0.012, tint);
  if (back) collar(-back, -0.01, radius + 0.004, steel);
}

function cabinet(m: Mesher, at: Readonly<Vec3>, way: number, [w, h, d]: Readonly<Vec3>, inside = false) {
  const [x, y, z] = at;
  const front = z + way * d;
  if (inside) { openCabinet(m, at, way, [w, h, d]); return; }
  m.box([x, y, z + way * d / 2], [w, h, d], white);
  // Its frame on the machine, the plinth, the door with its gap, handle and hinges.
  m.box([x, y, z - way * 0.05], [w * 0.7, h * 0.8, 0.12], darkSteel);
  m.box([x, y - h / 2 + 0.03, z + way * (d / 2 + 0.004)], [w + 0.01, 0.06, d], darkSteel);
  m.face([x, y + 0.03, front + way * skin], [w - 0.03, h - 0.1, 0], 2, way as 1 | -1, black);
  m.box([x, y + 0.03, front], [w - 0.045, h - 0.115, 0.02], white);
  m.box([x + 0.36 * w, y, front + way * 0.015], [0.022, 0.13, 0.025], darkSteel);
  for (const up of [-0.28, 0.32]) m.box([x - w / 2 + 0.016, y + up * h, front + way * 0.006], [0.02, 0.06, 0.02], steel);
  cabinetDoor(m, [x, y], front, way, w, h);
}

/** What is on the door of a cabinet: the switch, two lights, the sign of danger, the slots of air. */
export function cabinetDoor(m: Mesher, [x, y]: readonly [number, number], front: number, way: number, w: number, h: number) {
  const top = y + h / 2 - 0.13;
  m.box([x - 0.26 * w, top, front + way * 0.014], [0.07, 0.07, 0.012], hazard);
  m.box([x - 0.26 * w, top, front + way * 0.026], [0.018, 0.056, 0.02], rgb('#c0392b'));
  for (const [dx, tint] of [[0, '#35c46a'], [0.12, '#f2c230']] as const) m.prism([x + dx * w * 1.4, top, 0], 2, front + way * 0.008, front + way * 0.022, 0.016, 6, rgb(tint));
  const face = front + way * (0.01 + skin);
  const [a, b, c]: Vec3[] = [[x - 0.05, y + 0.02, face], [x + 0.05, y + 0.02, face], [x, y + 0.105, face]];
  m.quad(a!, b!, c!, c!, hazard, [0, 0, way]);
  m.face([x, y + 0.052, face + way * skin], [0.012, 0.036, 0], 2, way as 1 | -1, black);
  for (let k = 0; k < 3; k++) m.face([x, y - h / 2 + 0.12 + k * 0.03, face], [w * 0.45, 0.012, 0], 2, way as 1 | -1, black);
}

/**
 * The same cabinet, its door an object of its own (content/cabinet-inside.ts): the case, the strip of
 * the latch, and on the plate what never moves: a row of modules, the trunking, the terminals.
 */
function openCabinet(m: Mesher, [x, y, z]: Readonly<Vec3>, way: number, [w, h, d]: Readonly<Vec3>) {
  const wall = 0.016, back = z + way * PLATE, right = x + way * w / 2;
  m.box([x, y, z - way * 0.05], [w * 0.7, h * 0.8, 0.12], darkSteel);
  m.box([x, y, z + way * PLATE / 2], [w, h, PLATE], white);
  m.box([x - way * (w - wall) / 2, y, z + way * d / 2], [wall, h, d], white);
  m.box([right - way * STRIP / 2, y, z + way * d / 2], [STRIP, h, d], white);
  m.box([x, y + (h - wall) / 2, z + way * d / 2], [w, wall, d], white);
  m.box([x, y - h / 2 + 0.03, z + way * (d / 2 + 0.004)], [w + 0.01, 0.06, d], darkSteel);
  const wide = w - STRIP - wall, cx = x - way * (STRIP - wall) / 2, face = (skins: number) => back + way * skins * skin;
  const plate = (dx: number, dy: number, sx: number, sy: number, color: RGB, skins = 2) => m.face([cx + way * dx, y + dy, face(skins)], [sx, sy, 0], 2, way as 1 | -1, color);
  plate(0, 0.02, wide - 0.02, h - 0.1, rgb('#d9a441'), 1);
  // The trunking down both sides and between the two rows, the rail and its modules, the wires down to the terminals.
  for (const side of [-1, 1]) plate(side * (wide / 2 - 0.022), 0.02, 0.024, h - 0.13, rgb('#8b959b'));
  plate(0, 0.012 * h, wide - 0.07, 0.026, rgb('#8b959b'));
  const top = y + h / 2 - 0.075;
  m.box([cx, top, back + way * 0.012], [wide - 0.08, 0.05, 0.024], rgb('#3a4247'));
  for (let k = 0; k < 4; k++) m.face([cx + way * (k - 1.5) * (wide - 0.1) / 4, top, back + way * (0.024 + skin)], [(wide - 0.1) / 4 - 0.012, 0.03, 0], 2, way as 1 | -1, k % 2 ? white : rgb('#cfd6d9'));
  const low = -h / 2 + 0.1;
  m.box([cx, y + low, back + way * 0.012], [wide - 0.08, 0.035, 0.024], rgb('#7e8a90'));
  WIRES.forEach((tint, k) => { plate((k - 1.5) * 0.02, (low + 0.012 * h) / 2, 0.006, 0.012 * h - low, rgb(tint), 3); });
}
const WIRES = ['#c0392b', '#2b6fc4', '#2f9e4f', '#1d2225'];

/** A screen on a foot, before the machine: three curves and three buttons, that command nothing. */
function desk(m: Mesher, at: Readonly<Vec3>, way: number) {
  const [x, floor] = at, z = at[2] + way * 0.2;
  m.box([x, floor + 0.015, z], [DESK[0], 0.03, 0.22], darkSteel);
  m.box([x, floor + 0.55, z - way * 0.03], [0.05, 1.06, 0.05], steel);
  m.box([x, floor + 1.2, z], [0.36, 0.28, 0.07], darkSteel);
  const front = z + way * (0.035 + skin), sign = way as 1 | -1;
  m.face([x, floor + 1.235, front], [0.3, 0.16, 0], 2, sign, black);
  for (const [k, [wide, tint]] of ([[0.22, '#35d873'], [0.13, '#ffb52e'], [0.18, '#4cd9ff']] as const).entries()) m.face([x - way * (0.13 - wide / 2), floor + 1.285 - k * 0.05, front + way * skin], [wide, 0.02, 0], 2, sign, rgb(tint));
  for (const [k, tint] of ['#35c46a', '#f2c230', '#c0392b'].entries()) m.box([x + way * (k - 1) * 0.1, floor + 1.105, front], [0.04, 0.04, 0.03], rgb(tint));
}

/** A fence before the machine, as wide as it: yellow frame, thin bars that let it be seen. */
function guard(m: Mesher, at: Readonly<Vec3>, way: number, [w, h]: Readonly<Vec3>) {
  const floor = at[1], z = at[2] + way * 0.04;
  const low = Math.min(0.5, 0.3 * h), high = Math.min(1.35, 0.85 * h), wide = Math.max(0.3, w - 0.06);
  for (const side of [-1, 1]) m.box([side * (wide / 2 - 0.02), floor + high / 2, z], [0.04, high, 0.04], hazard);
  for (const y of [low, high - 0.02]) m.box([0, floor + y, z], [wide, 0.04, 0.03], hazard);
  const bars = Math.min(14, Math.round(wide / 0.13));
  for (let k = 1; k < bars; k++) m.box([(k / bars - 0.5) * wide, floor + (low + high) / 2, z], [0.012, high - low, 0.012], darkSteel);
}

/** The lamps of a column, bottom one first: at work, waiting, stopped. */
const LAMPS = ['#35d873', '#ffb52e', '#ff3b2e'].map(tint => rgb(tint));
const LAMP = { radius: 0.045, height: 0.09, step: 0.1 } as const;
/** Where its lamps are over the machine: the middle of the lowest. */
const lampsAt = (at: Readonly<Vec3>, way: number, high: number): Vec3 => [at[0], high / 2 + 0.2, at[2] + way * 0.04];
/** A pole on the side of the machine, and three dark lamps over it. */
function beacon(m: Mesher, at: Readonly<Vec3>, way: number, high: number) {
  const [x, y, z] = lampsAt(at, way, high);
  for (const up of [0, 0.12]) m.box([x, at[1] + up, at[2] - way * 0.02], [0.05, 0.03, 0.14], darkSteel);
  m.prism([x, 0, z], 1, at[1] - 0.03, y - 0.05, 0.014, 6, steel);
  LAMPS.forEach((tint, k) => {
    m.prism([x, 0, z], 1, y + k * LAMP.step - LAMP.height / 2, y + k * LAMP.step + LAMP.height / 2, LAMP.radius, 8, [tint[0] * 0.07, tint[1] * 0.07, tint[2] * 0.07]);
    m.prism([x, 0, z], 1, y + (k - 0.5) * LAMP.step - 0.006, y + (k - 0.5) * LAMP.step + 0.006, LAMP.radius + 0.006, 8, darkSteel);
  });
  m.prism([x, 0, z], 1, y + 2.45 * LAMP.step, y + 2.45 * LAMP.step + 0.02, LAMP.radius + 0.004, 8, darkSteel);
}
/** The lamps that shine, round the dark ones: one mesh each, about its middle, and where it goes. */
export function beaconLamps(fittings: readonly Fitting[] | undefined, size: Vec3): { readonly mesh: Mesher; readonly at: Vec3 }[] {
  const column = fittings?.find(item => item.kind === 'beacon');
  if (!column) return [];
  const { at, normal } = fittingPlace(column, size);
  const [x, y, z] = lampsAt(at, normal[2], size[1]);
  return LAMPS.map((tint, k) => {
    const mesh = new Mesher();
    mesh.prism([0, 0, 0], 1, -LAMP.height / 2 + 0.004, LAMP.height / 2 - 0.004, LAMP.radius + 0.004, 8, tint);
    return { mesh, at: [x, y + k * LAMP.step, z] };
  });
}

/** The motor of a belt, on each side that has a point, with its points on its face. */
export function motors(m: Mesher, fittings: readonly Fitting[], size: Vec3, axis: 'x' | 'z', slope?: Entity['slope']) {
  for (const side of new Set(fittings.map(item => item.side ?? 'back'))) {
    const [along, up, out] = MOTOR;
    m.box(motorPlace(size, axis, side, slope).at, axis === 'x' ? [along, up, out] : [out, up, along], rgb('#4f6f86'));
  }
  for (const fitting of fittings) if (isPort(fitting.kind)) { const { at, normal } = beltPlace(fitting, size, axis, slope); port(m, fitting.kind, at, normal, 0); }
}

export function fittingsMesh(fittings: readonly Fitting[], size: Vec3, foot = false, open = false): Mesher {
  const m = new Mesher();
  // The points of a machine with nothing behind them stand on a plate, from the ground up.
  if (open && !foot) for (const side of ['front', 'back'] as const) {
    const points = fittings.filter(item => isPort(item.kind) && item.kind !== 'extract' && sideOf(item) === side).map(item => fittingPlace(item, size).at);
    if (!points.length) continue;
    const left = Math.min(...points.map(at => at[0])) - 0.07, right = Math.max(...points.map(at => at[0])) + 0.07;
    const top = Math.max(...points.map(at => at[1])) + 0.08, ground = -size[1] / 2;
    m.box([(left + right) / 2, (top + ground) / 2, points[0]![2] - Math.sign(points[0]![2]) * 0.03], [right - left, top - ground, 0.05], darkSteel);
  }
  // The points of an arm are on a small box behind its round foot, or in front of it.
  if (foot) for (const side of new Set(fittings.filter(item => isPort(item.kind)).map(item => fittingPlace(item, size, true).normal[2]))) {
    m.box([0.25 * size[0], (FOOT_HIGH - size[1]) / 2 + 0.03, side * (size[2] / 2 - 0.09)], [0.44 * size[0], FOOT_HIGH + 0.06, 0.18], darkSteel);
  }
  for (const fitting of fittings) {
    const { at, normal } = fittingPlace(fitting, size, foot);
    if (fitting.kind === 'cabinet') cabinet(m, at, normal[2], cabinetSize(size, foot), fitting.inside);
    else if (isPort(fitting.kind)) port(m, fitting.kind, at, normal);
    else if (fitting.kind === 'desk') desk(m, at, normal[2]);
    else if (fitting.kind === 'guard') guard(m, at, normal[2], size);
    else beacon(m, at, normal[2], size[1]);
  }
  return m;
}
