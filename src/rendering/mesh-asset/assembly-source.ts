import { kitAssetFor, type KitAssetId } from '../../content/asset-kit';
import { drawsPiece, motionOf } from '../../content/assembly-motion';
import { kitAssets } from '../../content/kit-catalog';
import { isMovingMachine } from '../../content/moving-machines';
import { ASSET_CLIP_LIMIT, ASSET_PART_LIMIT, DEFAULT_MATERIAL, MESH_ASSET_LIMITS, checkMeshAsset, migrateMeshAsset, newMeshAsset, type AssetClip, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import type { Entity } from '../../content/room';
import { localSize, visualQuarterTurns } from '../../content/room-edit';
import { fromSoups } from '../../geometry/soup';
import { buildKitAsset } from '../kit/build';
import { machineAsset, machineParts } from './machine-source';

/*
 * Assemblages animés dans Meshs (lot MA-1, greg 2026-12-18): an assembly of the catalogue (a ready
 * door, a hatch, a lift…), or one placed in the level, becomes one editable mechanism asset. Each
 * visible piece is an editable copy of its kit model, at its size and place; what moves becomes a
 * moving part of the asset: a hinged leaf turns about its hinge line, a sliding leaf, a slide or a
 * lift slides along its travel. Logic blocks (gates, timers…) draw nothing and stay out; buttons
 * and lamps stay as pieces; a machine of a line or a robot brings its moving parts and its cycle, as
 * when it is opened alone (MESHS-9, docs/169). Their logic is the level's (Orchestrer), never hidden in the model.
 */

type Vec3 = [number, number, number];
const round = (value: number) => Math.round(value * 1e5) / 1e5 || 0;

/** The kit models an assembly needs (to load before `assetFromAssembly`). */
export function assemblyKitAssets(entities: readonly Entity[]): KitAssetId[] {
  return [...new Set(entities.filter(drawsPiece).map(entity => kitAssetFor(entity)))];
}

const slug = (label: string) => label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/^[^a-z]+/, '').slice(0, 24) || 'piece';

/**
 * The assembly `entities` (positions in any common space) as a new mechanism asset: centred on X
 * and Z, standing on the ground. `notes` says what was left out and why (never silent).
 */
