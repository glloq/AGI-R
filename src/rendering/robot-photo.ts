import { CanvasTexture, SpotLight, SRGBColorSpace, type Vector3, type Scene } from 'three';
import { firstPhotoSurface, photoFrame, PROJECTOR_THROW, projectedImageSize, projectorConeAngle } from '../runtime/photo-sight';
import { snapProjection, type Snap } from '../runtime/photo-match';
import type { World } from '../runtime/world';
import type { PhotoContent } from '../runtime/robot-projector';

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

/** A photo as the projector shows it: the picture and a key that changes with it. */
export interface PhotoSlot {
  readonly image: HTMLCanvasElement;
  /** Changes whenever the slot holds another picture (slides are repainted). */
  readonly key: string;
}

/** A photo with what the logic knows of it (world contents travel with the robot). */
export interface StoredPhoto {
  readonly canvas: HTMLCanvasElement;
  readonly content: PhotoContent;
  readonly revision: number;
}

/** A photo recorded on a photo floppy, to be saved (campaign): floppy key, picture, content. */
export interface DiskRecord extends StoredPhoto {
  readonly key: string;
}

const copyCanvas = (source: CanvasImageSource & { width: number; height: number }) => {
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  canvas.getContext('2d')?.drawImage(source, 0, 0);
  return canvas;
};

/**
 * The robot's pictures: the camera's last photo and the photo of each photo floppy it ever
 * recorded or read, by floppy key (the travelling key, so a floppy keeps its photo from room to
 * room). The logic (World, robot-projector.ts) decides what is projected; this class only holds
 * the pixels and follows it. Each slot keeps the picture before the last change for one undo.
 */
export class RobotPhoto {
  private lastPhoto?: StoredPhoto & { previous?: StoredPhoto };
  private readonly disks = new Map<string, StoredPhoto & { previous?: StoredPhoto }>();
  /** What the projector shows: the last photo or the active floppy (set from World each frame). */
  selected: 'last' | 'memory' = 'last';
  /** Key of the active photo floppy, if the robot carries one. */
  activeDisk?: string;
  /** Automatic exposure of the next photos; `fixed` keeps the levels (recursive photos). */
  exposure: 'auto' | 'fixed' = 'auto';

  /** Number of photos taken (and undone): changes with every new last photo. */
  get revision() {
    return this.lastPhoto?.revision ?? 0;
  }

  get image(): HTMLCanvasElement | undefined {
    return this.lastPhoto?.canvas;
  }

  get lastContent(): PhotoContent | undefined {
    return this.lastPhoto?.content;
  }

  /** The active floppy's photo, if any (its picture). */
  get memory(): HTMLCanvasElement | undefined {
    return this.activeDisk ? this.disks.get(this.activeDisk)?.canvas : undefined;
  }

  /** Photo of a floppy (by key), if the robot knows it. */
  disk(key: string): StoredPhoto | undefined {
    return this.disks.get(key);
  }

  /** The photo the projector shows: the selected slot, or the other one when it is empty. */
  get projected(): PhotoSlot | undefined {
    const disk = this.activeDisk ? this.disks.get(this.activeDisk) : undefined;
    if (disk && (this.selected === 'memory' || !this.lastPhoto)) return { image: disk.canvas, key: `disk:${this.activeDisk}:${disk.revision}` };
    return this.lastPhoto ? { image: this.lastPhoto.canvas, key: `last:${this.lastPhoto.revision}` } : undefined;
  }

  /** Follows the slot World projects (and the floppy it reads). */
  select(slot: 'last' | 'memory', disk?: string) {
    this.selected = slot;
    this.activeDisk = disk;
  }

  /** Records the last photo on floppy `key` (World accepted it); returns what to save. */
  memorize(key: string, content: PhotoContent): DiskRecord | undefined {
    if (!this.lastPhoto) return undefined;
    const before = this.disks.get(key);
    const stored = { canvas: copyCanvas(this.lastPhoto.canvas), content, revision: (before?.revision ?? 0) + 1 };
    this.disks.set(key, { ...stored, ...(before ? { previous: { canvas: before.canvas, content: before.content, revision: before.revision } } : {}) });
    return { key, ...stored };
  }

