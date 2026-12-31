import {
  hiddenInTree, MESH_ASSET_LIMITS, checkMeshAsset, keepClipParts, meshOf, nextNodeId, subtree, worldMatrix, type AssetMaterial, type AssetNode, type MeshAsset,
} from './mesh-asset';
import { bounds, compact, faceIndex, quantize, type EditableMesh, type MeshFace, type Vec3 } from '../geometry/mesh';
import { applyMatrix, separate } from '../geometry/operations';
import { booleanMeshes, type BooleanOperation } from '../geometry/boolean';
import { compose, decompose, IDENTITY, invert, multiply, transformPoint } from '../geometry/matrix';

/**
 * Editing commands of the Meshs atelier on asset documents (docs/53 § 7–8). Pure: each takes a
 * document and returns a new one (validated), or throws an Error whose message is shown to the
 * author. Unchanged nodes and meshes are shared between the two documents (copy-on-write), which
 * keeps the undo history small.
 */
/** The asset at rest, for good: its shape stays, its bones and their animations go. */
export function withoutSkin(asset: MeshAsset): MeshAsset {
  const { skin: _skin, ...rest } = asset;
  void _skin;
  return rest;
}

/**
 * Checks an edited document against the schema and returns **the same objects**: the parsed copy
 * is only used to throw on an invalid document. Unchanged nodes and meshes keep their identity
 * (structural sharing): the history shares them and the view keeps their GPU buffers and
 * materials (a parsed copy rebuilt every geometry and recompiled the shaders on each gesture).
 */
/**
 * Checks a command's result against the schema (without copying: nodes and meshes keep their
 * identity). A moving part follows its node: a command that removes the node (delete, merge,
 * ungroup) takes its part away.
 */
const validate = (asset: MeshAsset) => {
  const parts = asset.config.parts;
  const kept = parts.length ? parts.filter(part => asset.nodes.some(node => node.id === part.node)) : parts;
  // The clips lose the parts gone with their node.
  let next = kept.length === parts.length ? asset : { ...asset, config: { ...asset.config, parts: kept, clips: keepClipParts(asset.config.clips, kept) } };
  // So does the skeleton, with the group it lives in.
  if (next.skin && !next.nodes.some(node => node.id === next.skin!.node)) next = withoutSkin(next);
  checkMeshAsset(next);
  return next;
};

const nodeOf = (asset: MeshAsset, id: string) => {
  const node = asset.nodes.find(item => item.id === id);
  if (!node) throw new Error('Élément introuvable dans l’asset.');
  return node;
};

function replaceNode(asset: MeshAsset, id: string, next: AssetNode): MeshAsset {
  return { ...asset, nodes: asset.nodes.map(node => (node.id === id ? next : node)) };
}

function room(asset: MeshAsset, adding: number) {
  if (asset.nodes.length + adding > MESH_ASSET_LIMITS.nodes) throw new Error(`Au plus ${MESH_ASSET_LIMITS.nodes} éléments par asset : fusionnez ou groupez dans un autre asset.`);
}

/** World matrix of a parent (identity for the root). */
const parentMatrix = (asset: MeshAsset, parent: string | undefined) => (parent ? worldMatrix(asset, parent) : [...IDENTITY]);

/** Adds a mesh node (a primitive, a kit asset, a copy). */
export function addMeshNode(asset: MeshAsset, mesh: EditableMesh, label: string, options: { parent?: string; position?: Vec3 } = {}): { asset: MeshAsset; id: string } {
  room(asset, 1);
  const id = nextNodeId(asset);
  const node: AssetNode = {
    id, label: label.slice(0, 40) || 'Mesh', kind: 'mesh', position: options.position ?? [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], mesh,
    ...(options.parent ? { parent: options.parent } : {}),
  };
  return { asset: validate({ ...asset, nodes: [...asset.nodes, node] }), id };
}

/**
 * Changes a node's fields (label, transform, visibility, lock). Transforms are kept to a micrometre
 * (microdegree for angles) and never hold −0: the document is what JSON stores and reads back
 * (the saved file, the source embedded in a published GLB), byte for byte.
 */
export function updateNode(asset: MeshAsset, id: string, patch: Partial<Pick<AssetNode, 'label' | 'position' | 'rotation' | 'scale' | 'hidden' | 'locked'>>): MeshAsset {
  const node = nodeOf(asset, id);
  const next: AssetNode = { ...node, ...patch };
  for (const key of ['position', 'rotation', 'scale'] as const) if (patch[key]) next[key] = patch[key].map(quantize) as Vec3;
  if (patch.hidden === undefined && 'hidden' in patch) delete (next as { hidden?: true }).hidden;
  if (patch.locked === undefined && 'locked' in patch) delete (next as { locked?: true }).locked;
  return validate(replaceNode(asset, id, next));
}

