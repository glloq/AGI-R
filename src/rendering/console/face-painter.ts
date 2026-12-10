import type { Eye, Face, Mark, Mouth } from '../../content/console-faces';

type G = CanvasRenderingContext2D;

/**
 * Draws a console face from its curve parameters. Units: the face fits a square of side 2
 * centred on (0, 0), y pointing down. Nothing is rasterized ahead: each call is a few paths.
 */
export function paintFace(g: G, face: Face, cx: number, cy: number, size: number, color: string) {
  g.save();
  g.translate(cx, cy);
  g.scale(size, size);
  g.strokeStyle = g.fillStyle = color;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 0.09;
  const eyes: readonly Eye[] = !face.eyes ? [] : 'shape' in face.eyes ? [face.eyes, face.eyes] : face.eyes;
  const look = (face.look ?? 0) * 0.12;
  eyes.forEach((eye, index) => drawEye(g, eye, (index ? 0.42 : -0.42) + look, -0.15, index ? 1 : -1));
  if (face.mouth) drawMouth(g, face.mouth, look * 0.5, 0.42);
  if (face.mark) drawMark(g, face.mark, eyes.length > 0);
  g.restore();
}

function drawEye(g: G, eye: Eye, x: number, y: number, side: -1 | 1) {
  const open = eye.open ?? 1;
  g.beginPath();
  switch (eye.shape) {
    case 'bar': {
      const height = 0.42 * open;
      g.roundRect(x - 0.08, y - height / 2, 0.16, height, 0.08);
      g.fill();
      break;
    }
    case 'arc': {
      const curve = eye.curve ?? 1;
      g.moveTo(x - 0.17, y + curve * 0.07);
      g.quadraticCurveTo(x, y - curve * 0.26, x + 0.17, y + curve * 0.07);
      g.stroke();
      break;
    }
    case 'line':
      g.moveTo(x - 0.17, y);
      g.lineTo(x + 0.17, y);
      g.stroke();
      break;
    case 'chevron': {
      const point = Math.sign(open) || 1;
      g.moveTo(x - point * 0.12, y - 0.15);
      g.lineTo(x + point * 0.1, y);
      g.lineTo(x - point * 0.12, y + 0.15);
      g.stroke();
      break;
    }
    case 'dot':
      g.arc(x, y, 0.07, 0, Math.PI * 2);
      g.fill();
      break;
    case 'ring':
      g.arc(x, y, 0.13, 0, Math.PI * 2);
      g.stroke();
      break;
    case 'none':
      break;
  }
  if (eye.brow !== undefined) {
    // Inner end towards the face centre; positive slope lowers it (frown), negative raises it.
    g.beginPath();
    g.moveTo(x + side * 0.19, y - 0.36);
    g.lineTo(x - side * 0.19, y - 0.36 + eye.brow * 0.13);
    g.stroke();
  }
}

function drawMouth(g: G, mouth: Mouth, x: number, y: number) {
  const half = (mouth.width ?? 0.2) * 1.4;
  g.beginPath();
  switch (mouth.shape) {
    case 'line':
      g.moveTo(x - half, y);
      g.lineTo(x + half, y);
      g.stroke();
      break;
    case 'curve':
      g.moveTo(x - half, y);
      g.quadraticCurveTo(x, y + (mouth.curve ?? 0.5) * 0.3, x + half, y);
      g.stroke();
      break;
    case 'open':
      g.moveTo(x - half, y - 0.04);
      g.lineTo(x + half, y - 0.04);
      g.quadraticCurveTo(x, y + (mouth.open ?? 0.25) * 1.3, x - half, y - 0.04);
      g.fill();
      break;
    case 'o':
      g.arc(x, y, Math.max(0.06, half * 0.6), 0, Math.PI * 2);
      g.stroke();
      break;
    case 'wave':
      g.moveTo(x - half, y);
      for (let i = 1; i <= 6; i++) g.lineTo(x - half + i * half / 3, y + (i % 2 ? -0.05 : 0.05));
      g.stroke();
      break;
    case 'dots':
      for (const dx of [-half * 0.6, 0, half * 0.6]) {
        g.moveTo(x + dx + 0.035, y);
        g.arc(x + dx, y, 0.035, 0, Math.PI * 2);
      }
      g.fill();
      break;
    case 'none':
      break;
  }
}

