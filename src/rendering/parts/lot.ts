import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, Sphere, type Material } from 'three';
import { MARKED_SHAPES, PART_MARKS, type PartMark, type PartShape } from '../../content/parts';
import type { PartFlow } from '../../runtime/part-flow';
import { Mesher, mix, type RGB, type Vec3 } from '../kit/mesher';
import { OUTLINE_NORMAL, outlineNormals } from '../outline';
import { MARKS, SHAPES } from './shapes';

/*
 * Every piece and pallet of the production lines of a room (lot USINE-1, docs/161, ADR 0233), in one
 * geometry: one draw call, two with the outline, whatever the shapes and the colours. The processor
 * writes the vertices again when something moved; forty pieces are some five thousand vertices. What
 * is not there is not in the draw range.
 */

/** A model of unit size, centred; colours multiply the colour of the piece. */
interface Model { readonly count: number; readonly positions: Float32Array; readonly normals: Float32Array; readonly colors: Float32Array; readonly hull: Int8Array }

function model(build: (m: Mesher) => void): Model {
  const m = new Mesher();
  build(m);
  const geometry = m.geometry()!;
  const read = (name: string) => geometry.getAttribute(name).array as Float32Array;
  const made = { count: m.positions.length / 3, positions: read('position'), normals: read('normal'), colors: read('color'), hull: outlineNormals(geometry).array as Int8Array };
  geometry.dispose();
  return made;
}

/** A pallet keeps its own colours. */
const untinted: RGB = [1, 1, 1];
const WOOD: RGB = [0.52, 0.33, 0.16];
const WOOD_DARK: RGB = [0.36, 0.22, 0.1];
/** A pallet in a box of one metre by one by one, stretched to its real size. */
const pallet = (m: Mesher) => {
  for (let k = 0; k < 5; k++) m.box([0, 0.4, -0.42 + k * 0.21], [1, 0.2, 0.15], k % 2 ? mix(WOOD, WOOD_DARK, 0.3) : WOOD);
  for (const x of [-0.42, 0, 0.42]) m.box([x, -0.1, 0], [0.13, 0.8, 1], WOOD_DARK);
};

const tint = new Color();

export class PartsLot {
  readonly mesh: Mesh<BufferGeometry, Material>;
  private readonly models = new Map<PartShape, Model>();
  /** What the machines leave on the pieces, on a cube and on a round piece; only where a machine does. */
  private readonly marks: readonly (readonly [Model, Model])[];
  private readonly pallet = model(pallet);
  private readonly tints = new Map<string, RGB>();
  private last = '';

  private readonly room: readonly [number, number, boolean];

  /** `flow`: the pieces of the room, whose number never changes while it is played. */
  constructor(flow: PartFlow, material: Material) {
    for (const [shape, build] of Object.entries(SHAPES) as [PartShape, (m: Mesher) => void][]) this.models.set(shape, model(build));
    this.room = [flow.parts.length, flow.pallets.length, flow.marking];
    this.marks = flow.marking ? PART_MARKS.map((mark: PartMark) => [model(m => MARKS[mark](m, false)), model(m => MARKS[mark](m, true))] as const) : [];
    const marked = this.marks.reduce((sum, pair) => sum + Math.max(pair[0].count, pair[1].count), 0);
    const most = Math.max(...[...this.models.values()].map(item => item.count));
    const vertices = flow.parts.length * (most + marked) + flow.pallets.length * this.pallet.count;
    const geometry = new BufferGeometry();
    for (const [name, array, normalized] of [['position', new Float32Array(vertices * 3), false], ['normal', new Int8Array(vertices * 3), true], ['color', new Float32Array(vertices * 3), false], [OUTLINE_NORMAL, new Int8Array(vertices * 3), true]] as const) {
      const attribute = new BufferAttribute(array, 3, normalized);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
    }
    geometry.setDrawRange(0, 0);
    // Pieces all along the line: never culled, so never measured.
    geometry.boundingSphere = new Sphere();
    this.mesh = new Mesh(geometry, material);
    this.mesh.name = 'agi-parts';
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
  }

  /** Whether it has the room for these pieces (an edited level is another one). */
  fits(flow: PartFlow) {
    return flow.parts.length === this.room[0] && flow.pallets.length === this.room[1] && flow.marking === this.room[2];
  }