/**
 * Removes nodes and everything under them. A remaining linked duplicate of a removed mesh gets
 * its own copy of the geometry (it never loses its shape).
 */
export function removeNodes(asset: MeshAsset, ids: readonly string[]): MeshAsset {
  const gone = new Set(ids.flatMap(id => subtree(asset, id)));
  const nodes = asset.nodes.filter(node => !gone.has(node.id)).map(node => {
    if (!node.link || !gone.has(node.link)) return node;
    const { link: _link, ...rest } = node;
    void _link;
    return { ...rest, mesh: meshOf(asset, node)! };
  });
  return validate({ ...asset, nodes });
}

/** Gives a linked duplicate its own geometry (a copy; later edits only change it). */
export function makeIndependent(asset: MeshAsset, id: string): MeshAsset {
  const node = nodeOf(asset, id);
  if (!node.link) return asset;
  const { link: _link, ...rest } = node;
  void _link;
  return validate(replaceNode(asset, id, { ...rest, mesh: meshOf(asset, node)! }));
}

/**
 * Duplicates nodes (with their subtrees), moved by `offset`. `linked`: the copies of meshes share
 * the geometry of their source (instances); otherwise they reference the same immutable mesh too,
 * but as their own (a later edit copies it: copy-on-write).
 */
export function duplicateNodes(asset: MeshAsset, ids: readonly string[], linked = false, offset: Vec3 = [0, 0, 0]): { asset: MeshAsset; ids: string[] } {
  const roots = ids.filter(id => !ids.some(other => other !== id && subtree(asset, other).includes(id)));
  const source = roots.flatMap(id => subtree(asset, id));
  room(asset, source.length);
  let next = asset;
  const map = new Map<string, string>();
  const made: AssetNode[] = [];
  for (const id of source) {
    const node = nodeOf(asset, id);
    const copyId = nextNodeId({ nodes: [...next.nodes, ...made] });
    map.set(id, copyId);
    const isRoot = roots.includes(id);
    const { link: _link, mesh: _mesh, ...base } = node;
    void _link; void _mesh;
    const geometry = node.kind !== 'mesh' || node.asset ? {} : linked ? { link: node.link ?? node.id } : { mesh: meshOf(asset, node)! };
    made.push({
      ...base, ...geometry, id: copyId, label: `${node.label} copie`.slice(0, 40),
      ...(node.parent ? { parent: map.get(node.parent) ?? node.parent } : {}),
      position: isRoot ? [node.position[0] + offset[0], node.position[1] + offset[1], node.position[2] + offset[2]] : node.position,
    });
  }
  next = validate({ ...asset, nodes: [...asset.nodes, ...made] });
  return { asset: next, ids: roots.map(id => map.get(id)!) };
}

/** Moves a node under another parent (or the root); `keepWorld` keeps where it is in the asset. */
export function reparent(asset: MeshAsset, id: string, parent: string | undefined, keepWorld = true): MeshAsset {
  const node = nodeOf(asset, id);
  if (parent !== undefined) {
    if (subtree(asset, id).includes(parent)) throw new Error('Un élément ne peut pas devenir l’enfant de son propre contenu.');
    if (nodeOf(asset, parent).kind !== 'group') throw new Error('Seul un groupe peut recevoir des éléments.');
  }
  let transform = { position: node.position, rotation: node.rotation, scale: node.scale };
  if (keepWorld) transform = decompose(multiply(invert(parentMatrix(asset, parent)), worldMatrix(asset, id)));
  const { parent: _parent, ...rest } = node;
  void _parent;
  return validate(replaceNode(asset, id, { ...rest, ...transform, ...(parent ? { parent } : {}) }));
}

/** Puts nodes into a new group (under the first node's parent), keeping their place. */
export function groupNodes(asset: MeshAsset, ids: readonly string[], label = 'Groupe'): { asset: MeshAsset; id: string } {
  if (!ids.length) throw new Error('Choisissez les éléments à grouper.');
  room(asset, 1);
  const parent = nodeOf(asset, ids[0]!).parent;
  const id = nextNodeId(asset);
  const group: AssetNode = { id, label, kind: 'group', position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], ...(parent ? { parent } : {}) };
  // The group goes just before the first grouped node (tree order stays readable).
  const at = asset.nodes.findIndex(node => node.id === ids[0]);
  let next: MeshAsset = { ...asset, nodes: [...asset.nodes.slice(0, at), group, ...asset.nodes.slice(at)] };
  for (const child of ids) next = reparent(next, child, id);
  return { asset: validate(next), id };
}

