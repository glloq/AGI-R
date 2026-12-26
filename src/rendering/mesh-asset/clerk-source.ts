import { Matrix4, Vector3 } from 'three';
import { CLERK_PARTS, type KitPart } from '../../content/clerk-parts';
import { kitAssets } from '../../content/kit-catalog';
import { checkMeshAsset, migrateMeshAsset, newMeshAsset, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import { decompose } from '../../geometry/matrix';
import { fromSoups } from '../../geometry/soup';
import { CLERK_CHAIN, clerkPieces } from '../kit/assets-decor-40';
import type { Mesher, Vec3 } from '../kit/mesher';
import { hiddenTriangles } from '../kit/solids';

/*
 * Lot CLERK-3 (greg 2026-12-26, docs/197 § 8): CLERK opened in Meshs with every joint of the game as a
 * « liaison » (its axis, its two ends), from the pieces of the kit: nothing is drawn twice. The parts
 * have the names of its joints (content/clerk-parts.ts), so that a counter of the level drawn by a
 * published copy goes on with its work, its gestures and its animations, within the new limits.
 */

const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;
/** Half a turn about the upright: x and z the other way, for a joint of the kit that turns against its axis. */
const FLIP = new Matrix4().makeRotationY(Math.PI);

interface Link { readonly id: string; readonly on?: string; readonly at: Readonly<Vec3>; readonly flip?: boolean; readonly mesh?: Mesher; readonly name?: string }

/** The chain of its joints, each where it is on the one that carries it, and the piece it moves. */
function chain(color: string): { links: Link[]; counter: Mesher } {
  const { home, back, shift, neck, shoulder, upper, fore, finger, cap } = CLERK_CHAIN;
  const pieces = clerkPieces(color);
  const here: Vec3 = [0, 0, 0];
  const links: Link[] = [
    { id: 'buste-monte', at: [0, home, back + shift], mesh: pieces.column, name: 'Colonne' },
    { id: 'buste-tourne', on: 'buste-monte', at: here, mesh: pieces.trunk, name: 'Buste' },
    { id: 'tete-tourne', on: 'buste-tourne', at: [0, neck[0], 0] },
    { id: 'tete-incline', on: 'tete-tourne', at: [0, neck[1], 0], mesh: pieces.face, name: 'Tête' },
  ];
  (['droit', 'gauche'] as const).forEach((side, index) => {
    const [fork, high, low, hand, ...fingers] = pieces.arms[index]!;
    links.push(
      { id: `epaule-${side}-tourne`, on: 'buste-tourne', at: [(index ? 1 : -1) * shoulder[0], shoulder[1], 0], mesh: fork!, name: `Épaule du bras ${side}` },
      { id: `epaule-${side}-leve`, on: `epaule-${side}-tourne`, at: here, flip: true, mesh: high!, name: `Bras ${side}` },
      { id: `coude-${side}`, on: `epaule-${side}-leve`, at: [0, -upper, 0], flip: true, mesh: low!, name: `Avant-bras ${side}` },
      { id: `poignet-${side}-plie`, on: `coude-${side}`, at: [0, -fore, 0] },
      { id: `poignet-${side}-cote`, on: `poignet-${side}-plie`, at: here },
      { id: `poignet-${side}-tourne`, on: `poignet-${side}-cote`, at: here, mesh: hand!, name: `Main du bras ${side}` },
      ...fingers.map((mesh, k): Link => ({ id: `pince-${side}${k ? '-2' : ''}`, on: `poignet-${side}-tourne`, at: [(k ? 1 : -1) * finger[0], finger[1], 0], flip: !k, mesh, name: `Doigt ${k ? 2 : 1} du bras ${side}` })),
    );
  });
  links.push({ id: 'bouton', at: [cap[0], cap[1], cap[2] + shift], mesh: pieces.cap, name: 'Bouton rouge' });
  return { links, counter: pieces.counter };
}

/** Seconds a part takes to go from one end to the other when a number moves it. */
const SECONDS = 1;
const near = (value: number) => Math.round(value * 1e5) / 1e5 || 0;

/** CLERK and its counter as a new mechanism asset, standing on the ground, at work: 21 parts that move. */
export function clerkAsset(assetId: string, now: string, spec: { color: string; solid: boolean }): { asset: MeshAsset; notes: string[] } {
  const { links, counter } = chain(spec.color);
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
  nodes.push({ id: nodeId(), label: 'Guichet', kind: 'mesh', position: [0, 0, 0], ...still, mesh: meshOf(counter, new Matrix4().makeTranslation(0, 0, CLERK_CHAIN.shift)) });
  /** Per part: its group, and the frame of its piece seen from the group (turned round, or not). */
  const placed = new Map<string, { group: string; inside: Matrix4 }>();
  const kits = new Map<string, KitPart>(CLERK_PARTS.map(part => [part.id, part]));
  for (const link of links) {
    const kit = kits.get(link.id)!, { joint } = kit;
    const flip = link.flip ? FLIP : new Matrix4();
    const angle = kit.kind === 'turn' ? (link.flip ? -1 : 1) * joint.rest * Math.PI / 180 : 0;
    const from = link.on === undefined ? undefined : placed.get(link.on)!;
    const local = new Matrix4().makeTranslation(...link.at as Vec3).multiply(new Matrix4().makeRotationAxis(AXES[joint.axis], angle)).multiply(flip);
    if (from) local.premultiply(from.inside);
    const { position, rotation } = decompose(local.toArray());
    const inside = flip.clone().invert();
    const label = `${joint.group.startsWith('Bras') ? `${joint.group} · ` : ''}${kit.label}`;
    const group: AssetNode = { id: nodeId(), label: `Liaison · ${label}`.slice(0, 40), kind: 'group', position, rotation, scale: [1, 1, 1], ...(from ? { parent: from.group } : {}) };
    nodes.push(group);
    if (link.mesh) nodes.push({ id: nodeId(), label: link.name!, kind: 'mesh', parent: group.id, position: [0, 0, 0], ...still, mesh: meshOf(link.mesh, inside) });
    placed.set(link.id, { group: group.id, inside });
    parts.push({ id: kit.id, node: group.id, kind: kit.kind, axis: joint.axis, travel: near(kit.to), ...(kit.from ? { min: near(kit.from) } : {}), rest: 'model', input: 'value', seconds: SECONDS });
  }
  const base = newMeshAsset(assetId, `${kitAssets['clerk-station'].label} (copie)`.slice(0, 40), now);
  const asset = migrateMeshAsset({
    ...base, family: 'robot', tags: ['clerk', 'articulé'], nodes, origin: { kind: 'kit', ref: 'clerk-station' },
    config: { ...base.config, role: 'articulated', solid: spec.solid, parts },
  });
  checkMeshAsset(asset);
  return { asset, notes: ['Le jeu y ajoute l’afficheur, la feuille et le classeur, absents de cette copie.'] };
}
