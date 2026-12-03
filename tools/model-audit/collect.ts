/**
 * Collects every 3D model shipped with the game (procedural kit, low-poly R-01, detailed R-01 GLB)
 * through the production builders, and audits each one (tools/model-audit/geometry.ts).
 */
import { readFileSync } from 'node:fs';
import { InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry } from 'three';
import { kitAssetFor, kitAssetIds, kitAssets, kitColors, kitFinish, type KitAssetId } from '../../src/content/asset-kit';
import { labCatalog } from '../../src/content/lab-catalog';
import { campaignRooms } from '../../src/content/campaign';
import { roomSchema, type Mechanism } from '../../src/content/room';
import { buildKitAsset, KIT_TRIANGLE_BUDGET } from '../../src/rendering/kit/build';
import { Mesher } from '../../src/rendering/kit/mesher';
import { LOWPOLY_ROBOT_BUDGET, LowPolyRobot } from '../../src/rendering/robot-lowpoly';
import { audit, type Audit, type Soup, type V3 } from './geometry';

type Range = { start: number; end: number; solid: boolean };
const ranges = new WeakMap<Mesher, Range[]>();
const depth = new WeakMap<Mesher, number>();
const meshers = new WeakMap<BufferGeometry, Mesher>();

/** Records which triangles each primitive call produced, on the production Mesher itself. */
function instrument() {
  const proto = Mesher.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
  for (const [name, solid] of [['hexahedron', true], ['prism', true], ['quad', false], ['disc', false]] as const) {
    const original = proto[name]!;
    proto[name] = function (this: Mesher, ...args: unknown[]) {
      const level = depth.get(this) ?? 0;
      if (level) return original.apply(this, args);
      depth.set(this, 1);
      const start = this.triangles;
      const result = original.apply(this, args);
      depth.set(this, 0);
      let list = ranges.get(this);
      if (!list) ranges.set(this, list = []);
      list.push({ start, end: this.triangles, solid });
      return result;
    };
  }
  const geometry = proto.geometry!;
  proto.geometry = function (this: Mesher, ...args: unknown[]) {
    const result = geometry.apply(this, args) as BufferGeometry | undefined;
    if (result) meshers.set(result, this);
    return result;
  };
}

export interface ModelRecord {
  readonly id: string;
  readonly label: string;
  readonly family: string;
  readonly source: string;
  readonly size: readonly number[];
  readonly budget?: number;
  readonly finish?: string;
  readonly mechanisms: readonly string[];
  /** Entities using it in the shipped rooms, and how many rooms. */
  readonly uses: { entities: number; rooms: number };
  readonly meshes: number;
  readonly note?: string;
  readonly audit: Audit;
}

/** A plausible mechanism for assets whose shape depends on its settings. */
function sampleMechanism(asset: KitAssetId): Mechanism | undefined {
  const custom: Partial<Record<KitAssetId, unknown>> = {
    crank: { type: 'crank', axis: 'z', stops: 4 },
    lever: { type: 'lever', axis: 'z', detents: [0, 1] },
    gear: { type: 'gear', axis: 'z', ratio: 1, offset: 0 },
    lens: { type: 'lens', focal: 0.5 },
    'photodiode-array': { type: 'photo-matrix', columns: 3, rows: 3 },
    'optical-diaphragm': { type: 'aperture', diameter: 0.2 },
  };
  if (custom[asset]) return custom[asset] as Mechanism;
  const type = kitAssets[asset].mechanisms[0];
  return type ? { type } as Mechanism : undefined;
}

async function usage() {
  const rooms: unknown[] = [...campaignRooms];
  for (const scene of labCatalog) rooms.push(await scene.load());
  const counts = new Map<string, { entities: number; rooms: Set<number> }>();
  rooms.forEach((raw, index) => {
    const parsed = roomSchema.safeParse(raw);
    if (!parsed.success) return;
    for (const entity of parsed.data.entities) {
      // Surfaced boxes, decals and imported models are not drawn with a kit asset.
      if (entity.surface || entity.mechanism?.type === 'decal' || (entity.finish && !entity.model)) continue;
      if ((entity as { importedModel?: string }).importedModel) continue;
      const asset = kitAssetFor(entity);
      let count = counts.get(asset);
      if (!count) counts.set(asset, count = { entities: 0, rooms: new Set() });
      count.entities++;
      count.rooms.add(index);
    }
  });
  return { counts, rooms: rooms.length };
}

