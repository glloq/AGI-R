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
    g.strokeStyle = 'rgba(60,62,60,0.35)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, size - 2, size - 2);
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
    g.fillStyle = '#9aa0a5';
    g.fillRect(0, 0, size, size);
    const step = size / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const cx = (x + 0.5) * step;
      const cy = (y + 0.5) * step;
      g.save();
      g.translate(cx, cy);
      g.rotate((x + y) % 2 ? Math.PI / 4 : -Math.PI / 4);
      g.fillStyle = '#c9ced2';
      g.fillRect(-step * 0.32, -step * 0.08, step * 0.64, step * 0.16);
      g.fillStyle = 'rgba(30,34,38,0.35)';
      g.fillRect(-step * 0.32, step * 0.06, step * 0.64, step * 0.04);
      g.restore();
    }
    speckle(g, size, rnd, size, 0.2);
  },
  tiles(g, size, rnd) {
    g.fillStyle = '#7f8a8c';
    g.fillRect(0, 0, size, size);
    const n = 2;
    const cell = size / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const tone = 222 + Math.floor(rnd() * 18);
      g.fillStyle = `rgb(${tone},${tone},${tone - 4})`;
      g.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
    }
    speckle(g, size, rnd, size * 2, 0.12);
  },
  wood(g, size, rnd) {
    const planks = 4;
    const height = size / planks;
    for (let i = 0; i < planks; i++) {
      const tone = 0.85 + rnd() * 0.25;
      g.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(105 * tone)},${Math.round(66 * tone)})`;
      g.fillRect(0, i * height, size, height);
      for (let line = 0; line < 9; line++) {
        g.strokeStyle = `rgba(70,42,22,${0.15 + rnd() * 0.2})`;
        g.beginPath();
        const y = i * height + rnd() * height;
        g.moveTo(0, y);
        g.bezierCurveTo(size * 0.3, y + (rnd() - 0.5) * 6, size * 0.6, y + (rnd() - 0.5) * 6, size, y);
        g.stroke();
      }
      g.fillStyle = 'rgba(40,25,12,0.6)';
      g.fillRect(0, i * height, size, 2);
      const joint = Math.floor(rnd() * size);
      g.fillRect(joint, i * height, 2, height);
    }
  },
  painted(g, size, rnd) {
    g.fillStyle = '#5f8a84';
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(165,165,160,${0.5 + rnd() * 0.4})`;
      g.beginPath();
      const x = rnd() * size;
      const y = rnd() * size;
      for (let k = 0; k < 7; k++) {
        const angle = k / 7 * Math.PI * 2;
        const radius = size * (0.01 + rnd() * 0.04);
        g.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      }
      g.fill();
    }
    speckle(g, size, rnd, size * 3, 0.2);
  },
  grating(g, size) {
    g.fillStyle = '#23292e';
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#7c868d';
    const bars = 8;
    for (let i = 0; i < bars; i++) g.fillRect(i * size / bars, 0, size / bars * 0.22, size);
    for (let i = 0; i < 2; i++) g.fillRect(0, i * size / 2, size, size / bars * 0.3);
  },
  panels(g, size, rnd) {
    g.fillStyle = '#8a979e';
    g.fillRect(0, 0, size, size);
    g.strokeStyle = 'rgba(30,36,40,0.7)';
    g.lineWidth = 3;
    g.strokeRect(2, 2, size - 4, size / 2 - 4);
    g.strokeRect(2, size / 2 + 2, size - 4, size / 2 - 4);
    g.fillStyle = 'rgba(30,36,40,0.8)';
    for (const y of [10, size / 2 - 10, size / 2 + 10, size - 10]) for (const x of [10, size - 10]) g.fillRect(x - 2, y - 2, 4, 4);
    speckle(g, size, rnd, size * 2, 0.15);
  },
  brick(g, size, rnd) {
    g.fillStyle = '#c9c2b4';
    g.fillRect(0, 0, size, size);
    const rows = 4;
    const height = size / rows;
    const width = size / 2;
    for (let row = 0; row < rows; row++) {
      const offset = row % 2 ? width / 2 : 0;
      for (let col = -1; col < 3; col++) {
        const tone = 0.8 + rnd() * 0.3;
        g.fillStyle = `rgb(${Math.round(168 * tone)},${Math.round(78 * tone)},${Math.round(58 * tone)})`;
        g.fillRect(col * width + offset + 2, row * height + 2, width - 4, height - 4);
      }
    }
    speckle(g, size, rnd, size * 2, 0.15);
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
  carpet(g, size, rnd) {
    g.fillStyle = '#6b6f86';
    g.fillRect(0, 0, size, size);
    speckle(g, size, rnd, size * 10, 0.25);
    speckle(g, size, rnd, size * 6, 0.12, true);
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
    speckle(g, size, rnd, size * 3, 0.05);
    speckle(g, size, rnd, size * 2, 0.06, true);
  },
  checker(g, size) {
    g.fillStyle = '#efefe9';
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#2b2f33';
    const half = size / 2;
    g.fillRect(0, 0, half, half);
    g.fillRect(half, half, half, half);
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 2;
    g.strokeRect(0, 0, size, size);
  },
  'ceiling-tiles'(g, size, rnd) {
    g.fillStyle = '#e9e9e4';
    g.fillRect(0, 0, size, size);
    speckle(g, size, rnd, size * 8, 0.12);
    g.strokeStyle = '#b9bcbd';
    g.lineWidth = Math.max(2, size / 64);
    for (const at of [0, size / 2]) {
      g.beginPath();
      g.moveTo(at, 0); g.lineTo(at, size);
      g.moveTo(0, at); g.lineTo(size, at);
      g.stroke();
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
};

/** Paints one repeat of a procedural surface material. */
export function paintSurface(id: ProceduralMaterialId, size = 256): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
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
