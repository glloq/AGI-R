import { paintCipher } from './visual-cipher';
import { paintMoire } from './moire';
import { CanvasTexture, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, SpotLight, SRGBColorSpace, Vector3, type Scene } from 'three';
import { firstPhotoSurface, photoFrame, PROJECTOR_THROW, projectedImageSize, projectedPhotoWidth, projectorConeAngle } from '../runtime/photo-sight';
import type { World } from '../runtime/world';

export class RobotPhoto {
  private readonly canvas = document.createElement('canvas');
  revision = 0;
  code?: string;

  get image(): HTMLCanvasElement {
    return this.canvas;
  }

  capture(gl: WebGLRenderingContext | WebGL2RenderingContext, code?: string) {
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
    this.code = code;
    this.revision++;
    return true;
  }

}

export class PhotoProjection {
  private texture: CanvasTexture;
  private textureWidth = 0;
  private textureHeight = 0;
  private readonly mesh: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private loadedRevision = 0;
  private loadedRecipe = '';
  private readonly photoHorizontal = { value: new Vector3() };
  private readonly photoVertical = { value: new Vector3() };
  private readonly projectorDepth = { value: new Vector3() };
  private readonly composite = document.createElement('canvas');
  /** Plain photos: a real projector (spot light whose cookie is the photo, with shadows). */
  readonly projector = new SpotLight(0xffffff, 0, 7, 0.4, 0.02, 2);
  private readonly slide = document.createElement('canvas');
  private readonly slideTexture: CanvasTexture;
  private slideRevision = 0;
  private lastPose = '';
  private throwRatio: number = PROJECTOR_THROW.default;
  mode: 'plain' | 'moire' | 'cipher' = 'plain';
  /** Width of the picture on the surface aimed at, in metres (diagnostics and tests). */
  footprint = 0;

