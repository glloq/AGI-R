import { paintCipher } from './visual-cipher';
import { paintMoire } from './moire';
import { AdditiveBlending, CanvasTexture, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, SRGBColorSpace, Vector3, type Scene } from 'three';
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
  private readonly photoHorizontal = { value: new Vector3() };
  private readonly photoVertical = { value: new Vector3() };
  private readonly projectorDepth = { value: new Vector3() };
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly planeX = new Vector3();
  private readonly planeY = new Vector3();
  private readonly composite = document.createElement('canvas');
  mode: 'plain' | 'moire' | 'cipher' = 'plain';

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
    this.mesh.position.copy(contact).addScaledVector(normal, 0.002);
    this.mesh.lookAt(this.mesh.position.clone().add(normal));
    const material = this.mesh.material;
    if (this.mode === 'plain') {
      const incidence = Math.abs(direction.dot(normal));
      material.blending = AdditiveBlending;
      material.opacity = 0.64 * Math.sqrt(incidence) / (1 + (distance / 4) ** 2);
      const warp = 1 + 2 * (1 - incidence);
      const planeWidth = Math.min(width, imageWidth * warp);
      const planeHeight = Math.min(height, imageWidth / aspect * warp);
      this.mesh.scale.set(planeWidth, planeHeight, 1);
      this.right.set(-direction.z, 0, direction.x).normalize();
      this.up.crossVectors(this.right, direction);
      this.planeX.set(planeWidth, 0, 0).applyQuaternion(this.mesh.quaternion);
      this.planeY.set(0, planeHeight, 0).applyQuaternion(this.mesh.quaternion);
      this.photoHorizontal.value.set(this.planeX.dot(this.right) / imageWidth, this.planeY.dot(this.right) / imageWidth, 0);
      this.photoVertical.value.set(this.planeX.dot(this.up) * aspect / imageWidth, this.planeY.dot(this.up) * aspect / imageWidth, 0);
      this.projectorDepth.value.set(this.planeX.dot(direction) / distance, this.planeY.dot(direction) / distance, 1);
    } else {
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
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.texture.dispose();
  }
}
