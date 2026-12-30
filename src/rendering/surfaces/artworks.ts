import { keyText } from '../../core/keyboard';
import type { artworkIds } from '../../content/surface-materials';
import type { DOCUMENT_STYLES } from '../../content/room';

type DocumentStyle = (typeof DOCUMENT_STYLES)[number];

type Artwork = (typeof artworkIds)[number];
type G = CanvasRenderingContext2D;

/** Deterministic PRNG: an artwork always looks the same (screenshots, replays, exports). */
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

/** Painters work in a w × h canvas; each draws a recognisable, low-detail picture. */
const painters: Record<Artwork, (g: G, w: number, h: number, rnd: () => number) => void> = {
  landscape(g, w, h) {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, '#6fa8dc');
    sky.addColorStop(1, '#f3d9a4');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f7c55b';
    g.beginPath();
    g.arc(w * 0.75, h * 0.3, h * 0.09, 0, Math.PI * 2);
    g.fill();
    for (const [color, base, peak] of [['#7d8fa6', 0.62, 0.25], ['#5c7a5a', 0.75, 0.42], ['#3f5e3c', 0.9, 0.6]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, h);
      g.lineTo(0, h * base);
      g.lineTo(w * 0.3, h * peak);
      g.lineTo(w * 0.55, h * (base - 0.08));
      g.lineTo(w * 0.8, h * (peak + 0.1));
      g.lineTo(w, h * base);
      g.lineTo(w, h);
      g.fill();
    }
  },
  abstract(g, w, h, rnd) {
    g.fillStyle = '#efe7da';
    g.fillRect(0, 0, w, h);
    const colors = ['#d1495b', '#edae49', '#00798c', '#30638e', '#003d5b'];
    for (let i = 0; i < 9; i++) {
      g.fillStyle = colors[i % colors.length]!;
      g.globalAlpha = 0.85;
      if (i % 2) g.fillRect(rnd() * w * 0.8, rnd() * h * 0.8, w * (0.1 + rnd() * 0.3), h * (0.1 + rnd() * 0.3));
      else {
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, Math.min(w, h) * (0.05 + rnd() * 0.18), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  },
  portrait(g, w, h) {
    g.fillStyle = '#4b3b47';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c9a27e';
    g.beginPath();
    g.ellipse(w / 2, h * 0.4, w * 0.18, h * 0.2, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#2d2a32';
    g.beginPath();
    g.ellipse(w / 2, h * 1.02, w * 0.38, h * 0.42, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#3a2618';
    g.beginPath();
    g.ellipse(w / 2, h * 0.3, w * 0.2, h * 0.12, 0, Math.PI, 0);
    g.fill();
  },
  city(g, w, h, rnd) {
    g.fillStyle = '#1d2540';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w;) {
      const bw = w * (0.08 + rnd() * 0.12);
      const bh = h * (0.3 + rnd() * 0.5);
      g.fillStyle = '#2f3b5c';
      g.fillRect(x, h - bh, bw - 2, bh);
      g.fillStyle = '#f6d365';
      for (let y = h - bh + 6; y < h - 6; y += 10) for (let wx = x + 4; wx < x + bw - 6; wx += 8) if (rnd() > 0.5) g.fillRect(wx, y, 3, 4);
      x += bw;
    }
  },
  blueprint(g, w, h, rnd) {
    g.fillStyle = '#1f4e8c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 12) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#e8f1ff';
    g.lineWidth = 2;
    g.strokeRect(w * 0.15, h * 0.2, w * 0.5, h * 0.55);
    g.strokeRect(w * 0.65, h * 0.35, w * 0.2, h * 0.4);
    g.beginPath();
    g.arc(w * 0.4, h * 0.47, Math.min(w, h) * 0.12, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      const y = h * (0.85 + rnd() * 0.08);
      g.moveTo(w * 0.1, y);
      g.lineTo(w * (0.3 + rnd() * 0.5), y);
      g.stroke();
    }
  },
  chart(g, w, h, rnd) {
    g.fillStyle = '#f7f7f2';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#333';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.12, h * 0.1);
    g.lineTo(w * 0.12, h * 0.88);
    g.lineTo(w * 0.92, h * 0.88);
    g.stroke();
    const bars = 6;
    for (let i = 0; i < bars; i++) {
      const value = 0.2 + rnd() * 0.65;
      g.fillStyle = ['#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'][i % 4]!;
      g.fillRect(w * (0.16 + i * 0.125), h * (0.88 - value * 0.75), w * 0.08, h * value * 0.75);
    }
  },
  map(g, w, h, rnd) {
    g.fillStyle = '#d9c99f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8fb6c9';
    g.beginPath();
    g.ellipse(w * 0.7, h * 0.65, w * 0.3, h * 0.28, 0.4, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#7a5c3a';
    g.setLineDash([6, 5]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.1, h * 0.85);
    for (let i = 1; i <= 5; i++) g.lineTo(w * (0.1 + i * 0.12), h * (0.85 - i * 0.12 - rnd() * 0.08));
    g.stroke();
    g.setLineDash([]);
    g.strokeStyle = '#b3261e';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(w * 0.7 - 8, h * 0.25 - 8);
    g.lineTo(w * 0.7 + 8, h * 0.25 + 8);
    g.moveTo(w * 0.7 + 8, h * 0.25 - 8);
    g.lineTo(w * 0.7 - 8, h * 0.25 + 8);
    g.stroke();
  },
  'safety-poster'(g, w, h) {
    g.fillStyle = '#f2c232';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1f23';
    g.beginPath();
    g.moveTo(w / 2, h * 0.12);
    g.lineTo(w * 0.85, h * 0.62);
    g.lineTo(w * 0.15, h * 0.62);
    g.closePath();
    g.fill();
    g.fillStyle = '#f2c232';
    g.font = `bold ${h * 0.28}px sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('!', w / 2, h * 0.45);
    g.fillStyle = '#1b1f23';
    g.font = `bold ${h * 0.09}px sans-serif`;
    g.fillText('ATTENTION', w / 2, h * 0.78, w * 0.9);
  },
  floppy(g, w, h) {
    // The cheapest upgrade (level 1): a floppy on its side, a price tag stuck across it.
    g.fillStyle = '#c9c2ae';
    g.fillRect(0, 0, w, h);
    g.translate(w / 2, h * 0.52);
    g.rotate(-0.16);
    const s = Math.min(w, h) * 0.36;
    for (const [color, x, y, width, height] of [['#8f7f55', -0.96, -0.94, 2, 2], ['#d8a820', -1, -1, 2, 2], ['#b9bec2', -0.5, -1, 1, 0.62], ['#4a4f54', 0.12, -0.92, 0.24, 0.46], ['#f4f1e6', -0.75, -0.1, 1.5, 1.1]] as const) {
      g.fillStyle = color;
      g.fillRect(x * s, y * s, width * s, height * s);
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#2b2b2b';
    g.font = `bold ${s * 0.3}px sans-serif`;
    g.fillText('TÊTE HAUTE', 0, s * 0.18, s * 1.4);
    g.font = `${s * 0.2}px sans-serif`;
    g.fillText('(reconditionnée)', 0, s * 0.5, s * 1.4);
    g.rotate(0.4);
    g.fillStyle = '#c0392b';
    g.fillRect(s * 0.35, -s * 1.05, s * 1.05, s * 0.5);
    g.fillStyle = '#fff';
    g.font = `bold ${s * 0.36}px sans-serif`;
    g.fillText('−97 %', s * 0.875, -s * 0.8, s);
  },
  'plant-portrait'(g, w, h) {
    // An official portrait: studio backdrop, the plant in its pot, a tie.
    const light = g.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, h * 0.7);
    light.addColorStop(0, '#d9cfae');
    light.addColorStop(1, '#6d7f86');
    g.fillStyle = light;
    g.fillRect(0, 0, w, h);
    const u = Math.min(w, h) / 100, x = w / 2, y = h * 0.66;
    for (const [angle, length, color] of [[-1.25, 40, '#2f6b35'], [1.25, 40, '#2f6b35'], [-0.8, 50, '#3f8a44'], [0.8, 50, '#3f8a44'], [-0.35, 56, '#58a85a'], [0.35, 56, '#58a85a'], [0, 60, '#6cbf69']] as const) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(-13 * u, -length * 0.6 * u, 0, -length * u);
      g.quadraticCurveTo(13 * u, -length * 0.6 * u, 0, 0);
      g.fill();
      g.restore();
    }
    const quad = (color: string, points: readonly (readonly [number, number])[]) => {
      g.fillStyle = color;
      g.beginPath();
      for (const [px, py] of points) g.lineTo(x + px * u, y + py * u);
      g.fill();
    };
    quad('#b5583a', [[-19, -4], [19, -4], [14, 30], [-14, 30]]);
    quad('#cf6d49', [[-22, -8], [22, -8], [22, 1], [-22, 1]]);
    quad('#1f4f6f', [[-3, 1], [3, 1], [5, 20], [0, 26], [-5, 20]]);
  },
  'robot-force'(g, w, h) {
    // The advertisement of the robot workforce: rays, a robot, its arm up, a slogan.
    g.fillStyle = '#d8452e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2b632';
    const x = w / 2, y = h * 0.5, far = w + h;
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
      g.lineTo(x + Math.cos(a + 0.26) * far, y + Math.sin(a + 0.26) * far);
      g.fill();
    }
    const u = Math.min(w, h) / 100;
    const block = (color: string, bx: number, by: number, bw: number, bh: number) => { g.fillStyle = color; g.fillRect(x + bx * u, y + by * u, bw * u, bh * u); };
    block('#1d2730', -26, 12, 52, 14);
    block('#e9eef0', -18, -10, 36, 24);
    block('#e9eef0', -13, -30, 26, 17);
    block('#1d2730', -10, -27, 20, 9);
    block('#7fe8ff', -7, -25, 5, 5);
    block('#7fe8ff', 2, -25, 5, 5);
    block('#1d2730', 18, -34, 7, 36);
    block('#e9eef0', 15, -44, 13, 12);
    block('#1d2730', -25, -8, 7, 20);
    g.fillStyle = '#1d2730';
    g.fillRect(0, h * 0.8, w, h * 0.2);
    g.fillStyle = '#ffe9a8';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${h * 0.09}px sans-serif`;
    g.fillText('FORCE ROBOTIQUE', x, h * 0.87, w * 0.92);
    g.font = `${h * 0.05}px sans-serif`;
    g.fillText('Ne dort pas. Ne demande pas pourquoi.', x, h * 0.95, w * 0.92);
  },
  'robot-poster'(g, w, h) {
    g.fillStyle = '#0f2d3a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2b632';
    g.fillRect(w * 0.3, h * 0.38, w * 0.4, h * 0.2);
    g.fillRect(w * 0.38, h * 0.22, w * 0.24, h * 0.13);
    g.fillStyle = '#7fe8ff';
    g.fillRect(w * 0.42, h * 0.26, w * 0.06, h * 0.04);
    g.fillRect(w * 0.52, h * 0.26, w * 0.06, h * 0.04);
    g.fillStyle = '#22292e';
    g.fillRect(w * 0.24, h * 0.55, w * 0.14, h * 0.1);
    g.fillRect(w * 0.62, h * 0.55, w * 0.14, h * 0.1);
    g.fillStyle = '#e9eef0';
    g.font = `bold ${h * 0.1}px sans-serif`;
    g.textAlign = 'center';
    g.fillText('R-01', w / 2, h * 0.82, w * 0.9);
  },
  'team-photo'(g, w, h, rnd) {
    g.fillStyle = '#a7b8c4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7d8f9b';
    g.fillRect(0, h * 0.7, w, h * 0.3);
    for (let i = 0; i < 5; i++) {
      const x = w * (0.14 + i * 0.18);
      g.fillStyle = ['#3d5a80', '#ee6c4d', '#293241', '#98c1d9', '#5f0f40'][i]!;
      g.fillRect(x - w * 0.06, h * 0.45, w * 0.12, h * 0.4);
      g.fillStyle = ['#e0b48c', '#c68b59', '#8d5524', '#f1c27d', '#ffdbac'][Math.floor(rnd() * 5)]!;
      g.beginPath();
      g.arc(x, h * 0.37, h * 0.08, 0, Math.PI * 2);
      g.fill();
    }
  },
  'machine-photo'(g, w, h) {
    g.fillStyle = '#5b6670';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c98b12';
    g.fillRect(w * 0.15, h * 0.35, w * 0.7, h * 0.4);
    g.fillStyle = '#2c343a';
    for (const x of [0.25, 0.5, 0.75]) {
      g.beginPath();
      g.arc(w * x, h * 0.55, h * 0.1, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#e9eef0';
    g.fillRect(w * 0.15, h * 0.28, w * 0.7, h * 0.06);
  },
  diagram(g, w, h) {
    g.fillStyle = '#fbfbf8';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2b2d42';
    g.fillStyle = '#2b2d42';
    g.lineWidth = 2;
    const boxes = [[0.1, 0.15], [0.6, 0.15], [0.35, 0.6]] as const;
    for (const [x, y] of boxes) g.strokeRect(w * x, h * y, w * 0.3, h * 0.22);
    const arrow = (x1: number, y1: number, x2: number, y2: number) => {
      g.beginPath();
      g.moveTo(w * x1, h * y1);
      g.lineTo(w * x2, h * y2);
      g.stroke();
      const angle = Math.atan2(h * (y2 - y1), w * (x2 - x1));
      g.beginPath();
      g.moveTo(w * x2, h * y2);
      g.lineTo(w * x2 - 8 * Math.cos(angle - 0.4), h * y2 - 8 * Math.sin(angle - 0.4));
      g.lineTo(w * x2 - 8 * Math.cos(angle + 0.4), h * y2 - 8 * Math.sin(angle + 0.4));
      g.fill();
    };
    arrow(0.4, 0.26, 0.6, 0.26);
    arrow(0.75, 0.37, 0.58, 0.6);
    arrow(0.35, 0.71, 0.25, 0.37);
  },
};

export const frameColors = { none: undefined, thin: '#1e1e1e', wood: '#7a4f2a', metal: '#9aa4ab', paper: '#ffffff', gold: '#c9992e' } as const;

/**
 * Paints an artwork into a canvas sized to the displayed area, with an optional frame drawn as a
 * border (no extra geometry): one texture per display, painted once.
 */
export function paintArtwork(artwork: Artwork, extent: [number, number], frame: keyof typeof frameColors = 'none', resolution = 256) {
  const aspect = extent[0] / extent[1];
  const width = Math.max(16, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(16, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // A Lab tile (64 px at most) is read back at once: kept off the graphics card, or the read waits for the room's picture.
  const g = canvas.getContext('2d', { willReadFrequently: resolution <= 64 });
  if (!g) return canvas;
  const border = frame === 'none' ? 0 : Math.round(Math.min(width, height) * (frame === 'paper' ? 0.08 : 0.06));
  if (border) {
    g.fillStyle = frameColors[frame]!;
    g.fillRect(0, 0, width, height);
  }
  g.save();
  g.translate(border, border);
  painters[artwork](g, width - 2 * border, height - 2 * border, random(artwork));
  g.restore();
  if (border && frame !== 'paper') {
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = Math.max(1, border / 4);
    g.strokeRect(border, border, width - 2 * border, height - 2 * border);
  }
  return canvas;
}

/** A line of a control panel split into text and keys: `[Z] avancer` → key Z, text « avancer ». */
export function panelTokens(line: string): { key: boolean; text: string }[] {
  const tokens: { key: boolean; text: string }[] = [];
  const pattern = /\[([^\]]{1,12})\]/g;
  let last = 0;
  for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
    if (match.index > last) tokens.push({ key: false, text: line.slice(last, match.index) });
    tokens.push({ key: true, text: match[1]! });
    last = match.index + match[0].length;
  }
  if (last < line.length) tokens.push({ key: false, text: line.slice(last) });
  return tokens;
}

/**
 * A control board: dark sign, yellow title, and lines where [X] is drawn as a key cap (written for
 * an AZERTY, drawn in the letters of the player's keyboard). Painted
 * once per room at load (no per-frame cost); 512 px on its long side to stay legible.
 */
function paintPanel(document_: { title: string; lines: readonly string[] }, extent: [number, number], resolution: number) {
  const aspect = extent[0] / extent[1];
  const width = Math.max(64, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(64, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.fillStyle = '#15222c';
  g.fillRect(0, 0, width, height);
  g.strokeStyle = '#f2c14e';
  g.lineWidth = Math.max(3, width * 0.008);
  g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, width - g.lineWidth, height - g.lineWidth);
  const margin = width * 0.05;
  const rows = Math.max(1, document_.lines.length);
  const titleSize = Math.min(height * 0.12, width * 0.07);
  g.textBaseline = 'middle';
  g.fillStyle = '#f2c14e';
  g.font = `bold ${titleSize}px sans-serif`;
  g.fillText(document_.title, margin, margin + titleSize / 2, width - 2 * margin);
  const top = margin + titleSize * 1.5;
  const row = Math.min((height - top - margin) / rows, titleSize * 1.15);
  const size = row * 0.58;
  g.font = `${size}px sans-serif`;
  // Older browsers lack roundRect: plain rectangles then.
  const rounded = (x: number, y: number, w: number, h: number, r: number) => {
    if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r);
    else g.rect(x, y, w, h);
  };
  document_.lines.forEach((line, index) => {
    let x = margin;
    const y = top + row * (index + 0.5);
    for (const token of panelTokens(keyText(line))) {
      if (!token.key) {
        g.fillStyle = '#e8eef0';
        g.font = `${size}px sans-serif`;
        g.fillText(token.text, x, y);
        x += g.measureText(token.text).width;
        continue;
      }
      // Key cap: dark key, light outline, large white label. Bright strokes on dark survive the
      // lighting and the minification of a board seen from afar (dark on white washes out).
      const h = row * 0.86;
      g.font = `bold ${h * 0.68}px sans-serif`;
      const label = g.measureText(token.text).width;
      const w = Math.max(h, label + h * 0.45);
      const r = h * 0.16;
      g.fillStyle = '#05080a';
      g.beginPath();
      rounded(x, y - h / 2 + h * 0.1, w, h, r);
      g.fill();
      g.fillStyle = '#3a454d';
      g.beginPath();
      rounded(x, y - h / 2, w, h * 0.9, r);
      g.fill();
      g.strokeStyle = '#c9d3d8';
      g.lineWidth = Math.max(1, h * 0.07);
      g.stroke();
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.fillText(token.text, x + w / 2, y - h * 0.02);
      g.textAlign = 'left';
      x += w + size * 0.25;
    }
  });
  return canvas;
}

/** A paper document: title and lines of text, legible at a glance (clue-friendly). */
/**
 * Colours of the paper layouts (lot AF-3, docs/77): paper, ink, title ink, and the band or border
 * that gives each poster look its character.
 */
const LAYOUTS: Record<Exclude<DocumentStyle, 'panel'>, { paper: string; ink: string; title: string; accent?: string }> = {
  note: { paper: '#fbf8ef', ink: '#1f2328', title: '#1f2328' },
  title: { paper: '#fbf8ef', ink: '#1f2328', title: '#1f2328' },
  list: { paper: '#fbf8ef', ink: '#1f2328', title: '#1f2328' },
  banner: { paper: '#f7f7f4', ink: '#1f2328', title: '#ffffff', accent: '#2f74d0' },
  boxed: { paper: '#fbf8ef', ink: '#1f2328', title: '#1f2328', accent: '#1f2328' },
  alert: { paper: '#f2c230', ink: '#141414', title: '#141414', accent: '#141414' },
  info: { paper: '#e8f1fb', ink: '#17324f', title: '#1f5fae', accent: '#2f74d0' },
};

/**
 * A paper: a title and up to 12 lines on a sheet sized to the face, in one of the layouts of
 * `DOCUMENT_STYLES` (a note, a centred title, a list, four poster looks, or the dark `panel`).
 */
export function paintDocument(document_: { title: string; lines: readonly string[]; style?: DocumentStyle }, extent: [number, number], resolution = 256) {
  // Large boards (2 m and more) get a sharper picture.
  if (document_.style === 'panel') return paintPanel(document_, extent, Math.max(resolution, Math.max(...extent) >= 2 ? 1024 : 512));
  const style = document_.style ?? 'note';
  const look = LAYOUTS[style];
  const aspect = extent[0] / extent[1];
  const width = Math.max(16, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(16, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  g.fillStyle = look.paper;
  g.fillRect(0, 0, width, height);
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.strokeRect(0.5, 0.5, width - 1, height - 1);
  let margin = width * 0.08;
  let size = Math.min(height * 0.085, width * 0.1);
  let top = margin;
  const centred = style === 'title' || style === 'boxed' || style === 'alert';
  if (style === 'alert') {
    // Yellow and black hatched border, as a danger sign.
    const band = Math.max(3, Math.min(width, height) * 0.06);
    g.save();
    g.beginPath();
    g.rect(0, 0, width, height);
    g.rect(band, band, width - 2 * band, height - 2 * band);
    g.clip('evenodd');
    g.fillStyle = '#141414';
    for (let x = -height; x < width + height; x += band * 2) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x + band, 0);
      g.lineTo(x + band + height, height);
      g.lineTo(x + height, height);
      g.fill();
    }
    g.restore();
    margin += band;
    top = margin;
  } else if (style === 'boxed') {
    const inset = Math.max(3, Math.min(width, height) * 0.05);
    g.strokeStyle = look.accent!;
    g.lineWidth = Math.max(2, inset * 0.4);
    g.strokeRect(inset, inset, width - 2 * inset, height - 2 * inset);
    margin += inset * 0.6;
    top = margin;
  } else if (style === 'banner') {
    // The title on a coloured band across the top.
    const band = Math.max(size * 1.9, height * 0.18);
    g.fillStyle = look.accent!;
    g.fillRect(0, 0, width, band);
    size = Math.min(band * 0.5, width * 0.1);
    g.fillStyle = look.title;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.font = `bold ${size}px sans-serif`;
    g.fillText(document_.title, width / 2, band / 2, width - 2 * margin);
    top = band + margin * 0.8;
  } else if (style === 'title') {
    size = Math.min(height * 0.13, width * 0.14);
  } else if (style === 'info') {
    // A blue disc with an « i » before the title.
    const radius = size * 0.75;
    g.fillStyle = look.accent!;
    g.beginPath();
    g.arc(margin + radius, margin + radius * 0.95, radius, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${radius * 1.4}px Georgia, serif`;
    g.fillText('i', margin + radius, margin + radius * 1.02);
  }
  g.textBaseline = 'top';
  if (style !== 'banner') {
    g.fillStyle = look.title;
    g.font = `bold ${size}px sans-serif`;
    if (centred) {
      g.textAlign = 'center';
      g.fillText(document_.title, width / 2, top, width - 2 * margin);
    } else {
      g.textAlign = 'left';
      const indent = style === 'info' ? size * 1.9 : 0;
      g.fillText(document_.title, margin + indent, top + (style === 'info' ? size * 0.15 : 0), width - 2 * margin - indent);
    }
    if (style === 'boxed') {
      const line = top + size * 1.2;
      g.fillRect(width * 0.3, line, width * 0.4, Math.max(1, size * 0.08));
    }
    top += size * (style === 'info' ? 1.9 : 1.6);
  }
  size = Math.min(height * 0.085, width * 0.1) * 0.72;
  g.fillStyle = look.ink;
  g.font = `${size}px sans-serif`;
  g.textAlign = centred ? 'center' : 'left';
  let y = top;
  for (const line of document_.lines) {
    if (y + size > height - margin) break;
    const shown = style === 'list' && line.trim() ? `• ${line}` : line;
    g.fillText(shown, centred ? width / 2 : margin, y, width - 2 * margin);
    y += size * 1.45;
  }
  return canvas;
}
