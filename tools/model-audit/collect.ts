/**
 * Collects every 3D model shipped with the game (procedural kit, low-poly R-01)
 * through the production builders, and audits each one (tools/model-audit/geometry.ts).
 */
import { InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry } from 'three';
import { kitAssetFor, kitAssetIds, kitColors, kitFinish, type KitAssetId } from '../../src/content/asset-kit';
import { kitAssets } from '../../src/content/kit-catalog';
import { labCatalog } from '../../tests/fixtures/scenes/catalog';
import { campaignRooms } from '../../src/content/campaign';
import { type Mechanism } from '../../src/content/room';
import { roomSchema } from '../../src/content/room-migrations';
import { buildKitAsset, KIT_TRIANGLE_BUDGET, kitSoups } from '../../src/rendering/kit/build';
import { loadAllKitAssets } from '../../src/rendering/kit/decor-lots';
import { Mesher } from '../../src/rendering/kit/mesher';
import { LOWPOLY_ROBOT_BUDGET, LowPolyRobot } from '../../src/rendering/robot-lowpoly';
import { audit, type Audit, type Soup, type V3 } from './geometry';

const meshers = new WeakMap<BufferGeometry, Mesher>();

/** Remembers which mesher made each geometry (the low-poly robot only exposes its meshes). */
function instrument() {
  const proto = Mesher.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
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
export function sampleMechanism(asset: KitAssetId): Mechanism | undefined {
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

function kitModels(counts: Awaited<ReturnType<typeof usage>>['counts']): ModelRecord[] {
  return kitAssetIds.map(id => {
    const info = kitAssets[id];
    // Raw build: the audit shows what the game then drops.
    const { body, light } = buildKitAsset(id, { size: [...info.size] as V3, color: kitColors[id] ?? '#6c7a83', mechanism: sampleMechanism(id) }, true);
    const used = counts.get(id);
    return {
      id: `kit-${id}`, label: info.label, family: info.category, source: 'Kit procédural', size: info.size, budget: KIT_TRIANGLE_BUDGET,
      finish: kitFinish(id), mechanisms: info.mechanisms, uses: { entities: used?.entities ?? 0, rooms: used?.rooms.size ?? 0 },
      meshes: light.triangles ? 2 : 1, audit: audit(kitSoups(body, light)),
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
        colors: glow ? undefined : mesher.colors, color: [0.5, 0.91, 1], prims: mesher.prims,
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

export async function collect() {
  instrument();
  // Decor lots load on demand: without them every decor object is audited as its 12-triangle box.
  await loadAllKitAssets();
  const { counts, rooms } = await usage();
  const models = [...kitModels(counts), lowPolyRobot()];
  return { rooms, models };
}