/** Removes a group, its children go to its parent at the same place. */
export function ungroup(asset: MeshAsset, id: string): MeshAsset {
  const group = nodeOf(asset, id);
  if (group.kind !== 'group') throw new Error('Ce n’est pas un groupe.');
  if (asset.skin?.node === id) throw new Error('Ce groupe porte le squelette : retirez d’abord le squelette dans Mouvement.');
  let next = asset;
  for (const child of asset.nodes.filter(node => node.parent === id)) next = reparent(next, child.id, group.parent);
  return validate({ ...next, nodes: next.nodes.filter(node => node.id !== id) });
}

/**
 * Puts a joint (a group) around an element, at its origin and turn, the element inside at the
 * same place (lot AR-6, docs/105 § 9): what is attached to the joint follows the element. A
 * moving part of the element passes to the joint, which turns about the same pivot.
 */
export function wrapInJoint(asset: MeshAsset, id: string): { asset: MeshAsset; id: string } {
  const node = nodeOf(asset, id);
  if (node.kind === 'group') return { asset, id };
  if (node.collider) throw new Error('Une boîte de collision ne porte pas d’éléments.');
  room(asset, 1);
  const joint = nextNodeId(asset);
  const group: AssetNode = {
    id: joint, label: `Liaison · ${node.label}`.slice(0, 40), kind: 'group', position: node.position, rotation: node.rotation, scale: [1, 1, 1],
    ...(node.parent !== undefined ? { parent: node.parent } : {}),
  };
  // The scale stays on the element: what is attached to the joint is not stretched.
  const inside: AssetNode = { ...node, parent: joint, position: [0, 0, 0], rotation: [0, 0, 0] };
  const at = asset.nodes.findIndex(item => item.id === id);
  const nodes = [...asset.nodes.slice(0, at), group, inside, ...asset.nodes.slice(at + 1)];
  const parts = asset.config.parts.map(part => (part.node === id ? { ...part, node: joint } : part));
  return { asset: validate({ ...asset, nodes, config: { ...asset.config, parts } }), id: joint };
}

/**
 * Attaches an element to another (undefined: to the fixed body), keeping where it is: it then
 * follows every move of the other (a forearm on an arm). Any element can carry: an element that is
 * not a group first gets a joint around it (`wrapInJoint`).
 */
export function attachTo(asset: MeshAsset, id: string, target: string | undefined): { asset: MeshAsset; carrier?: string } {
  if (target === undefined) return { asset: nodeOf(asset, id).parent === undefined ? asset : reparent(asset, id, undefined) };
  if (target === id || subtree(asset, id).includes(target)) throw new Error('Un élément ne peut pas s’accrocher à lui-même ni à ce qu’il porte.');
  const wrapped = wrapInJoint(asset, target);
  if (nodeOf(wrapped.asset, id).parent === wrapped.id) return { asset: wrapped.asset, carrier: wrapped.id };
  return { asset: reparent(wrapped.asset, id, wrapped.id), carrier: wrapped.id };
}

/**
 * Edits the geometry of a mesh node. A linked duplicate first gets its own copy (copy-on-write);
 * editing a mesh that others link to changes them all (they are instances of it).
 */
export function editMesh(asset: MeshAsset, id: string, edit: (mesh: EditableMesh) => EditableMesh): MeshAsset {
  const node = nodeOf(asset, id);
  if (node.locked) throw new Error(`« ${node.label} » est verrouillé.`);
  const mesh = meshOf(asset, node);
  if (!mesh) throw new Error('Cet élément n’a pas de géométrie modifiable ici (groupe ou asset référencé).');
  const edited = edit(mesh);
  if (edited === mesh) return asset;
  const protectedFaces = node.protectedFaces ?? [];
  if (protectedFaces.length) {
    const present = faceIndex(edited);
    const lost = protectedFaces.filter(face => !present.has(face));
    if (lost.length) throw new Error(`Opération refusée : elle retirerait ${lost.length} face(s) protégée(s). Retirez d’abord la protection.`);
  }
  const { link: _link, ...rest } = node;
  void _link;
  return validate(replaceNode(asset, id, { ...rest, mesh: edited }));
}

