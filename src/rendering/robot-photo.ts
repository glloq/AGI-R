import { CanvasTexture, SpotLight, SRGBColorSpace, type Vector3, type Scene } from 'three';
import { firstPhotoSurface, photoFrame, PROJECTOR_THROW, projectedImageSize, projectorConeAngle } from '../runtime/photo-sight';
import { snapProjection, type PhotographedImage, type Snap } from '../runtime/photo-match';
import type { World } from '../runtime/world';

type Vec3 = [number, number, number];

/**
 * Stretches the brightness of a picture between its 1st and 99th percentiles (automatic exposure
 * of the robot camera): a dim room still gives a photo with real blacks and whites, which is what
 * makes a projected visual secret readable. Colours keep their hue.
 */
export function autoLevels(pixels: Uint8ClampedArray, low = 0.01, high = 0.99) {
  const histogram = new Uint32Array(256);
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) histogram[Math.round(0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!)]!++;
  const level = (share: number) => {
    let sum = 0;
    for (let value = 0; value < 256; value++) {
      sum += histogram[value]!;
      if (sum >= share * count) return value;
    }
    return 255;
  };
  const black = level(low);
  const white = level(high);
  // Nearly uniform pictures (a blank wall) are left as they are.
  if (white - black < 24) return false;
  const gain = 255 / (white - black);
  for (let i = 0; i < pixels.length; i += 4) {
    for (let c = 0; c < 3; c++) pixels[i + c] = (pixels[i + c]! - black) * gain;
  }
  return true;
}

export class RobotPhoto {
  private readonly canvas = document.createElement('canvas');
  revision = 0;
  code?: string;
  /** Image markings in the photo (visual secrets), and the throw ratio of the camera frame. */
  images: readonly PhotographedImage[] = [];
  throwRatio: number = PROJECTOR_THROW.default;

  get image(): HTMLCanvasElement {
    return this.canvas;
  }

  capture(gl: WebGLRenderingContext | WebGL2RenderingContext, code?: string, images: readonly PhotographedImage[] = [], throwRatio?: number) {
    if (gl.isContextLost()) return false;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    if (!width || !height) return false;
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    const raw = source.getContext('2d');
    const context = this.canvas.getContext('2d');
    if (!raw || !context) return false;
    const frame = raw.createImageData(width, height);
    const stride = width * 4;
    let hasColor = false;
    for (let row = 0; row < height; row++) {
      const scanline = pixels.subarray(row * stride, (row + 1) * stride);
      frame.data.set(scanline, (height - row - 1) * stride);
      if (!hasColor) hasColor = scanline.some((channel, index) => index % 4 !== 3 && channel > 0);
    }
    if (!hasColor) return false;
    raw.putImageData(frame, 0, 0);
    // Only the outlined photo frame is kept (centred 4:3 part of the view).
    const crop = photoFrame(width, height);
    const scale = Math.min(1, 768 / Math.max(crop.width, crop.height));
    this.canvas.width = Math.max(1, Math.round(crop.width * scale));
    this.canvas.height = Math.max(1, Math.round(crop.height * scale));
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, this.canvas.width, this.canvas.height);
    const exposed = context.getImageData(0, 0, this.canvas.width, this.canvas.height);
    if (autoLevels(exposed.data)) context.putImageData(exposed, 0, 0);
    this.code = code;
    this.images = images;
    if (throwRatio !== undefined) this.throwRatio = throwRatio;
    this.revision++;
    return true;
  }
}

/**
 * The robot projector: a real spot light whose slide is the photo (additive light, shadows, the
 * picture grows with distance and spills over). Projected on an image marking, the photo
 * multiplies its brightness like a transparency laid on it: a photo of image A on image B shows
 * their superimposition (visual secrets, moiré). On a screen that asks for it (`match.snap`), a
 * projection close enough is held exactly over the screen (auto-alignment).
 */
/** Turn of the slide for a head lean to the right (+1 or −1: the spot light map's own handedness). */
const SLIDE_ROLL = 1;

export class PhotoProjection {
  readonly projector = new SpotLight(0xffffff, 0, 7, 0.4, 0.02, 2);
  private readonly slide = document.createElement('canvas');
  private readonly crop = document.createElement('canvas');
  private readonly slideTexture: CanvasTexture;
  private slideKey = '';
  private lastPose = '';
  private throwRatio: number = PROJECTOR_THROW.default;
  mode: 'plain' | 'snapped' = 'plain';
  /** Screen the photo is held on (auto-alignment), if any. */
  snapped?: string;
  /** Width of the picture on the surface aimed at, in metres (diagnostics and tests). */
  footprint = 0;

  constructor(private readonly photo: RobotPhoto, scene: Scene) {
    this.slide.width = this.slide.height = 512;
    this.slideTexture = new CanvasTexture(this.slide);
    this.slideTexture.colorSpace = SRGBColorSpace;
    this.projector.map = this.slideTexture;
    this.projector.castShadow = true;
    this.projector.shadow.mapSize.set(512, 512);
    this.projector.shadow.camera.near = 0.05;
    this.projector.shadow.bias = -0.0005;
    this.projector.shadow.normalBias = 0.02;
    this.projector.visible = false;
    scene.add(this.projector, this.projector.target);
  }