export function drawMark(g: G, mark: Mark, withFace: boolean) {
  const glyph = (text: string, x: number, y: number, size: number) => {
    g.save();
    g.font = `bold ${size}px monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x, y);
    g.restore();
  };
  g.beginPath();
  switch (mark) {
    case '?':
    case '!':
      glyph(mark, 0.75, -0.6, 0.42);
      break;
    case 'zzz':
      glyph('z', 0.62, -0.5, 0.22);
      glyph('z', 0.8, -0.7, 0.16);
      break;
    case 'sweat':
      g.moveTo(0.72, -0.5);
      g.quadraticCurveTo(0.84, -0.3, 0.72, -0.24);
      g.quadraticCurveTo(0.6, -0.3, 0.72, -0.5);
      g.fill();
      break;
    case 'blush':
      for (const x of [-0.5, 0.5]) for (let i = 0; i < 3; i++) {
        g.moveTo(x - 0.1 + i * 0.08, 0.16);
        g.lineTo(x - 0.14 + i * 0.08, 0.26);
      }
      g.stroke();
      break;
    case 'sound':
      for (const r of [0.16, 0.28]) {
        g.beginPath();
        g.arc(0.62, -0.42, r, -0.9, 0.2);
        g.stroke();
      }
      break;
    case 'scan':
      for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        g.moveTo(x * 0.85, y * 0.55);
        g.lineTo(x * 0.85, y * 0.8);
        g.lineTo(x * 0.6, y * 0.8);
      }
      g.moveTo(-0.7, 0.55);
      g.lineTo(0.7, 0.55);
      g.stroke();
      break;
    case 'spinner':
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        g.moveTo(Math.cos(angle) * 0.42 + 0.05, Math.sin(angle) * 0.42);
        g.arc(Math.cos(angle) * 0.42, Math.sin(angle) * 0.42, 0.04 + 0.02 * (i % 4) / 3, 0, Math.PI * 2);
      }
      g.fill();
      break;
    case 'dots':
      for (const x of [-0.35, 0, 0.35]) {
        g.moveTo(x + 0.08, 0);
        g.arc(x, 0, 0.08, 0, Math.PI * 2);
      }
      g.fill();
      break;
    case 'check':
      g.lineWidth = 0.14;
      g.moveTo(-0.4, 0);
      g.lineTo(-0.1, 0.3);
      g.lineTo(0.45, -0.32);
      g.stroke();
      break;
    case 'cross':
      g.lineWidth = 0.14;
      g.moveTo(-0.32, -0.32);
      g.lineTo(0.32, 0.32);
      g.moveTo(0.32, -0.32);
      g.lineTo(-0.32, 0.32);
      g.stroke();
      break;
    case 'bars':
      [0.18, 0.32, 0.48, 0.66].forEach((height, i) => g.rect(-0.42 + i * 0.22, 0.38 - height, 0.14, height));
      g.fill();
      break;
    case 'equals':
      g.rect(-0.3, -0.16, 0.6, 0.1);
      g.rect(-0.3, 0.06, 0.6, 0.1);
      g.fill();
      break;
    case 'sync':
      g.arc(0, 0, 0.36, -2.6, -0.3);
      g.moveTo(0.36 * Math.cos(2.84), 0.36 * Math.sin(2.84));
      g.arc(0, 0, 0.36, 0.54, 2.84);
      g.stroke();
      break;
    case 'link':
      g.lineWidth = 0.1;
      g.roundRect(-0.46, -0.14, 0.5, 0.28, 0.14);
      g.roundRect(-0.04, -0.14, 0.5, 0.28, 0.14);
      g.stroke();
      break;
    case 'dash':
      g.moveTo(0.6, -0.62);
      g.lineTo(0.82, -0.62);
      g.stroke();
      break;
  }
  void withFace;
}
