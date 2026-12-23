import { CanvasTexture, SpotLight, SRGBColorSpace, type Scene } from 'three';
import { firstPhotoSurface, photoFrame, projectedImageSize, projectorConeAngle } from '../runtime/photo-sight';
import type { SlidePoint, VirtualProjector } from '../runtime/optics/photo-path';
import { PHOTO_LIMITS } from '../runtime/optics/limits';
import { family } from '../runtime/families';
import { installProjectionClip, OPTIC_LAYER } from './projection-clip';
import type { Snap } from '../runtime/photo-match';
import type { PhotoSource, World } from '../runtime/world';
import type { PhotoContent } from '../runtime/projector-state';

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
  capture(gl: WebGLRenderingContext | WebGL2RenderingContext, content: Omit<PhotoContent, 'aspect' | 'exposure'>, fill?: number): PhotoContent | undefined {
    if (gl.isContextLost()) return undefined;
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    if (!width || !height) return undefined;
    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const source = document.createElement('canvas');
    source.width = width;
    source.height = height;
    const raw = source.getContext('2d');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!raw || !context) return undefined;
    const frame = raw.createImageData(width, height);
    const stride = width * 4;
    let hasColor = false;
    for (let row = 0; row < height; row++) {
      const scanline = pixels.subarray(row * stride, (row + 1) * stride);
      frame.data.set(scanline, (height - row - 1) * stride);
      if (!hasColor) hasColor = scanline.some((channel, index) => index % 4 !== 3 && channel > 0);
    }
    if (!hasColor) return undefined;
    raw.putImageData(frame, 0, 0);
    // Only the outlined photo frame is kept (centred 4:3 part of the view).
    const crop = photoFrame(width, height, fill);
    const scale = Math.min(1, 768 / Math.max(crop.width, crop.height));
    canvas.width = Math.max(1, Math.round(crop.width * scale));
    canvas.height = Math.max(1, Math.round(crop.height * scale));
    context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
    if (this.exposure === 'auto') {
      const exposed = context.getImageData(0, 0, canvas.width, canvas.height);
      if (autoLevels(exposed.data)) context.putImageData(exposed, 0, 0);
    }
    // Kept aside until World accepts the photo (a refused action leaves the last photo as it was).
    const taken = { canvas, content: { ...content, aspect: canvas.width / canvas.height, exposure: this.exposure } };
    this.pending.push(taken);
    return taken.content;
  }

  /** Photos taken and not yet accepted by World, in order. */
  private readonly pending: { canvas: HTMLCanvasElement; content: PhotoContent }[] = [];

  /** Forgets the photos whose action will never reach World (a session ends or drops its queue). */
  dropPending() {
    this.pending.length = 0;
  }

  /**
   * World accepted (or refused) the photo of this content (the very object `capture` returned):
   * it becomes the last photo, or is dropped. Matched by identity, never by order.
   */
  settle(content: PhotoContent, accepted: boolean) {
    const index = this.pending.findIndex(taken => taken.content === content);
    if (index < 0) return;
    const [taken] = this.pending.splice(index, 1);
    if (!taken || !accepted) return;
    const previous = this.lastPhoto;
    this.lastPhoto = {
      canvas: taken.canvas, revision: this.revision + 1, content: taken.content,
      ...(previous ? { previous: { canvas: previous.canvas, content: previous.content, revision: previous.revision } } : {}),
    };
    // A new photo is the one projected.
    this.selected = 'last';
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
export { KEYSTONE } from '../runtime/projector-state';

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

/** Reference up of a spot's slide camera: the world up, or north when the spot looks up or down. */
function slideUp(forward: readonly number[]): Vec3 {
  return Math.abs(forward[1]!) > 0.97 ? [0, 0, -1] : [0, 1, 0];
}

/**
 * Turn of the picture on the slide (radians, positive to the right like a head lean): the angle
 * of the projector's `up` around its axis, from the up of the slide camera. Zero for an upright
 * projector; the head lean for the robot's; any angle for a mirror image.
 */
export function slideTurn(forward: readonly number[], up: readonly number[]) {
  const sky = slideUp(forward);
  const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const cross = (a: readonly number[], b: readonly number[]): Vec3 => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
  const right = cross(forward, sky);
  const length = Math.hypot(...right) || 1;
  const cameraRight = right.map(value => value / length) as Vec3;
  const cameraUp = cross(cameraRight, forward);
  return Math.atan2(dot(up, cameraRight), dot(up, cameraUp));
}

/** How a slide is painted: picture, proportions, throw, turn, mirror image, corrections, outline. */
interface SlidePaint {
  readonly image: CanvasImageSource & { width: number; height: number };
  readonly aspect: number;
  readonly throwRatio: number;
  readonly turn: number;
  /** A mirror image (odd number of reflections): the picture is seen the other way round. */
  readonly mirrored: boolean;
  readonly adjust: SlideAdjust;
  /** Slide outline that keeps its light (u right, v up, −½..½), the mirror's. */
  readonly clip?: readonly SlidePoint[];
  /** Colour of the filters crossed (each channel 0–1). */
  readonly tint?: readonly [number, number, number];
}

/** One projection spot: a spot light whose slide (map) is the picture, black around it. */
class SlideSpot {
  readonly light = new SpotLight(0xffffff, 0, 7, 0.4, 0.02, 2);
  private readonly slide = document.createElement('canvas');
  private readonly texture: CanvasTexture;
  key = '';
  pose = '';

  constructor(scene: Scene) {
    this.slide.width = this.slide.height = 512;
    this.texture = new CanvasTexture(this.slide);
    this.texture.colorSpace = SRGBColorSpace;
    this.light.map = this.texture;
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(512, 512);
    this.light.shadow.camera.near = 0.05;
    this.light.shadow.bias = -0.0005;
    this.light.shadow.normalBias = 0.02;
    this.light.visible = false;
    scene.add(this.light, this.light.target);
  }

  /**
   * The slide: the picture centred in a square, black around it (black emits no light). The cone
   * circumscribes the picture, so its proportions and the throw ratio are exact.
   */
  paint(paint: SlidePaint) {
    const g = this.slide.getContext('2d');
    if (!g) return;
    const angle = projectorConeAngle(paint.aspect, paint.throwRatio);
    const half = this.slide.width / 2;
    // The picture fills the same share of the slide whatever the angle: only the cone changes.
    const width = (0.5 / paint.throwRatio) / Math.tan(angle) * half * 2;
    const height = width / paint.aspect;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.slide.width, this.slide.height);
    // The projector's up turns the picture (the light cone itself stays upright).
    g.translate(half, half);
    g.rotate(SLIDE_ROLL * paint.turn);
    if (paint.mirrored) g.scale(-1, 1);
    // Now x = u · width, y = −v · height: the mirror outline keeps its light, nothing else.
    if (paint.clip) {
      g.beginPath();
      paint.clip.forEach(([u, v], index) => index ? g.lineTo(u * width, -v * height) : g.moveTo(u * width, -v * height));
      g.closePath();
      g.clip();
    }
    g.scale(paint.adjust.flip[0] ? -1 : 1, paint.adjust.flip[1] ? -1 : 1);
    if (paint.adjust.keystone[0] || paint.adjust.keystone[1]) drawKeystoned(g, paint.image, width, height, paint.adjust.keystone);
    else g.drawImage(paint.image, -width / 2, -height / 2, width, height);
    // Filters: the light keeps their colour only (multiplied, black stays black).
    if (paint.tint) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = `rgb(${paint.tint.map(value => Math.round(Math.max(0, Math.min(1, value)) * 255)).join(',')})`;
      g.fillRect(-width, -height, 2 * width, 2 * height);
      g.globalCompositeOperation = 'source-over';
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.texture.needsUpdate = true;
  }

  /** Points the spot: from `origin` along `forward`, slide camera up `up`, cone `angle`. */
  aim(origin: readonly number[], forward: readonly number[], angle: number, intensity: number, near: number, distance: number) {
    this.light.angle = angle;
    this.light.position.set(origin[0]!, origin[1]!, origin[2]!);
    this.light.target.position.set(origin[0]! + forward[0]! * 2, origin[1]! + forward[1]! * 2, origin[2]! + forward[2]! * 2);
    this.light.shadow.camera.up.set(...slideUp(forward));
    this.light.target.updateMatrixWorld();
    this.light.shadow.camera.near = near;
    this.light.distance = distance;
    this.light.intensity = intensity;
    this.light.visible = true;
  }

  /** Whether the lenses and mirrors stop this light (a projector itself) or let it through (its image in one of them). */
  stoppedByOptics(stopped: boolean) {
    const layers = this.light.shadow.camera.layers;
    if (stopped) layers.enable(OPTIC_LAYER);
    else layers.disable(OPTIC_LAYER);
  }

  setShadowSize(size: number) {
    if (this.light.shadow.mapSize.x === size) return;
    this.light.shadow.mapSize.set(size, size);
    this.light.shadow.map?.dispose();
    this.light.shadow.map = null;
  }

  dispose() {
    this.light.removeFromParent();
    this.light.target.removeFromParent();
    this.light.shadow.dispose();
    this.texture.dispose();
  }
}