/** Writes a node's transform into its vertices (the node returns to identity, nothing moves). */
export function applyTransform(asset: MeshAsset, id: string): MeshAsset {
  const node = nodeOf(asset, id);
  if (node.kind !== 'mesh' || node.asset) throw new Error('Seul un mesh à géométrie propre peut appliquer sa transformation.');
  const independent = makeIndependent(asset, id);
  const matrix = worldMatrix({ nodes: [{ ...node, parent: undefined }] }, id);
  const baked = editMesh(independent, id, mesh => applyMatrix(mesh, matrix));
  return updateNode(baked, id, { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
}

/**
 * Geometric fusion: the meshes become one mesh node (under the first one's parent, at its place).
 * Faces keep their colours, materials and protections; intersections are not rebuilt. Groups and
 * referenced assets are refused (merge their meshes, or the asset's static parts only).
 */
export function mergeNodes(asset: MeshAsset, ids: readonly string[], label?: string): { asset: MeshAsset; id: string } {
  if (ids.length < 2) throw new Error('Choisissez au moins deux meshes à fusionner.');
  const nodes = ids.map(id => nodeOf(asset, id));
  for (const node of nodes) {
    if (node.kind !== 'mesh' || node.asset) throw new Error(`« ${node.label} » n’est pas un mesh à géométrie propre : la fusion ne le prend pas.`);
    if (node.locked) throw new Error(`« ${node.label} » est verrouillé.`);
  }
  if (nodes.some(node => node.collider) && !nodes.every(node => node.collider)) throw new Error('Une boîte de collision ne se fusionne qu’avec d’autres boîtes de collision : elle n’est pas dessinée.');
  const first = nodes[0]!;
  const into = invert(worldMatrix(asset, first.id));
  const positions: number[] = [];
  const faces: MeshFace[] = [];
  const protectedFaces: number[] = [];
  for (const node of nodes) {
    const mesh = applyMatrix(meshOf(asset, node)!, multiply(into, worldMatrix(asset, node.id)));
    const base = positions.length / 3;
    positions.push(...mesh.positions);
    const keep = new Set(node.protectedFaces ?? []);
    for (const face of mesh.faces) {
      if (keep.has(face.id)) protectedFaces.push(faces.length);
      faces.push({ ...face, id: faces.length, verts: face.verts.map(v => v + base) });
    }
  }
  const merged: AssetNode = {
    ...first, label: (label ?? first.label).slice(0, 40), mesh: { positions, faces, nextFace: faces.length },
    ...(protectedFaces.length ? { protectedFaces } : {}),
  };
  delete (merged as { link?: string }).link;
  if (!protectedFaces.length) delete (merged as { protectedFaces?: number[] }).protectedFaces;
  const others = new Set(ids.slice(1));
  // Linked duplicates of a merged node keep their shape.
  let next: MeshAsset = { ...asset, nodes: asset.nodes.map(node => (node.id === first.id ? merged : node)) };
  next = removeNodes(next, [...others].filter(id => !nodes.some(node => node.id !== id && subtree(asset, id).includes(node.id))));
  return { asset: validate(next), id: first.id };
}

/**
 * Booleans (docs/53 § 7.3 septies): the mesh `target` becomes its union, difference or
 * intersection with `tool`, in the target's own space. The tool is removed (or kept, `keepTool`).
 * Both must be meshes with their own geometry, unlocked, drawn (not collision boxes), without
 * protected faces (a boolean could cut them), and closed (a boolean of an open shell has no
 * inside). A result that would not be closed is refused. A linked duplicate of the target keeps its shape (its link is cut, as for « Fusionner »).
 */
export function booleanNodes(asset: MeshAsset, target: string, tool: string, operation: BooleanOperation, keepTool = false, closed: (mesh: EditableMesh) => boolean = () => true): { asset: MeshAsset; id: string; faces: number; cut: number; fromTool: number } {
  if (target === tool) throw new Error('Choisissez deux meshes différents.');
  const nodes = [nodeOf(asset, target), nodeOf(asset, tool)];
  for (const node of nodes) {
    if (node.kind !== 'mesh' || node.asset) throw new Error(`« ${node.label} » n’est pas un mesh à géométrie propre : le booléen ne le prend pas.`);
    if (node.locked) throw new Error(`« ${node.label} » est verrouillé.`);
    if (node.collider) throw new Error(`« ${node.label} » est une boîte de collision : elle n’est pas dessinée.`);
    if (node.protectedFaces?.length) throw new Error(`« ${node.label} » a des faces protégées (indices) : un booléen pourrait les couper. Retirez d’abord la protection.`);
    if (!closed(meshOf(asset, node)!)) throw new Error(`« ${node.label} » n’est pas fermé : un booléen a besoin d’un volume (« Boucher » ou « Nettoyer » d’abord).`);
  }
  if (!keepTool && subtree(asset, tool).includes(target)) throw new Error('Le mesh à garder est sous l’outil : il partirait avec lui.');
  const [first, second] = nodes as [AssetNode, AssetNode];
  const into = invert(worldMatrix(asset, first.id));
  const toolMesh = applyMatrix(meshOf(asset, second)!, multiply(into, worldMatrix(asset, second.id)));
  const result = booleanMeshes(meshOf(asset, first)!, toolMesh, operation);
  // Both were closed: so must be the result. Very irregular inputs (skew faces, points almost
  // merged) can leave seams the cut cannot close; then nothing is written.
  if (!closed(result.mesh)) throw new Error('Le résultat ne serait pas un volume fermé (morceaux qui ne se touchent que par une arête, faces gauches, points presque confondus) : décalez un peu l’outil, ou « Nettoyer » d’abord.');
  const made: AssetNode = { ...first, mesh: result.mesh };
  delete (made as { link?: string }).link;
  let next: MeshAsset = { ...asset, nodes: asset.nodes.map(node => (node.id === first.id ? made : node)) };
  if (!keepTool) next = removeNodes(next, [second.id]);
  return { asset: validate(next), id: first.id, faces: result.faces, cut: result.cut, fromTool: result.fromB };
}

/** Moves faces of a mesh to a new mesh node at the same place (Séparer). */
export function separateFaces(asset: MeshAsset, id: string, faceIds: readonly number[]): { asset: MeshAsset; id: string } {
  room(asset, 1);
  const node = nodeOf(asset, id);
  const mesh = meshOf(asset, node);
  if (!mesh) throw new Error('Cet élément n’a pas de géométrie modifiable.');
  const [rest, part] = separate(mesh, faceIds);
  const chosen = new Set(faceIds);
  const kept = (node.protectedFaces ?? []).filter(face => !chosen.has(face));
  const moved = (node.protectedFaces ?? []).filter(face => chosen.has(face));
  let next = editMesh({ ...asset, nodes: asset.nodes.map(item => (item.id === id ? { ...item, protectedFaces: [] } : item)) }, id, () => rest);
  next = replaceNode(next, id, { ...nodeOf(next, id), ...(kept.length ? { protectedFaces: kept } : {}) });
  if (!kept.length) delete (nodeOf(next, id) as { protectedFaces?: number[] }).protectedFaces;
  const newId = nextNodeId(next);
  const { link: _link, mesh: _mesh, protectedFaces: _protected, ...base } = node;
  void _link; void _mesh; void _protected;
  const separated: AssetNode = { ...base, id: newId, label: `${node.label} (séparé)`.slice(0, 40), mesh: part, ...(moved.length ? { protectedFaces: moved } : {}) };
  return { asset: validate({ ...next, nodes: [...next.nodes, separated] }), id: newId };
}

/** Linear array: `count` copies, each `step` further (linked copies share the geometry). */
export function arrayLinear(asset: MeshAsset, id: string, count: number, step: Vec3, linked = true): { asset: MeshAsset; ids: string[] } {
  const n = Math.max(1, Math.min(32, Math.round(count)));
  let next = asset;
  const ids: string[] = [];
  for (let i = 1; i <= n; i++) {
    const made = duplicateNodes(next, [id], linked, [step[0] * i, step[1] * i, step[2] * i]);
    next = made.asset;
    ids.push(...made.ids);
  }
  return { asset: next, ids };
}

/** Circular array around the vertical axis through the parent's origin: `count` items in a full turn. */
export function arrayCircular(asset: MeshAsset, id: string, count: number, linked = true): { asset: MeshAsset; ids: string[] } {
  const n = Math.max(2, Math.min(64, Math.round(count)));
  const node = nodeOf(asset, id);
  let next = asset;
  const ids: string[] = [];
  for (let i = 1; i < n; i++) {
    const angle = (360 * i) / n;
    const made = duplicateNodes(next, [id], linked);
    next = made.asset;
    const copy = made.ids[0]!;
    const a = (angle * Math.PI) / 180;
    const [x, y, z] = node.position;
    next = updateNode(next, copy, { position: [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)], rotation: [node.rotation[0], node.rotation[1] + angle, node.rotation[2]] });
    ids.push(copy);
  }
  return { asset: next, ids };
}

/** Mirror copy of a node across the plane `axis` = 0 of its parent (negative scale; faces stay outwards). */
export function mirrorNode(asset: MeshAsset, id: string, axis: 0 | 1 | 2, linked = true): { asset: MeshAsset; id: string } {
  const made = duplicateNodes(asset, [id], linked);
  const node = nodeOf(made.asset, made.ids[0]!);
  const position = [...node.position] as Vec3;
  position[axis] = -position[axis];
  const scale = [...node.scale] as Vec3;
  scale[axis] = -scale[axis];
  // Mirroring the plane also turns the rotation about the two other axes.
  const rotation = node.rotation.map((value, k) => (k === axis ? value : -value)) as Vec3;
  return { asset: updateNode(made.asset, node.id, { position, rotation, scale, label: `${nodeOf(asset, id).label} miroir`.slice(0, 40) }), id: node.id };
}

/** World bounds of nodes (their visible meshes; `drawn`: collision boxes left out). */
export function nodesBounds(asset: MeshAsset, ids: readonly string[], drawn = false) {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const id of new Set(ids.flatMap(item => subtree(asset, item)))) {
    const node = nodeOf(asset, id);
    const mesh = meshOf(asset, node);
    if (!mesh || hiddenInTree(asset, id) || (drawn && node.collider)) continue;
    const box = bounds(applyMatrix(compact(mesh).mesh, worldMatrix(asset, id)));
    if (!box) continue;
    for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k]!, box.min[k]!); max[k] = Math.max(max[k]!, box.max[k]!); }
  }
  return min[0] === Infinity ? undefined : { min, max };
}