  /** Writes what is there when it moved since the last picture; true when the picture changes. */
  update(flow: PartFlow) {
    const { geometry } = this.mesh;
    const now = this.signature(flow);
    if (now === this.last) return false;
    this.last = now;
    let vertex = 0;
    for (const part of flow.parts) {
      if (part.state === 'waiting') continue;
      // Landing, pressed: flat and wide, then back.
      const flat = 1 - 0.35 * Math.sin(part.squash * Math.PI) * part.squash;
      const wide = part.size / Math.sqrt(flat);
      const y = part.at[1] - part.size / 2 + part.size * flat / 2;
      const size: Vec3 = [wide, part.size * flat, wide];
      vertex = this.write(this.models.get(part.shape)!, vertex, part.at, y, part.yaw, size, this.colour(part.color));
      if (part.marks && MARKED_SHAPES.includes(part.shape)) this.marks.forEach((pair, k) => {
        if (part.marks & 1 << k) vertex = this.write(pair[part.shape === 'cube' ? 0 : 1], vertex, part.at, y, part.yaw, size, untinted);
      });
    }
    for (const item of flow.pallets) {
      if (item.state === 'away') continue;
      vertex = this.write(this.pallet, vertex, item.at, item.at[1], item.yaw, flow.palletSizes[item.stock]!, untinted);
    }
    geometry.setDrawRange(0, vertex);
    for (const name of ['position', 'normal', 'color', OUTLINE_NORMAL]) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, vertex * 3);
      attribute.needsUpdate = true;
    }
    return true;
  }

  /** Where everything is, as text: pieces that wait for the arm cost nothing to draw again. */
  private signature(flow: PartFlow) {
    let sum = 0;
    let index = 1;
    const add = (value: number) => { sum = (sum * 31 + Math.round(value * 1e4) + index++) % 9007199254740881; };
    for (const part of flow.parts) { add(part.at[0]); add(part.at[1]); add(part.at[2]); add(part.yaw); add(part.squash); add(part.marks); add(part.shape.length * 7 + part.shape.charCodeAt(1)); add(parseInt(part.color.slice(1), 16)); }
    for (const item of flow.pallets) { add(item.at[0]); add(item.at[1]); add(item.at[2]); add(item.yaw); }
    return String(sum);
  }

  private colour(hex: string) {
    let known = this.tints.get(hex);
    if (!known) this.tints.set(hex, known = tint.setStyle(hex).toArray() as unknown as RGB);
    return known;
  }

  private write(from: Model, vertex: number, at: Readonly<Vec3>, y: number, yaw: number, size: Readonly<Vec3>, colour: RGB) {
    const { geometry } = this.mesh;
    const positions = geometry.getAttribute('position').array as Float32Array;
    const normals = geometry.getAttribute('normal').array as Int8Array;
    const colors = geometry.getAttribute('color').array as Float32Array;
    const hulls = geometry.getAttribute(OUTLINE_NORMAL).array as Int8Array;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    let out = vertex * 3;
    for (let k = 0; k < from.count * 3; k += 3, out += 3) {
      const px = from.positions[k]! * size[0], pz = from.positions[k + 2]! * size[2];
      positions[out] = at[0] + px * c + pz * s;
      positions[out + 1] = y + from.positions[k + 1]! * size[1];
      positions[out + 2] = at[2] - px * s + pz * c;
      const nx = from.normals[k]!, nz = from.normals[k + 2]!;
      normals[out] = (nx * c + nz * s) * 127;
      normals[out + 1] = from.normals[k + 1]! * 127;
      normals[out + 2] = (nz * c - nx * s) * 127;
      const hx = from.hull[k]!, hz = from.hull[k + 2]!;
      hulls[out] = hx * c + hz * s;
      hulls[out + 1] = from.hull[k + 1]!;
      hulls[out + 2] = hz * c - hx * s;
      colors[out] = from.colors[k]! * colour[0];
      colors[out + 1] = from.colors[k + 1]! * colour[1];
      colors[out + 2] = from.colors[k + 2]! * colour[2];
    }
    return vertex + from.count;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
