import { meshOf, migrateMeshAsset, newMeshAsset, type MeshAsset } from '../../content/mesh-asset';

/**
 * A piece of an assembly edited in a tab of its own (docs/59 § 4.3): the piece alone, at the
 * origin, with the assembly's materials, as an asset that is never saved by itself. « Rendre à
 * l'assemblage » writes its shape and its materials back into the assembly's node (one step of
 * the assembly's history). Pure: no DOM, no model.
 */
export interface PieceLink {
  /** The assembly the piece comes from, and its node. */
  readonly parent: string;
  readonly node: string;
  readonly label: string;
}

/** The piece `node` of `parent` as an asset of its own, or a reason why it cannot be. */
export function pieceAsset(parent: MeshAsset, node: string, id: string, now: string): MeshAsset | string {
  const source = parent.nodes.find(item => item.id === node);
  if (!source || source.kind !== 'mesh') return 'Seul un mesh de l’assemblage s’ouvre dans un onglet.';
  if (source.asset) return 'Cet élément est un autre asset : ouvrez-le depuis « Mes créations ».';
  const mesh = meshOf(parent, source);
  if (!mesh) return 'Cet élément n’a pas de forme.';
  const label = `${parent.label} › ${source.label}`.slice(0, 40);
  const base = newMeshAsset(id, label, now);
  return migrateMeshAsset({
    ...base,
    family: parent.family,
    materials: parent.materials,
    origin: { kind: 'copy', ref: parent.id },
    nodes: [{ id: source.id, label: source.label, kind: 'mesh', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], mesh, ...(source.protectedFaces ? { protectedFaces: source.protectedFaces } : {}) }],
  });
}

/**
 * The assembly with the piece's shape in node `node` (in the node it is linked to, for a linked
 * copy: every copy follows) and the piece's materials. Refused (a message) when the node is gone,
 * the piece holds no single mesh any more, or other pieces use a material the piece dropped.
 */
export function applyPiece(parent: MeshAsset, node: string, piece: MeshAsset): MeshAsset | string {
  const target = parent.nodes.find(item => item.id === node);
  if (!target) return 'Cette pièce n’est plus dans l’assemblage.';
  const shapes = piece.nodes.filter(item => item.kind === 'mesh' && !item.collider && !item.asset);
  if (shapes.length !== 1 || !meshOf(piece, shapes[0]!)) return 'La pièce doit rester un seul mesh pour revenir dans l’assemblage (fusionnez ses éléments d’abord).';
  const mesh = meshOf(piece, shapes[0]!)!;
  const owner = target.link ?? target.id;
  const used = parent.nodes.filter(item => item.id !== owner && item.mesh).flatMap(item => item.mesh!.faces.map(face => face.material));
  if (used.some(material => material >= piece.materials.length)) return 'D’autres pièces de l’assemblage utilisent un matériau retiré de cette pièce.';
  return migrateMeshAsset({
    ...parent,
    materials: piece.materials,
    nodes: parent.nodes.map(item => item.id === owner ? { ...item, mesh, ...(shapes[0]!.protectedFaces ? { protectedFaces: shapes[0]!.protectedFaces } : {}) } : item),
  });
}