/**
 * Turns nodes by `degrees` about the world axis `axis` through the world point `pivot` (the
 * gizmo's rings). Exact: the turned world matrix is expressed again in each parent's space.
 * Locked nodes stay. A child moves with its parent: give the top-most nodes.
 */
export function rotateNodes(asset: MeshAsset, ids: readonly string[], axis: 0 | 1 | 2, degrees: number, pivot: Vec3): MeshAsset {
  const angles: Vec3 = [0, 0, 0];
  angles[axis] = degrees;
  const turn = multiply(compose(pivot, angles, [1, 1, 1]), compose([-pivot[0], -pivot[1], -pivot[2]], [0, 0, 0], [1, 1, 1]));
  let next = asset;
  for (const id of ids) {
    const node = nodeOf(next, id);
    if (node.locked) continue;
    const local = multiply(invert(parentMatrix(next, node.parent)), multiply(turn, worldMatrix(next, id)));
    next = updateNode(next, id, decompose(local));
  }
  return next;
}

/**
 * Scales nodes by `factor` along the world axes about the world point `pivot` (the gizmo's
 * handles): the origin of each node moves away from the pivot, and its own scale grows on the
 * axis of its own that lies along each world axis. Exact for elements turned by quarter turns
 * (the usual case of a low-poly asset); for other angles, the nearest axis takes the factor.
 */
