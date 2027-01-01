import type { ProceduralMaterialId } from '../../content/surface-materials';

/** Deterministic PRNG: a material always looks the same (screenshots, replays, exports). */
function random(seed: string) {
  let state = 2166136261;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Paint = (g: CanvasRenderingContext2D, size: number, rnd: () => number) => void;

const speckle = (g: CanvasRenderingContext2D, size: number, rnd: () => number, count: number, alpha: number, light = false) => {
  for (let i = 0; i < count; i++) {
    const shade = Math.floor(rnd() * 60);
    g.fillStyle = light ? `rgba(255,255,255,${alpha * rnd()})` : `rgba(${shade},${shade},${shade},${alpha * rnd()})`;
    g.fillRect(rnd() * size, rnd() * size, 1 + rnd() * 2, 1 + rnd() * 2);
  }
};

/** Draws a shape at a point and at its copies across the tile edges, so the repeat is seamless. */
const wrapped = (g: CanvasRenderingContext2D, size: number, x: number, y: number, draw: (x: number, y: number) => void) => {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
    const px = x + dx;
    const py = y + dy;
    if (px > -size * 0.2 && px < size * 1.2 && py > -size * 0.2 && py < size * 1.2) draw(px, py);
  }
};

/** Three neighbouring yarns of a carpet: the tint of the surface multiplies them, so they follow it. */
const YARNS = [[125, 130, 156], [133, 135, 158], [120, 130, 153]] as const;
/** The shade between the loops. */
const PILE_SHADE = [38, 40, 51] as const;

/**
 * Carpet pile: staggered rows of small slanted loops, light on one side and dark on the other, over
 * the shade between them. Broad soft waves (whole periods: seamless) lay the pile one way or the
 * other, as if walked on. `squares` paints four carpet tiles instead, the pile turned a quarter
 * between neighbours. Depth comes from three things: each loop has a height (the low ones darker and
 * partly hidden: the higher loop wins a pixel), its flanks fall into the shade, and it throws a
 * shadow down and to the right on the lower loops. All of it is in the picture: nothing more per frame. Written pixel by pixel
 * (wrapped at the edges): thousands of canvas ellipses took five times longer.
 */
const pile = (g: CanvasRenderingContext2D, size: number, rnd: () => number, squares = false) => {
  const image = g.createImageData(size, size);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    for (let k = 0; k < 3; k++) data[i + k] = PILE_SHADE[k]!;
    data[i + 3] = 255;
  }
  const heights = new Float32Array(size * size);
  const cells = Math.max(8, Math.round(size / 9.2) * 2);
  const step = size / cells;
  const wave = Math.PI * 2 / size;
  const reach = Math.ceil(step * 0.92);
  for (let row = 0; row < cells; row++) for (let column = 0; column < cells; column++) {
    const x = (column + (row % 2 ? 0.75 : 0.25) + (rnd() - 0.5) * 0.5) * step;
    const y = (row + 0.5 + (rnd() - 0.5) * 0.5) * step;
    const across = squares && (column < cells / 2) !== (row < cells / 2);
    const nap = squares ? (across ? -0.035 : 0.035)
      : 0.022 * Math.sin((x + 2 * y) * wave + 1.3 * Math.sin(y * wave)) + 0.02 * Math.sin((2 * x - y) * wave + 2);
    const tall = rnd();
    const tone = 1 + nap + (tall - 0.5) * 0.3 + (rnd() - 0.5) * 0.1;
    const yarn = YARNS[Math.floor(rnd() * YARNS.length)]!;
    const lean = (across ? -0.75 : 0.75) + (rnd() - 0.5) * 1.1;
    const cos = Math.cos(lean);
    const sin = Math.sin(lean);
    for (let py = Math.floor(y) - reach; py <= y + reach; py++) for (let px = Math.floor(x) - reach; px <= x + reach; px++) {
      const dx = (px + 0.5 - x) / step;
      const dy = (py + 0.5 - y) / step;
      const dome = 1 - ((dx * cos + dy * sin) / 0.92) ** 2 - ((dy * cos - dx * sin) / 0.48) ** 2;
      if (dome <= 0) continue;
      const pixel = ((py + size) % size) * size + (px + size) % size;
      const height = Math.sqrt(dome) * (0.6 + 0.4 * tall);
      if (height <= heights[pixel]!) continue;
      heights[pixel] = height;
      const light = tone * (0.45 + 0.6 * Math.sqrt(dome) - 0.25 * dx - 0.45 * dy);
      for (let k = 0; k < 3; k++) data[pixel * 4 + k] = yarn[k]! * light;
    }
  }
  // The shadow a higher loop throws on its neighbour, one pixel down and to the right.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const drop = heights[((y + size - 1) % size) * size + (x + size - 1) % size]! - heights[y * size + x]!;
    if (drop <= 0) continue;
    for (let k = 0; k < 3; k++) data[(y * size + x) * 4 + k]! *= 1 - 0.45 * drop;
  }
  g.putImageData(image, 0, 0);
};

