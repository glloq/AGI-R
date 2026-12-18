import { kitAssetFor, type KitAssetId } from '../../content/asset-kit';
import { drawsPiece, motionOf } from '../../content/assembly-motion';
import { kitAssets } from '../../content/kit-catalog';
import { ASSET_PART_LIMIT, DEFAULT_MATERIAL, MESH_ASSET_LIMITS, checkMeshAsset, migrateMeshAsset, newMeshAsset, type AssetNode, type AssetPart, type MeshAsset } from '../../content/mesh-asset';
import type { Entity } from '../../content/room';
import { localSize, visualQuarterTurns } from '../../content/room-edit';
import { fromSoups } from '../../geometry/soup';
import { buildKitAsset } from '../kit/build';

/*
 * Assemblages animés dans Meshs (lot MA-1, greg 2026-12-18): an assembly of the catalogue (a ready
 * door, a hatch, a lift…), or one placed in the level, becomes one editable mechanism asset. Each
 * visible piece is an editable copy of its kit model, at its size and place; what moves becomes a
 * moving part of the asset: a hinged leaf turns about its hinge line, a sliding leaf, a slide or a
 * lift slides along its travel. Logic blocks (gates, timers…) draw nothing and stay out; buttons
 * and lamps stay as pieces, their logic is the level's (Automatiser), never hidden in the model.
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
  if (skipped) notes.push(`${skipped} bloc(s) de logique ou image(s) laissé(s) au niveau (Automatiser).`);
  if (!shown.length) throw new Error(`« ${label} » n’a aucune pièce visible à modeler.`);
  // Centre on the ground: the asset's origin is where the assembly stands.
  const min = [0, 1, 2].map(k => Math.min(...shown.map(entity => entity.position[k]! - entity.size[k]! / 2)));
  const max = [0, 1, 2].map(k => Math.max(...shown.map(entity => entity.position[k]! + entity.size[k]! / 2)));
  const origin: Vec3 = [(min[0]! + max[0]!) / 2, min[1]!, (min[2]! + max[2]!) / 2];
  const local = (point: readonly number[]): Vec3 => [round(point[0]! - origin[0]), round(point[1]! - origin[1]), round(point[2]! - origin[2])];

  const nodes: AssetNode[] = [];
  const parts: AssetPart[] = [];
  let serial = 0;
  const nodeId = () => `n${(++serial).toString(36)}`;
  let indicator = false;
  for (const entity of shown) {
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
      let partId = slug(name);
      for (let n = 2; parts.some(part => part.id === partId); n++) partId = `${slug(name).slice(0, 28)}-${n}`;
      parts.push({ id: partId, node: moved, kind: motion.kind, axis: motion.axis, travel: motion.travel, input: 'in', seconds: Math.min(10, motion.seconds) });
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
    config: { ...base.config, role: parts.length ? 'articulated' : base.config.role, parts },
  });
  checkMeshAsset(asset);
  return { asset, notes };
}