  constructor(private readonly photo: RobotPhoto, scene: Scene) {
    this.texture = new CanvasTexture(photo.image);
    this.texture.colorSpace = SRGBColorSpace;
    const material = new MeshBasicMaterial({
      map: this.texture, toneMapped: false, transparent: true, depthWrite: false,
    });
    material.onBeforeCompile = shader => {
      shader.uniforms.photoHorizontal = this.photoHorizontal;
      shader.uniforms.photoVertical = this.photoVertical;
      shader.uniforms.projectorDepth = this.projectorDepth;
      shader.fragmentShader = `
        uniform vec3 photoHorizontal;
        uniform vec3 photoVertical;
        uniform vec3 projectorDepth;
      ` + shader.fragmentShader.replace('#include <map_fragment>', `
        vec3 plane = vec3(vMapUv - 0.5, 1.0);
        float depth = dot(projectorDepth, plane);
        if (depth <= 0.0) discard;
        vec2 photoUv = 0.5 + vec2(dot(photoHorizontal, plane), dot(photoVertical, plane)) / depth;
        vec2 edge = min(photoUv, 1.0 - photoUv);
        float fade = smoothstep(0.0, 0.025, min(edge.x, edge.y));
        if (fade <= 0.0) discard;
        diffuseColor *= texture2D(map, photoUv);
        diffuseColor.a *= fade;
      `);
    };
    this.mesh = new Mesh(new PlaneGeometry(), material);
    this.mesh.visible = false;
    scene.add(this.mesh);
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
   * The slide: the photo centred in a square, black around it (black emits no light). The cone
   * circumscribes the picture, so its proportions and the throw ratio are exact.
   */
  private paintSlide() {
    const g = this.slide.getContext('2d');
    if (!g) return;
    const aspect = this.photo.image.width / this.photo.image.height;
    const angle = projectorConeAngle(aspect, this.throwRatio);
    const extent = Math.tan(angle);
    const half = this.slide.width / 2;
    // The picture fills the same share of the slide whatever the angle: only the cone changes.
    const width = (0.5 / this.throwRatio) / extent * half * 2;
    const height = width / aspect;
    g.fillStyle = '#000';
    g.fillRect(0, 0, this.slide.width, this.slide.height);
    g.drawImage(this.photo.image, half - width / 2, half - height / 2, width, height);
    this.projector.angle = angle;
    this.slideTexture.needsUpdate = true;
    this.slideRevision = this.photo.revision;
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
  place(world: World, origin: Vector3, direction: Vector3, enabled: boolean, throwRatio: number = PROJECTOR_THROW.default) {
    this.mesh.visible = false;
    if (throwRatio !== this.throwRatio) {
      // A new projection angle: the cone widens or narrows (the slide keeps its proportions).
      this.throwRatio = throwRatio;
      if (this.photo.revision) this.projector.angle = projectorConeAngle(this.photo.image.width / this.photo.image.height, throwRatio);
    }
    const wasOn = this.projector.visible;
    this.projector.visible = false;
    if (!enabled || !this.photo.revision) return { lit: false, moved: wasOn };
    const surface = firstPhotoSurface(world, origin.toArray(), direction.toArray());
    const reader = surface?.entity.mechanism;
    const pattern = reader?.type === 'photo-reader' ? reader.cipher ?? reader.moire : undefined;
    if (!surface || !pattern) {
      // A real projector: the picture grows with distance, spills past the object aimed at and
      // leaves its shadow on what lies behind. Brightness falls with the square of the distance.
      if (this.slideRevision !== this.photo.revision) this.paintSlide();
      this.mode = 'plain';
      this.projector.position.copy(origin).addScaledVector(direction, 0.02);
      this.projector.target.position.copy(origin).addScaledVector(direction, 2);
      this.projector.target.updateMatrixWorld();
      this.projector.intensity = 28;
      this.projector.visible = true;
      const aspect = this.photo.image.width / this.photo.image.height;
      this.footprint = surface ? projectedImageSize(surface.distance, aspect, this.throwRatio).width : 0;
      const pose = `${origin.toArray().map(value => value.toFixed(4))}|${direction.toArray().map(value => value.toFixed(4))}|${this.photo.revision}|${this.throwRatio}`;
      const moved = pose !== this.lastPose || !wasOn;
      this.lastPose = pose;
      return { lit: true, moved };
    }
    return { lit: this.placeOnReader(world, surface, direction), moved: wasOn };
  }

  /** Coded photos (moiré, cipher) stay inside the reader face: their trames are the clue. */
  private placeOnReader(world: World, surface: NonNullable<ReturnType<typeof firstPhotoSurface>>, direction: Vector3) {
    const { contact: point, center, distance, entity: { size } } = surface;
    const contact = new Vector3(...point);
    const directionValues = direction.toArray();
    let axis: 0 | 1 | 2 = 0;
    let error = Infinity;
    for (const candidate of [0, 1, 2] as const) {
      if (Math.abs(directionValues[candidate]) < 0.001) continue;
      const faceError = Math.abs(Math.abs(point[candidate] - center[candidate]) - size[candidate] / 2);
      if (faceError < error) {
        error = faceError;
        axis = candidate;
      }
    }
    const normal = new Vector3().setComponent(axis, -Math.sign(directionValues[axis]));
    const horizontal = axis === 0 ? 2 : 0;
    const vertical = axis === 1 ? 2 : 1;
    const width = Math.max(0, size[horizontal] - 2 * Math.abs(point[horizontal] - center[horizontal]));
    const height = Math.max(0, size[vertical] - 2 * Math.abs(point[vertical] - center[vertical]));
    const aspect = this.photo.image.width / this.photo.image.height;
    const imageWidth = projectedPhotoWidth(distance, aspect, width, height, this.throwRatio);
    if (imageWidth < 0.06) return false;
    const reader = surface.entity.mechanism;
    const pattern = reader?.type === 'photo-reader' ? reader.cipher ?? reader.moire : undefined;
    const angle = pattern ? world.photoAngle(surface.entity) - pattern.target : 0;
    const coded = reader?.type === 'photo-reader' && reader.cipher;
    const recipe = pattern ? `${surface.entity.id}/${angle}` : '';
    if (this.loadedRevision !== this.photo.revision || recipe !== this.loadedRecipe) {
      const cipher = coded && paintCipher(this.composite, this.photo.image, this.photo.code,
        { code: reader.code, glyph: coded.glyph }, angle);
      const moire = !coded && pattern && paintMoire(this.composite, this.photo.image, angle);
      const image = cipher || moire ? this.composite : this.photo.image;
      if (this.textureWidth !== image.width || this.textureHeight !== image.height) {
        this.texture.dispose();
        this.texture = new CanvasTexture(image);
        this.texture.colorSpace = SRGBColorSpace;
        this.mesh.material.map = this.texture;
        this.textureWidth = image.width;
        this.textureHeight = image.height;
      } else this.texture.image = image;
      this.mode = cipher ? 'cipher' : moire ? 'moire' : 'plain';
      this.texture.needsUpdate = true;
      this.loadedRevision = this.photo.revision;
      this.loadedRecipe = recipe;
    }
    this.mesh.position.copy(contact).addScaledVector(normal, 0.002);
    this.mesh.lookAt(this.mesh.position.clone().add(normal));
    const material = this.mesh.material;
    {
      // The trames use dark cells as part of their legibility contract.
      material.blending = NormalBlending;
      material.opacity = 0.92;
      this.mesh.scale.set(imageWidth, imageWidth / aspect, 1);
      this.photoHorizontal.value.set(1, 0, 0);
      this.photoVertical.value.set(0, 1, 0);
      this.projectorDepth.value.set(0, 0, 1);
    }
    this.mesh.visible = true;
    return true;
  }

  dispose() {
    this.projector.removeFromParent();
    this.projector.target.removeFromParent();
    this.projector.shadow.dispose();
    this.slideTexture.dispose();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
