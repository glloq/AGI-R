import { MESH_ASSET_LIMITS, dependencyCycle, dependents, type MeshAsset } from '../../content/mesh-asset';
import { copyAsset } from '../../content/mesh-asset-edit';
import { MODEL_LIMITS, modelIdOf, type ModelManifest } from '../../content/model-manifest';
import type { StoredAsset } from '../../loading/mesh-asset-store';
import { preparePictures } from './pictures';

/**
 * Saving, publishing and file exchanges of the Meshs atelier (docs/53 § 12, § 15–17). The editable
 * asset goes to the store `mesh-assets`; « Publier » compiles it into a GLB checked by the same
 * importer as Blender files, stored as a catalogue model (`models`): rooms, room bundles and the
 * Player use it like any imported model and never load the editor.
 */
const store = () => import('../../loading/mesh-asset-store');

/** A fresh asset id (random, like the Studio's other ids). */
export function newAssetId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `ast-${[...bytes].map(value => value.toString(16).padStart(2, '0')).join('')}`;
}

export const nowIso = () => new Date().toISOString();

/** The library of « Mes créations », kept in memory for references and cycle checks. */
export class AssetLibrary {
  private records = new Map<string, StoredAsset>();

  get list() { return [...this.records.values()].sort((a, b) => a.asset.label.localeCompare(b.asset.label)); }

  resolve = (id: string, revision?: number) => {
    const record = this.records.get(id);
    if (!record) return undefined;
    if (revision === undefined || record.asset.revision === revision) return record.asset;
    // A reference locked on a revision reads the kept previous one when it matches; otherwise the
    // current one (the lock is a wish, not a copy: docs/53 § 8).
    return record.previous?.asset.revision === revision ? record.previous.asset : record.asset;
  };

  async reload() {
    const records = await (await store()).listAssets();
    this.records = new Map(records.map(record => [record.id, record]));
    return this.list;
  }

  get(id: string) { return this.records.get(id); }

  /** The revision a save of `asset` writes: +1 over the stored one, 1 for a new asset. */
  nextRevision(asset: MeshAsset) {
    const existing = this.records.get(asset.id);
    return existing ? Math.max(existing.asset.revision, asset.revision) + 1 : asset.revision;
  }

  /**
   * Saves a revision (+1 when it replaces a stored one). Refuses a reference cycle (an asset that
   * would contain itself through its references).
   */
  async save(asset: MeshAsset, picture?: string) {
    const cycle = dependencyCycle(asset, id => (id === asset.id ? asset : this.records.get(id)?.asset));
    if (cycle) throw new Error(`Référence circulaire : ${cycle.join(' → ')}.`);
    const existing = this.records.get(asset.id);
    const saved: MeshAsset = { ...asset, revision: this.nextRevision(asset), updatedAt: nowIso() };
    const record = await (await store()).storeAsset(saved, picture ?? existing?.picture);
    this.records.set(record.id, record);
    return record;
  }

  /** Removes an asset nobody references; its published models stay in the catalogue. */
  async remove(id: string) {
    const users = dependents(id, this.list.map(record => record.asset));
    if (users.length) throw new Error(`Utilisé par ${users.map(user => `« ${this.records.get(user)?.asset.label ?? user} »`).join(', ')} : retirez d’abord ces références.`);
    await (await store()).deleteAsset(id);
    this.records.delete(id);
  }

  async restorePrevious(id: string) {
    const record = await (await store()).restorePreviousAsset(id);
    this.records.set(id, record);
    return record;
  }

  /** An independent copy (new id, revision 1, « copie »), saved at once. */
  async duplicate(id: string, kind: 'copy' | 'variant' = 'copy') {
    const record = this.records.get(id);
    if (!record) throw new Error('Asset introuvable.');
    if (this.records.size >= MESH_ASSET_LIMITS.stored) throw new Error(`Au plus ${MESH_ASSET_LIMITS.stored} assets dans ce navigateur.`);
    return this.save(copyAsset(record.asset, newAssetId(), nowIso(), kind), record.picture);
  }
}

const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

/**
 * Compiles the asset and stores it as a catalogue model. The GLB goes through `analyseModel`, the
 * check of every imported model: an asset the importer would refuse is never published.
 */
export async function publishAsset(asset: MeshAsset, resolve: (id: string, revision?: number) => MeshAsset | undefined, picture?: string) {
  const [{ compileAssetGlb }, { analyseModel }, { storeModel }] = await Promise.all([
    import('../../rendering/mesh-asset/glb'), import('../../rendering/imported-model'), import('../../loading/model-store'),
  ]);
  // Panels (lot MR-6): pictures drawn at the size the game shows them, written into the GLB.
  const pictures = await preparePictures(asset, resolve);
  const compiled = await compileAssetGlb(asset, resolve, pictures.maps).finally(pictures.dispose);
  if (compiled.triangles > MODEL_LIMITS.triangles) throw new Error(`${compiled.triangles} triangles : un modèle en accepte ${MODEL_LIMITS.triangles} au plus.`);
  const analysed = await analyseModel(buffer(compiled.bytes), `${asset.label}.glb`, compiled.manifest);
  try {
    if (analysed.report.errors.length) throw new Error(`Publication refusée par l’importeur : ${analysed.report.errors.join(' ; ')}`);
  } finally {
    analysed.dispose();
  }
  const id = await modelIdOf(compiled.bytes);
  const stored = await storeModel({
    id, label: compiled.manifest.label, bytes: new Blob([buffer(compiled.bytes)], { type: 'model/gltf-binary' }), manifest: compiled.manifest,
    ...(picture ? { picture } : {}),
  });
  return { model: stored.id, pictures: pictures.sizes, missingPictures: pictures.missing, triangles: compiled.triangles, drawCalls: compiled.drawCalls, bytes: compiled.bytes.byteLength, manifest: compiled.manifest };
}

/** The asset's tree as a GLB for Blender (one node per element, source in the extras). */
export async function exportForBlender(asset: MeshAsset) {
  const { blenderAssetGlb } = await import('../../rendering/mesh-asset/glb');
  const pictures = await preparePictures(asset, undefined, true);
  return blenderAssetGlb(asset, undefined, pictures.maps).finally(pictures.dispose);
}

/** A GLB (Blender, another tool, a published model) as an editable asset with a new id. */
/** `known`: the manifest of the model it comes from, whose settings of the animations are kept. */
export async function importGlb(bytes: ArrayBuffer, name: string, known?: ModelManifest) {
  const [{ editableFromGlb }, { pictureKeeper }] = await Promise.all([import('../../rendering/mesh-asset/glb'), import('./imported-pictures')]);
  const label = name.replace(/\.glb$/i, '').slice(0, 40) || 'Modèle';
  const result = await editableFromGlb(bytes, label, newAssetId(), nowIso(), pictureKeeper);
  // A file carrying a Meshs source keeps its content but becomes a new asset (never overwrites
  // the original by surprise): an explicit copy.
  if (result.exact) return { ...result, asset: copyAsset(result.asset, newAssetId(), nowIso(), 'copy') };
  const { skin } = result.asset;
  if (!skin || !known) return result;
  const clips = skin.clips.map(clip => {
    const set = known.clips.find(item => item.name === clip.name);
    return set ? { ...clip, input: set.input, ...(set.positions ? { positions: set.positions } : {}) } : clip;
  });
  return { ...result, asset: { ...result.asset, skin: { ...skin, clips } } };
}

export function download(name: string, bytes: Uint8Array, type: string) {
  const url = URL.createObjectURL(new Blob([buffer(bytes)], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
