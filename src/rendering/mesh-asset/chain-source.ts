import { Matrix4, Vector3 } from 'three';
import type { KitPart } from '../../content/clerk-parts';
import { kitAssets } from '../../content/kit-catalog';
import { checkMeshAsset, migrateMeshAsset, newMeshAsset, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import { decompose } from '../../geometry/matrix';
import { fromSoups } from '../../geometry/soup';
import type { Mesher, Vec3 } from '../kit/mesher';
import { hiddenTriangles } from '../kit/solids';

/*
 * A character of the kit opened in Meshs (CLERK, docs/197 § 8; the Z-PET, docs/199; the quadruped, docs/201 § 8): every joint of the
 * game is a « liaison » hung from the one that carries it, moved by a number, and holds its piece.
 */

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
/** Half a turn about the upright: x and z the other way, for a joint of the kit that turns against its axis. */
const FLIP = new Matrix4().makeRotationY(Math.PI);

/** A joint of the chain: where it is on the one that carries it, and the piece it moves. `lean`: how far the piece is turned from its modelled pose at rest (° about the axis of the joint). */
export interface Link { readonly id: string; readonly on?: string; readonly at: Readonly<Vec3>; readonly flip?: boolean; readonly mesh?: Mesher; readonly name?: string; readonly lean?: number }

/** Seconds a part takes to go from one end to the other when a number moves it. */
const SECONDS = 1;
const near = (value: number) => Math.round(value * 1e5) / 1e5 || 0;

/** The chain as a new mechanism asset. `still`: what does not move, if any. */
export function chainAsset(links: readonly Link[], kitParts: readonly KitPart[], spec: { assetId: string; now: string; solid: boolean; kit: 'clerk-station' | 'z-pet' | 'quadruped'; tags: string[]; still?: { readonly mesh: Mesher; readonly label: string; readonly at: Vec3 } }): MeshAsset {
  const nodes: AssetNode[] = [], parts: AssetPart[] = [];
  let serial = 0;
  const nodeId = () => `n${(++serial).toString(36)}`;
  /** A piece of the kit, its hidden faces left out, put in its frame. */
  const meshOf = (piece: Mesher, frame: Matrix4) => {
    piece.remove(hiddenTriangles([{ group: 0, part: 'body', positions: piece.positions, colors: piece.colors, prims: piece.prims }]));
    const point = new Vector3(), positions: number[] = [];
    for (let i = 0; i < piece.positions.length; i += 3) positions.push(...point.fromArray(piece.positions, i).applyMatrix4(frame).toArray());
    return fromSoups([{ positions, colors: piece.colors, material: 0 }]);
  };
  const still = { rotation: [0, 0, 0] as Vec3, scale: [1, 1, 1] as Vec3 };
  if (spec.still) nodes.push({ id: nodeId(), label: spec.still.label, kind: 'mesh', position: [0, 0, 0], ...still, mesh: meshOf(spec.still.mesh, new Matrix4().makeTranslation(...spec.still.at)) });
  /** Per part: its group, and the frame of its piece seen from the group (turned round, or not). */
  const placed = new Map<string, { group: string; inside: Matrix4 }>();
  const kits = new Map<string, KitPart>(kitParts.map(part => [part.id, part]));
  for (const link of links) {
    const kit = kits.get(link.id)!, { joint } = kit;
    const flip = link.flip ? FLIP : new Matrix4();
    const angle = kit.kind === 'turn' ? (link.flip ? -1 : 1) * joint.rest * Math.PI / 180 : 0;
    const from = link.on === undefined ? undefined : placed.get(link.on)!;
    const local = new Matrix4().makeTranslation(...link.at as Vec3).multiply(new Matrix4().makeRotationAxis(AXES[joint.axis], angle)).multiply(flip);
    if (from) local.premultiply(from.inside);
    const { position, rotation } = decompose(local.toArray());
    const inside = flip.clone().invert();
    const label = `${/^(Bras|Patte)/.test(joint.group) ? `${joint.group} · ` : ''}${kit.label}`;
    const group: AssetNode = { id: nodeId(), label: `Liaison · ${label}`.slice(0, 40), kind: 'group', position, rotation, scale: [1, 1, 1], ...(from ? { parent: from.group } : {}) };
    nodes.push(group);
    if (link.mesh) nodes.push({ id: nodeId(), label: link.name!, kind: 'mesh', parent: group.id, position: [0, 0, 0], ...still, mesh: meshOf(link.mesh, link.lean ? inside.clone().multiply(new Matrix4().makeRotationAxis(AXES[joint.axis], link.lean * Math.PI / 180)) : inside) });
    placed.set(link.id, { group: group.id, inside });
    parts.push({ id: kit.id, node: group.id, kind: kit.kind, axis: joint.axis, travel: near(kit.to), ...(kit.from ? { min: near(kit.from) } : {}), rest: 'model', input: 'value', seconds: SECONDS });
  }
  const base = newMeshAsset(spec.assetId, `${kitAssets[spec.kit].label} (copie)`.slice(0, 40), spec.now);
  const asset = migrateMeshAsset({
    ...base, family: 'robot', tags: spec.tags, nodes, origin: { kind: 'kit', ref: spec.kit },
    config: { ...base.config, role: 'articulated', solid: spec.solid, parts },
  });
  checkMeshAsset(asset);
  return asset;
}
