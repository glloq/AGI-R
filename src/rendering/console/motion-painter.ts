import type { FaceFrame } from '../../runtime/face-motion';
import type { drawMark } from './face-painter';

/** The marks' painter, given by the caller (it lives with the discrete faces, already loaded). */
type MarkPainter = typeof drawMark;

type G = CanvasRenderingContext2D;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Draws one animated face frame (lot TF-1): eyes that open, close and bend into arcs, brows, a
 * mouth that smiles, frowns and opens, blush. Drawn in the units of the V9D prototype (a 256 × 192
 * screen, face centred on 128, 96), scaled so that `size` matches the discrete painter's unit:
 * the face keeps its place and its size on the screen when the motion module arrives.
 */
export function paintFaceFrame(g: G, frame: FaceFrame, cx: number, cy: number, size: number, color: string, drawMark: MarkPainter) {
  const [open, arc, tilt, brow, browSlope, smile, mouthOpen, mouthWidth, leftEye, rightEye, spacing, lean, cheek, visible, gazeX, gazeY] = frame.pose;
  // Where the eyes look moves the eyes most, the mouth a little less (V9D: 52 and 33 units).
  const [eyeX, eyeY] = [gazeX * 40, gazeY * 26];
  g.save();
  g.translate(cx, cy);
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (visible > 0.01) {
    g.save();
    g.globalAlpha = clamp(visible, 0, 1);
    const scale = size / 76;
    g.scale(scale, scale);
    g.translate(eyeX, eyeY - 24);
    g.rotate(lean);
    const gap = 35 * spacing;
    eye(g, -gap, 0, open * leftEye, arc, -tilt * 0.28);
    eye(g, gap, 0, open * rightEye, arc, tilt * 0.28);
    if (brow > 0.01) {
      g.globalAlpha = clamp(visible, 0, 1) * clamp(brow, 0, 1);
      for (const side of [-1, 1]) {
        const x = side * gap;
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(x - 12, -26 - side * browSlope * 7);
        g.quadraticCurveTo(x, -30, x + 12, -26 + side * browSlope * 7);
        g.stroke();
      }
      g.globalAlpha = clamp(visible, 0, 1);
    }
    g.rotate(-lean);
    mouth(g, -eyeX * 0.24, 54 - eyeY * 0.28, smile, mouthOpen, mouthWidth);
    if (cheek > 0.015) {
      g.globalAlpha = clamp(visible, 0, 1) * clamp(cheek, 0, 1);
      g.lineWidth = 2.4;
      g.beginPath();
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
        const x = side * 54 + (i - 1) * 5;
        g.moveTo(x, 19);
        g.lineTo(x - 3, 25);
      }
      g.stroke();
    }
    g.restore();
  }
  // Marks and system symbols in the discrete painter's units, fading in and out with the faces.
  g.scale(size, size);
  g.lineWidth = 0.09;
  for (const { mark, alpha } of frame.marks) {
    g.globalAlpha = alpha;
    drawMark(g, mark, visible > 0.5);
  }
  g.restore();
}

/** A capsule when open, bending into an arc (^ or ‿) or flattening into a line as it closes. */
function eye(g: G, x: number, y: number, open: number, arc: number, tilt: number) {
  const opening = clamp(open, 0, 1.4);
  const arcAmount = Math.min(1, Math.abs(arc));
  const flat = clamp((0.36 - opening) / 0.36, 0, 1) * (1 - arcAmount);
  const horizontal = Math.max(arcAmount, flat);
  const dx = 12 * horizontal;
  const dy = 12 * opening * (1 - horizontal);
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.lineWidth = mix(10, 5.5, horizontal);
  g.beginPath();
  g.moveTo(-dx, -dy);
  g.quadraticCurveTo(0, -arc * 23, dx, dy);
  g.stroke();
  g.restore();
}

function mouth(g: G, x: number, y: number, smile: number, open: number, width: number) {
  const w = 13 * width;
  const h = clamp(open, 0, 1.5) * 15;
  g.lineWidth = 5.5;
  g.beginPath();
  g.moveTo(x - w, y);
  g.quadraticCurveTo(x, y + smile * 15 - h * 0.45, x + w, y);
  g.quadraticCurveTo(x, y + smile * 15 + h * 1.65, x - w, y);
  g.stroke();
}
