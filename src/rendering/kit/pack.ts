import { Box3, Group, Mesh, Texture, Vector3, type Object3D } from 'three';
import { kitAssetFor, retiredKitAssets, type KitAssetId } from '../../content/asset-kit';
import { kitAssets } from '../../content/kit-catalog';
import { localSize, visualQuarterTurns } from '../../content/room-edit';
import type { Entity, Mechanism } from '../../content/room';
import { disposeModel, validateGlb } from '../glb-core';
import { KitLibrary } from './scene';

export const KIT_PACK_VERSION = 1;
/** Budgets for artist-made replacements: generous next to the procedural kit, still bounded. */
export const PACK_TRIANGLES = 4000;
export const PACK_TEXTURE = 2048;
const PACK_SPACING = 1.6;
const TOLERANCE = 1.05;
/** Drawn outside the box they stand in, the only part of them that stops anyone: the arms reach out of their foot, the posts of the stack stand around its pallets. */
const REACH: Partial<Record<KitAssetId, readonly [number, number, number]>> = {
  'stacker-arm': [1.7, 2.1, 1.7], 'fork-arm': [3.3, 2.7, 3.3], 'pallet-stand': [0.95, 0.8, 0.95],
};

type Axis = 'x' | 'y' | 'z';
const rotatingAssets = new Set<KitAssetId>(['crank', 'lever', 'gear', 'wall-crank', 'wall-lever', 'selector-knob']);
/** Axis used in the pack for assets that rotate around a mechanism axis. */
export const PACK_AXIS: Axis = 'z';

function sampleMechanism(asset: KitAssetId): Mechanism | undefined {
  if (asset === 'crank') return { type: 'crank', axis: PACK_AXIS, stops: 4 };
  if (asset === 'lever') return { type: 'lever', axis: PACK_AXIS, detents: [0, 1] };
  if (asset === 'gear') return { type: 'gear', axis: PACK_AXIS, ratio: 1, offset: 0 };
  if (asset === 'wall-crank') return { type: 'crank', axis: PACK_AXIS, stops: 8 };
  if (asset === 'wall-lever') return { type: 'lever', axis: PACK_AXIS, detents: [0, 1] };
  if (asset === 'selector-knob') return { type: 'selector', axis: PACK_AXIS, labels: ['1', '2', '3'] };
  const type = kitAssets[asset].mechanisms[0];
  if (!type) return undefined;
  // Only the type matters for the procedural visual; configuration is not exported.
  return { type } as Mechanism;
}

/**
 * Builds the editable pack: one root per asset at its reference size, laid out on a grid so it
 * reads well in Blender. Root custom properties (glTF extras) carry the stable asset id.
 */
export function buildKitPackScene(color = '#8fa3ad') {
  const kit = new KitLibrary();
  const scene = new Group();
  const ids = Object.keys(kitAssets) as KitAssetId[];
  const columns = Math.ceil(Math.sqrt(ids.length));
  ids.forEach((asset, index) => {
    const info = kitAssets[asset];
    const mechanism = sampleMechanism(asset);
    const entity = {
      id: `kit-${asset}`, label: info.label, position: [0, 0, 0], size: [...info.size], color, solid: false,
      model: asset, mechanism,
    } as unknown as Entity;
    const { object } = kit.instantiate(entity);
    object.rotation.set(0, 0, 0);
    object.name = `kit-${asset}`;
    object.position.set((index % columns) * PACK_SPACING, info.size[1] / 2, Math.floor(index / columns) * PACK_SPACING);
    object.userData = {
      agirAsset: asset, agirKitVersion: KIT_PACK_VERSION, agirSize: [...info.size],
      ...(rotatingAssets.has(asset) ? { agirAxis: PACK_AXIS } : {}),
    };
    scene.add(object);
  });
  return { scene, dispose: () => kit.dispose() };
}

interface Template {
  readonly node: Object3D;
  readonly size: readonly [number, number, number];
  readonly axis?: Axis;
}

export class KitPack {
  constructor(readonly scene: Object3D, private readonly templates: ReadonlyMap<KitAssetId, Template>) {}

  get assets() {
    return [...this.templates.keys()];
  }

