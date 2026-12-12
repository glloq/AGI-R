import type { Entity, Mechanism } from '../../content/room';
import type { markingSymbols } from '../../content/surface-materials';
import { paintBoard } from './board';

/**
 * Markings painted on a 2D canvas (symbols, extents): shared by the 3D decals and the Studio's
 * 2D previews, without Three.js (the 2D plan never downloads the renderer, docs/32 § 9, N2).
 */
export type Decal = Extract<Mechanism, { type: 'decal' }>;

/** Albedo of superimposition screens (sRGB hex). */
export const SCREEN_GREY = 0x707070;
type Symbol = (typeof markingSymbols)[number];

/** Painted size of a marking: the two box axes across its facing direction (width, height). */
export function decalExtent(entity: Pick<Entity, 'size'>, facing: Decal['facing']): [number, number] {
  const [w, h, d] = entity.size;
  if (facing[1] === 'x') return [d, h];
  if (facing[1] === 'y') return [w, d];
  return [w, h];
}

/** Symbols drawn in a unit square (-1..1, y down), stroked and filled with the marking colour. */
const symbols: Record<Symbol, (g: CanvasRenderingContext2D) => void> = {
  arrow(g) { g.moveTo(-0.8, 0.25); g.lineTo(0.1, 0.25); g.lineTo(0.1, 0.65); g.lineTo(0.85, 0); g.lineTo(0.1, -0.65); g.lineTo(0.1, -0.25); g.lineTo(-0.8, -0.25); g.closePath(); g.fill(); },
  circle(g) { g.arc(0, 0, 0.75, 0, Math.PI * 2); g.stroke(); },
  cross(g) { g.moveTo(-0.7, -0.7); g.lineTo(0.7, 0.7); g.moveTo(0.7, -0.7); g.lineTo(-0.7, 0.7); g.stroke(); },
  triangle(g) { g.moveTo(0, -0.8); g.lineTo(0.8, 0.65); g.lineTo(-0.8, 0.65); g.closePath(); g.stroke(); },
  square(g) { g.rect(-0.7, -0.7, 1.4, 1.4); g.stroke(); },
  star(g) {
    for (let i = 0; i < 10; i++) {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 ? 0.36 : 0.85;
      g.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    }
    g.closePath();
    g.fill();
  },
  eye(g) {
    g.moveTo(-0.85, 0); g.quadraticCurveTo(0, -0.8, 0.85, 0); g.quadraticCurveTo(0, 0.8, -0.85, 0); g.stroke();
    g.beginPath(); g.arc(0, 0, 0.25, 0, Math.PI * 2); g.fill();
  },
  key(g) {
    g.arc(-0.45, 0, 0.3, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-0.15, 0); g.lineTo(0.85, 0); g.moveTo(0.55, 0); g.lineTo(0.55, 0.3); g.moveTo(0.8, 0); g.lineTo(0.8, 0.25); g.stroke();
  },
  bolt(g) { g.moveTo(0.15, -0.9); g.lineTo(-0.5, 0.1); g.lineTo(-0.05, 0.1); g.lineTo(-0.2, 0.9); g.lineTo(0.5, -0.15); g.lineTo(0.05, -0.15); g.closePath(); g.fill(); },
  wave(g) {
    for (const offset of [-0.35, 0.35]) {
      g.moveTo(-0.85, offset);
      for (let x = -0.85; x <= 0.85; x += 0.05) g.lineTo(x, offset + Math.sin(x * Math.PI * 2) * 0.18);
    }
    g.stroke();
  },
};

/**
 * Paints a text or symbol marking on a transparent canvas sized to the painted area (at most
 * `resolution` pixels on its long side), so letters keep their proportions on any surface.
 */
/** System font families only: nothing is downloaded (docs/03). Sans stays the pre-v15 look. */
const textFamilies = {
  sans: 'sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: '"Courier New", Courier, monospace',
  // v94 (lot AF-3, answer 241): narrow letters for signs, a handwriting for notes and boards.
  condensed: '"Arial Narrow", "Roboto Condensed", "Liberation Sans Narrow", "DejaVu Sans Condensed", sans-serif',
  hand: '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Comic Neue", cursive',
} as const;
const LINE_SPACING = 1.15;

/**
 * Text of a display (v15): up to 4 lines, as large as fits the face (times `size`), in the
 * entity colour, over an optional plate. One line without a style is drawn as before v15.
 */
function paintText(g: CanvasRenderingContext2D, text: string, style: Decal['textStyle'], color: string, width: number, height: number) {
  const lines = text.split('\n');
  if (style?.background) {
    g.fillStyle = style.background;
    g.fillRect(0, 0, width, height);
  }
  const font = (size: number) => `${style?.bold === false ? 400 : 700} ${size}px ${textFamilies[style?.font ?? 'sans']}`;
  let size = height * 0.8 / (lines.length * LINE_SPACING - (LINE_SPACING - 1));
  g.font = font(size);
  const widest = Math.max(...lines.map(line => g.measureText(line).width));
  if (widest > width * 0.92) size *= width * 0.92 / widest;
  size *= style?.size ?? 1;
  g.font = font(size);
  const align = style?.align ?? 'center';
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  const x = align === 'left' ? width * 0.04 : align === 'right' ? width * 0.96 : width / 2;
  const top = height / 2 - (lines.length - 1) * size * LINE_SPACING / 2;
  lines.forEach((line, index) => g.fillText(line, x, top + index * size * LINE_SPACING));
}

export function paintMarking(marking: Decal, color: string, extent: [number, number], resolution = 256) {
  const aspect = extent[0] / extent[1];
  const width = Math.max(16, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(16, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  // A board behind (lot AF-6): its frame, then what is written on it, inside the frame.
  const border = marking.board ? paintBoard(g, marking.board, marking.frame, width, height) : 0;
  g.translate(border, border);
  const w = width - 2 * border;
  const h = height - 2 * border;
  g.fillStyle = g.strokeStyle = color;
  g.lineJoin = g.lineCap = 'round';
  if (marking.content === 'text' && marking.text) {
    paintText(g, marking.text, marking.textStyle, color, w, h);
  } else if (marking.content === 'symbol' && marking.symbol) {
    const unit = Math.min(w, h) / 2;
    g.translate(w / 2, h / 2);
    g.scale(unit, unit);
    g.lineWidth = 0.16;
    g.beginPath();
    symbols[marking.symbol](g);
  }
  return canvas;
}