export function scaleNodes(asset: MeshAsset, ids: readonly string[], factor: Vec3, pivot: Vec3): MeshAsset {
  let next = asset;
  for (const id of ids) {
    const node = nodeOf(next, id);
    if (node.locked) continue;
    const world = worldMatrix(next, id);
    const origin: Vec3 = [world[12]!, world[13]!, world[14]!];
    const moved = origin.map((value, k) => pivot[k]! + (value - pivot[k]!) * factor[k]!) as Vec3;
    const scale = node.scale.map((value, local) => {
      const column = [world[local * 4]!, world[local * 4 + 1]!, world[local * 4 + 2]!].map(Math.abs);
      const along = column.indexOf(Math.max(...column));
      return Math.round(value * factor[along]! * 1e6) / 1e6;
    }) as Vec3;
    const position = transformPoint(invert(parentMatrix(next, node.parent)), moved).map(value => Math.round(value * 1e6) / 1e6) as Vec3;
    next = updateNode(next, id, { position, scale });
  }
  return next;
}

/**
 * A world direction (`vector`) in the space of a node (its vertices): what a world move, axis or
 * factor becomes for its geometry. Not normalised.
 */
export function toNodeSpace(asset: MeshAsset, id: string, vector: Vec3): Vec3 {
  const inverse = invert(worldMatrix(asset, id));
  const a = transformPoint(inverse, vector);
  const o = transformPoint(inverse, [0, 0, 0]);
  return [a[0] - o[0], a[1] - o[1], a[2] - o[2]];
}

/** Which of a node's own axes lies along each world axis (for factors given in world axes). */
export function worldAxesOf(asset: MeshAsset, id: string): [number, number, number] {
  const world = worldMatrix(asset, id);
  const result: [number, number, number] = [0, 1, 2];
  for (let local = 0; local < 3; local++) {
    const column = [world[local * 4]!, world[local * 4 + 1]!, world[local * 4 + 2]!].map(Math.abs);
    result[local] = column.indexOf(Math.max(...column));
  }
  return result;
}

/** Moves nodes so that their lowest point rests on y = 0 (« Poser au sol »). */
export function dropToGround(asset: MeshAsset, ids: readonly string[]): MeshAsset {
  let next = asset;
  for (const id of ids) {
    const box = nodesBounds(next, [id]);
    if (!box) continue;
    const node = nodeOf(next, id);
    // In the parent's space: a world shift of −min.y.
    const parent = parentMatrix(next, node.parent);
    const local = transformPoint(invert(parent), [0, -box.min[1], 0]);
    const zero = transformPoint(invert(parent), [0, 0, 0]);
    next = updateNode(next, id, { position: [node.position[0] + local[0] - zero[0], node.position[1] + local[1] - zero[1], node.position[2] + local[2] - zero[2]] });
  }
  return next;
}

