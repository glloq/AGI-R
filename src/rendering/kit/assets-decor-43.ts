import type { KitAssetId } from '../../content/asset-kit';
import { HIDDEN, place, rigOf, still, X, type Model } from './machine-rig';
import { Mesher, rgb, type RGB, type Vec3 } from './mesher';
import { black, copper, darkSteel, digit, fitted, hazard, rod, shades, skin, slab, steel, white, type Builder } from './parts';

/*
 * Lot 43 of the kit (docs/206): what levels 1 and 2 had put together from plain boxes, made one
 * object each. A gymnasium, a party, a race, an exam. All follow their box: the number of bars, of
 * places, of plates comes from its width, so one object serves every size.
 */

/** A bench on two feet and a stretcher, for the substitutes. */
const gymBench: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), top = Math.min(0.05, h * 0.18), foot = Math.min(0.06, w * 0.05), x = w * 0.4;
  const y = h / 2;
  // Two boards with a gap between them.
  for (const side of [-1, 1]) slab(body, [-w / 2, w / 2], [y - top, y], side < 0 ? [-d / 2, -d * 0.02] : [d * 0.02, d / 2], c.base);
  for (const side of [-1, 1]) {
    slab(body, [side * x - foot / 2, side * x + foot / 2], [-y + 0.02, y - top], [-d * 0.3, d * 0.3], steel);
    slab(body, [side * x - foot * 0.8, side * x + foot * 0.8], [-y, -y + 0.02], [-d * 0.45, d * 0.45], darkSteel);
  }
  slab(body, [-x + foot / 2, x - foot / 2], [-y + h * 0.35, -y + h * 0.35 + foot * 0.8], [-foot * 0.3, foot * 0.3], darkSteel);
};

/** Wall bars: an upright every metre or less, a bar every 24 cm. */
const wallBars: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), wide = Math.min(0.06, w * 0.08), bays = Math.max(1, Math.round(w / 1));
  for (let k = 0; k <= bays; k++) {
    const x = -w / 2 + wide / 2 + (w - wide) * k / bays;
    slab(body, [x - wide / 2, x + wide / 2], [-h / 2, h / 2], [-d / 2, d / 2], c.dark);
  }
  const bars = Math.max(2, Math.min(12, Math.round(h / 0.24))), r = Math.min(0.018, d * 0.2);
  for (let k = 0; k < bars; k++) body.prism([0, -h / 2 + h * (k + 0.7) / (bars + 0.4), d * 0.2], 0, -w / 2 + 0.01, w / 2 - 0.01, r, 6, c.light);
};

/** Three balloons on their strings, tied to a weight; one alone under 35 cm wide. */
const balloonBunch: Builder = ({ body }, { size: [w, h, d], color }) => {
  const y = -h / 2, alone = Math.min(w, d) < 0.35;
  const r = alone ? Math.min(w, d) / 2 : Math.min(w, d) * 0.3;
  const tall = Math.min(1.25, h * 0.3 / r);
  body.prism([0, 0, 0], 1, y, y + 0.05, 0.05, 6, darkSteel, 0.035);
  const tints = [shades(color).base, hazard, rgb('#2f7fd0')];
  const at: Vec3[] = alone ? [[0, h / 2 - r * tall, 0]] : [[0, h / 2 - r * tall, 0], [-w / 2 + r, h / 2 - r * (tall + 1), d / 2 - r], [w / 2 - r, h / 2 - r * (tall + 1.6), -d / 2 + r]];
  at.forEach(([x, top, z], k) => {
    body.sphere([x, top, z], r, 9, 6, () => tints[k]!);
    const knot = top - r;
    body.prism([x, 0, z], 1, knot - r * 0.16, knot + r * 0.03, r * 0.14, 5, tints[k]!, r * 0.05);
    rod(body, [x * 0.12, y + 0.05, z * 0.12], [x, knot - r * 0.14, z], 0.003, white);
  });
};

