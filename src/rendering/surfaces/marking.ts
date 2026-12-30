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
export function decalExtent(entity: Pick<Entity, 'size' | 'yaw'>, facing: Decal['facing']): [number, number] {
  const [w, h, d] = entity.size;
  if (facing[1] === 'x') return [d, h];
  // On a floor or a ceiling the picture turns with its object: a quarter turn swaps its sides.
  if (facing[1] === 'y') return (entity.yaw ?? 0) % 2 ? [d, w] : [w, d];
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
  // Lot AF-7 (docs/77): signs. Filled shapes in the marking colour; holes are cut out
  // (destination-out) so the plate behind, if any, shows through.
  exit(g) {
    // A person running towards a door on the right.
    g.arc(-0.2, -0.62, 0.15, 0, Math.PI * 2); g.fill();
    g.lineWidth = 0.17; g.beginPath();
    g.moveTo(-0.3, -0.4); g.lineTo(-0.1, 0.1); g.lineTo(0.2, 0.3); g.lineTo(0.15, 0.75);
    g.moveTo(-0.1, 0.1); g.lineTo(-0.45, 0.35); g.lineTo(-0.7, 0.3);
    g.moveTo(-0.6, -0.15); g.lineTo(-0.3, -0.4); g.lineTo(0.05, -0.25); g.lineTo(0.2, -0.05);
    g.stroke();
    g.lineWidth = 0.1; g.strokeRect(0.42, -0.75, 0.4, 1.5);
  },
  wc(g) {
    for (const [x, skirt] of [[-0.42, false], [0.42, true]] as const) {
      g.beginPath(); g.arc(x, -0.6, 0.14, 0, Math.PI * 2); g.fill();
      g.beginPath();
      if (skirt) { g.moveTo(x - 0.1, -0.4); g.lineTo(x + 0.1, -0.4); g.lineTo(x + 0.3, 0.25); g.lineTo(x - 0.3, 0.25); }
      else g.rect(x - 0.2, -0.4, 0.4, 0.65);
      g.fill();
      g.fillRect(x - 0.17, 0.2, 0.13, 0.6); g.fillRect(x + 0.04, 0.2, 0.13, 0.6);
    }
    g.fillRect(-0.03, -0.8, 0.06, 1.6);
  },
  info(g) {
    g.arc(0, 0, 0.85, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(0, -0.45, 0.13, 0, Math.PI * 2); g.fill();
    g.fillRect(-0.11, -0.2, 0.22, 0.7); g.fillRect(-0.25, 0.42, 0.5, 0.1);
    g.globalCompositeOperation = 'source-over';
  },
  warning(g) {
    g.lineWidth = 0.12;
    g.moveTo(0, -0.82); g.lineTo(0.88, 0.72); g.lineTo(-0.88, 0.72); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(-0.08, -0.35); g.lineTo(0.08, -0.35); g.lineTo(0.04, 0.25); g.lineTo(-0.04, 0.25); g.closePath(); g.fill();
    g.beginPath(); g.arc(0, 0.45, 0.09, 0, Math.PI * 2); g.fill();
  },
  'no-entry'(g) {
    g.arc(0, 0, 0.85, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.fillRect(-0.6, -0.15, 1.2, 0.3);
    g.globalCompositeOperation = 'source-over';
  },
  forbidden(g) {
    g.lineWidth = 0.18;
    g.arc(0, 0, 0.75, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(-0.53, -0.53); g.lineTo(0.53, 0.53); g.stroke();
  },
  'first-aid'(g) { g.rect(-0.22, -0.75, 0.44, 1.5); g.rect(-0.75, -0.22, 1.5, 0.44); g.fill(); },
  fire(g) {
    g.moveTo(0, -0.85);
    g.bezierCurveTo(0.55, -0.3, 0.7, 0.1, 0.55, 0.45);
    g.bezierCurveTo(0.4, 0.8, -0.4, 0.8, -0.55, 0.45);
    g.bezierCurveTo(-0.7, 0.1, -0.35, -0.1, -0.2, -0.45);
    g.bezierCurveTo(-0.1, -0.2, 0.05, -0.15, 0, -0.85);
    g.fill();
  },
  'arrow-up'(g) { g.moveTo(-0.25, 0.8); g.lineTo(-0.25, -0.1); g.lineTo(-0.65, -0.1); g.lineTo(0, -0.85); g.lineTo(0.65, -0.1); g.lineTo(0.25, -0.1); g.lineTo(0.25, 0.8); g.closePath(); g.fill(); },
  stairs(g) {
    g.moveTo(-0.85, 0.8);
    for (let step = 0; step < 4; step++) { g.lineTo(-0.85 + step * 0.425, 0.8 - (step + 1) * 0.4); g.lineTo(-0.85 + (step + 1) * 0.425, 0.8 - (step + 1) * 0.4); }
    g.lineTo(0.85, 0.8); g.closePath(); g.fill();
  },
  elevator(g) {
    g.lineWidth = 0.1; g.strokeRect(-0.75, -0.85, 1.5, 1.7);
    g.beginPath(); g.moveTo(0, -0.65); g.lineTo(0.4, -0.15); g.lineTo(-0.4, -0.15); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(0, 0.65); g.lineTo(0.4, 0.15); g.lineTo(-0.4, 0.15); g.closePath(); g.fill();
  },
  bell(g) {
    g.moveTo(-0.7, 0.35); g.quadraticCurveTo(-0.7, -0.55, 0, -0.55); g.quadraticCurveTo(0.7, -0.55, 0.7, 0.35); g.closePath(); g.fill();
    g.fillRect(-0.85, 0.4, 1.7, 0.14);
    g.beginPath(); g.arc(0, -0.65, 0.1, 0, Math.PI * 2); g.fill();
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

/** An eye chart: each line this share of the one above. */
const TAPER = 0.66;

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
  const share = lines.map((_, index) => (style?.taper ? TAPER ** index : 1));
  // Heights of the lines in letters of the first one, the space under each included.
  const tall = share.reduce((sum, own) => sum + own * LINE_SPACING, 0) - (LINE_SPACING - 1) * share.at(-1)!;
  let size = height * 0.8 / tall;
  g.font = font(size);
  const widest = Math.max(...lines.map((line, index) => g.measureText(line).width * share[index]!));
  if (widest > width * 0.92) size *= width * 0.92 / widest;
  size *= style?.size ?? 1;
  g.font = font(size);
  const align = style?.align ?? 'center';
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = color;
  const x = align === 'left' ? width * 0.04 : align === 'right' ? width * 0.96 : width / 2;
  if (!style?.taper) {
    const top = height / 2 - (lines.length - 1) * size * LINE_SPACING / 2;
    lines.forEach((line, index) => g.fillText(line, x, top + index * size * LINE_SPACING));
    return;
  }
  let y = height / 2 - tall * size / 2;
  lines.forEach((line, index) => {
    const own = size * share[index]!;
    g.font = font(own);
    g.fillText(line, x, y + own / 2);
    y += own * LINE_SPACING;
  });
}

/** Height of the letters a text aims at in its picture (px): under about 15, words turn to dots. */
const LETTER_PIXELS = 32;
/** Beyond this many pixels a metre, a picture shows no more than the player can see. */
const TEXT_DENSITY = 600;

/**
 * Pixels along the long side of a text's picture for its letters to be read, between `least` and
 * `most`. A long, low sign shown at a fixed width would leave its lines a few pixels high.
 */
export function textResolution(marking: Decal, extent: readonly [number, number], least: number, most: number) {
  if (marking.content !== 'text' || !marking.text) return least;
  const [width, height] = extent;
  const lines = marking.text.split('\n');
  // The two limits of `paintText`: the lines' height, and the widest line (a letter is about half as wide as high).
  const byHeight = LETTER_PIXELS * (lines.length * LINE_SPACING - (LINE_SPACING - 1)) / 0.8 * Math.max(1, width / height);
  const byWidth = LETTER_PIXELS * 0.5 * Math.max(...lines.map(line => line.length)) / 0.92 * Math.max(1, height / width);
  return Math.round(Math.max(least, Math.min(most, Math.max(width, height) * TEXT_DENSITY, Math.max(byHeight, byWidth))));
}

export function paintMarking(marking: Decal, color: string, extent: [number, number], resolution = 256) {
  const aspect = extent[0] / extent[1];
  const width = Math.max(16, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(16, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // A Lab tile (64 px at most) is read back at once: kept off the graphics card, or the read waits for the room's picture.
  const g = canvas.getContext('2d', { willReadFrequently: resolution <= 64 });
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
    // A plate behind the sign (lot AF-7): its own colour, the sign in the marking colour on it.
    const background = marking.board ? undefined : marking.textStyle?.background;
    if (background) {
      g.fillStyle = background;
      g.beginPath();
      if (typeof g.roundRect === 'function') g.roundRect(0, 0, w, h, Math.min(w, h) * 0.12); else g.rect(0, 0, w, h);
      g.fill();
      g.fillStyle = color;
    }
    const unit = Math.min(w, h) / 2 * (background ? 0.8 : 1);
    g.translate(w / 2, h / 2);
    g.scale(unit, unit);
    g.lineWidth = 0.16;
    g.beginPath();
    symbols[marking.symbol](g);
  }
  return canvas;
}

