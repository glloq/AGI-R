import { paintCipher } from './visual-cipher';
import { paintMoire } from './moire';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type Scene } from 'three';
import { firstPhotoSurface, projectedPhotoWidth } from '../runtime/photo-sight';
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
    const scale = Math.min(1, 768 / Math.max(width, height));
    this.canvas.width = Math.max(1, Math.round(width * scale));
    this.canvas.height = Math.max(1, Math.round(height * scale));
    context.drawImage(source, 0, 0, this.canvas.width, this.canvas.height);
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
  private readonly composite = document.createElement('canvas');
  mode: 'plain' | 'moire' | 'cipher' = 'plain';

  constructor(private readonly photo: RobotPhoto, scene: Scene) {
    this.texture = new CanvasTexture(photo.image);
    this.texture.colorSpace = SRGBColorSpace;
    this.mesh = new Mesh(new PlaneGeometry(), new MeshBasicMaterial({ map: this.texture, toneMapped: false }));
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  place(world: World, origin: Vector3, direction: Vector3, enabled: boolean) {
    this.mesh.visible = false;
    if (!enabled || !this.photo.revision) return false;
    const surface = firstPhotoSurface(world, origin.toArray(), direction.toArray());
    if (!surface) return false;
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
    const imageWidth = projectedPhotoWidth(distance, aspect, width, height);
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
    this.mesh.scale.set(imageWidth, imageWidth / aspect, 1);
    this.mesh.position.copy(contact).addScaledVector(normal, 0.002);
    this.mesh.lookAt(this.mesh.position.clone().add(normal));
    this.mesh.visible = true;
    return true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