export function assetFromAssembly(entities: readonly Entity[], label: string, id: string, now: string, ref?: string): { asset: MeshAsset; notes: string[] } {
  const notes: string[] = [];
  const shown = entities.filter(drawsPiece);
  const skipped = entities.length - shown.length;
  if (skipped) notes.push(`${skipped} bloc(s) de logique, zone(s) ou image(s) laissé(s) au niveau (Orchestrer).`);
  if (!shown.length) throw new Error(`« ${label} » n’a aucune pièce visible à modeler.`);
  // Centre on the ground: the asset's origin is where the assembly stands.
  const min = [0, 1, 2].map(k => Math.min(...shown.map(entity => entity.position[k]! - entity.size[k]! / 2)));
  const max = [0, 1, 2].map(k => Math.max(...shown.map(entity => entity.position[k]! + entity.size[k]! / 2)));
  const origin: Vec3 = [(min[0]! + max[0]!) / 2, min[1]!, (min[2]! + max[2]!) / 2];
  const local = (point: readonly number[]): Vec3 => [round(point[0]! - origin[0]), round(point[1]! - origin[1]), round(point[2]! - origin[2])];

  const nodes: AssetNode[] = [];
  const parts: AssetPart[] = [];
  const clips: AssetClip[] = [];
  let serial = 0;
  const nodeId = () => `n${(++serial).toString(36)}`;
  let indicator = false;
  /** `wanted` as an id no part (or clip) has yet. */
  const free = (wanted: string, taken: readonly { readonly id: string }[]) => {
    let id = wanted;
    for (let n = 2; taken.some(item => item.id === id); n++) id = `${wanted.slice(0, 28)}-${n}`;
    return id;
  };
  for (const entity of shown) {
    const machine = kitAssetFor(entity);
    if (isMovingMachine(machine)) {
      const count = machineParts(machine);
      if (parts.length + count <= ASSET_PART_LIMIT && clips.length < ASSET_CLIP_LIMIT && nodes.length + 2 + 2 * count <= MESH_ASSET_LIMITS.nodes) {
        const { mechanism } = entity;
        const size = localSize(entity);
        const { asset: made, notes: said } = machineAsset(machine, id, now, { size, color: entity.color, solid: false, ...(mechanism?.type === 'part-source' ? { shape: mechanism.shape } : {}) });
        const name = (entity.label || kitAssets[machine].label).slice(0, 40);
        const [x, y, z] = entity.position;
        const whole: AssetNode = { id: nodeId(), label: name, kind: 'group', position: local([x, y - size[1] / 2, z]), rotation: [0, visualQuarterTurns(entity) * 90, 0], scale: [1, 1, 1] };
        const nodeIds = new Map(made.nodes.map(node => [node.id, nodeId()]));
        nodes.push(whole, ...made.nodes.map(node => ({ ...node, id: nodeIds.get(node.id)!, parent: node.parent ? nodeIds.get(node.parent)! : whole.id })));
        const partIds = new Map<string, string>();
        for (const part of made.config.parts) {
          const own = free(part.id, parts);
          partIds.set(part.id, own);
          parts.push({ ...part, id: own, node: nodeIds.get(part.node)! });
        }
        for (const clip of made.config.clips) clips.push({ ...clip, id: free(slug(name), clips), parts: clip.parts.map(part => partIds.get(part)!) });
        if (said.length) notes.push(`« ${name} » : ${said.join(' ')}`);
        continue;
      }
      notes.push(`« ${entity.label} » reste fixe : au plus ${ASSET_PART_LIMIT} pièces mobiles par asset (l’ouvrir seule la montre en mouvement).`);
    }
    const motion = motionOf(entity);
    const moving = motion && parts.length < ASSET_PART_LIMIT;
    if (motion && !moving) notes.push(`« ${entity.label} » reste fixe : au plus ${ASSET_PART_LIMIT} pièces mobiles par asset.`);
    if (nodes.length + (moving && motion.kind === 'turn' ? 2 : 1) > MESH_ASSET_LIMITS.nodes) {
      notes.push(`Au plus ${MESH_ASSET_LIMITS.nodes} éléments par asset : ${shown.length - nodes.length} pièce(s) laissée(s) de côté.`);
      break;
    }
    const kit = kitAssetFor(entity);
    const size = localSize(entity);
    const built = buildKitAsset(kit, { size: [...size], color: entity.color });
    const lit = built.light.triangles > 0;
    indicator ||= lit;
    const mesh = fromSoups([
      { positions: built.body.positions, colors: built.body.colors, material: 0 },
      { positions: built.light.positions, colors: built.light.colors, material: lit ? 1 : 0 },
    ]);
    const turned = visualQuarterTurns(entity) * 90;
    const name = (entity.label || kitAssets[kit].label).slice(0, 40);
    const piece: AssetNode = { id: nodeId(), label: name, kind: 'mesh', position: local(entity.position), rotation: [0, turned, 0], scale: [1, 1, 1], mesh };
    let moved = piece.id;
    if (moving && motion.kind === 'turn') {
      // The leaf turns about its hinge line: a group at the hinge carries it (its origin = the pivot).
      const hinge: AssetNode = { id: nodeId(), label: `Gonds · ${name}`.slice(0, 40), kind: 'group', position: local(motion.pivot), rotation: [0, 0, 0], scale: [1, 1, 1] };
      nodes.push(hinge);
      piece.parent = hinge.id;
      piece.position = [0, 1, 2].map(k => round(entity.position[k]! - motion.pivot[k]!)) as Vec3;
      moved = hinge.id;
    }
    nodes.push(piece);
    if (moving) {
      parts.push({ id: free(slug(name), parts), node: moved, kind: motion.kind, axis: motion.axis, travel: motion.travel, input: 'in', seconds: Math.min(10, motion.seconds) });
    } else if (entity.mechanism && ['conveyor', 'articulated', 'animation'].includes(entity.mechanism.type)) {
      notes.push(`« ${name} » reste fixe dans le modèle : son mouvement (${entity.mechanism.type === 'conveyor' ? 'tapis' : entity.mechanism.type === 'articulated' ? 'bras articulé' : 'animation'}) se règle dans Animer.`);
    }
  }
  const base = newMeshAsset(id, label.slice(0, 40) || 'Assemblage animé', now);
  const materials = indicator ? [DEFAULT_MATERIAL, { label: 'Voyant', color: 0x5ee07a, roughness: 0.3, metalness: 0, emissive: 0x5ee07a }] : [DEFAULT_MATERIAL];
  const asset = migrateMeshAsset({
    ...base,
    // The family sets the cost target: a door with its frame is not « Petit décor ».
    family: shown.some(entity => entity.mechanism?.type === 'door' || entity.mechanism?.type === 'slider') ? 'door' : parts.length ? 'machine' : 'furniture',
    materials,
    nodes,
    origin: { kind: 'kit', ...(ref ? { ref: ref.slice(0, 80) } : {}) },
    config: { ...base.config, role: parts.length ? 'articulated' : base.config.role, parts, clips },
  });
  checkMeshAsset(asset);
  return { asset, notes };
}
