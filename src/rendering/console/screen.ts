import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { screenKey, type ScreenView } from '../../runtime/console-screen';
import { consoleScreenRect } from '../kit/console-layout';
import { drawMark } from './face-painter';
import { paintConsoleScreen } from './paint';

type Motion = typeof import('./motion');
let motionModule: Promise<Motion> | undefined;

/**
 * The CRT picture of one AGI-R console: a small canvas (256 × 176) on an unlit plane in front of
 * the bezel. It is repainted only when its screen view changes (boot, face, blink, floppy) or, once
 * the animated face is loaded (lot TF-1), at most `FACE_RATE` times a second while the face slides
 * or blinks; never while unchanged. Until then (or if the module cannot load) the discrete faces
 * are drawn.
 */
export class ConsoleScreen {
  readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly canvas = document.createElement('canvas');
  private readonly texture: CanvasTexture;
  private key = '';
  private motionApi: Motion | undefined;
  private motion: InstanceType<Motion['FaceMotion']> | undefined;
  private readonly colours: { readonly ink: string; readonly background: string } | undefined;

  /**
   * `size`: the console's box. Lot Z-2: or the glass of another screen of the kit, its canvas
   * fitted to the format, painted in the ink of ZIA's tint.
   */
  constructor(size: readonly [number, number, number], glass?: { readonly rect: { readonly center: readonly [number, number, number]; readonly width: number; readonly height: number }; readonly canvas: readonly [number, number]; readonly colours: { readonly ink: string; readonly background: string } }) {
    const rect = glass?.rect ?? consoleScreenRect(size);
    this.colours = glass?.colours;
    this.canvas.width = glass?.canvas[0] ?? 256;
    this.canvas.height = glass?.canvas[1] ?? 176;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(new PlaneGeometry(rect.width, rect.height), new MeshBasicMaterial({ map: this.texture, toneMapped: false }));
    this.mesh.position.set(rect.center[0], rect.center[1], rect.center[2]);
    this.mesh.position.z += 0.002;
    this.mesh.name = 'agir-screen';
    this.mesh.userData.agirScreen = true;
    this.paint({ mode: 'off' }, 0);
    motionModule ??= import('./motion');
    motionModule.then(api => {
      this.motionApi = api;
      this.motion = new api.FaceMotion();
    }, () => undefined);
  }

  /**
   * Part of the frame signature for this view at `seconds`: changes when the view changes and, while
   * the face moves, at each animation step.
   */
  motionKey(view: ScreenView, seconds: number) {
    if (!this.motion || !this.motionApi) return '';
    this.motionApi.track(this.motion, view, seconds);
    return `m${this.motion.key(seconds)}`;
  }

  /** Repaints when the view or the animation step changed; returns whether a new frame is needed. */
  update(view: ScreenView, seconds = 0) {
    if (screenKey(view) + this.motionKey(view, seconds) === this.key) return false;
    this.paint(view, seconds);
    return true;
  }

  private paint(view: ScreenView, seconds: number) {
    this.key = screenKey(view) + this.motionKey(view, seconds);
    const { motion, motionApi } = this;
    const frame = motion && motionApi && faceOf(view) ? motion.frame(seconds) : undefined;
    paintConsoleScreen(this.canvas, view, true, frame && motionApi ? (g, cx, cy, size, color) => motionApi.paintFaceFrame(g, frame, cx, cy, size, color, drawMark) : undefined, this.colours);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}

/** The face a view animates: faces of the face and floppy screens, none for the others. */
function faceOf(view: ScreenView) {
  return view.mode === 'face' || view.mode === 'disk' ? view.face : undefined;
}
