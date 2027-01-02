import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { screenKey, type ScreenView } from '../../runtime/console-screen';
import { consoleScreenRect } from '../kit/console-layout';
import { drawMark } from './face-painter';
import { paintConsoleScreen, type FacePainter } from './paint';
import { visuals } from '../visuals';
import type { AiCastId } from '../../content/ai-cast';
import type { ZiaNetwork } from '../../content/zia';
import { paintStatic, staticStep } from './static';

type Motion = typeof import('./motion');
let motionModule: Promise<Motion> | undefined;
type Cast = typeof import('./cast-painter');
let castModule: Promise<Cast> | undefined;
type Digital = typeof import('./digital-eyes');
let digitalModule: Promise<Digital> | undefined;

type Clips = typeof import('./clips');
let clipsModule: Promise<Clips> | undefined;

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
  /** The network where the screen stands (GRAPHISME-14): her face is disturbed where it is weak. Absent: never. */
  weak?: () => ZiaNetwork | undefined;
  private motionApi: Motion | undefined;
  private motion: InstanceType<Motion['FaceMotion']> | undefined;
  private readonly colours: { readonly ink: string; readonly background: string } | undefined;
  /** Lot IA-1: the cast member this screen shows (absent: ZIA, her own painter). */
  private readonly who: Exclude<AiCastId, 'zia'> | undefined;
  private castApi: Cast | undefined;
  /** Lot PROJ-1: the painters of the animations, asked for by the first one this screen shows. */
  private clips: Clips | undefined;
  private asked = false;
  private readonly seed = Math.random() * 3;
  /** Lot IA-4: ZIA's digital eyes on this screen, once their module is there. */
  private digital: InstanceType<Digital['DigitalEyes']> | undefined;

  /**
   * `size`: the console's box. Lot Z-2: or the glass of another screen of the kit, its canvas
   * fitted to the format, painted in the ink of ZIA's tint.
   */
  constructor(size: readonly [number, number, number], glass?: { readonly rect: { readonly center: readonly [number, number, number]; readonly width: number; readonly height: number }; readonly canvas: readonly [number, number]; readonly colours: { readonly ink: string; readonly background: string }; readonly who?: AiCastId | undefined; readonly eyes?: 'digital' | undefined }) {
    const rect = glass?.rect ?? consoleScreenRect(size);
    this.colours = glass?.colours;
    this.who = glass?.who && glass.who !== 'zia' ? glass.who : undefined;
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
    if (!this.who && glass?.eyes === 'digital') {
      // Lot IA-4: ZIA's digital eyes come with the first screen that shows them.
      digitalModule ??= import('./digital-eyes');
      digitalModule.then(api => {
        this.digital = new api.DigitalEyes();
        this.key = '';
      }, () => undefined);
    }
    if (this.who) {
      // Lot IA-1: the other faces of the cast come with the first screen that shows one of them.
      castModule ??= import('./cast-painter');
      castModule.then(api => {
        this.castApi = api;
        this.key = '';
      }, () => undefined);
    }
  }

  /**
   * Part of the frame signature for this view at `seconds`: changes when the view changes and, while
   * the face moves, at each animation step.
   */
  motionKey(view: ScreenView, seconds: number) {
    const step = this.disturbed(view, seconds);
    return this.moved(view, seconds) + (step && `s${step}`);
  }

  private disturbed(view: ScreenView, seconds: number) {
    return this.weak && faceOf(view) ? staticStep(this.weak(), seconds, this.seed) : '';
  }

  private moved(view: ScreenView, seconds: number) {
    if (!this.motion || !this.motionApi) return '';
    this.motionApi.track(this.motion, view, seconds);
    const face = faceOf(view);
    if (this.digital && face) this.digital.show(face, seconds);
    return `m${this.motion.key(seconds)}${this.digital && face ? `d${this.digital.key(seconds)}` : ''}`;
  }

  /** Repaints when the view or the animation step changed; returns whether a new frame is needed. */
  update(view: ScreenView, seconds = 0) {
    if (view.mode === 'clip' && !this.asked) {
      this.asked = true;
      clipsModule ??= import('./clips');
      clipsModule.then(api => {
        this.clips = api;
        this.key = '';
      }, () => { clipsModule = undefined; });
    }
    if (view.mode === 'image' && !visuals.loaded('decals')) {
      // Lot OPTIM-4: the visit loads the pictures first; a screen left without them asks again.
      visuals.loadOne('decals').then(() => { this.key = ''; }, () => undefined);
    }
    if (screenKey(view) + this.motionKey(view, seconds) === this.key) return false;
    this.paint(view, seconds);
    return true;
  }

  private paint(view: ScreenView, seconds: number) {
    this.key = screenKey(view) + this.motionKey(view, seconds);
    const { motion, motionApi } = this;
    const frame = motion && motionApi && faceOf(view) ? motion.frame(seconds) : undefined;
    const { who, castApi } = this;
    // Lot IA-1: a screen of another cast member draws no face until her painter is there.
    const painter: FacePainter | undefined = who
      ? (frame && castApi ? (g, cx, cy, size, color) => castApi.paintCastFrame(g, who, frame, cx, cy, size, color, this.colours?.background ?? '#000', drawMark) : () => undefined)
      : frame && this.digital ? (g, cx, cy, size, color) => this.digital!.paint(g, frame, seconds, cx, cy, size, color, this.colours?.background ?? '#000', drawMark)
        : frame && motionApi ? (g, cx, cy, size, color) => motionApi.paintFaceFrame(g, frame, cx, cy, size, color, drawMark) : undefined;
    paintConsoleScreen(this.canvas, view, true, painter, this.colours, this.clips?.paintClip, visuals.loaded('decals')?.paintArtwork);
    const step = this.disturbed(view, seconds);
    if (step) paintStatic(this.canvas, this.weak!()!, Number(step) % 997, this.colours?.ink ?? '#a6ff3a');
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
