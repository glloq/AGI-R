import type { ClipId } from '../../content/screen-clips';
import { CLIP_RATE } from '../../content/screen-clips';

/**
 * Painters of the animations of flat screens and projectors (lot PROJ-1, docs/135): one picture
 * from its number, nothing kept between two of them, so every loop is the same on every machine.
 * Loaded with the first animation shown.
 */
type Painter = (g: CanvasRenderingContext2D, frame: number, w: number, h: number) => void;

/** A stable number from 0 to 1 for an index (no Math.random: the same picture everywhere). */
const noise = (n: number) => { const value = Math.sin(n * 127.1 + 311.7) * 43758.5453; return value - Math.floor(value); };
const TAU = Math.PI * 2;

const fill = (g: CanvasRenderingContext2D, color: string, w: number, h: number) => { g.fillStyle = color; g.fillRect(0, 0, w, h); };
const dot = (g: CanvasRenderingContext2D, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

const painters: Record<ClipId, Painter> = {
  // 5, 4, 3, 2, 1: the hand sweeps once a second.
  countdown(g, frame, w, h) {
    fill(g, '#b9b2a0', w, h);
    const [cx, cy, r] = [w / 2, h / 2, h * 0.42];
    const turn = (frame % CLIP_RATE) / CLIP_RATE;
    g.fillStyle = '#8f8876';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, w, -TAU / 4, -TAU / 4 + turn * TAU);
    g.fill();
    g.strokeStyle = '#26231c';
    g.lineWidth = Math.max(1, h * 0.012);
    g.beginPath();
    g.moveTo(0, cy); g.lineTo(w, cy); g.moveTo(cx, 0); g.lineTo(cx, h);
    g.stroke();
    for (const k of [1, 0.88]) { g.beginPath(); g.arc(cx, cy, r * k, 0, TAU); g.stroke(); }
    g.fillStyle = '#17150f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${Math.round(h * 0.6)}px sans-serif`;
    g.fillText(String(5 - Math.floor(frame / CLIP_RATE) % 5), cx, cy + h * 0.03);
    // A scratch and a speck of dust, elsewhere on each picture.
    g.fillRect(noise(frame) * w, 0, 1, h);
    dot(g, noise(frame + 9) * w, noise(frame + 5) * h, h * 0.012);
  },
  // R-01's little cousin drives past, in front of hills that go by.
  robot(g, frame, w, h) {
    fill(g, '#8fd3f2', w, h);
    g.fillStyle = '#ffe27a';
    dot(g, w * 0.82, h * 0.2, h * 0.09);
    const ground = h * 0.78;
    g.fillStyle = '#6fb36a';
    for (let i = -1; i < 4; i++) dot(g, (i + 1 - (frame % 48) / 48) * w * 0.4, ground + h * 0.18, h * 0.36);
    g.fillStyle = '#4c8a4e';
    g.fillRect(0, ground, w, h - ground);
    g.fillStyle = '#d9e8c9';
    for (let i = 0; i < 9; i++) g.fillRect((((i * 16 - frame * 4) % 144) + 144) % 144 / 144 * w * 1.15 - w * 0.08, h * 0.9, w * 0.05, h * 0.02);
    const [x, y, s] = [w * 0.44, ground + h * 0.06 - (frame % 4 === 1 ? h * 0.015 : 0), h * 0.3];
    g.fillStyle = '#2b3238';
    g.beginPath(); g.roundRect(x - s * 0.55, y - s * 0.32, s * 1.1, s * 0.34, s * 0.16); g.fill();
    g.fillStyle = '#8d979e';
    for (const k of [-0.34, 0, 0.34]) dot(g, x + k * s, y - s * 0.15, s * 0.09);
    g.fillStyle = '#e8743b';
    g.beginPath(); g.roundRect(x - s * 0.38, y - s * 0.82, s * 0.76, s * 0.5, s * 0.08); g.fill();
    g.fillStyle = '#e8eef0';
    g.beginPath(); g.roundRect(x - s * 0.3, y - s * 1.32, s * 0.7, s * 0.44, s * 0.12); g.fill();
    g.fillStyle = '#17313d';
    const blink = frame % 24 === 0;
    for (const k of [0.02, 0.24]) { if (blink) g.fillRect(x + (k - 0.06) * s, y - s * 1.1, s * 0.12, s * 0.03); else dot(g, x + k * s, y - s * 1.1, s * 0.08); }
  },
  'test-card'(g, frame, w, h) {
    const bars = ['#e6e6e6', '#d9d23c', '#3cc9d9', '#45c23f', '#c94ac2', '#cc3b33', '#3447c4'];
    bars.forEach((color, i) => { g.fillStyle = color; g.fillRect(Math.floor(i * w / 7), 0, Math.ceil(w / 7) + 1, h * 0.7); });
    for (let i = 0; i < 12; i++) { const v = Math.round(i / 11 * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.floor(i * w / 12), h * 0.7, Math.ceil(w / 12) + 1, h * 0.12); }
    g.fillStyle = '#101417';
    g.fillRect(0, h * 0.82, w, h * 0.18);
    g.fillStyle = '#e6e6e6';
    g.fillRect(((frame * 3) % 100) / 100 * w, h * 0.86, w * 0.08, h * 0.1);
    dot(g, w / 2, h * 0.38, h * 0.2);
    g.fillStyle = '#101417';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${Math.round(h * 0.13)}px sans-serif`;
    g.fillText('AGI-R', w / 2, h * 0.39);
  },
  snow(g, frame, w, h) {
    fill(g, '#50565a', w, h);
    const cell = Math.max(2, Math.round(h / 48));
    for (let y = 0, n = frame * 7919; y < h; y += cell) for (let x = 0; x < w; x += cell * 2, n++) {
      const v = noise(n);
      if (v > 0.45) { const l = Math.round(v * 255); g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x, y, cell * (v > 0.75 ? 2 : 1), cell); }
    }
    g.fillStyle = 'rgba(230,238,240,.28)';
    g.fillRect(0, (frame * 5 % 120) / 100 * h - h * 0.1, w, h * 0.08);
  },
  radar(g, frame, w, h) {
    fill(g, '#04140c', w, h);
    const [cx, cy, r] = [w / 2, h / 2, h * 0.45];
    const angle = frame / 32 * TAU;
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(70,230,130,${0.32 * (1 - i / 12)})`;
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, angle - (i + 1) * 0.09, angle - i * 0.09); g.fill();
    }
    g.strokeStyle = '#2f9e5c';
    g.lineWidth = Math.max(1, h * 0.008);
    for (const k of [1, 0.66, 0.33]) { g.beginPath(); g.arc(cx, cy, r * k, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
    for (let i = 0; i < 5; i++) {
      const at = noise(i + 3) * TAU;
      // Lit as the beam passes, then fading for a turn.
      const age = (((angle - at) % TAU) + TAU) % TAU / TAU;
      g.fillStyle = `rgba(190,255,200,${Math.max(0.08, 1 - age * 1.4)})`;
      dot(g, cx + Math.cos(at) * r * (0.3 + 0.6 * noise(i + 20)), cy + Math.sin(at) * r * (0.3 + 0.6 * noise(i + 20)), h * 0.022);
    }
  },
  wave(g, frame, w, h) {
    fill(g, '#06131a', w, h);
    g.strokeStyle = '#1d4250';
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < 10; i++) { g.moveTo(i * w / 10, 0); g.lineTo(i * w / 10, h); }
    for (let i = 1; i < 6; i++) { g.moveTo(0, i * h / 6); g.lineTo(w, i * h / 6); }
    g.stroke();
    g.strokeStyle = '#6fe3ff';
    g.lineWidth = Math.max(1.5, h * 0.018);
    g.beginPath();
    for (let i = 0; i <= 80; i++) {
      const x = i / 80;
      const t = frame / 32 * TAU;
      const y = Math.sin(x * TAU * 3 + t) * (0.6 + 0.4 * Math.sin(t)) + 0.35 * Math.sin(x * TAU * 7 - 2 * t);
      g.lineTo(x * w, h / 2 - y * h * 0.27);
    }
    g.stroke();
  },
  stars(g, frame, w, h) {
    fill(g, '#03050d', w, h);
    for (let i = 0; i < 70; i++) {
      const z = 1 - (((frame / 40 + noise(i)) % 1));
      const turn = noise(i + 100) * TAU;
      const away = (0.05 + 0.5 * noise(i + 200)) / Math.max(0.08, z);
      const [x, y] = [w / 2 + Math.cos(turn) * away * h * 0.6, h / 2 + Math.sin(turn) * away * h * 0.6];
      g.fillStyle = `rgba(${i % 5 ? '225,235,255' : '255,214,160'},${1 - z * 0.8})`;
      dot(g, x, y, h * 0.004 + (1 - z) * h * 0.012);
    }
  },
  rain(g, frame, w, h) {
    fill(g, '#02110a', w, h);
    const cell = Math.max(6, Math.round(h / 14));
    g.font = `bold ${cell}px monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'top';
    const rows = Math.ceil(h / cell);
    for (let column = 0; column * cell < w; column++) {
      const length = 5 + Math.floor(noise(column) * 7);
      const loop = rows + length + 4;
      const head = Math.floor(frame * (0.35 + 0.5 * noise(column + 50)) + noise(column + 99) * loop) % loop;
      for (let i = 0; i < length; i++) {
        const row = head - i;
        if (row < 0 || row >= rows) continue;
        g.fillStyle = i ? `rgba(90,230,130,${1 - i / length})` : '#d8ffe0';
        g.fillText('01AGIR<>+=*7'[Math.floor(noise(column * 31 + row) * 12)]!, (column + 0.5) * cell, row * cell);
      }
    }
  },
  // The slides of a standing meeting (lot USINE-1): five of them, four seconds each, all good news.
  results(g, frame, w, h) {
    const HOLD = 4 * CLIP_RATE;
    const slide = Math.floor(frame / HOLD) % 5;
    const t = (frame % HOLD) / HOLD;
    const grow = Math.min(1, t * 1.8);
    const [navy, green, gold, pale] = ['#10263a', '#38d27a', '#ffc93c', '#eef4f7'];
    const words = (value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center') => {
      g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
      g.font = `bold ${Math.round(h * size)}px sans-serif`;
      g.fillText(value, w * x, h * y, w * 0.92);
    };
    /** An arrow up, its foot at (x, y). */
    const up = (x: number, y: number, tall: number, color: string) => {
      const [cx, foot, a] = [w * x, h * y, h * tall];
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(cx, foot - a); g.lineTo(cx + a * 0.42, foot - a * 0.52); g.lineTo(cx + a * 0.18, foot - a * 0.52); g.lineTo(cx + a * 0.18, foot);
      g.lineTo(cx - a * 0.18, foot); g.lineTo(cx - a * 0.18, foot - a * 0.52); g.lineTo(cx - a * 0.42, foot - a * 0.52);
      g.fill();
    };
    fill(g, slide === 4 ? green : navy, w, h);
    if (slide < 4) words(['RENDEMENT', 'PRODUCTION', 'ARGENT GAGNÉ', 'PALETTES LIVRÉES'][slide]!, 0.5, 0.13, 0.12, pale);
    if (slide === 0) {
      // The curve climbs, its arrow at the end.
      const at = (k: number) => [0.1 + 0.72 * k, 0.86 - 0.56 * k * k - 0.03 * Math.sin(k * 14)] as const;
      g.strokeStyle = '#38526a'; g.lineWidth = Math.max(1, h * 0.008);
      g.beginPath(); g.moveTo(w * 0.08, h * 0.26); g.lineTo(w * 0.08, h * 0.9); g.lineTo(w * 0.94, h * 0.9); g.stroke();
      g.strokeStyle = green; g.lineWidth = h * 0.035; g.lineJoin = 'round';
      g.beginPath();
      for (let i = 0; i <= 30 * grow; i++) { const [x, y] = at(i / 30); g.lineTo(x * w, y * h); }
      g.stroke();
      const [x, y] = at(Math.floor(30 * grow) / 30);
      up(x + 0.02, y + 0.03, 0.2, green);
      words(`+ ${Math.round(38 * grow)} %`, 0.32, 0.4, 0.17, gold);
    } else if (slide === 1) {
      for (let i = 0; i < 6; i++) {
        const tall = (0.14 + i * 0.09) * Math.max(0, Math.min(1, t * 3.6 - i * 0.28));
        g.fillStyle = i === 5 ? gold : green;
        g.fillRect(w * (0.1 + i * 0.115), h * (0.88 - tall), w * 0.08, h * tall);
      }
      up(0.86, 0.84 - 0.05 * Math.abs(Math.sin(frame / 3)), 0.5, green);
    } else if (slide === 2) {
      // Coins fall on their piles while the sum runs up.
      for (let i = 0; i < 4; i++) {
        const count = Math.floor((i + 2) * 1.6 * grow);
        for (let k = 0; k <= count; k++) {
          g.fillStyle = k % 2 ? '#d99a1c' : gold;
          g.beginPath(); g.ellipse(w * (0.16 + i * 0.12), h * (0.86 - k * 0.046), w * 0.05, h * 0.04, 0, 0, TAU); g.fill();
        }
      }
      words(`${Math.round(1250 * grow) * 1000} €`.replace(/\B(?=(\d{3})+(?!\d))/g, ' '), 0.5, 0.32, 0.17, gold);
      up(0.84, 0.88, 0.4, green);
    } else if (slide === 3) {
      words(String(Math.round(999 * grow)), 0.5, 0.48, 0.38, green);
      words('ZÉRO ARRÊT · ZÉRO CASSE', 0.5, 0.84, 0.09, pale);
    } else {
      const [cx, cy, r] = [w * 0.5, h * 0.36, h * (0.24 + 0.015 * Math.sin(frame))];
      g.fillStyle = gold; dot(g, cx, cy, r);
      g.fillStyle = navy; dot(g, cx - r * 0.35, cy - r * 0.2, r * 0.11); dot(g, cx + r * 0.35, cy - r * 0.2, r * 0.11);
      g.strokeStyle = navy; g.lineWidth = r * 0.12; g.beginPath(); g.arc(cx, cy, r * 0.58, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
      words(`ON EST BIEN${'N'.repeat(1 + Math.floor(t * 5))} !`, 0.5, 0.82, 0.15, navy);
    }
  },
};

/** One picture of an animation, in its colours or in one ink (its own light, tinted). */
export function paintClip(g: CanvasRenderingContext2D, clip: ClipId, frame: number, width: number, height: number, ink?: string) {
  g.save();
  painters[clip](g, frame, width, height);
  if (ink) {
    g.globalCompositeOperation = 'color';
    g.fillStyle = ink;
    g.fillRect(0, 0, width, height);
  }
  g.restore();
}
