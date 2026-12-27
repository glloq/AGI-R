import { kitAssets } from '../../content/kit-catalog';
import { checkMeshAsset, migrateMeshAsset, newMeshAsset, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import { fromSoups } from '../../geometry/soup';
import { robotArmPieces, robotArmSegments, type RobotArmSegment } from '../kit/assets-decor-41';
import { Mesher, type Vec3 } from '../kit/mesher';

/*
 * Bras robotisé d'atelier articulé (lot AR-2, greg 2026-12-18, docs/105): the kit's workshop arm
 * cut into its pieces, each hung on the one that carries it, with its joint ready to use — the
 * example of the Meshs « liaisons »: what a piece hangs on, its axis, its angle min and max. The
 * same builder as the kit's arm (`robotArmPieces`), so the pieces are exactly the decor's.
 */

/** The arm's joints: the piece, what carries it, where it turns (or slides), its two ends. */
interface Joint {
  readonly segment: RobotArmSegment;
  readonly label: string;
  readonly carrier?: RobotArmSegment;
  readonly kind: AssetPart['kind'];
  readonly axis: AssetPart['axis'];
  readonly min: number;
  readonly max: number;
  readonly seconds: number;
}

const JOINTS: readonly Joint[] = [
  { segment: 'tourelle', label: 'Tourelle', kind: 'turn', axis: 'y', min: -90, max: 90, seconds: 1.2 },
  { segment: 'epaule', label: 'Bras', carrier: 'tourelle', kind: 'turn', axis: 'z', min: -20, max: 50, seconds: 1 },
  { segment: 'coude', label: 'Avant-bras', carrier: 'epaule', kind: 'turn', axis: 'z', min: -60, max: 40, seconds: 0.8 },
  { segment: 'poignet', label: 'Poignet', carrier: 'coude', kind: 'turn', axis: 'z', min: -45, max: 45, seconds: 0.5 },
  { segment: 'pince-gauche', label: 'Doigt gauche', carrier: 'poignet', kind: 'slide', axis: 'z', min: 0, max: -0.012, seconds: 0.3 },
  { segment: 'pince-droite', label: 'Doigt droit', carrier: 'poignet', kind: 'slide', axis: 'z', min: 0, max: 0.012, seconds: 0.3 },
];

/** Length of the upper arm (« Bras ») against the decor arm's; the forearm keeps its own. */
export const ARM_REACH = 2 / 3;

const round = (value: number) => Math.round(value * 1e5) / 1e5 || 0;
const minus = (a: Vec3, b: Vec3): Vec3 => [round(a[0] - b[0]), round(a[1] - b[1]), round(a[2] - b[2])];

/** The articulated workshop arm as a new mechanism asset (standing on the ground, base at its place in the kit box). */
export function riggedRobotArm(id: string, now: string, color = '#e07b24'): MeshAsset {
  const info = kitAssets['robot-arm'];
  const size = [...info.size] as [number, number, number];
  const meshers = new Map(robotArmSegments.map(segment => [segment, new Mesher()]));
  // The upper arm a third shorter than the decor's, the forearm as long (greg 2026-12-18).
  const joints = robotArmPieces(segment => meshers.get(segment)!, { size, color }, ARM_REACH);
  // The kit draws in its box centred on the origin; the asset stands on the ground.
  const lift: Vec3 = [0, size[1] / 2, 0];
  const up = (point: Vec3): Vec3 => [point[0], point[1] + lift[1], point[2]];
  const pivots: Partial<Record<RobotArmSegment, Vec3>> = {
    tourelle: up(joints.turret), epaule: up(joints.shoulder), coude: up(joints.elbow), poignet: up(joints.wrist),
    // The fingers slide from where they are: their pivot is the wrist's.
    'pince-gauche': up(joints.wrist), 'pince-droite': up(joints.wrist),
  };
  const nodes: AssetNode[] = [];
  let serial = 0;
  const nodeId = () => `n${(++serial).toString(36)}`;
  const meshOf = (segment: RobotArmSegment) => {
    const mesher = meshers.get(segment)!;
    return fromSoups([{ positions: mesher.positions, colors: mesher.colors, material: 0 }]);
  };
  nodes.push({ id: nodeId(), label: 'Socle', kind: 'mesh', position: lift, rotation: [0, 0, 0], scale: [1, 1, 1], mesh: meshOf('socle') });
  const groupOf = new Map<RobotArmSegment, string>();
  const parts: AssetPart[] = [];
  for (const joint of JOINTS) {
    const pivot = pivots[joint.segment]!;
    const carrier = joint.carrier ? pivots[joint.carrier]! : [0, 0, 0] as Vec3;
    // A group at the joint carries the piece (its origin is the pivot); the piece's mesh keeps the kit's place.
    const group: AssetNode = {
      id: nodeId(), label: `Liaison · ${joint.label}`, kind: 'group', position: joint.carrier ? minus(pivot, carrier) : pivot,
      rotation: [0, 0, 0], scale: [1, 1, 1], ...(joint.carrier ? { parent: groupOf.get(joint.carrier)! } : {}),
    };
    nodes.push(group, { id: nodeId(), label: joint.label, kind: 'mesh', parent: group.id, position: minus(lift, pivot), rotation: [0, 0, 0], scale: [1, 1, 1], mesh: meshOf(joint.segment) });
    groupOf.set(joint.segment, group.id);
    parts.push({ id: joint.segment, node: group.id, kind: joint.kind, axis: joint.axis, travel: joint.max, ...(joint.min ? { min: joint.min } : {}), input: 'value', seconds: joint.seconds });
  }
  const base = newMeshAsset(id, 'Bras robotisé articulé', now);
  const asset = migrateMeshAsset({
    ...base,
    family: 'machine',
    tags: ['bras', 'articulé'],
    nodes,
    origin: { kind: 'kit', ref: 'robot-arm' },
    config: { ...base.config, role: 'articulated', parts },
  });
  checkMeshAsset(asset);
  return asset;
}