/** Light of the projector at full power (spot intensity, decay 2). */
const PROJECTOR_POWER = 28;

/**
 * The robot projector: real spot lights whose slide is the photo (additive light, shadows, the
 * picture grows with distance and spills over). Projected on an image marking, the photo
 * multiplies its brightness like a transparency laid on it: a photo of image A on image B shows
 * their superimposition (visual secrets, moiré). On a screen that asks for it (`match.snap`), a
 * projection close enough is held exactly over the screen (auto-alignment).
 *
 * Lot O2: the logic (`World.projections`) gives the projector and its images in plane mirrors;
 * each is a spot of a fixed pool of PHOTO_LIMITS.reflections + 1, cut to its mirror outline and
 * lit only in front of its mirror (projection-clip.ts). The pool size never depends on the
 * graphics profile; only the shadow map size does.
 */
export class PhotoProjection {
  private readonly spots: SlideSpot[];
  private readonly crop = document.createElement('canvas');
  private lastPose = '';
  mode: 'plain' | 'snapped' = 'plain';
  /** Screen the photo is held on (auto-alignment), if any. */
  snapped?: string;
  /** Width of the picture on the surface aimed at, in metres (diagnostics and tests). */
  footprint = 0;
  /** Projections drawn this frame (the projector and its mirror images) and their mirrors. */
  drawn: readonly string[] = [];
  /** Clip planes of the visible spots, in pool order (for projection-clip.ts). */
  clips: ({ normal: Vec3; offset: number } | undefined)[] = [];

