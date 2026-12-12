import type { BOARD_BACKGROUNDS, PICTURE_FITS } from '../../content/room';
import { frameColors } from './artworks';

type Board = (typeof BOARD_BACKGROUNDS)[number];
type Frame = keyof typeof frameColors;

/** Base colours of the boards (lot AF-6, answer 242). */
export const boardColors: Record<Board, string> = { white: '#f3f5f4', slate: '#27332e', cork: '#b9874f', canvas: '#ece3cf' };

/** Small seeded noise, so a board looks the same everywhere it is drawn. */
function noise(seed: number) {
  let value = seed;
  return () => (value = (value * 16807) % 2147483647) / 2147483647;
}

/**
 * Paints a board filling the canvas, with its frame: whiteboard (a soft sheen), slate (chalk
 * smudges), cork (grains) or canvas (woven threads). Returns the frame's width in pixels, so what
 * is drawn on the board stays inside it.
 */
export function paintBoard(g: CanvasRenderingContext2D, board: Board | undefined, frame: Frame, width: number, height: number) {
  const border = frame === 'none' ? 0 : Math.round(Math.min(width, height) * (frame === 'paper' ? 0.05 : 0.04));
  if (border) {
    g.fillStyle = frameColors[frame]!;
    g.fillRect(0, 0, width, height);
  }
  const w = width - 2 * border;
  const h = height - 2 * border;
  if (board) {
    g.save();
    g.translate(border, border);
    g.fillStyle = boardColors[board];
    g.fillRect(0, 0, w, h);
    const random = noise(board.length * 7919 + 17);
    if (board === 'white') {
      const sheen = g.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.5)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(200,210,210,0.25)');
      g.fillStyle = sheen;
      g.fillRect(0, 0, w, h);
    } else if (board === 'slate') {
      g.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 6; i++) g.fillRect(random() * w, random() * h, w * (0.2 + random() * 0.3), h * 0.06);
    } else if (board === 'cork') {
      for (let i = 0; i < (w * h) / 40; i++) {
        g.fillStyle = random() < 0.5 ? 'rgba(90,55,25,0.35)' : 'rgba(235,200,150,0.35)';
        g.fillRect(random() * w, random() * h, 1 + random() * 2, 1 + random() * 2);
      }
    } else {
      g.strokeStyle = 'rgba(120,100,70,0.12)';
      g.lineWidth = 1;
      for (let x = 0; x < w; x += 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
      for (let y = 0; y < h; y += 3) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    }
    g.restore();
  }
  if (border && frame !== 'paper') {
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = Math.max(1, border / 4);
    g.strokeRect(border, border, w, h);
  }
  return border;
}

/**
 * An image laid on a surface of `extent` (metres) as `fit` says (lot AF-6): stretched to it,
 * shown whole on the board (margins), or cropped to fill it around `focus` (0 to 1 across and
 * down; the middle by default). Framed by `frame`.
 */
export function fitPicture(image: CanvasImageSource & { width: number | SVGAnimatedLength; height: number | SVGAnimatedLength }, extent: [number, number], options: {
  fit?: (typeof PICTURE_FITS)[number]; focus?: readonly [number, number]; board?: Board; frame?: Frame; resolution?: number;
}) {
  const resolution = options.resolution ?? 256;
  const aspect = extent[0] / extent[1];
  const width = Math.max(16, Math.round(aspect >= 1 ? resolution : resolution * aspect));
  const height = Math.max(16, Math.round(aspect >= 1 ? resolution / aspect : resolution));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const fit = options.fit ?? 'stretch';
  const border = paintBoard(g, options.board ?? (fit === 'fit' ? 'white' : undefined), options.frame ?? 'none', width, height);
  const w = width - 2 * border;
  const h = height - 2 * border;
  const sw = typeof image.width === 'number' ? image.width : image.width.baseVal.value;
  const sh = typeof image.height === 'number' ? image.height : image.height.baseVal.value;
  if (!sw || !sh || fit === 'stretch') {
    g.drawImage(image, border, border, w, h);
    return canvas;
  }
  const source = sw / sh;
  const target = w / h;
  if (fit === 'fit') {
    const [dw, dh] = source > target ? [w, w / source] : [h * source, h];
    g.drawImage(image, border + (w - dw) / 2, border + (h - dh) / 2, dw, dh);
  } else {
    const [cw, ch] = source > target ? [sh * target, sh] : [sw, sw / target];
    const [fx, fy] = options.focus ?? [0.5, 0.5];
    g.drawImage(image, (sw - cw) * fx, (sh - ch) * fy, cw, ch, border, border, w, h);
  }
  return canvas;
}
