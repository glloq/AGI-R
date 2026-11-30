import { loadingSlot } from '../loading/browser';
import { makeWallFinish } from './wall-finish';
import { robotSight, type PhotoAim } from '../runtime/photo-sight';
import { PhotoProjection, type RobotPhoto } from './robot-photo';
import { loadRobotModel, RobotVisual } from './robot-visual';
import { robotDimensions } from '../runtime/robot';
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { RoomModel } from './glb';
import type { World } from '../runtime/world';

const emissiveMechanisms = new Set([
  'lamp', 'switch', 'socket', 'receiver', 'timed-button', 'plate', 'counter', 'sequence', 'tick-delay', 'terminal', 'latch', 'signal-timer', 'facing-sensor', 'weight-plate', 'photo-reader',
]);

export interface RobotLook extends PhotoAim {
  firstPerson: boolean;
  projecting: boolean;
}

export class View {
  readonly renderer: T.WebGLRenderer;
  readonly camera = new T.PerspectiveCamera(52, 1, 0.1, 100);
  readonly scene = new T.Scene();
  readonly robot = new T.Group();
  private readonly cube = new T.BoxGeometry();
  private readonly materials = new Map<string, T.MeshStandardMaterial>();
  private readonly objects = new Map<string, T.Object3D>();
  private readonly projection: PhotoProjection;
  private wallFinish?: T.Texture;
  private readonly placeholder = new T.Group();
  private visual?: RobotVisual;
  private readonly tracks: T.Mesh[] = [];
  private readonly lamp = new T.SpotLight(0xe0faff, 0, 4, Math.PI / 7, 0.6);
  private readonly beam = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
    vertexColors: true, depthTest: true,
  }));
  private lastBeams: World['beams'] | undefined;
  private shadowsDirty = true;
  private width = 0;
  private height = 0;
  private readonly observer: ResizeObserver;
  readonly software: boolean | undefined;
  readonly textureLimit: number;

  constructor(private readonly host: HTMLElement, world: World, photo: RobotPhoto, model?: RoomModel) {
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
    this.projection = new PhotoProjection(photo, this.scene);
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
      const texture = !source && entity.finish ? (this.wallFinish ??= makeWallFinish()) : undefined;
      const object = source ? clone(source) : this.box(entity.color, ...entity.size, 0, 0, 0, texture);
      object.traverse(node => {
        if (!(node instanceof T.Mesh)) return;
        node.castShadow = entity.solid;
        node.receiveShadow = true;
      });
      this.objects.set(entity.id, object);
      this.scene.add(object);
    }

    this.placeholder.add(this.box('#e6a66a', 0.325, 0.18, 0.34, 0, 0.17));
    this.placeholder.add(this.box('#91dbed', 0.21, 0.12, 0.18, 0, robotDimensions.height - 0.06, -0.065));
    for (const side of [-1, 1]) {
      this.placeholder.add(this.box('#132a38', 0.06, 0.15, 0.4, side * 0.17, 0.075));
      this.placeholder.add(this.box('#effaff', 0.055, 0.035, 0.0125, side * 0.05, robotDimensions.eyeHeight, -0.16));
      for (let index = 0; index < 4; index++) {
        const tread = this.box('#526b75', 0.065, 0.0125, 0.04, side * 0.17, 0.151, index * 0.1 - 0.19);
        this.tracks.push(tread);
        this.placeholder.add(tread);
      }
    }
    this.lamp.position.set(0, 0.31, -0.18);
    this.lamp.target.position.set(0, 0.06, -2);
    this.robot.add(this.placeholder, this.lamp, this.lamp.target);
    this.beam.frustumCulled = false;
    this.scene.add(this.robot, this.beam);

    host.prepend(canvas);
    this.observer = new ResizeObserver(() => {
      this.width = this.height = 0;
    });
    this.observer.observe(host);
    canvas.dataset.robotModel = 'loading';
  }

  async prepareRobot(signal: AbortSignal, economy: boolean) {
    const canvas = this.renderer.domElement;
    try {
      if (!await loadingSlot(signal, economy)) return;
      const template = await loadRobotModel();
      if (!await loadingSlot(signal, economy)) return;
      this.visual = new RobotVisual(template);
      this.robot.add(this.visual.group);
      this.placeholder.visible = false;
      canvas.dataset.robotSize = this.visual.size.map(value => value.toFixed(3)).join(',');
      canvas.dataset.robotModel = 'r01-v4-1';
    } catch {
      if (!signal.aborted) canvas.dataset.robotModel = 'fallback';
    }
  }

  private box(color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, texture?: T.Texture) {
    const key = texture ? `wall:${color}` : color;
    let material = this.materials.get(key);
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: 0.86, map: texture ?? null });
      this.materials.set(key, material);
    }
    const mesh = new T.Mesh(this.cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  draw(world: World, yaw: number, zoom: number, scale: number, ticks: number, lamp: boolean, look: RobotLook) {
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
      if (mechanism?.type === 'crank' || mechanism?.type === 'mirror' || mechanism?.type === 'lever' || mechanism?.type === 'gear') {
        const angle = world.angle(entity.id);
        if (object.rotation[mechanism.axis] !== angle) {
          object.rotation[mechanism.axis] = angle;
          this.shadowsDirty ||= entity.solid;
        }
      }
      if (object instanceof T.Mesh && mechanism && emissiveMechanisms.has(mechanism.type)) {
        object.material = world.active(entity.id)
          ? this.statusMaterial(entity.color)
          : this.materials.get(entity.finish ? `wall:${entity.color}` : entity.color) ?? object.material;
      }
    }
    if (this.lastBeams !== world.beams) {
      this.lastBeams = world.beams;
      this.beam.geometry.dispose();
      this.beam.geometry = new T.BufferGeometry();
      this.beam.geometry.setAttribute('position', new T.Float32BufferAttribute(world.beams.flat(2), 3));
      this.beam.geometry.setAttribute('color', new T.Float32BufferAttribute(world.beamColors.flatMap(color => [...color, ...color]), 3));
      this.beam.visible = world.beams.length > 0;
    }
    this.robot.position.set(...world.player);
    this.robot.rotation.y = world.heading;
    this.lamp.intensity = lamp ? 6 : 0;
    this.visual?.update(world.player, world.heading);
    if (!this.visual && world.moving) this.tracks.forEach((tread, i) => {
      tread.position.z = ((i % 4 * 0.1 + ticks * 0.03) % 0.4) - 0.2;
    });
    const target = this.robot.position.clone().add(new T.Vector3(0, robotDimensions.eyeHeight, 0));
    const sight = robotSight(world, look);
    const eye = new T.Vector3(...sight.eye);
    const direction = new T.Vector3(...sight.direction);
    this.visual?.holdObject(Boolean(world.heldObject));
    this.visual?.pointHead(eye.y - target.y, look.yaw, look.pitch);
    this.lamp.visible = lamp;
    // The spotlight is parented to the robot. In first person its housing is hidden independently.
    this.placeholder.visible = !look.firstPerson && !this.visual;
    if (this.visual) this.visual.group.visible = !look.firstPerson;
    this.renderer.domElement.dataset.viewMode = look.firstPerson ? 'robot' : 'orbit';
    const lit = this.projection.place(world, eye, direction, look.projecting);
    this.renderer.domElement.dataset.projection = lit ? 'visible' : 'off';
    this.renderer.domElement.dataset.projectionMode = lit ? this.projection.mode : 'off';
    if (look.firstPerson) {
      this.camera.position.copy(eye);
      this.camera.lookAt(eye.clone().add(direction));
    } else {
      const offset = new T.Vector3(Math.sin(yaw) * 2, 1.35, Math.cos(yaw) * 2);
      const end = target.clone().add(offset);
      const fraction = world.obstruction(target.toArray(), end.toArray(), 0.07);
      this.camera.position.copy(target).addScaledVector(offset, Math.max(0.02, fraction - 0.01));
      this.camera.lookAt(target);
    }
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
    this.visual?.dispose();
    this.projection.dispose();
    this.observer.disconnect();
    this.cube.dispose();
    this.wallFinish?.dispose();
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
