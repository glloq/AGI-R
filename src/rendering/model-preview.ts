import {
  AmbientLight, Box3, Box3Helper, Color, DirectionalLight, GridHelper, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type Object3D,
} from 'three';

/**
 * Preview of the importer (docs/36 § 5): one small WebGL context while the dialog is open, a
 * frame drawn only when something changes (a setting, a test slider, a drag), never per
 * animation frame. The green box is the entity box the model will fill.
 */
export class ModelPreview {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(35, 4 / 3, 0.01, 200);
  private readonly box = new Box3Helper(new Box3(), new Color('#5ee07a'));
  private readonly grid = new GridHelper(2, 8, 0x4c6170, 0x2a3640);
  private model?: Object3D;
  private yaw = -0.7;
  private pitch = 0.45;
  private radius = 2;
  private readonly target = new Vector3();
  private pending = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.scene.background = new Color('#101d27');
    const sun = new DirectionalLight(0xffffff, 2.4);
    sun.position.set(3, 5, 4);
    this.scene.add(new AmbientLight(0xffffff, 1.3), sun, this.box, this.grid);
    let drag: { x: number; y: number } | undefined;
    canvas.addEventListener('pointerdown', event => {
      drag = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!drag) return;
      this.yaw -= (event.clientX - drag.x) * 0.01;
      this.pitch = Math.max(-1.2, Math.min(1.4, this.pitch + (event.clientY - drag.y) * 0.01));
      drag = { x: event.clientX, y: event.clientY };
      this.request();
    });
    canvas.addEventListener('pointerup', () => { drag = undefined; });
    canvas.addEventListener('wheel', event => {
      event.preventDefault();
      this.radius = Math.max(0.1, this.radius * (event.deltaY > 0 ? 1.1 : 0.9));
      this.request();
    }, { passive: false });
  }

  /** Shows a model; `bounds` is its box at rest (centre and size, metres). */
  show(model: Object3D | undefined, bounds?: { center: readonly number[]; size: readonly number[] }) {
    if (this.model) this.scene.remove(this.model);
    this.model = model;
    if (model) this.scene.add(model);
    if (bounds) {
      const half = new Vector3(...bounds.size).multiplyScalar(0.5);
      const center = new Vector3(...bounds.center);
      this.box.box.set(center.clone().sub(half), center.clone().add(half));
      this.target.copy(center);
      this.radius = Math.max(0.3, half.length() * 4.6);
      const side = Math.max(1, Math.ceil(Math.max(bounds.size[0]!, bounds.size[2]!) * 2));
      this.grid.scale.setScalar(side / 2);
      this.grid.position.set(center.x, center.y - half.y, center.z);
    }
    this.box.visible = Boolean(model && bounds);
    this.request();
  }

  /** Draws once at the next animation frame (several changes in a frame draw once). */
  request() {
    if (this.pending) return;
    this.pending = true;
    requestAnimationFrame(() => {
      this.pending = false;
      this.draw();
    });
  }

  private draw() {
    const width = this.canvas.clientWidth || 320;
    const height = this.canvas.clientHeight || 240;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const offset = new Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    this.camera.position.copy(this.target).addScaledVector(offset, this.radius);
    this.camera.lookAt(this.target);
    this.renderer.render(this.scene, this.camera);
    this.canvas.dataset.previewFrames = String(Number(this.canvas.dataset.previewFrames ?? 0) + 1);
  }

  /** Catalogue picture: the model alone, 96 px, as a PNG data URL. */
  picture() {
    const helpers = [this.box.visible, this.grid.visible];
    this.box.visible = this.grid.visible = false;
    const background = this.scene.background;
    this.scene.background = null;
    this.renderer.setClearAlpha(0);
    this.renderer.setSize(96, 96, false);
    this.camera.aspect = 1;
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL('image/png');
    this.box.visible = helpers[0]!;
    this.grid.visible = helpers[1]!;
    this.scene.background = background;
    this.renderer.setClearAlpha(1);
    this.draw();
    return url;
  }

  dispose() {
    if (this.model) this.scene.remove(this.model);
    this.box.dispose();
    this.grid.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
