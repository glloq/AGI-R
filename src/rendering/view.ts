import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { RoomModel } from './glb';
import type { World } from '../runtime/world';

const emissiveMechanisms = new Set([
  'lamp', 'switch', 'socket', 'receiver', 'timed-button', 'plate', 'counter', 'sequence', 'tick-delay',
]);

export class View {
  readonly renderer: T.WebGLRenderer;
  readonly camera = new T.PerspectiveCamera(52, 1, 0.1, 100);
  readonly scene = new T.Scene();
  readonly robot = new T.Group();
  private readonly cube = new T.BoxGeometry();
  private readonly materials = new Map<string, T.MeshStandardMaterial>();
  private readonly objects = new Map<string, T.Object3D>();
  private readonly tracks: T.Mesh[] = [];
  private readonly lamp = new T.SpotLight(0xe0faff, 0, 8, Math.PI / 7, 0.6);
  private readonly beam = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
    color: '#ffbc71', depthTest: true,
  }));
  private lastBeams: World['beams'] | undefined;
  private shadowsDirty = true;
  private width = 0;
  private height = 0;
  private readonly observer: ResizeObserver;
  readonly software: boolean | undefined;
  readonly textureLimit: number;

  constructor(private readonly host: HTMLElement, world: World, model?: RoomModel) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'Vue 3D du robot et de la salle');
    const context = canvas.getContext('webgl2', { antialias: false });
    if (!context) throw new Error('WebGL 2 est requis pour afficher la salle.');
    const debug = context.getExtension('WEBGL_debug_renderer_info');
    this.software = debug ? /swiftshader|llvmpipe|software/i.test(
      String(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)),
    ) : undefined;
    this.textureLimit = context.getParameter(context.MAX_TEXTURE_SIZE);
    this.renderer = new T.WebGLRenderer({ canvas, context });
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new T.Color('#101d27');
    this.scene.add(new T.HemisphereLight('#e8f8ff', '#445260', 2));
    const sun = new T.DirectionalLight('#fff1db', 2.4);
    sun.position.set(-4, 8, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -8;
    sun.shadow.camera.right = sun.shadow.camera.top = 8;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    for (const entity of world.room.entities) {
      const source = model?.nodes.get(entity.id);
      const object = source ? clone(source) : this.box(entity.color, ...entity.size);
      object.traverse(node => {
        if (!(node instanceof T.Mesh)) return;
        node.castShadow = entity.solid;
        node.receiveShadow = true;
      });
      this.objects.set(entity.id, object);
      this.scene.add(object);
    }

    this.robot.add(this.box('#e6a66a', 0.65, 0.36, 0.68, 0, 0.34));
    this.robot.add(this.box('#91dbed', 0.42, 0.24, 0.36, 0, 0.64, -0.13));
    for (const side of [-1, 1]) {
      this.robot.add(this.box('#132a38', 0.12, 0.27, 0.8, side * 0.34, 0.16));
      this.robot.add(this.box('#effaff', 0.11, 0.07, 0.025, side * 0.1, 0.65, -0.32));
      for (let index = 0; index < 4; index++) {
        const tread = this.box('#526b75', 0.13, 0.025, 0.08, side * 0.34, 0.302, index * 0.2 - 0.38);
        this.tracks.push(tread);
        this.robot.add(tread);
      }
    }
    this.lamp.position.set(0, 0.62, -0.36);
    this.lamp.target.position.set(0, 0.12, -4);
    this.robot.add(this.lamp, this.lamp.target);
    this.beam.frustumCulled = false;
    this.scene.add(this.robot, this.beam);

    host.prepend(canvas);
    this.observer = new ResizeObserver(() => {
      this.width = this.height = 0;
    });
    this.observer.observe(host);
  }

  private box(color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    let material = this.materials.get(color);
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: 0.86 });
      this.materials.set(color, material);
    }
    const mesh = new T.Mesh(this.cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  draw(world: World, yaw: number, zoom: number, scale: number, ticks: number, lamp: boolean) {
    const hostWidth = this.host.clientWidth;
    const hostHeight = this.host.clientHeight;
    const factor = Math.min(scale, 1920 / Math.max(1, hostWidth), 1080 / Math.max(1, hostHeight));
    const width = Math.max(1, Math.floor(hostWidth * factor));
    const height = Math.max(1, Math.floor(hostHeight * factor));
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.camera.aspect = width / height;
      this.renderer.setSize(width, height, false);
      this.camera.updateProjectionMatrix();
    }
    for (const entity of world.room.entities) {
      const object = this.objects.get(entity.id);
      if (!object) continue;
      object.visible = world.visible(entity);
      const [x, y, z] = world.position(entity);
      if (object.position.x !== x || object.position.y !== y || object.position.z !== z) {
        object.position.set(x, y, z);
        this.shadowsDirty ||= entity.solid;
      }
      const mechanism = entity.mechanism;
      if (mechanism?.type === 'crank' || mechanism?.type === 'mirror') {
        const angle = world.angle(entity.id);
        if (object.rotation[mechanism.axis] !== angle) {
          object.rotation[mechanism.axis] = angle;
          this.shadowsDirty ||= entity.solid;
        }
      }
      if (object instanceof T.Mesh && mechanism && emissiveMechanisms.has(mechanism.type)) {
        object.material = world.active(entity.id)
          ? this.statusMaterial(entity.color)
          : this.materials.get(entity.color) ?? object.material;
      }
    }
    if (this.lastBeams !== world.beams) {
      this.lastBeams = world.beams;
      this.beam.geometry.dispose();
      this.beam.geometry = new T.BufferGeometry();
      this.beam.geometry.setAttribute('position', new T.Float32BufferAttribute(world.beams.flat(2), 3));
      this.beam.visible = world.beams.length > 0;
    }
    this.robot.position.set(...world.player);
    this.robot.rotation.y = world.heading;
    this.lamp.intensity = lamp ? 24 : 0;
    if (world.moving) this.tracks.forEach((tread, i) => {
      tread.position.z = ((i % 4 * 0.2 + ticks * 0.06) % 0.8) - 0.4;
    });
    const target = this.robot.position.clone().add(new T.Vector3(0, 0.65, 0));
    const offset = new T.Vector3(Math.sin(yaw) * 4, 2.7, Math.cos(yaw) * 4);
    const end = target.clone().add(offset);
    const fraction = world.obstruction(target.toArray(), end.toArray(), 0.14);
    this.camera.position.copy(target).addScaledVector(offset, Math.max(0.02, fraction - 0.01));
    this.camera.lookAt(target);
    if (this.camera.fov !== zoom) {
      this.camera.fov = zoom;
      this.camera.updateProjectionMatrix();
    }
    this.renderer.shadowMap.needsUpdate = this.shadowsDirty;
    this.shadowsDirty = false;
    this.renderer.info.reset();
    this.renderer.render(this.scene, this.camera);
  }

  private statusMaterial(color: string) {
    const key = `active:${color}`;
    let material = this.materials.get(key);
    if (!material) {
      material = new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.65 });
      this.materials.set(key, material);
    }
    return material;
  }

  invalidateShadows() {
    this.shadowsDirty = true;
  }

  dispose() {
    this.observer.disconnect();
    this.cube.dispose();
    this.beam.geometry.dispose();
    this.beam.material.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.scene.traverse(object => {
      if (object instanceof T.DirectionalLight) object.shadow.dispose();
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