  /** Brings back the picture before the last change of a slot (World accepted the undo). */
  undo(slot: 'last' | 'memory', key?: string): DiskRecord | undefined {
    const entry = slot === 'last' ? this.lastPhoto : key ? this.disks.get(key) : undefined;
    if (!entry?.previous) return undefined;
    const restored = { ...entry.previous, revision: entry.revision + 1 };
    if (slot === 'last') this.lastPhoto = restored;
    else this.disks.set(key!, restored);
    return slot === 'memory' ? { key: key!, ...restored } : undefined;
  }

  /** Puts a floppy photo in place (a saved visit, a photo recorded by the room author). */
  setDisk(key: string, picture: CanvasImageSource & { width: number; height: number }, content: PhotoContent, revision: number) {
    this.disks.set(key, { canvas: copyCanvas(picture), content, revision });
  }

  /**
   * Takes the photo from the frame just drawn: the centred 4:3 part of the view, at most 768 px,
   * with automatic exposure unless `exposure` is fixed. The new picture is kept beside the
   * previous one (undo). `content` is what the geometry found in the frame.
   */
  capture(gl: WebGLRenderingContext | WebGL2RenderingContext, content: Omit<PhotoContent, 'aspect' | 'exposure'>) {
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
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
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
    canvas.width = Math.max(1, Math.round(crop.width * scale));
    canvas.height = Math.max(1, Math.round(crop.height * scale));
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    if (this.exposure === 'auto') {
      const exposed = context.getImageData(0, 0, canvas.width, canvas.height);
      if (autoLevels(exposed.data)) context.putImageData(exposed, 0, 0);
    }
    const previous = this.lastPhoto;
    this.lastPhoto = {
      canvas, revision: this.revision + 1,
      content: { ...content, aspect: canvas.width / canvas.height, exposure: this.exposure },
      ...(previous ? { previous: { canvas: previous.canvas, content: previous.content, revision: previous.revision } } : {}),
    };
    // A new photo is the one projected.
    this.selected = 'last';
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

/**
 * Corrections of the projected picture (docs/26 § 4): keystone across (`keystone[0]`: the right
 * side taller than the left when positive) and up (`keystone[1]`: the bottom wider than the top),
 * −0.4 to 0.4, and mirrors. They let the player match a picture to a screen seen at an angle.
 */
export interface SlideAdjust {
  readonly keystone: readonly [number, number];
  readonly flip: readonly [boolean, boolean];
}
export const NO_ADJUST: SlideAdjust = { keystone: [0, 0], flip: [false, false] };
export { KEYSTONE } from '../runtime/robot-projector';
const adjustKey = (adjust: SlideAdjust) => `${adjust.keystone.map(value => value.toFixed(2)).join(',')}|${adjust.flip.map(Number).join('')}`;

/** Where a point (u, v from 0 to 1 across the picture) lands with the keystone (corners of a quad). */
export function keystoneQuad(width: number, height: number, [h, v]: readonly [number, number]) {
  // Left and right sides scaled by (1 ∓ h) in height, top and bottom by (1 ∓ v) in width.
  const at = (u: number, w: number): [number, number] => {
    const across = (1 - v) + 2 * v * w;
    const tall = (1 - h) + 2 * h * u;
    return [(u - 0.5) * width * across, (w - 0.5) * height * tall];
  };
  return at;
}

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
  private paintSlide(image: CanvasImageSource, aspect: number, throwRatio: number, roll = 0, adjust: SlideAdjust = NO_ADJUST) {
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
    g.scale(adjust.flip[0] ? -1 : 1, adjust.flip[1] ? -1 : 1);
    if (adjust.keystone[0] || adjust.keystone[1]) drawKeystoned(g, image, width, height, adjust.keystone);
    else g.drawImage(image, -width / 2, -height / 2, width, height);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.slideTexture.needsUpdate = true;
  }

  /** The part of the photo showing the image, exposed on its own (strong blacks and whites). */
  private cropOf(source: HTMLCanvasElement, rect: Snap['rect']) {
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
  place(world: World, origin: Vector3, direction: Vector3, enabled: boolean, throwRatio: number = PROJECTOR_THROW.default, roll = 0, adjust: SlideAdjust = NO_ADJUST) {
    this.throwRatio = throwRatio;
    const wasOn = this.projector.visible;
    this.projector.visible = false;
    const slide = this.photo.projected;
    if (!enabled || !slide) {
      this.snapped = undefined;
      return { lit: false, moved: wasOn };
    }
    const aspect = slide.image.width / slide.image.height;
    const from = origin.toArray() as Vec3;
    const toward = direction.toArray() as Vec3;
    // What the photo shows comes from the logic (World), never from its pixels.
    const images = world.projector.projected?.images ?? [];
    const snap = snapProjection(world, { aspect, throwRatio, images }, from, toward, this.snapped);
    this.snapped = snap?.entity;
    let pose: string;
    if (snap) {
      // Auto-alignment: the projector stands on the screen axis at the same distance and only the
      // image part of the photo is projected, exactly over the screen.
      const key = `snap|${slide.key}|${snap.entity}`;
      const screenAspect = snap.width / snap.height;
      const snapThrow = snap.distance / snap.width;
      if (key !== this.slideKey) {
        this.paintSlide(this.cropOf(slide.image, snap.rect), screenAspect, snapThrow);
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
      const key = `plain|${slide.key}|${throwRatio}|${roll.toFixed(3)}|${adjustKey(adjust)}`;
      if (key !== this.slideKey) {
        this.paintSlide(slide.image, aspect, throwRatio, roll, adjust);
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
    const full = `${pose}|${slide.key}|${throwRatio}|${roll.toFixed(3)}|${adjustKey(adjust)}`;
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

/**
 * Draws `image` (centred, `width` × `height`) warped by the keystone: an 8 × 8 grid of cells, each
 * drawn as two triangles with their own affine transform (2D canvas, no WebGL pass). Painted only
 * when the slide changes.
 */
function drawKeystoned(g: CanvasRenderingContext2D, image: CanvasImageSource, width: number, height: number, keystone: readonly [number, number]) {
  const source = image as HTMLCanvasElement;
  const sw = source.width;
  const sh = source.height;
  const at = keystoneQuad(width, height, keystone);
  const cells = 8;
  const triangle = (a: [number, number, number, number], b: [number, number, number, number], c: [number, number, number, number]) => {
    // a, b, c: source x, y then target x, y. Solve the affine map source → target.
    const [x0, y0, X0, Y0] = a;
    const [x1, y1, X1, Y1] = b;
    const [x2, y2, X2, Y2] = c;
    const det = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(det) < 1e-9) return;
    const ma = ((X1 - X0) * (y2 - y0) - (X2 - X0) * (y1 - y0)) / det;
    const mb = ((Y1 - Y0) * (y2 - y0) - (Y2 - Y0) * (y1 - y0)) / det;
    const mc = ((X2 - X0) * (x1 - x0) - (X1 - X0) * (x2 - x0)) / det;
    const md = ((Y2 - Y0) * (x1 - x0) - (Y1 - Y0) * (x2 - x0)) / det;
    const me = X0 - ma * x0 - mc * y0;
    const mf = Y0 - mb * x0 - md * y0;
    g.save();
    g.beginPath();
    // A hair of overlap hides the seams between triangles.
    const cx = (X0 + X1 + X2) / 3;
    const cy = (Y0 + Y1 + Y2) / 3;
    const grow = (x: number, y: number) => [x + Math.sign(x - cx) * 0.6, y + Math.sign(y - cy) * 0.6] as const;
    g.moveTo(...grow(X0, Y0));
    g.lineTo(...grow(X1, Y1));
    g.lineTo(...grow(X2, Y2));
    g.closePath();
    g.clip();
    g.transform(ma, mb, mc, md, me, mf);
    g.drawImage(source, 0, 0);
    g.restore();
  };
  for (let i = 0; i < cells; i++) {
    for (let j = 0; j < cells; j++) {
      const corner = (u: number, w: number): [number, number, number, number] => [u * sw, w * sh, ...at(u, w)];
      const p00 = corner(i / cells, j / cells);
      const p10 = corner((i + 1) / cells, j / cells);
      const p01 = corner(i / cells, (j + 1) / cells);
      const p11 = corner((i + 1) / cells, (j + 1) / cells);
      triangle(p00, p10, p11);
      triangle(p00, p11, p01);
    }
  }
}