const soup = (mesher: Mesher, part: string, group: number): Soup =>
  ({ group, part, positions: mesher.positions, colors: mesher.colors, prims: ranges.get(mesher) ?? [] });

function kitModels(counts: Awaited<ReturnType<typeof usage>>['counts']): ModelRecord[] {
  return kitAssetIds.map(id => {
    const info = kitAssets[id];
    const { body, light } = buildKitAsset(id, { size: [...info.size] as V3, color: kitColors[id] ?? '#6c7a83', mechanism: sampleMechanism(id) });
    const used = counts.get(id);
    return {
      id: `kit-${id}`, label: info.label, family: info.category, source: 'Kit procédural', size: info.size, budget: KIT_TRIANGLE_BUDGET,
      finish: kitFinish(id), mechanisms: info.mechanisms, uses: { entities: used?.entities ?? 0, rooms: used?.rooms.size ?? 0 },
      meshes: light.triangles ? 2 : 1, audit: audit([soup(body, 'body', 0), soup(light, 'light', 0)]),
    };
  });
}

function transformed(positions: ArrayLike<number>, matrix: Matrix4) {
  const out = new Float64Array(positions.length);
  const point = new Vector3();
  for (let i = 0; i < positions.length; i += 3) {
    point.set(positions[i]!, positions[i + 1]!, positions[i + 2]!).applyMatrix4(matrix);
    out.set([point.x, point.y, point.z], i);
  }
  return out;
}

function lowPolyRobot(): ModelRecord {
  const robot = new LowPolyRobot();
  robot.holdObject(true);
  robot.group.updateMatrixWorld(true);
  const soups: Soup[] = [];
  let meshes = 0;
  let group = 0;
  robot.group.traverse(node => {
    if (!(node instanceof Mesh)) return;
    meshes++;
    const mesher = meshers.get(node.geometry as BufferGeometry);
    if (!mesher) throw new Error('Maillage du R-01 sans mailleur.');
    const glow = !(node.geometry as BufferGeometry).getAttribute('color');
    const instances = node instanceof InstancedMesh ? node.count : 1;
    const local = new Matrix4();
    for (let i = 0; i < instances; i++) {
      const matrix = node.matrixWorld.clone();
      if (node instanceof InstancedMesh) {
        node.getMatrixAt(i, local);
        matrix.multiply(local);
      }
      // Every mesh (and every instance) moves on its own: nothing hides anything across them.
      soups.push({
        group: group++, part: glow ? 'light' : 'body', positions: transformed(mesher.positions, matrix),
        colors: glow ? undefined : mesher.colors, color: [0.5, 0.91, 1], prims: ranges.get(mesher) ?? [],
      });
    }
  });
  return {
    id: 'robot-lowpoly', label: 'R-01 low poly (robot par défaut)', family: 'robot', source: 'Procédural (robot-lowpoly.ts)',
    size: robot.size, budget: LOWPOLY_ROBOT_BUDGET, mechanisms: [], uses: { entities: 1, rooms: 0 }, meshes,
    note: 'Pièces articulées (chenilles, châssis, cou, tête, pince) : les faces cachées ne sont cherchées qu’à l’intérieur de chaque pièce. La pince n’est affichée que lorsqu’il porte un objet.',
    audit: audit(soups),
  };
}

