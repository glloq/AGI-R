import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { consoleFaces } from '../../content/console-faces';
import { screenKey, type ScreenView } from '../../runtime/console-screen';
import { consoleScreenRect } from '../kit/console-layout';
import { paintFace } from './face-painter';
import { paintArtwork } from '../surfaces/artworks';
import type { artworkIds } from '../../content/surface-materials';

const PHOSPHOR = '#a6ff3a';
const BACKGROUND = '#041a0b';

/**
 * The CRT picture of one AGI-R console: a small canvas (256 × 176) on an unlit plane in front of
 * the bezel. It is repainted only when its screen view changes (boot, face, blink, floppy), never
 * every frame, and never animated while unchanged.
 */
export class ConsoleScreen {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: CanvasTexture;
  private key = '';

  constructor(size: readonly [number, number, number]) {
    const rect = consoleScreenRect(size);
    this.canvas.width = 256;
    this.canvas.height = 176;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(new PlaneGeometry(rect.width, rect.height), new MeshBasicMaterial({ map: this.texture, toneMapped: false }));
    this.mesh.position.set(...rect.center);
    this.mesh.position.z += 0.002;
    this.mesh.name = 'agir-screen';
    this.mesh.userData.agirScreen = true;
    this.paint({ mode: 'off' });
  }

  /** Repaints when the view changed; returns whether a new frame is needed. */
  update(view: ScreenView) {
    if (screenKey(view) === this.key) return false;
    this.paint(view);
    return true;
  }

  private paint(view: ScreenView) {
    this.key = screenKey(view);
    const g = this.canvas.getContext('2d');
    if (!g) return;
    const { width, height } = this.canvas;
    g.fillStyle = view.mode === 'off' ? '#0b0f0c' : BACKGROUND;
    g.fillRect(0, 0, width, height);
    if (view.mode === 'off') {
      // A dark glass with a faint reflection: the console is visibly off, not missing.
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.beginPath();
      g.ellipse(width * 0.3, height * 0.28, width * 0.22, height * 0.1, -0.4, 0, Math.PI * 2);
      g.fill();
    } else if (view.mode === 'boot') {
      paintLogo(g, width, height);
    } else if (view.mode === 'image' && view.image) {
      paintPicture(g, view.image as (typeof artworkIds)[number], view.colour ?? false, view.title, width, height);
    } else {
      const face = view.face ? consoleFaces[view.face] : undefined;
      const compact = view.mode === 'disk' || view.text !== undefined;
      if (face) paintFace(g, face, width / 2, compact ? height * 0.36 : height / 2, compact ? height * 0.28 : height * 0.4, PHOSPHOR);
      g.fillStyle = PHOSPHOR;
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
    if (view.mode !== 'off' && !(view.mode === 'image' && view.colour)) {
      // Scanlines: cheap and drawn once per change, not a post-process.
      g.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < height; y += 3) g.fillRect(0, y, width, 1);
    }
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}

/**
 * A floppy picture under a title band. In CRT mode the picture keeps its contrast in phosphor
 * green (luminance only); `colour` keeps the original colours when a clue depends on them.
 */
function paintPicture(g: CanvasRenderingContext2D, image: (typeof artworkIds)[number], colour: boolean, title: string | undefined, width: number, height: number) {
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