  /**
   * The slide: the picture centred in a square, black around it (black emits no light). The cone
   * circumscribes the picture, so its proportions and the throw ratio are exact.
   */
  private paintSlide(image: CanvasImageSource, aspect: number, throwRatio: number, roll = 0) {
    const g = this.slide.getContext('2d');
    if (!g) return;
    const angle = projectorConeAngle(aspect, throwRatio);
    const half = this.slide.width / 2;
    // The picture fills the same share of the slide whatever the angle: only the cone changes.
    const width = (0.5 / throwRatio) / Math.tan(angle) * half * 2;
    const height = width / aspect;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.slide.width, this.slide.height);
    // The head leans: the picture leans with it (the light cone itself stays upright).
    g.translate(half, half);
    g.rotate(SLIDE_ROLL * roll);
    g.drawImage(image, -width / 2, -height / 2, width, height);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.slideTexture.needsUpdate = true;
  }

  /** The part of the photo showing the image, exposed on its own (strong blacks and whites). */
  private cropOf(rect: Snap['rect']) {
    const source = this.photo.image;
    const x = Math.floor(rect[0] * source.width);
    const y = Math.floor(rect[1] * source.height);
    this.crop.width = Math.max(1, Math.ceil(rect[2] * source.width) - x);
    this.crop.height = Math.max(1, Math.ceil(rect[3] * source.height) - y);
    const g = this.crop.getContext('2d');
    if (!g) return this.crop;
    g.drawImage(source, x, y, this.crop.width, this.crop.height, 0, 0, this.crop.width, this.crop.height);
    const pixels = g.getImageData(0, 0, this.crop.width, this.crop.height);
    if (autoLevels(pixels.data, 0.05, 0.95)) g.putImageData(pixels, 0, 0);
    return this.crop;
  }

  /** Shadow map size of the projector (follows the quality profile). */
  setShadowSize(size: number) {
    if (this.projector.shadow.mapSize.x === size) return;
    this.projector.shadow.mapSize.set(size, size);
    this.projector.shadow.map?.dispose();
    this.projector.shadow.map = null;
  }

  /**
   * Places the projection for this frame. Returns whether the photo is projected and whether the
   * projector moved (its shadow map then needs a refresh).
   */
  place(world: World, origin: Vector3, direction: Vector3, enabled: boolean, throwRatio: number = PROJECTOR_THROW.default, roll = 0) {
    this.throwRatio = throwRatio;
    const wasOn = this.projector.visible;
    this.projector.visible = false;
    if (!enabled || !this.photo.revision) {
      this.snapped = undefined;
      return { lit: false, moved: wasOn };
    }
    const aspect = this.photo.image.width / this.photo.image.height;
    const from = origin.toArray() as Vec3;
    const toward = direction.toArray() as Vec3;
    const snap = snapProjection(world, { aspect, throwRatio, images: this.photo.images }, from, toward, this.snapped);
    this.snapped = snap?.entity;
    let pose: string;
    if (snap) {
      // Auto-alignment: the projector stands on the screen axis at the same distance and only the
      // image part of the photo is projected, exactly over the screen.
      const key = `snap|${this.photo.revision}|${snap.entity}`;
      const screenAspect = snap.width / snap.height;
      const snapThrow = snap.distance / snap.width;
      if (key !== this.slideKey) {
        this.paintSlide(this.cropOf(snap.rect), screenAspect, snapThrow);
        this.slideKey = key;
      }
      this.projector.angle = projectorConeAngle(screenAspect, snapThrow);
      this.projector.position.set(...snap.centre.map((value, k) => value + snap.normal[k]! * snap.distance) as Vec3);
      this.projector.target.position.set(...snap.centre);
      this.mode = 'snapped';
      this.footprint = snap.width;
      pose = `${snap.entity}|${snap.distance.toFixed(3)}`;
    } else {
      // A real projector: the picture grows with distance, spills past the object aimed at and
      // leaves its shadow on what lies behind. Brightness falls with the square of the distance.
      const key = `plain|${this.photo.revision}|${throwRatio}|${roll.toFixed(3)}`;
      if (key !== this.slideKey) {
        this.paintSlide(this.photo.image, aspect, throwRatio, roll);
        this.slideKey = key;
      }
      this.projector.angle = projectorConeAngle(aspect, throwRatio);
      this.projector.position.copy(origin).addScaledVector(direction, 0.02);
      this.projector.target.position.copy(origin).addScaledVector(direction, 2);
      this.mode = 'plain';
      const surface = firstPhotoSurface(world, from, toward);
      this.footprint = surface ? projectedImageSize(surface.distance, aspect, throwRatio).width : 0;
      pose = `${from.map(value => value.toFixed(4))}|${toward.map(value => value.toFixed(4))}`;
    }
    this.projector.target.updateMatrixWorld();
    this.projector.intensity = 28;
    this.projector.visible = true;
    const full = `${pose}|${this.photo.revision}|${throwRatio}|${roll.toFixed(3)}`;
    const moved = full !== this.lastPose || !wasOn;
    this.lastPose = full;
    return { lit: true, moved };
  }

  dispose() {
    this.projector.removeFromParent();
    this.projector.target.removeFromParent();
    this.projector.shadow.dispose();
    this.slideTexture.dispose();
  }
}