/**
 * A raised block between dark joints: its shadow falls into the joint below and to the right, its
 * upper and left edges catch the light, the two others fade into shade. The light comes from the
 * upper left in every material, so the floors read alike; the depth is painted, nothing is drawn
 * more per frame. `edge` and `drop` are in 256ths of the picture.
 */
const raised = (g: CanvasRenderingContext2D, size: number, [x, y, width, height]: readonly [number, number, number, number], colour: string, { edge = 5, drop = 3, light = 0.5, shade = 0.45 } = {}) => {
  const unit = size / 256;
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(x + drop * unit, y + drop * unit, width, height);
  g.fillStyle = colour;
  g.fillRect(x, y, width, height);
  relief(g, unit, [x, y, width, height], edge, light, shade);
};

/** The lit and shaded edges of a block, over whatever is painted on it. */
const relief = (g: CanvasRenderingContext2D, unit: number, [x, y, width, height]: readonly [number, number, number, number], edge: number, light: number, shade: number) => {
  for (let i = 0; i < edge; i++) {
    const at = i * unit;
    const fade = (1 - i / edge) / 2;
    g.fillStyle = `rgba(255,255,255,${light * fade})`;
    g.fillRect(x + at, y + at, width - 2 * at, unit);
    g.fillRect(x + at, y + at, unit, height - 2 * at);
    g.fillStyle = `rgba(0,0,0,${shade * fade * 1.5})`;
    g.fillRect(x + at, y + height - at - unit, width - 2 * at, unit);
    g.fillRect(x + width - at - unit, y + at, unit, height - 2 * at);
  }
};

/** The same edges turned round, lit at the lower right: the block is sunk instead of raised. */
const sunk = (g: CanvasRenderingContext2D, unit: number, [x, y, width, height]: readonly [number, number, number, number], edge: number, light: number, shade: number) => {
  g.save();
  g.translate(2 * x + width, 2 * y + height);
  g.scale(-1, -1);
  relief(g, unit, [x, y, width, height], edge, light, shade);
  g.restore();
};

/** A hole (pore, tie hole): the lit lip of its lower right edge, then the dark. */
const pit = (g: CanvasRenderingContext2D, x: number, y: number, radius: number, dark: string, lip = 'rgba(255,255,255,0.35)') => {
  for (const [shift, fill] of [[0.4, lip], [0, dark]] as const) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x + shift * radius, y + shift * radius, radius, 0, Math.PI * 2);
    g.fill();
  }
};

/** A round boss (rivet, stud): shadow, body, and the light on its upper left. */
const boss = (g: CanvasRenderingContext2D, x: number, y: number, radius: number, colour: string) => {
  for (const [shift, scale, fill] of [[0.28, 1.05, 'rgba(0,0,0,0.55)'], [0, 1, colour], [-0.22, 0.62, 'rgba(255,255,255,0.16)'], [-0.36, 0.28, 'rgba(255,255,255,0.3)']] as const) {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x + shift * radius, y + shift * radius, radius * scale, 0, Math.PI * 2);
    g.fill();
  }
};