/** A cake of three tiers and its candles, on a round-cornered table with its cloth. */
const partyCake: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), y = -h / 2, table = y + h * 0.46;
  body.frustum([0, (y + table) / 2, 0], [w * 0.92, table - y, d * 0.92], [w * 0.98, d * 0.96], white);
  slab(body, [-w / 2, w / 2], [table, table + 0.02], [-d / 2, d / 2], c.dark);
  const r = Math.min(w, d) * 0.43, cream = rgb('#fff6ec');
  let from = table + 0.02;
  [[1, 0.16], [0.7, 0.14], [0.42, 0.12]].forEach(([wide, tall], k) => {
    const to = from + tall! * h, own = r * wide!;
    body.prism([0, 0, 0], 1, from, to - 0.018, own, 14, k === 1 ? cream : c.light);
    body.prism([0, 0, 0], 1, to - 0.018, to, own * 1.03, 14, k === 1 ? c.base : cream, own * 0.97);
    from = to;
  });
  for (let k = 0; k < 3; k++) {
    const angle = Math.PI / 2 + k * Math.PI * 2 / 3, x = Math.cos(angle) * r * 0.24, z = Math.sin(angle) * r * 0.24;
    body.prism([x, 0, z], 1, from, h / 2 - 0.028, 0.009, 5, [c.base, hazard, rgb('#2f7fd0')][k]!);
    body.prism([x, 0, z], 1, h / 2 - 0.028, h / 2, 0.009, 5, rgb('#ffc44a'), 0.001);
  }
};

/** A present: its lid, its ribbon, its bow. */
const giftBox: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), y = -h / 2, top = y + h * 0.86, lid = h * 0.2, ribbon = Math.min(w, d) * 0.16;
  const gold = rgb('#f2c94c');
  slab(body, [-w * 0.47, w * 0.47], [y, top - lid], [-d * 0.47, d * 0.47], c.base);
  slab(body, [-w / 2, w / 2], [top - lid, top], [-d / 2, d / 2], c.light);
  for (const side of [-1, 1] as const) {
    body.face([0, (y + top - lid) / 2, side * (d * 0.47 + skin)], [ribbon, top - lid - y, 0], 2, side, gold);
    body.face([side * (w * 0.47 + skin), (y + top - lid) / 2, 0], [0, top - lid - y, ribbon], 0, side, gold);
    body.face([0, top - lid / 2, side * (d / 2 + skin)], [ribbon, lid, 0], 2, side, gold);
    body.face([side * (w / 2 + skin), top - lid / 2, 0], [0, lid, ribbon], 0, side, gold);
  }
  slab(body, [-w / 2, w / 2], [top, top + 0.004], [-ribbon / 2, ribbon / 2], gold);
  slab(body, [-ribbon / 2, ribbon / 2], [top + 0.0005, top + 0.0045], [-d / 2, d / 2], gold);
  // The bow: two loops that lean out from the knot.
  const high = h / 2 - top;
  for (const side of [-1, 1]) body.hexahedron(Array.from({ length: 8 }, (_, k): Vec3 => {
    const out = (k & 1) === (side > 0 ? 1 : 0), up = (k & 2) !== 0, front = (k & 4) !== 0;
    return [side * (out ? w * 0.3 : ribbon * 0.2), out ? (up ? h / 2 : top + high * 0.35) : (up ? top + high * 0.5 : top + 0.004), (front ? 1 : -1) * ribbon * (out ? 0.62 : 0.3)];
  }), gold);
};

/** A ball of mirrors on its rod: an animation turns it whole, about the rod. */
const mirrorBall: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), r = Math.min(w, d, h) / 2, y = -h / 2 + r;
  const dim = rgb(color, 0.72), glint = rgb('#ffffff');
  body.sphere([0, y, 0], r, 14, 8, (segment, ring) => ((segment * 5 + ring * 3) % 7 === 0 ? glint : (segment + ring) % 2 ? c.base : dim));
  if (h > r * 2.1) {
    body.prism([0, 0, 0], 1, y + r - 0.01, y + r + 0.03, r * 0.18, 8, darkSteel);
    body.prism([0, 0, 0], 1, y + r + 0.03, h / 2 - 0.02, 0.01, 6, steel);
    body.prism([0, 0, 0], 1, h / 2 - 0.02, h / 2, 0.05, 8, darkSteel);
  }
};

/** A giant toy block: its faces are framed, a letter (a text of the Lab) goes on each. */
const letterBlock: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), beam = Math.min(w, h, d) * 0.1, proud = beam * 0.12;
  body.box([0, 0, 0], [w - 2 * proud, h - 2 * proud, d - 2 * proud], c.base);
  const [x, y, z] = [w / 2, h / 2, d / 2];
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const span = (side: number, half: number): [number, number] => (side < 0 ? [-half, -half + beam] : [half - beam, half]);
    slab(body, [-x, x], span(a, y), span(b, z), c.light);
    slab(body, span(a, x), [-y + beam, y - beam], span(b, z), c.light);
    slab(body, span(a, x), span(b, y), [-z + beam, z - beam], c.light);
  }
};

