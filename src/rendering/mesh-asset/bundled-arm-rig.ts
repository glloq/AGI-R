import { Euler, Quaternion } from 'three';
import { bundledModel, ROBOT_ARM_MODEL } from '../../content/bundled-models';
import { checkMeshAsset, migrateMeshAsset, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import { readGlbJson } from '../../content/glb-json';
import { editableFromGlb } from './glb';

/*
 * Lot BRAS-JAUNE (greg 2026-12-21): the yellow robot arm of the game (`robot/agi-r-bras.glb`, the
 * one of Complexe's animations: the unboxing station, the red room's waving arm) opened in Meshs as
 * an articulated mechanism. Its file is a chain of pivots (base › épaule › coude › poignet › doigts);
 * the importer flattens it, so the chain is rebuilt here: one « Liaison » group per pivot, at the
 * pivot's place and angle, hung on the one that carries it, the piece's mesh inside. The joints keep
 * the game's ids (`base`, `epaule`…): a published copy answers the same « Articulation » tracks.
 */

/** The joints: id in the game's manifest, node of the file, label, axis, angle min/max (°). */
const JOINTS = [
  { id: 'base', node: 'pivot_base', label: 'Base', axis: 'y', min: -100, max: 100, seconds: 1.2 },
  { id: 'epaule', node: 'pivot_epaule', label: 'Épaule', axis: 'z', min: -60, max: 60, seconds: 1.2 },
  { id: 'coude', node: 'pivot_coude', label: 'Coude', axis: 'z', min: -100, max: 100, seconds: 1.2 },
  { id: 'poignet', node: 'pivot_poignet', label: 'Poignet', axis: 'z', min: -90, max: 90, seconds: 1.2 },
  { id: 'pince-gauche', node: 'pince_gauche', label: 'Doigt gauche', axis: 'z', min: -10, max: 12, seconds: 0.5 },
  { id: 'pince-droite', node: 'pince_droite', label: 'Doigt droit', axis: 'z', min: -12, max: 10, seconds: 0.5 },
] as const satisfies readonly (Pick<AssetPart, 'id' | 'axis' | 'min' | 'seconds'> & { node: string; label: string; max: number })[];

export const YELLOW_ARM_LABEL = 'Bras robotique jaune';

interface GltfNode { name?: string; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }

const round = (value: number) => Math.round(value * 1e6) / 1e6 || 0;

/** The yellow arm's GLB as an articulated mechanism asset (six liaisons, the file's own pieces and colours). */
export async function riggedYellowArm(bytes: ArrayBuffer, id: string, now: string): Promise<MeshAsset> {
  const { asset: flat } = await editableFromGlb(bytes, YELLOW_ARM_LABEL, id, now);
  const file = (readGlbJson(bytes).nodes ?? []) as GltfNode[];
  const parentOf = new Map<number, number>();
  file.forEach((node, index) => { for (const child of node.children ?? []) parentOf.set(child, index); });
  // A node of several materials comes back as several meshes (`base_1`, `base_2`…), all at its place.
  const meshesOf = new Map<string, AssetNode[]>();
  for (const node of flat.nodes) if (node.kind === 'mesh') {
    const name = node.label.replace(/_\d+$/, '');
    meshesOf.set(name, [...meshesOf.get(name) ?? [], node]);
  }
  const nodes: AssetNode[] = [];
  const groupOf = new Map<number, string>();
  const parts: AssetPart[] = [];
  let serial = 0;
  const nodeId = () => `n${(++serial).toString(36)}`;
  // Pieces of the file in order (parents first): the base stays a plain piece, each pivot a liaison.
  file.forEach((node, index) => {
    const name = node.name ?? '';
    const meshes = meshesOf.get(name) ?? [];
    const joint = JOINTS.find(item => item.node === name);
    const carrier = parentOf.has(index) ? groupOf.get(parentOf.get(index)!) : undefined;
    const q = node.rotation ?? [0, 0, 0, 1];
    const e = new Euler().setFromQuaternion(new Quaternion(q[0], q[1], q[2], q[3]), 'XYZ');
    const place = {
      position: (node.translation ?? [0, 0, 0]).map(round) as [number, number, number],
      rotation: [e.x, e.y, e.z].map(value => round((value * 180) / Math.PI)) as [number, number, number],
      scale: (node.scale ?? [1, 1, 1]).map(round) as [number, number, number],
    };
    const group: AssetNode = { id: nodeId(), label: joint ? `Liaison · ${joint.label}` : 'Socle', kind: 'group', ...place, ...(carrier ? { parent: carrier } : {}) };
    nodes.push(group);
    groupOf.set(index, group.id);
    meshes.forEach((mesh, piece) => nodes.push({
      ...mesh, id: nodeId(), label: `${joint?.label ?? 'Socle'}${meshes.length > 1 ? ` ${piece + 1}` : ''}`, parent: group.id, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1],
    }));
    if (joint) parts.push({ id: joint.id, node: group.id, kind: 'turn', axis: joint.axis, travel: joint.max, min: joint.min, input: 'value', seconds: joint.seconds });
  });
  if (parts.length !== JOINTS.length) throw new Error(`Bras jaune : ${parts.length} liaisons trouvées sur ${JOINTS.length} dans le fichier.`);
  const asset = migrateMeshAsset({
    ...flat,
    label: YELLOW_ARM_LABEL,
    family: 'machine',
    tags: ['bras', 'articulé', 'jaune'],
    nodes,
    origin: { kind: 'model', ref: ROBOT_ARM_MODEL },
    config: { ...flat.config, role: 'articulated', solid: true, parts },
  });
  checkMeshAsset(asset);
  return asset;
}

/** Fetches the arm's file from the game's folder and rigs it. */
export async function loadRiggedYellowArm(id: string, now: string): Promise<MeshAsset> {
  const model = bundledModel(ROBOT_ARM_MODEL)!;
  const response = await fetch(`${import.meta.env.BASE_URL}${model.file}`);
  if (!response.ok) throw new Error(`Bras jaune : fichier ${model.file} introuvable (${response.status}).`);
  return riggedYellowArm(await response.arrayBuffer(), id, now);
}
