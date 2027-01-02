import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, ShaderMaterial, type Material, type Object3D } from 'three';
import type { Entity } from '../../content/room';
import { DEFAULT_VIEW, hidesBehind, throughGlass, WINDOW_VIEWS } from '../../content/windows';
import { Mesher } from '../kit/mesher';
import { VIEW_FRAGMENT, VIEW_VERTEX } from './view-shader';
import { windowFrame, windowGlass, windowView, type Sheet } from './shape';

/*
 * The windows of a level (docs/259, ADR 0336), in three meshes whatever their number: the frames, the glass
 * and the painted views of those with nothing behind. In the Lab each has its own, to be moved and chosen.
 * No light, no shadow, no picture to load: what comes in is in room-mask.ts and door-spill.ts.
 */

const turn = (entity: Entity) => new Matrix4().makeRotationY((entity.yaw ?? 0) * Math.PI / 2);
const placed = (entity: Entity) => turn(entity).setPosition(...entity.position);

/** Several geometries in one, each at its place. */
function joined(parts: readonly (readonly [BufferGeometry, Matrix4])[]): BufferGeometry | undefined {
  if (!parts.length) return undefined;
  const made = new BufferGeometry();
  for (const [geometry, matrix] of parts) geometry.applyMatrix4(matrix);
  for (const name of Object.keys(parts[0]![0].attributes)) {
    const lists = parts.map(([geometry]) => geometry.getAttribute(name));
    made.setAttribute(name, new Float32BufferAttribute(lists.flatMap(list => [...list.array as Float32Array]), lists[0]!.itemSize));
  }
  for (const [geometry] of parts) geometry.dispose();
  made.computeBoundingSphere();
  return made;
}

function frameGeometry(entity: Entity) {
  const m = new Mesher();
  windowFrame(m, entity);
  return m.geometry()!;
}
function sheetGeometry({ positions, normals, colors }: Sheet) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
  return geometry;
}
/** `agiView`: where in the opening (x, y), which view, and frosted or not; `agiTint`: the colour of the glass before it. */
function viewGeometry(entity: Entity) {
  const { positions, normals, places } = windowView(entity), { look, glass, view } = entity.window!, count = positions.length / 3;
  const geometry = new BufferGeometry(), tint = throughGlass([1, 1, 1], look === 'bars' ? undefined : glass), which = WINDOW_VIEWS.indexOf(view ?? DEFAULT_VIEW);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('agiView', new Float32BufferAttribute(Array.from({ length: count }, (_, k) => [places[k * 2]!, places[k * 2 + 1]!, which, hidesBehind({ pane: look }) ? 1 : 0]).flat(), 4));
  geometry.setAttribute('agiTint', new Float32BufferAttribute(Array.from({ length: count }, () => tint).flat(), 3));
  return geometry;
}

export class WindowLot {
  private readonly glass = new MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 0.35, metalness: 0, side: DoubleSide });
  private readonly view = new ShaderMaterial({ vertexShader: VIEW_VERTEX, fragmentShader: VIEW_FRAGMENT, clipping: true, fog: false, toneMapped: false });
  private readonly geometries = new Map<Object3D, BufferGeometry[]>();

  /** `body`: the material of the frames, shared with the kit. */
  constructor(private readonly body: Material) {}

  /** These windows in one group: in their places (`still`), or round its own centre for one that is moved. */
  private build(windows: readonly Entity[], at: (entity: Entity) => Matrix4): Group {
    const group = new Group(), kept: BufferGeometry[] = [];
    const add = (geometry: BufferGeometry | undefined, material: Material, name: string) => {
      if (!geometry) return;
      const mesh = new Mesh(geometry, material);
      mesh.name = name;
      mesh.receiveShadow = material === this.body;
      kept.push(geometry);
      group.add(mesh);
    };
    add(joined(windows.map(entity => [frameGeometry(entity), at(entity)] as const)), this.body, 'agi-windows');
    add(joined(windows.flatMap(entity => { const made = windowGlass(entity); return made.positions.length ? [[sheetGeometry(made), at(entity)] as const] : []; })), this.glass, 'agi-panes');
    add(joined(windows.flatMap(entity => (entity.window!.view ? [[viewGeometry(entity), at(entity)] as const] : []))), this.view, 'agi-views');
    this.geometries.set(group, kept);
    return group;
  }

  /** The windows that never move. */
  still(windows: readonly Entity[]) { return this.build(windows, placed); }

  /** One window, centred: the Lab moves it. */
  one(entity: Entity) {
    const group = this.build([entity], turn);
    group.name = entity.id;
    return group;
  }

  /** An object leaves the scene. */
  drop(object: Object3D) {
    for (const geometry of this.geometries.get(object) ?? []) geometry.dispose();
    this.geometries.delete(object);
  }

  dispose() {
    for (const object of [...this.geometries.keys()]) this.drop(object);
    this.glass.dispose();
    this.view.dispose();
  }
}