/** The three steps of a podium, second, first, third from left to right, each with its number. */
const winnersPodium: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), wide = w / 3;
  ([['2', -1, 0.67, rgb('#c9d2d8')], ['1', 0, 1, hazard], ['3', 1, 0.43, copper]] as const).forEach(([number, side, tall, tint]) => {
    const x = side * wide, top = -h / 2 + h * tall, rim = Math.min(0.03, h * 0.08);
    slab(body, [x - wide / 2, x + wide / 2], [-h / 2, top - rim], [-d / 2, d / 2], c.base);
    slab(body, [x - wide / 2, x + wide / 2], [top - rim, top], [-d / 2, d / 2], tint);
    const high = Math.min(0.62 * (h * tall - rim), wide * 0.7);
    digit(body, number, x, (-h / 2 + top - rim) / 2, high * 0.5, high, high * 0.16, d / 2 + skin, tint);
  });
};

/** A gantry over a track: two posts, a beam with its hazard blocks. Lamps and a sign go on it. */
const startGantry: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), post = Math.min(0.1, w * 0.08, d), beam = Math.min(0.16, h * 0.22), y = h / 2;
  for (const side of [-1, 1]) {
    const x = side * (w / 2 - post / 2);
    slab(body, [x - post / 2, x + post / 2], [-y + 0.02, y - beam], [-post / 2, post / 2], c.base);
    slab(body, side < 0 ? [-w / 2, -w / 2 + post * 1.5] : [w / 2 - post * 1.5, w / 2], [-y, -y + 0.02], [-d / 2, d / 2], darkSteel);
  }
  slab(body, [-w / 2, w / 2], [y - beam, y], [-d / 2, d / 2], c.base);
  const count = Math.max(4, Math.round(w / 0.16));
  for (const side of [-1, 1] as const) for (let k = 0; k < count; k++) {
    body.face([-w / 2 + (k + 0.5) * w / count, y - beam * 0.86, side * (d / 2 + skin)], [w / count, beam * 0.2, 0], 2, side, k % 2 ? black : hazard);
  }
};

/** A desk to give back signs: a white plate every 40 cm on its front, over a button; a rail of lamps on its top. */
const symbolDesk: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), y = -h / 2, top = h / 2, plates = Math.max(1, Math.round((w - 0.3) / 0.4));
  slab(body, [-w / 2 + 0.02, w / 2 - 0.02], [y, y + 0.08], [-d / 2 + 0.02, d / 2 - 0.05], darkSteel);
  slab(body, [-w / 2, w / 2], [y + 0.08, top - 0.03], [-d / 2, d / 2 - 0.008], c.base);
  slab(body, [-w / 2, w / 2], [top - 0.03, top], [-d / 2, d / 2], c.light);
  const plate = Math.min(0.28, h * 0.4);
  for (let k = 0; k < plates; k++) {
    const x = (k - (plates - 1) / 2) * 0.4;
    body.face([x, y + h * 0.445, d / 2 - 0.008 + skin], [0.18, 0.18, 0], 2, 1, darkSteel);
    slab(body, [x - plate / 2, x + plate / 2], [y + h * 0.778 - plate / 2, y + h * 0.778 + plate / 2], [d / 2 - 0.008, d / 2 - 0.002], white);
  }
};

/** A low display whose places are numbered from left to right on its front. */
const showcase: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), y = -h / 2, places = Math.max(1, Math.min(9, Math.round((w - 0.58) / 0.42))), step = (w - 0.58) / places;
  slab(body, [-w / 2, w / 2], [y, h / 2 - 0.02], [-d / 2, d / 2 - 0.012], c.base);
  slab(body, [-w / 2, w / 2], [h / 2 - 0.02, h / 2], [-d / 2, d / 2], c.light);
  const plate = Math.min(0.18, h * 0.62), z = d / 2 - 0.012;
  for (let k = 0; k < places; k++) {
    const x = (k - (places - 1) / 2) * step;
    body.face([x, -0.01, z + skin], [plate, plate, 0], 2, 1, white);
    digit(body, String(k + 1), x, -0.01, plate * 0.36, plate * 0.68, plate * 0.12, z + 2 * skin, black);
  }
};

/** The shell of an old sequence machine: a bay open to the front, its dial at the back. Its pads and its lamps are objects of their own. */
const simonCabinet: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), on = fitted([w, h, d]), low = 0.29;
  // The back, then the two sides: R-01 rolls in between.
  on(body, [-0.5, 0.5], [0, low], [-0.5, -0.18], c.base);
  for (const side of [-1, 1]) {
    on(body, side < 0 ? [-0.5, -0.364] : [0.364, 0.5], [0, low], [-0.18, 0.5], c.base);
    on(body, side < 0 ? [-0.5, -0.38] : [0.38, 0.5], [low, low + 0.008], [-0.18, 0.5], steel);
  }
  on(body, [-0.5, 0.5], [low, low + 0.008], [-0.42, -0.18], steel);
  // The dial: a dark disc in its ring, over the back.
  const r = Math.min(w * 0.25, h * 0.3), z = -d / 2, y = h / 2 - r;
  slab(body, [-r * 0.32, r * 0.32], [-h / 2 + low * h, y - r * 0.7], [z, z + 0.03], c.dark);
  body.prism([0, y, 0], 2, z, z + 0.05, r, 24, c.light);
  body.prism([0, y, 0], 2, z + 0.05, z + 0.055, r * 0.94, 24, black);
};

