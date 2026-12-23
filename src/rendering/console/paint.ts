import { consoleFaces } from '../../content/console-faces';
import type { ClipId } from '../../content/screen-clips';
import type { ScreenView } from '../../runtime/console-screen';
import { paintFace } from './face-painter';
import type { paintArtwork } from '../surfaces/artworks';
import type { artworkIds } from '../../content/surface-materials';

/** Draws a face centred on (cx, cy), `size` being half its width in pixels. */
export type FacePainter = (g: CanvasRenderingContext2D, cx: number, cy: number, size: number, color: string) => void;

/** Draws one picture of an animation (lot PROJ-1); `ink`: in that colour only, absent: its own colours. */
export type ClipPainter = (g: CanvasRenderingContext2D, clip: ClipId, frame: number, width: number, height: number, ink: string | undefined) => void;

/** Draws a picture of the catalogue (`surfaces/artworks.ts`), given by who shows one: the game loads it on demand. */
export type ArtworkPainter = typeof paintArtwork;

const PHOSPHOR = '#a6ff3a';
const BACKGROUND = '#041a0b';

/**
 * Paints one console screen view into a canvas (256 × 176 in the room). Shared by the screen in
 * the 3D view and the console focus panel: both show the same pixels from the same function.
 * `scanlines: false` is the panel's readable mode (scanlines must never hide a clue). `face`, when
 * given, draws the face instead of the discrete painter (the animated face of lot TF-1).
 */
export function paintConsoleScreen(canvas: HTMLCanvasElement, view: ScreenView, scanlines = true, face?: FacePainter, colours: { readonly ink: string; readonly background: string } = { ink: PHOSPHOR, background: BACKGROUND }, clip?: ClipPainter, artwork?: ArtworkPainter) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const { width, height } = canvas;
  g.fillStyle = view.mode === 'off' ? '#0b0f0c' : colours.background;
  g.fillRect(0, 0, width, height);
  if (view.mode === 'off') {
    // A dark glass with a faint reflection: the console is visibly off, not missing.
    g.fillStyle = 'rgba(255,255,255,0.06)';
    g.beginPath();
    g.ellipse(width * 0.3, height * 0.28, width * 0.22, height * 0.1, -0.4, 0, Math.PI * 2);
    g.fill();
  } else if (view.mode === 'boot') {
    paintLogo(g, width, height);
  } else if (view.mode === 'scores') {
    paintScores(g, view.title ?? '', view.rows ?? [], width, height, colours.ink);
  } else if (view.mode === 'clip') {
    // Lot PROJ-1: dark until the painters of the animations are there (`ConsoleScreen` loads them).
    if (view.clip) clip?.(g, view.clip, view.frame ?? 0, width, height, view.colour ? undefined : colours.ink);
  } else if (view.mode === 'image' && view.image) {
    // Dark until the pictures' module is there (`ConsoleScreen` loads it).
    if (artwork) paintPicture(artwork, g, view.image as (typeof artworkIds)[number], view.colour ?? false, view.title, width, height);
  } else {
    const compact = view.mode === 'disk' || view.text !== undefined;
    const [cx, cy, size] = [width / 2, compact ? height * 0.36 : height / 2, compact ? height * 0.28 : height * 0.4];
    // A wide screen keeps the face its height allows (lot Z-2: any screen of the kit).
    const fitted = Math.min(size, width * 0.4);
    if (face) face(g, cx, cy, fitted, colours.ink);
    else if (view.face) paintFace(g, consoleFaces[view.face], cx, cy, fitted, colours.ink);
    g.fillStyle = colours.ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (view.title) {
      g.font = 'bold 17px monospace';
      g.fillText(view.title.toUpperCase(), width / 2, height * 0.72, width * 0.9);
    }
    if (view.text) {
      g.font = '14px monospace';
      g.fillText(view.text, width / 2, height * (view.title ? 0.86 : 0.8), width * 0.92);
    }
  }
  // Original-colour pictures are shown sharp: scanlines must never hide a colour clue.
  if (scanlines && view.mode !== 'off' && !((view.mode === 'image' || view.mode === 'clip') && view.colour)) {
    // Scanlines: cheap and drawn once per change, not a post-process.
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < height; y += 3) g.fillRect(0, y, width, 1);
  }
}