/** One texture repeat per material; tiling edges match so repeats are seamless. */
const painters: Record<ProceduralMaterialId, Paint> = {
  concrete(g, size, rnd) {
    g.fillStyle = '#a3a5a1';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 18; i++) {
      g.fillStyle = `rgba(80,82,78,${0.04 + rnd() * 0.06})`;
      g.beginPath();
      g.arc(rnd() * size, rnd() * size, size * (0.05 + rnd() * 0.15), 0, Math.PI * 2);
      g.fill();
    }
    speckle(g, size, rnd, size * 6, 0.35);
    // Air bubbles left by the casting.
    for (let i = 0; i < 34; i++) {
      const radius = size * (0.003 + rnd() * 0.006);
      wrapped(g, size, rnd() * size, rnd() * size, (x, y) => pit(g, x, y, radius, 'rgba(48,50,47,0.75)', 'rgba(255,255,255,0.4)'));
    }
    // The sawn joint around the slab, half of it on each side of the picture.
    const joint = size / 128;
    g.fillStyle = 'rgba(38,40,39,0.8)';
    g.fillRect(0, 0, size, joint); g.fillRect(0, size - joint, size, joint);
    g.fillRect(0, 0, joint, size); g.fillRect(size - joint, 0, joint, size);
    relief(g, size / 256, [joint, joint, size - 2 * joint, size - 2 * joint], 4, 0.45, 0.35);
  },
  'brushed-metal'(g, size, rnd) {
    g.fillStyle = '#b9bec2';
    g.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '40,45,50'},${0.05 + rnd() * 0.08})`;
      g.fillRect(0, y, size, 1);
    }
  },
  'tread-plate'(g, size, rnd) {
    g.fillStyle = '#92989d';
    g.fillRect(0, 0, size, size);
    speckle(g, size, rnd, size, 0.2);
    const step = size / 4;
    // Raised lozenges: the shadow and the light keep their side whichever way the lozenge turns.
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const turn = (x + y) % 2 ? Math.PI / 4 : -Math.PI / 4;
      for (const [shift, scale, fill] of [[0.045, 1.04, 'rgba(12,15,18,0.6)'], [-0.018, 1, '#eef2f4'], [0, 0.94, '#c3c9cd'], [0.012, 0.6, '#b2b9be']] as const) {
        g.fillStyle = fill;
        g.beginPath();
        g.ellipse((x + 0.5 + shift) * step, (y + 0.5 + shift) * step, step * 0.36 * scale, step * 0.115 * scale, turn, 0, Math.PI * 2);
        g.fill();
      }
    }
  },
  tiles(g, size, rnd) {
    g.fillStyle = '#4d5557';
    g.fillRect(0, 0, size, size);
    const cell = size / 2;
    const gap = size / 64;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const tone = 220 + Math.floor(rnd() * 26);
      raised(g, size, [x * cell + gap, y * cell + gap, cell - 2 * gap, cell - 2 * gap], `rgb(${tone},${tone},${tone - 4})`, { light: 0.9 });
    }
    speckle(g, size, rnd, size * 2, 0.12);
  },
  wood(g, size, rnd) {
    const planks = 4;
    const height = size / planks;
    const gap = size / 128;
    g.fillStyle = '#1d120a';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < planks; i++) {
      const tone = 0.86 + rnd() * 0.3;
      const colour = `rgb(${Math.round(150 * tone)},${Math.round(105 * tone)},${Math.round(66 * tone)})`;
      const top = i * height + gap / 2;
      // One board per row, a repeat long: its end joint anywhere, the board drawn on both sides of it.
      const joint = Math.floor(rnd() * size);
      for (const x of [joint - size, joint]) {
        g.fillStyle = colour;
        g.fillRect(x + gap / 2, top, size - gap, height - gap);
      }
      for (let line = 0; line < 9; line++) {
        g.strokeStyle = `rgba(70,42,22,${0.15 + rnd() * 0.2})`;
        g.beginPath();
        const y = top + gap * 2 + rnd() * (height - gap * 5);
        g.moveTo(0, y);
        g.bezierCurveTo(size * 0.3, y + (rnd() - 0.5) * 6, size * 0.6, y + (rnd() - 0.5) * 6, size, y);
        g.stroke();
      }
      for (const x of [joint - size, joint]) relief(g, size / 256, [x + gap / 2, top, size - gap, height - gap], 5, 0.4, 0.55);
      g.fillStyle = '#1d120a';
      g.fillRect(joint - gap / 2, top, gap, height - gap);
    }
  },
  painted(g, size, rnd) {
    g.fillStyle = '#5f8a84';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 26; i++) {
      const tone = Math.round(140 + rnd() * 26);
      const bare = `rgb(${tone},${tone},${tone - 5})`;
      const radii = Array.from({ length: 7 }, () => size * (0.01 + rnd() * 0.04));
      // A flake gone: the thickness of the paint shades its upper left edge and lights the lower right one.
      wrapped(g, size, rnd() * size, rnd() * size, (x, y) => {
        for (const [shift, fill] of [[size / 200, 'rgba(225,240,236,0.75)'], [-size / 200, 'rgba(18,34,32,0.8)'], [0, bare]] as const) {
          g.fillStyle = fill;
          g.beginPath();
          radii.forEach((radius, k) => {
            const angle = k / 7 * Math.PI * 2;
            g.lineTo(x + shift + Math.cos(angle) * radius, y + shift + Math.sin(angle) * radius);
          });
          g.fill();
        }
      });
    }
    speckle(g, size, rnd, size * 3, 0.2);
  },
  grating(g, size) {
    // Bars over a void: each shows its lit top edge, its top, then its side going down into the dark.
    g.fillStyle = '#0d1013';
    g.fillRect(0, 0, size, size);
    const bar = size / 8;
    for (let i = 0; i < 8; i++) for (const [from, width, colour] of [[0, 0.05, '#c3cbd0'], [0.05, 0.17, '#858f96'], [0.22, 0.12, '#3a4248'], [0.34, 0.1, '#1d2226']] as const) {
      g.fillStyle = colour;
      g.fillRect((i + from) * bar, 0, width * bar, size);
    }
    for (let i = 0; i < 2; i++) for (const [from, width, colour] of [[0, 0.06, '#c3cbd0'], [0.06, 0.24, '#858f96'], [0.3, 0.16, 'rgba(24,29,33,0.75)']] as const) {
      g.fillStyle = colour;
      g.fillRect(0, i * size / 2 + from * bar, size, width * bar);
    }
  },
  panels(g, size, rnd) {
    // One square panel per repeat, a rivet in each corner (MS-1, docs/78: square, as greg asked).
    g.fillStyle = '#23292d';
    g.fillRect(0, 0, size, size);
    const gap = size / 85;
    raised(g, size, [gap, gap, size - 2 * gap, size - 2 * gap], '#8d9aa1', { edge: 7, light: 0.6, shade: 0.5 });
    speckle(g, size, rnd, size * 2, 0.15);
    const inset = Math.max(8, size * 0.07);
    for (const y of [inset, size - inset]) for (const x of [inset, size - inset]) boss(g, x, y, size / 70, '#77838a');
  },
  brick(g, size, rnd) {
    g.fillStyle = '#8d8678';
    g.fillRect(0, 0, size, size);
    const rows = 4;
    const height = size / rows;
    const width = size / 2;
    const gap = size / 85;
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 ? width / 2 : 0;
      // The brick cut by the edge of the picture is the same one on both sides.
      const tones = [0.84 + rnd() * 0.34, 0.84 + rnd() * 0.34];
      for (let col = -1; col < 3; col++) {
        const tone = tones[(col + 2) % 2]!;
        raised(g, size, [col * width + offset + gap, row * height + gap, width - 2 * gap, height - 2 * gap],
          `rgb(${Math.round(174 * tone)},${Math.round(81 * tone)},${Math.round(60 * tone)})`, { light: 0.45 });
      }
    }
    speckle(g, size, rnd, size * 4, 0.2);
  },
  hazard(g, size) {
    g.fillStyle = '#e2b13c';
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#1b1f23';
    for (let i = -2; i < 4; i++) {
      g.beginPath();
      g.moveTo(i * size / 2, size);
      g.lineTo(i * size / 2 + size / 4, size);
      g.lineTo(i * size / 2 + size / 4 + size, 0);
      g.lineTo(i * size / 2 + size, 0);
      g.fill();
    }
  },
  carpet: (g, size, rnd) => pile(g, size, rnd),
  'carpet-tiles'(g, size, rnd) {
    pile(g, size, rnd, true);
    // A thin joint around each of the four tiles, half of it on each edge of the picture.
    g.fillStyle = 'rgba(24,26,38,0.4)';
    const joint = Math.max(1, size / 128);
    for (const at of [0, size / 2 - joint / 2, size - joint / 2]) {
      const width = at && at < size / 2 ? joint : joint / 2;
      g.fillRect(at, 0, width, size);
      g.fillRect(0, at, size, width);
    }
  },
  wallpaper(g, size, rnd) {
    g.fillStyle = '#e6dcc6';
    g.fillRect(0, 0, size, size);
    g.fillStyle = 'rgba(150,120,90,0.35)';
    const stripes = 6;
    for (let i = 0; i < stripes; i++) g.fillRect(i * size / stripes, 0, size / stripes * 0.35, size);
    g.fillStyle = 'rgba(150,120,90,0.5)';
    for (let i = 0; i < stripes; i++) g.fillRect(i * size / stripes + size / stripes * 0.6, 0, 2, size);
    speckle(g, size, rnd, size, 0.06);
  },
  plaster(g, size, rnd) {
    g.fillStyle = '#ece8e0';
    g.fillRect(0, 0, size, size);
    // The small bumps the roller leaves: each lit on its upper left, shaded on its lower right.
    for (let i = 0; i < size * 6; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      const alpha = 0.05 + rnd() * 0.05;
      g.fillStyle = `rgba(60,52,40,${alpha})`;
      g.fillRect(x + 1, y + 1, 3, 2);
      g.fillStyle = `rgba(255,255,255,${alpha * 4})`;
      g.fillRect(x, y, 3, 2);
    }
  },
  checker(g, size) {
    g.fillStyle = '#3c4144';
    g.fillRect(0, 0, size, size);
    const half = size / 2;
    const gap = size / 85;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
      const dark = x === y;
      raised(g, size, [x * half + gap, y * half + gap, half - 2 * gap, half - 2 * gap], dark ? '#2f3438' : '#f4f4ee', { light: dark ? 0.55 : 0.9 });
    }
  },
  'ceiling-tiles'(g, size, rnd) {
    g.fillStyle = '#eaeae5';
    g.fillRect(0, 0, size, size);
    speckle(g, size, rnd, size * 8, 0.12);
    // Tiles laid in a metal grid, a little behind it: the rail shades the top and left of each tile.
    const rail = size / 40;
    const half = size / 2;
    const unit = size / 256;
    for (const x of [0, half]) for (const y of [0, half]) sunk(g, unit, [x + rail / 2, y + rail / 2, half - rail, half - rail], 6, 0.9, 0.4);
    for (const at of [-rail / 2, half - rail / 2, size - rail / 2]) for (const [from, width, colour] of [[0, 1, '#c4c8ca'], [0, 0.25, '#f6f7f7'], [0.8, 0.2, '#7f8587']] as const) {
      g.fillStyle = colour;
      g.fillRect(at + from * rail, 0, width * rail, size);
      g.fillRect(0, at + from * rail, size, width * rail);
    }
  },
  marble(g, size, rnd) {
    g.fillStyle = '#e7e5e1';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = 'rgba(120,120,130,0.35)';
    g.lineWidth = 1.5;
    for (let vein = 0; vein < 5; vein++) {
      // Veins wrap across the tile edges (drawn at x and x ± size) so the repeat stays seamless.
      let x = rnd() * size;
      let y = 0;
      const points: [number, number][] = [[x, y]];
      while (y < size) {
        y += size / 8;
        x += (rnd() - 0.5) * size / 5;
        points.push([x, Math.min(y, size)]);
      }
      points[points.length - 1]![0] = points[0]![0];
      for (const shift of [-size, 0, size]) {
        g.beginPath();
        points.forEach(([px, py], i) => (i ? g.lineTo(px + shift, py) : g.moveTo(px + shift, py)));
        g.stroke();
      }
    }
    speckle(g, size, rnd, size, 0.04);
  },
  linoleum(g, size, rnd) {
    g.fillStyle = '#8fa08a';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) wrapped(g, size, rnd() * size, rnd() * size, (x, y) => {
      g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '50,70,50'},${0.04 + rnd() * 0.05})`;
      g.beginPath();
      g.ellipse(x, y, size * (0.04 + rnd() * 0.08), size * (0.02 + rnd() * 0.04), rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    });
    speckle(g, size, rnd, size * 3, 0.15);
  },
  terrazzo(g, size, rnd) {
    g.fillStyle = '#d8d3c8';
    g.fillRect(0, 0, size, size);
    const chips = ['#5f6466', '#a8473b', '#2c2f31', '#f4f1ea', '#9a8f7a'];
    for (let i = 0; i < size * 0.9; i++) {
      const colour = chips[Math.floor(rnd() * chips.length)]!;
      const radius = size * (0.006 + rnd() * 0.02);
      const turn = rnd() * Math.PI;
      wrapped(g, size, rnd() * size, rnd() * size, (x, y) => {
        g.fillStyle = colour;
        g.beginPath();
        for (let k = 0; k < 5; k++) {
          const a = turn + k * Math.PI * 2 / 5;
          const r = radius * (0.6 + 0.4 * Math.abs(Math.sin(a * 3)));
          if (k) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
          else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        g.fill();
      });
    }
  },
  corrugated(g, size) {
    // Vertical waves (whole ones: seamless), lit from the left: bright flank, soft crest, dark hollow.
    const waves = 6;
    for (let x = 0; x < size; x++) {
      const phase = (x / size) * waves * Math.PI * 2;
      const hollow = Math.max(0, -Math.cos(phase)) ** 3;
      const shade = Math.round(158 + 52 * Math.sin(-phase) + 22 * Math.cos(phase) - 46 * hollow);
      g.fillStyle = `rgb(${shade},${shade + 4},${shade + 8})`;
      g.fillRect(x, 0, 1, size);
    }
  },
  /** Smooth galvanised sheet: a flange at each repeat (whole at the edge: seamless), the rest almost plain. */
  'duct-sheet'(g, size, rnd) {
    const unit = size / 256;
    const tall = (x: number, width: number, fill: string) => {
      g.fillStyle = fill;
      for (const at of [x, x - 256, x + 256]) g.fillRect(at * unit, 0, width * unit, size);
    };
    g.fillStyle = '#c3cacf';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 26; i++) wrapped(g, size, rnd() * size, rnd() * size, (x, y) => {
      g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '95,110,122'},0.022)`;
      g.beginPath();
      g.arc(x, y, size * (0.05 + (i % 5) * 0.025), 0, Math.PI * 2);
      g.fill();
    });
    tall(-8, 19, 'rgba(25,34,42,0.3)');
    tall(-7, 14, '#a9b3ba');
    tall(-7, 2, 'rgba(255,255,255,0.6)');
    tall(-1, 2, 'rgba(20,28,35,0.8)');
    tall(5.5, 1.5, 'rgba(25,34,42,0.55)');
  },
  rust(g, size, rnd) {
    g.fillStyle = '#6e4a33';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 60; i++) wrapped(g, size, rnd() * size, rnd() * size, (x, y) => {
      const warm = rnd();
      g.fillStyle = `rgba(${Math.round(150 + warm * 70)},${Math.round(70 + warm * 40)},${Math.round(30 + warm * 10)},${0.12 + rnd() * 0.2})`;
      g.beginPath();
      g.arc(x, y, size * (0.02 + rnd() * 0.09), 0, Math.PI * 2);
      g.fill();
    });
    // Runs of rust down the plate.
    for (let i = 0; i < 10; i++) {
      const x = rnd() * size;
      g.fillStyle = `rgba(70,40,25,${0.12 + rnd() * 0.12})`;
      g.fillRect(x, 0, 1 + rnd() * 2, size);
    }
    speckle(g, size, rnd, size * 5, 0.3);
  },
  resin(g, size, rnd) {
    // Jointed plastic mats of a factory (greg 2026-12-11, question 260): two large rectangles per
    // repeat (half a repeat wide, a whole one long, the second shifted by half its length), a
    // fine embossed diamond pattern, dark joints between the mats.
    g.fillStyle = '#b9bfc2';
    g.fillRect(0, 0, size, size);
    const step = Math.max(4, size / 40);
    g.strokeStyle = 'rgba(255,255,255,0.10)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = -size; k <= size * 2; k += step) {
      g.moveTo(k, 0); g.lineTo(k + size, size);
      g.moveTo(k, size); g.lineTo(k + size, 0);
    }
    g.stroke();
    speckle(g, size, rnd, size, 0.08);
    const joint = size / 85;
    // The rounded edges of the mats, sinking into the joints.
    for (const [x, y] of [[0, 0], [size / 2, -size / 2], [size / 2, size / 2]] as const) relief(g, size / 256, [x + joint / 2, y + joint / 2, size / 2 - joint, size - joint], 5, 0.7, 0.5);
    g.fillStyle = 'rgba(24,28,31,0.88)';
    // Long joints between the two columns of mats (wrapped at the edge), cross joints staggered.
    g.fillRect(0, 0, joint / 2, size); g.fillRect(size - joint / 2, 0, joint / 2, size);
    g.fillRect(size / 2 - joint / 2, 0, joint, size);
    g.fillRect(0, 0, size / 2, joint / 2); g.fillRect(0, size - joint / 2, size / 2, joint / 2);
    g.fillRect(size / 2, size / 2 - joint / 2, size / 2, joint);
  },
  'board-concrete'(g, size, rnd) {
    // Concrete cast against boards: eight horizontal planks per repeat, each a shade of its own,
    // the grain of the wood printed along it, a thin seam between planks and a few tie holes.
    g.fillStyle = '#a1a39f';
    g.fillRect(0, 0, size, size);
    const rows = 8;
    const height = size / rows;
    for (let row = 0; row < rows; row++) {
      const y = row * height;
      const tone = Math.round(150 + (rnd() - 0.5) * 26);
      g.fillStyle = `rgb(${tone},${tone + 2},${tone - 2})`;
      g.fillRect(0, y, size, height);
      g.strokeStyle = 'rgba(70,72,68,0.22)';
      g.lineWidth = 1;
      for (let line = 0; line < 4; line++) {
        const base = y + height * (0.15 + rnd() * 0.7);
        const swing = height * 0.12 * rnd();
        const phase = rnd() * Math.PI * 2;
        g.beginPath();
        // Whole sine periods across the repeat: the grain meets itself at the edge.
        for (let x = 0; x <= size; x += size / 32) g.lineTo(x, base + Math.sin(phase + x / size * Math.PI * 4) * swing);
        g.stroke();
      }
      // The boards were not quite level: each print has a lit upper edge and a dark seam under it.
      const unit = size / 256;
      for (const [at, tall, colour] of [[0, 1, 'rgba(255,255,255,0.5)'], [1, 2, 'rgba(255,255,255,0.18)'], [height / unit - 4, 2, 'rgba(0,0,0,0.2)'], [height / unit - 2, 2, 'rgba(18,20,18,0.7)']] as const) {
        g.fillStyle = colour;
        g.fillRect(0, y + at * unit, size, tall * unit);
      }
    }
    speckle(g, size, rnd, size * 3, 0.25);
    for (const x of [0.25, 0.75]) for (const y of [0.25, 0.75]) pit(g, x * size, (y + 1 / 16) * size, size / 80, 'rgb(38,39,38)');
  },
  'rubber-floor'(g, size) {
    g.fillStyle = '#2b2f32';
    g.fillRect(0, 0, size, size);
    const step = size / 5;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) boss(g, (x + 0.5) * step, (y + 0.5) * step, step * 0.3, '#3f4448');
  },
  stone(g, size, rnd) {
    g.fillStyle = '#57524b';
    g.fillRect(0, 0, size, size);
    // Two courses of blocks in running bond; the joints wrap at the tile edges.
    const height = size / 2;
    const gap = size / 85;
    for (let row = 0; row < 2; row++) {
      const shift = row % 2 ? size / 4 : 0;
      const tones = [162 + Math.round(rnd() * 32), 162 + Math.round(rnd() * 32)];
      for (let column = -1; column < 2; column++) {
        const base = tones[(column + 2) % 2]!;
        raised(g, size, [column * size / 2 + shift + gap, row * height + gap, size / 2 - 2 * gap, height - 2 * gap], `rgb(${base},${base - 6},${base - 16})`, { edge: 8, light: 0.55, shade: 0.5 });
      }
    }
    speckle(g, size, rnd, size * 6, 0.25);
  },
  acoustic(g, size, rnd) {
    g.fillStyle = '#4b5560';
    g.fillRect(0, 0, size, size);
    // A fine weave: crossing threads every few pixels.
    const step = Math.max(2, Math.round(size / 64));
    for (let i = 0; i < size; i += step) {
      g.fillStyle = `rgba(255,255,255,${0.04 + rnd() * 0.04})`;
      g.fillRect(i, 0, 1, size);
      g.fillStyle = `rgba(0,0,0,${0.06 + rnd() * 0.05})`;
      g.fillRect(0, i, size, 1);
    }
  },
  perforated(g, size) {
    g.fillStyle = '#a9b0b5';
    g.fillRect(0, 0, size, size);
    const step = size / 8;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      // Staggered holes: every other row shifted by half a step (8 rows: seamless).
      const cx = (x + (y % 2 ? 1 : 0.5)) * step;
      const cy = (y + 0.5) * step;
      // Punched through: the lit lip of the lower right edge, its thickness, then the void.
      wrapped(g, size, cx, cy, (px, py) => {
        for (const [shift, radius, colour] of [[0.045, 0.28, '#e2e7ea'], [0, 0.28, '#4b5359'], [-0.035, 0.235, '#0f1214']] as const) {
          g.fillStyle = colour;
          g.beginPath();
          g.arc(px + shift * step, py + shift * step, step * radius, 0, Math.PI * 2);
          g.fill();
        }
      });
    }
  },
};

/**
 * Pictures painted ahead behind the Neural Boot (docs/121, BOOT-1): taken once by the room's
 * build, which then finds them ready instead of painting them inside its own frozen task.
 */
const prepainted = new Map<string, HTMLCanvasElement>();

/**
 * Paints the pictures of `ids` ahead, one per slice of work, `gap` letting the boot draw between
 * two. A later prepaint drops the pictures that were never taken (no picture kept for nothing).
 */
export async function prepaintSurfaces(ids: Iterable<ProceduralMaterialId>, gap: () => Promise<void>, size = 256) {
  prepainted.clear();
  for (const id of new Set(ids)) {
    prepainted.set(`${id}:${size}`, paint(id, size));
    await gap();
  }
}

/** Paints one repeat of a procedural surface material (the one painted ahead when there is one). */
export function paintSurface(id: ProceduralMaterialId, size = 256): HTMLCanvasElement {
  const key = `${id}:${size}`;
  const ready = prepainted.get(key);
  if (ready) {
    prepainted.delete(key);
    return ready;
  }
  return paint(id, size);
}

function paint(id: ProceduralMaterialId, size: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  // A Lab tile (64 px at most) is read back at once: kept off the graphics card, or the read waits for the room's picture.
  const context = canvas.getContext('2d', { willReadFrequently: size <= 64 });
  if (context) painters[id](context, size, random(id));
  return canvas;
}

/** Visible fallback for a missing or unloaded texture: never a silent blank surface. */
export function paintMissing(size = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (g) {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      g.fillStyle = (x + y) % 2 ? '#c03ab0' : '#2a2a2a';
      g.fillRect(x * size / 4, y * size / 4, size / 4, size / 4);
    }
    g.fillStyle = '#ffffff';
    g.font = `bold ${size / 3}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('?', size / 2, size / 2);
  }
  return canvas;
}