/**
 * Moves the whole asset so its origin is the centre of its base (how the game stands a model on
 * the floor). Root nodes move; nothing changes shape.
 */
export function originToBase(asset: MeshAsset): MeshAsset {
  // The model's box is that of what is drawn: collision boxes move with it, they do not place it.
  const box = nodesBounds(asset, asset.nodes.filter(node => !node.parent).map(node => node.id), true);
  if (!box) return asset;
  const shift: Vec3 = [-(box.min[0] + box.max[0]) / 2, -box.min[1], -(box.min[2] + box.max[2]) / 2];
  if (shift.every(value => Math.abs(value) < 1e-9)) return asset;
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  return validate({ ...asset, nodes: asset.nodes.map(node => (node.parent ? node : { ...node, position: node.position.map((value, k) => round(value + shift[k]!)) as Vec3 })) });
}

/** Protects or releases faces of a mesh (optimisations never remove, merge or simplify them). */
export function setProtected(asset: MeshAsset, id: string, faceIds: readonly number[], on: boolean): MeshAsset {
  const node = nodeOf(asset, id);
  const current = new Set(node.protectedFaces ?? []);
  for (const face of faceIds) if (on) current.add(face); else current.delete(face);
  const list = [...current].sort((a, b) => a - b);
  const { protectedFaces: _protected, ...rest } = node;
  void _protected;
  return validate(replaceNode(asset, id, { ...rest, ...(list.length ? { protectedFaces: list } : {}) }));
}

export function addMaterial(asset: MeshAsset, material: AssetMaterial): { asset: MeshAsset; index: number } {
  if (asset.materials.length >= MESH_ASSET_LIMITS.materials) throw new Error(`Au plus ${MESH_ASSET_LIMITS.materials} matériaux par asset : réutilisez-en un ou peignez les faces.`);
  return { asset: validate({ ...asset, materials: [...asset.materials, material] }), index: asset.materials.length };
}

export function updateMaterial(asset: MeshAsset, index: number, patch: Partial<AssetMaterial>): MeshAsset {
  if (!asset.materials[index]) throw new Error('Matériau introuvable.');
  const next = { ...asset.materials[index]!, ...patch };
  if ('emissive' in patch && patch.emissive === undefined) delete (next as { emissive?: number }).emissive;
  if ('picture' in patch && patch.picture === undefined) delete (next as { picture?: unknown }).picture;
  if ('relief' in patch && patch.relief === undefined) delete (next as { relief?: unknown }).relief;
  return validate({ ...asset, materials: asset.materials.map((material, i) => (i === index ? next : material)) });
}

/** Faces that use a material, over the whole asset. */
export function materialUses(asset: MeshAsset, index: number) {
  return asset.nodes.reduce((sum, node) => sum + (node.mesh?.faces.filter(face => face.material === index).length ?? 0), 0);
}

/** Removes an unused material (indices above it shift down in every face). */
export function removeMaterial(asset: MeshAsset, index: number): MeshAsset {
  if (asset.materials.length <= 1) throw new Error('Un asset garde au moins un matériau.');
  const uses = materialUses(asset, index);
  if (uses) throw new Error(`Matériau utilisé par ${uses} face(s) : réassignez-les d’abord.`);
  return validate({
    ...asset, materials: asset.materials.filter((_, i) => i !== index),
    nodes: asset.nodes.map(node => (node.mesh ? { ...node, mesh: { ...node.mesh, faces: node.mesh.faces.map(face => (face.material > index ? { ...face, material: face.material - 1 } : face)) } } : node)),
  });
}

/**
 * Identical materials (same colour and shading) become one (docs/53 § 8.3): faces follow, unused
 * duplicates leave. Returns the number of materials removed.
 */
export function shareMaterials(asset: MeshAsset): { asset: MeshAsset; removed: number } {
  const key = (material: AssetMaterial) => JSON.stringify([material.color, material.roughness, material.metalness, material.emissive ?? null, material.doubleSided ?? false, material.picture ?? null, material.relief ?? null, material.grain ?? null]);
  const first = new Map<string, number>();
  const map = asset.materials.map((material, i) => {
    const k = key(material);
    if (!first.has(k)) first.set(k, i);
    return first.get(k)!;
  });
  const kept = [...new Set(map)];
  if (kept.length === asset.materials.length) return { asset, removed: 0 };
  const renumber = new Map(kept.map((old, i) => [old, i]));
  return {
    asset: validate({
      ...asset, materials: kept.map(i => asset.materials[i]!),
      nodes: asset.nodes.map(node => (node.mesh ? { ...node, mesh: { ...node.mesh, faces: node.mesh.faces.map(face => ({ ...face, material: renumber.get(map[face.material]!)! })) } } : node)),
    }),
    removed: asset.materials.length - kept.length,
  };
}