/**
 * A floppy picture under a title band. In CRT mode the picture keeps its contrast in phosphor
 * green (luminance only); `colour` keeps the original colours when a clue depends on them.
 */
function paintPicture(paintArtwork: ArtworkPainter, g: CanvasRenderingContext2D, image: (typeof artworkIds)[number], colour: boolean, title: string | undefined, width: number, height: number) {
  const band = title ? 22 : 0;
  const box = { w: width - 16, h: height - band - 12 };
  const picture = paintArtwork(image, [box.w, box.h], 'none', Math.max(box.w, box.h));
  const scale = Math.min(box.w / picture.width, box.h / picture.height);
  const w = picture.width * scale;
  const h = picture.height * scale;
  const x = (width - w) / 2;
  const y = band + 6 + (box.h - h) / 2;
  if (colour) g.drawImage(picture, x, y, w, h);
  else {
    // Luminance to phosphor: each pixel becomes a shade of the console green.
    const pixels = picture.getContext('2d')?.getImageData(0, 0, picture.width, picture.height);
    if (pixels) {
      const [r, gr, b] = [0xa6, 0xff, 0x3a];
      for (let i = 0; i < pixels.data.length; i += 4) {
        const l = (0.3 * pixels.data[i]! + 0.59 * pixels.data[i + 1]! + 0.11 * pixels.data[i + 2]!) / 255;
        pixels.data[i] = 4 + l * (r - 4);
        pixels.data[i + 1] = 26 + l * (gr - 26);
        pixels.data[i + 2] = 11 + l * (b - 11);
      }
      picture.getContext('2d')!.putImageData(pixels, 0, 0);
    }
    g.drawImage(picture, x, y, w, h);
  }
  if (title) {
    g.fillStyle = PHOSPHOR;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'bold 15px monospace';
    g.fillText(title.toUpperCase(), width / 2, 13, width * 0.9);
  }
}

/**
 * A score board (lot Z-13): its title over a rule, then one row per line, the label on the left
 * and the value on the right, sized to the canvas (9 rows fit).
 */
function paintScores(g: CanvasRenderingContext2D, title: string, rows: readonly (readonly [string, string])[], width: number, height: number, ink: string) {
  const margin = Math.round(width * 0.05);
  const band = Math.round(height * 0.16);
  const row = (height - band - 8) / Math.max(9, rows.length);
  g.fillStyle = g.strokeStyle = ink;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.font = `bold ${Math.round(band * 0.62)}px monospace`;
  g.fillText(title.toUpperCase(), width / 2, band / 2 + 2, width - 2 * margin);
  g.globalAlpha = 0.6;
  g.fillRect(margin, band, width - 2 * margin, 2);
  g.globalAlpha = 1;
  g.font = `${Math.round(row * 0.68)}px monospace`;
  rows.forEach(([label, value], index) => {
    const y = band + 6 + row * (index + 0.5);
    g.textAlign = 'right';
    g.fillText(value, width - margin, y);
    const room = Math.max(10, width - 2 * margin - g.measureText(value).width - 8);
    g.textAlign = 'left';
    g.globalAlpha = label.startsWith('·') ? 0.75 : 1;
    g.fillText(label, margin, y, room);
    g.globalAlpha = 1;
  });
}

/** Boot logo: « AGI » over a large « R », an orbit arc and a star, in phosphor green. */
function paintLogo(g: CanvasRenderingContext2D, width: number, height: number) {
  g.fillStyle = g.strokeStyle = PHOSPHOR;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = 'italic 900 40px sans-serif';
  g.fillText('AGI', width * 0.46, height * 0.3);
  g.font = 'italic 900 78px sans-serif';
  g.fillText('R', width * 0.48, height * 0.66);
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.ellipse(width * 0.48, height * 0.52, width * 0.34, height * 0.2, -0.35, 0.5, 2.2);
  g.stroke();
  g.beginPath();
  g.ellipse(width * 0.48, height * 0.52, width * 0.34, height * 0.2, -0.35, 3.6, 5.4);
  g.stroke();
  const [sx, sy, r] = [width * 0.8, height * 0.5, 13];
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 - Math.PI / 2;
    const radius = i % 2 ? r * 0.3 : r;
    g.lineTo(sx + Math.cos(angle) * radius, sy + Math.sin(angle) * radius);
  }
  g.closePath();
  g.fill();
}