  /** A fitted copy of the artist's visual for this entity, or undefined to keep the procedural kit. */
  instantiate(entity: Entity): Object3D | undefined {
    const asset = kitAssetFor(entity);
    const template = this.templates.get(asset);
    if (!template) return undefined;
    const mechanism = entity.mechanism;
    const axis = mechanism && 'axis' in mechanism ? mechanism.axis : undefined;
    if (template.axis && axis !== template.axis) return undefined;
    const wrapper = new Group();
    wrapper.name = entity.id;
    const copy = template.node.clone(true);
    copy.position.set(0, 0, 0);
    wrapper.add(copy);
    // Shared geometry and materials stay owned by the pack; only the fit differs per entity.
    const quarters = visualQuarterTurns(entity);
    const size = quarters || entity.tilt ? localSize(entity) : entity.size;
    copy.scale.multiply(new Vector3(...size.map((value, k) => value / template.size[k]!) as [number, number, number]));
    wrapper.rotation.y = quarters * Math.PI / 2;
    if (entity.tilt) wrapper.rotation.set(entity.tilt[0] * Math.PI / 2, (entity.yaw ?? 0) * Math.PI / 2, entity.tilt[1] * Math.PI / 2, 'ZXY');
    if (mechanism?.type === 'projector' || mechanism?.type === 'photo-projector') wrapper.rotation.set(mechanism.elevation ?? 0, -mechanism.radians, 0, 'YXZ');
    return wrapper;
  }

  dispose() {
    disposeModel(this.scene);
  }
}

function triangles(object: Object3D) {
  let count = 0;
  object.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const geometry = node.geometry;
    count += (geometry.index?.count ?? geometry.getAttribute('position').count) / 3;
  });
  return count;
}

/** Validates and loads a kit pack exported by Studio and edited in Blender (or any glTF tool). */
export async function parseKitPack(bytes: ArrayBuffer) {
  validateGlb(bytes);
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { scene } = await new GLTFLoader().parseAsync(bytes, '');
  try {
    const templates = new Map<KitAssetId, Template>();
    const bounds = new Box3();
    scene.traverse(node => {
      const id: unknown = node.userData.agirAsset;
      if (id === undefined || (typeof id === 'string' && Object.hasOwn(retiredKitAssets, id))) return;
      if (typeof id !== 'string' || !Object.hasOwn(kitAssets, id)) throw new Error(`Asset de kit inconnu : ${String(id)}`);
      const asset = id as KitAssetId;
      if (templates.has(asset)) throw new Error(`Asset de kit dupliqué : ${asset}`);
      const reference = kitAssets[asset].size;
      const count = triangles(node);
      if (count === 0) throw new Error(`Asset ${asset} sans géométrie.`);
      if (count > PACK_TRIANGLES) throw new Error(`Asset ${asset} : ${count} triangles (maximum ${PACK_TRIANGLES}).`);
      node.traverse(child => {
        if (!(child instanceof Mesh)) return;
        for (const material of Array.isArray(child.material) ? child.material : [child.material]) {
          for (const value of Object.values(material)) {
            if (value instanceof Texture && Math.max(value.image?.width ?? 0, value.image?.height ?? 0) > PACK_TEXTURE) {
              throw new Error(`Asset ${asset} : texture supérieure à ${PACK_TEXTURE} pixels.`);
            }
          }
        }
      });
      const saved = node.position.clone();
      node.position.set(0, 0, 0);
      node.updateMatrixWorld(true);
      bounds.setFromObject(node);
      node.position.copy(saved);
      const low = bounds.min.toArray();
      const high = bounds.max.toArray();
      const envelope = REACH[asset] ?? reference;
      const fits = envelope.every((value, k) => low[k]! >= -value / 2 * TOLERANCE - 1e-6 && high[k]! <= value / 2 * TOLERANCE + 1e-6);
      if (!fits) {
        throw new Error(`Asset ${asset} hors de sa boîte de référence ${envelope.join(' × ')} m (centrée sur l’origine).`);
      }
      const axis = node.userData.agirAxis;
      if (rotatingAssets.has(asset) && axis !== PACK_AXIS) throw new Error(`Asset ${asset} : axe ${PACK_AXIS} attendu.`);
      templates.set(asset, { node, size: [...reference], axis: rotatingAssets.has(asset) ? PACK_AXIS : undefined });
    });
    if (!templates.size) throw new Error('Aucune racine agirAsset dans ce pack.');
    return new KitPack(scene, templates);
  } catch (error) {
    disposeModel(scene);
    throw error;
  }
}