/** A copy of an asset under a new id (« copie indépendante », the default when editing someone's asset). */
export function copyAsset(asset: MeshAsset, id: string, now: string, kind: 'copy' | 'variant' = 'copy'): MeshAsset {
  return validate({
    ...asset, id, label: `${asset.label} ${kind === 'copy' ? 'copie' : 'variante'}`.slice(0, 40), revision: 1, createdAt: now, updatedAt: now,
    status: 'draft', origin: { kind, ref: asset.id }, published: [],
  });
}

/**
 * Moves the origin (the pivot of a moving part) of a node to `point`, given in the node's own
 * space, **without moving anything on screen**: the node's position takes the shift, its own
 * geometry and its children take the opposite one, and copies linked to its geometry are placed
 * back where they were.
 */
export function setPivot(asset: MeshAsset, id: string, point: Vec3): MeshAsset {
  const node = nodeOf(asset, id);
  if (node.locked) throw new Error(`« ${node.label} » est verrouillé.`);
  if (node.asset) throw new Error('Le pivot d’un asset référencé ne se déplace pas : groupez-le, puis placez le pivot du groupe.');
  if (point.every(value => Math.abs(value) < 1e-9)) return asset;
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  const shifted = (target: AssetNode): Vec3 => {
    const offset = transformPoint(compose([0, 0, 0], target.rotation, target.scale), point);
    return target.position.map((value, k) => round(value + offset[k]!)) as Vec3;
  };
  const back = (mesh: EditableMesh): EditableMesh => ({ ...mesh, positions: mesh.positions.map((value, i) => value - point[i % 3]!) });
  const source = node.link ? nodeOf(asset, node.link).mesh : node.mesh;
  const nodes = asset.nodes.map(item => {
    if (item.id === id) {
      const { link: _link, ...rest } = item;
      void _link;
      // A linked copy gets its own (shifted) geometry: the copy it was linked to does not move.
      return { ...(source ? rest : item), position: shifted(item), ...(source ? { mesh: back(source) } : {}) };
    }
    // Children are in the node's space: they move back by the shift.
    if (item.parent === id) return { ...item, position: item.position.map((value, k) => round(value - point[k]!)) as Vec3 };
    // Copies linked to this node's geometry: their geometry moves too, so they are placed back.
    if (item.link === id && node.mesh) return { ...item, position: shifted(item) };
    return item;
  });
  return validate({ ...asset, nodes });
}

/**
 * Makes mesh nodes collision boxes of the asset, or visible pieces again (lot M10, docs/53 § 7.7).
 * Refused: a group, a reference to another asset, a moving part, more than the engine's 12 boxes.
 */
export function setColliders(asset: MeshAsset, ids: readonly string[], on: boolean): MeshAsset {
  const parts = new Set(asset.config.parts.map(part => part.node));
  const chosen = new Set(ids);
  for (const id of chosen) {
    const node = nodeOf(asset, id);
    if (!on) continue;
    if (node.kind !== 'mesh' || node.asset) throw new Error(`« ${node.label} » n’est pas un mesh de l’asset : il ne peut pas être une boîte de collision.`);
    if (parts.has(id)) throw new Error(`« ${node.label} » est une pièce mobile : elle se dessine, elle ne peut pas être une boîte de collision.`);
  }
  return validate({
    ...asset,
    nodes: asset.nodes.map(node => {
      if (!chosen.has(node.id) || !!node.collider === on) return node;
      if (on) return { ...node, collider: true as const };
      const { collider: _collider, ...rest } = node;
      void _collider;
      return rest;
    }),
  });
}

/**
 * A new collision box around nodes (what they draw, in the asset's space): a box mesh at the
 * centre of their bounds, at least 1 cm on each side. Its id, to select it.
 */
export function colliderAround(asset: MeshAsset, ids: readonly string[], box: (size: Vec3) => EditableMesh): { asset: MeshAsset; id: string } {
  const around = nodesBounds(asset, ids, true);
  if (!around) throw new Error('Rien de dessiné dans la sélection : choisissez les éléments à entourer.');
  const size = around.min.map((value, k) => Math.max(0.01, around.max[k]! - value)) as Vec3;
  const center = around.min.map((value, k) => (value + around.max[k]!) / 2) as Vec3;
  const count = asset.nodes.filter(node => node.collider).length;
  const made = addMeshNode(asset, box(size), `Collision ${count + 1}`, { position: center.map(value => Math.round(value * 1e6) / 1e6) as Vec3 });
  return { asset: setColliders(made.asset, [made.id], true), id: made.id };
}