  constructor(private readonly photo: RobotPhoto, scene: Scene) {
    installProjectionClip();
    this.spots = Array.from({ length: PHOTO_LIMITS.reflections + 1 }, () => new SlideSpot(scene));
  }

  /** The direct spot (shader warm-up, tests). */
  get projector() {
    return this.spots[0]!.light;
  }

  /** Every spot of the pool (shader warm-up compiles each count once). */
  get lights() {
    return this.spots.map(spot => spot.light);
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

  /** Shadow map size of the projector spots (follows the quality profile). */
  setShadowSize(size: number) {
    for (const spot of this.spots) spot.setShadowSize(size);
  }

  /** The pixels of the photo a source projects: the robot's chosen photo, or the floppy of a fixed projector. */
  private slideOf(world: World, source: PhotoSource, robot: PhotoSlot | undefined): PhotoSlot | undefined {
    if (source.entity === undefined) return robot;
    const key = source.disk ? world.photoDiskKey(source.disk) : undefined;
    const stored = key ? this.photo.disk(key) : undefined;
    return stored ? { image: stored.canvas, key: `disk:${key}:${stored.revision}` } : undefined;
  }

  /** Paints a spot's slide when what it shows changed. */
  private paintOnce(spot: SlideSpot, key: string, paint: () => SlidePaint) {
    if (spot.key === key) return;
    spot.paint(paint());
    spot.key = key;
  }

  /**
   * Places the projections for this frame: those of the robot (when `enabled`) and of the fixed
   * projectors, as the logic shares them (`World.sharedProjections`), each with the photo of its
   * source. Returns whether a photo is projected and whether a spot moved or changed (shadow
   * maps then need a refresh).
   */
  place(world: World, enabled: boolean, adjust: SlideAdjust = NO_ADJUST) {
    const wasOn = this.spots.map(spot => spot.light.visible);
    for (const spot of this.spots) spot.light.visible = false;
    this.clips = [];
    this.drawn = [];
    const robotSlide = enabled ? this.photo.projected : undefined;
    // A projection whose picture is not loaded yet is not drawn (the logic already has it).
    const entries = world.sharedProjections.flatMap(({ source, projection }) => {
      const slide = this.slideOf(world, source, robotSlide);
      return slide ? [{ source, projection, slide }] : [];
    }).slice(0, this.spots.length);
    if (!entries.length) {
      this.snapped = undefined;
      return { lit: false, moved: wasOn.some(Boolean) };
    }
    const poses: string[] = [];
    let snapped: Snap | undefined;
    entries.forEach(({ source, projection, slide }, index) => {
      const spot = this.spots[index]!;
      const fromRobot = source.entity === undefined;
      const direct = projection.via.length === 0;
      // Only a projector itself is stopped by the lenses (their images pass through them).
      spot.stoppedByOptics(direct);
      const images = source.content.images;
      const aspect = slide.image.width / slide.image.height;
      // The corrections of the picture are the robot's; a fixed projector shows the photo as it is.
      const corrections = fromRobot ? adjust : NO_ADJUST;
      const adjustKey = `${corrections.keystone.map(value => value.toFixed(2)).join(',')}|${corrections.flip.map(Number).join('')}`;
      const turn = slideTurn(projection.forward, projection.up);
      // Auto-alignment, for the robot only (a fixed projector is aimed by the author): straight
      // from the projector, or through mirrors for screens asking for it.
      const snap = fromRobot && (direct || !snapped)
        ? family('photo').snapProjection(world, { aspect, throwRatio: projection.throwRatio, images }, projection.origin, projection.forward, this.snapped, { up: projection.up, through: !direct })
        : undefined;
      if (snap && !snapped) {
        snapped = snap;
        // The projector stands on the screen axis at the same distance and only the image part
        // of the photo is projected, exactly over the screen (upright on it).
        const screenAspect = snap.width / snap.height;
        const snapThrow = snap.distance / snap.width;
        const origin = snap.centre.map((value, k) => value + snap.normal[k]! * snap.distance);
        const forward = snap.normal.map(value => -value);
        this.paintOnce(spot, `snap|${slide.key}|${snap.entity}|${projection.mirrored}`, () => ({
          image: this.cropOf(slide.image, snap.rect), aspect: screenAspect, throwRatio: snapThrow,
          turn: slideTurn(forward, snap.up), mirrored: projection.mirrored, adjust: NO_ADJUST,
        }));
        spot.aim(origin, forward, projectorConeAngle(screenAspect, snapThrow), PROJECTOR_POWER * projection.intensity, 0.05, 7);
        this.footprint = snap.width;
        poses.push(`${snap.entity}|${snap.distance.toFixed(3)}|${slide.key}`);
        this.clips.push(undefined);
      } else {
        // A real projector: the picture grows with distance, spills past the object aimed at and
        // leaves its shadow on what lies behind. Brightness falls with the square of the distance.
        const clip = projection.clip;
        this.paintOnce(spot, `plain|${slide.key}|${projection.throwRatio}|${projection.aspect}|${turn.toFixed(3)}|${projection.mirrored}|${adjustKey}|${projection.tint?.join(',') ?? ''}|${clip?.map(point => point.map(value => value.toFixed(4)).join(',')).join(';') ?? ''}`, () => ({
          image: slide.image, aspect: projection.aspect, throwRatio: projection.throwRatio, turn, mirrored: projection.mirrored, adjust: corrections, clip,
          ...(projection.tint ? { tint: projection.tint as [number, number, number] } : {}),
        }));
        // A mirror image starts at its mirror: nothing between it and the mirror casts a shadow.
        const near = projection.plane ? Math.max(0.05, 0.95 * nearestCrossing(projection)) : 0.05;
        const start = projection.plane ? projection.origin : projection.origin.map((value, k) => value + projection.forward[k]! * 0.02);
        spot.aim(start, projection.forward, projectorConeAngle(projection.aspect, projection.throwRatio), PROJECTOR_POWER * projection.intensity, near, 7 + near);
        if (index === 0) {
          const surface = firstPhotoSurface(world, projection.origin, projection.forward);
          this.footprint = surface ? projectedImageSize(surface.distance, aspect, projection.throwRatio).width : 0;
        }
        poses.push(`${projection.origin.map(value => value.toFixed(4))}|${projection.forward.map(value => value.toFixed(4))}|${direct}|${spot.key}`);
        this.clips.push(projection.plane);
      }
      // « direct », mirror paths; a fixed projector is named before its path.
      this.drawn = [...this.drawn, [...(fromRobot ? [] : [source.entity]), ...projection.via].join('>')];
    });
    this.snapped = snapped?.entity;
    this.mode = snapped ? 'snapped' : 'plain';
    const full = poses.join(';');
    const moved = full !== this.lastPose || this.spots.some((spot, index) => spot.light.visible !== wasOn[index]);
    this.lastPose = full;
    return { lit: true, moved };
  }

  dispose() {
    for (const spot of this.spots) spot.dispose();
  }
}

/** Shortest distance, along a mirror image's axis, from it to its mirror within its outline. */
function nearestCrossing(projection: VirtualProjector) {
  const plane = projection.plane!;
  let nearest = Infinity;
  for (const point of projection.clip ?? [[0, 0] as const]) {
    const ray = family('photo').slideRay(projection, point);
    const denominator = plane.normal[0] * ray[0] + plane.normal[1] * ray[1] + plane.normal[2] * ray[2];
    if (Math.abs(denominator) < 1e-9) continue;
    const t = -(plane.normal[0] * projection.origin[0] + plane.normal[1] * projection.origin[1] + plane.normal[2] * projection.origin[2] + plane.offset) / denominator;
    const depth = t * (ray[0] * projection.forward[0] + ray[1] * projection.forward[1] + ray[2] * projection.forward[2]);
    if (depth > 0) nearest = Math.min(nearest, depth);
  }
  return Number.isFinite(nearest) ? nearest : 0.05;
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