/** The board of an eye chart: a white panel in its frame, two hooks. Its lines are a text of the Lab. */
const eyeBoard: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color), rim = Math.min(0.04, w * 0.05), z = d / 2;
  slab(body, [-w / 2, w / 2], [-h / 2, h / 2], [-z, z - 0.006], rgb('#fdfdf8'));
  slab(body, [-w / 2, w / 2], [h / 2 - rim, h / 2], [z - 0.006, z], c.base);
  slab(body, [-w / 2, w / 2], [-h / 2, -h / 2 + rim], [z - 0.006, z], c.base);
  for (const side of [-1, 1]) slab(body, side < 0 ? [-w / 2, -w / 2 + rim] : [w / 2 - rim, w / 2], [-h / 2 + rim, h / 2 - rim], [z - 0.006, z], c.base);
};

/** Bars of a digit (x, y in half cells, upright or not), and the bars of 0 to 9. */
const BARS = [[0, 1, 0], [1, 0.5, 1], [1, -0.5, 1], [0, -1, 0], [-1, -0.5, 1], [-1, 0.5, 1], [0, 0, 0]] as const;
const DIGITS = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f] as const;
/** Three figures before the point, one after it. */
const PLACES = [-0.52, -0.2, 0.12, 0.5] as const;
const CLOCK_Y = 0.35, CLOCK_Z = 0.045;
/** The big clock of a race: the time left, or any number of the level, read from the far end of the track. */
const clock: Model = {
  size: [1.6, 0.7, 0.12],
  build(color) {
    const c = shades(color), m = new Mesher();
    slab(m, [-0.8, 0.8], [0.06, 0.64], [-0.06, 0.036], c.base);
    slab(m, [-0.8, 0.8], [0.64, 0.7], [-0.06, 0.06], hazard);
    slab(m, [-0.8, 0.8], [0, 0.06], [-0.06, 0.06], hazard);
    m.face([0, CLOCK_Y, 0.036 + skin], [1.48, 0.5, 0], 2, 1, black);
    m.box([0.31, CLOCK_Y - 0.19, CLOCK_Z], [0.045, 0.045, 0.008], rgb('#ffb000'));
    const bar = (tint: RGB, upright: number, x = 0, y = 0, z = 0, target = new Mesher()) => {
      target.face([x, y, z], upright ? [0.04, 0.15, 0] : [0.15, 0.04, 0], 2, 1, tint);
      return target;
    };
    const lit: Mesher[] = [];
    for (const at of PLACES) for (const [x, y, upright] of BARS) {
      bar(rgb('#33250f'), upright, at + x * 0.1, CLOCK_Y + y * 0.19, 0.036 + 2 * skin, m);
      lit.push(bar(rgb('#ffb000'), upright));
    }
    return [m, ...lit];
  },
  pose({ value }, out) {
    place(out[0]!, 0, 0, 0);
    const text = Math.max(0, Math.min(999.9, value)).toFixed(1).replace('.', '').padStart(PLACES.length, ' ');
    PLACES.forEach((at, k) => BARS.forEach(([x, y], bar) => {
      const on = text[k] !== ' ' && (DIGITS[Number(text[k])]! >> bar & 1) === 1;
      place(out[1 + k * BARS.length + bar]!, at + x * 0.1, CLOCK_Y + y * 0.19, CLOCK_Z, X, 0, on ? 1 : HIDDEN);
    }));
  },
};

export const decorLot43Builders = {
  'gym-bench': gymBench, 'wall-bars': wallBars, 'balloon-bunch': balloonBunch, 'party-cake': partyCake, 'gift-box': giftBox, 'mirror-ball': mirrorBall, 'letter-block': letterBlock,
  'winners-podium': winnersPodium, 'start-gantry': startGantry, 'symbol-desk': symbolDesk, showcase, 'simon-cabinet': simonCabinet, 'eye-board': eyeBoard, 'race-clock': still(clock),
} satisfies Partial<Record<KitAssetId, Builder>>;
export const decorLot43Rigs = { 'race-clock': rigOf(clock) };