interface Gltf {
  nodes: { children?: number[]; mesh?: number; matrix?: number[]; translation?: number[]; rotation?: number[]; scale?: number[]; extras?: Record<string, unknown> }[];
  meshes: { primitives: { attributes: { POSITION: number }; indices?: number; material?: number }[] }[];
  materials?: { name?: string; pbrMetallicRoughness?: { baseColorFactor?: number[] }; emissiveFactor?: number[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { byteOffset?: number; byteLength: number; byteStride?: number }[];
  scenes: { nodes: number[] }[];
  scene?: number;
}

/** Reads the triangles of a self-contained GLB (no three.js loader needed in Node). */
function glbModel(path: string): { soups: Soup[]; meshes: number; materials: number; instancedHidden: number } {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.subarray(20, 20 + jsonLength).toString('utf8')) as Gltf;
  const bin = file.subarray(20 + jsonLength + 8);
  const read = (index: number) => {
    const accessor = gltf.accessors[index]!;
    const view = gltf.bufferViews[accessor.bufferView]!;
    const width = { SCALAR: 1, VEC3: 3 }[accessor.type as 'SCALAR' | 'VEC3'];
    const offset = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    const bytes = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[accessor.componentType as 5121 | 5123 | 5125 | 5126];
    const stride = view.byteStride ?? width * bytes;
    const out = new Float64Array(accessor.count * width);
    for (let i = 0; i < accessor.count; i++) for (let k = 0; k < width; k++) {
      const at = offset + i * stride + k * bytes;
      out[i * width + k] = accessor.componentType === 5126 ? bin.readFloatLE(at) : accessor.componentType === 5125 ? bin.readUInt32LE(at) : accessor.componentType === 5123 ? bin.readUInt16LE(at) : bin.readUInt8(at);
    }
    return out;
  };
  const soups: Soup[] = [];
  let meshes = 0;
  let instancedHidden = 0;
  const visit = (index: number, parent: Matrix4, visible: boolean) => {
    const node = gltf.nodes[index]!;
    const local = new Matrix4();
    if (node.matrix) local.fromArray(node.matrix);
    else {
      local.compose(
        new Vector3(...(node.translation ?? [0, 0, 0]) as V3),
        { x: node.rotation?.[0] ?? 0, y: node.rotation?.[1] ?? 0, z: node.rotation?.[2] ?? 0, w: node.rotation?.[3] ?? 1 } as never,
        new Vector3(...(node.scale ?? [1, 1, 1]) as V3),
      );
    }
    const world = parent.clone().multiply(local);
    const shown = visible && node.extras?.visibleInPreview !== false;
    if (node.mesh !== undefined) {
      for (const primitive of gltf.meshes[node.mesh]!.primitives) {
        const vertices = read(primitive.attributes.POSITION);
        const indices = primitive.indices !== undefined ? read(primitive.indices) : Float64Array.from({ length: vertices.length / 3 }, (_, i) => i);
        if (!shown) {
          instancedHidden += indices.length / 3;
          continue;
        }
        meshes++;
        const positions = new Float64Array(indices.length * 3);
        const point = new Vector3();
        indices.forEach((vertex, i) => {
          point.set(vertices[vertex * 3]!, vertices[vertex * 3 + 1]!, vertices[vertex * 3 + 2]!).applyMatrix4(world);
          positions.set([point.x, point.y, point.z], i * 3);
        });
        const material = gltf.materials?.[primitive.material ?? -1];
        const base = material?.pbrMetallicRoughness?.baseColorFactor ?? [0.6, 0.6, 0.6];
        const emissive = material?.emissiveFactor ?? [0, 0, 0];
        soups.push({
          group: soups.length, part: material?.name ?? 'sans matériau', positions, prims: [],
          color: [Math.min(1, base[0]! + emissive[0]!), Math.min(1, base[1]! + emissive[1]!), Math.min(1, base[2]! + emissive[2]!)],
        });
      }
    }
    for (const child of node.children ?? []) visit(child, world, shown);
  };
  for (const root of gltf.scenes[gltf.scene ?? 0]!.nodes) visit(root, new Matrix4(), true);
  return { soups, meshes, materials: gltf.materials?.length ?? 0, instancedHidden };
}

function detailedRobot(): ModelRecord {
  const { soups, meshes, materials, instancedHidden } = glbModel('public/models/robot/r01-v4-1.glb');
  const result = audit(soups);
  const size = [0, 1, 2].map(k => Math.round((result.bounds.max[k]! - result.bounds.min[k]!) * 1000) / 1000);
  return {
    id: 'robot-r01-v4-1', label: 'R-01 détaillé (GLB v4.1, facultatif)', family: 'robot', source: 'public/models/robot/r01-v4-1.glb (256 Ko)',
    size, mechanisms: [], uses: { entities: 1, rooms: 0 }, meshes,
    note: `Fichier GLB : ${meshes} maillages affichés, ${materials} matériaux, ${instancedHidden} triangles dans des nœuds masqués à l’aperçu. En jeu, les patins des chenilles sont instanciés (≈ 4 777 triangles dessinés d’après robot-lowpoly.ts). Maillages quelconques : pas de recherche automatique de faces cachées, la réduction passe par une décimation ou un remodelage dans Blender.`,
    audit: result,
  };
}

export async function collect() {
  instrument();
  const { counts, rooms } = await usage();
  const models = [...kitModels(counts), lowPolyRobot(), detailedRobot()];
  return { rooms, models };
}
