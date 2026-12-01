import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { screenKey, type ScreenView } from '../../runtime/console-screen';
import { consoleScreenRect } from '../kit/console-layout';
import { paintConsoleScreen } from './paint';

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
    paintConsoleScreen(this.canvas, view);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}

