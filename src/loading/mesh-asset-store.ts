import { runAssets } from './asset-db';
import { MESH_ASSET_ID, MESH_ASSET_LIMITS, meshAssetSchema, migrateMeshAsset, type MeshAsset } from '../content/mesh-asset';

/**
 * Editable assets of the Meshs atelier (store `mesh-assets` of `agi-r-assets`, docs/49 § 15),
 * apart from the compiled models (`models`) the game draws. Each record is validated again when
 * read; a damaged one is skipped, never half-read. `previous` is the revision before the last
 * save: one level of « revenir à la version précédente ».
 */
export interface StoredAsset {
  readonly id: string;
  readonly asset: MeshAsset;
  /** Catalogue picture (PNG data URL). */
  readonly picture?: string;
  readonly previous?: { readonly asset: MeshAsset; readonly picture?: string };
}

const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => runAssets('mesh-assets', mode, action);

function parse(value: unknown): StoredAsset | undefined {
  const record = value as Partial<StoredAsset> | undefined;
  if (typeof record?.id !== 'string' || !MESH_ASSET_ID.test(record.id)) return undefined;
  // Stored by an earlier version of AGI-R: migrated when read (docs/06), never refused for its age.
  const read = (raw: unknown) => {
    try { return migrateMeshAsset(raw); } catch { return undefined; }
  };
  const asset = read(record.asset);
  if (!asset || asset.id !== record.id) return undefined;
  const previous = record.previous ? read(record.previous.asset) : undefined;
  return {
    id: record.id, asset,
    ...(typeof record.picture === 'string' ? { picture: record.picture } : {}),
    ...(previous ? { previous: { asset: previous, ...(typeof record.previous?.picture === 'string' ? { picture: record.previous.picture } : {}) } } : {}),
  };
}

export async function listAssets(): Promise<StoredAsset[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const values: unknown[] = await run('readonly', store => store.getAll());
    return values.map(parse).filter((record): record is StoredAsset => record !== undefined).sort((a, b) => a.asset.label.localeCompare(b.asset.label));
  } catch {
    return [];
  }
}

export async function readAsset(id: string): Promise<StoredAsset | undefined> {
  if (typeof indexedDB === 'undefined' || !MESH_ASSET_ID.test(id)) return undefined;
  try {
    return parse(await run('readonly', store => store.get(id)));
  } catch {
    return undefined;
  }
}

/** Stores a revision; the stored one becomes `previous`. */
export async function storeAsset(asset: MeshAsset, picture?: string): Promise<StoredAsset> {
  const checked = meshAssetSchema.parse(asset);
  const existing = await readAsset(checked.id);
  if (!existing && (await listAssets()).length >= MESH_ASSET_LIMITS.stored) throw new Error(`Au plus ${MESH_ASSET_LIMITS.stored} assets dans ce navigateur.`);
  const record: StoredAsset = {
    id: checked.id, asset: checked, ...(picture ? { picture } : {}),
    ...(existing ? { previous: { asset: existing.asset, ...(existing.picture ? { picture: existing.picture } : {}) } } : {}),
  };
  await run('readwrite', store => store.put(record, checked.id));
  return record;
}

/** Puts the previous revision back (the current one is dropped). */
export async function restorePreviousAsset(id: string) {
  const existing = await readAsset(id);
  if (!existing?.previous) throw new Error('Aucune version précédente pour cet asset.');
  const record: StoredAsset = { id, asset: existing.previous.asset, ...(existing.previous.picture ? { picture: existing.previous.picture } : {}) };
  await run('readwrite', store => store.put(record, id));
  return record;
}

export function deleteAsset(id: string) {
  return run('readwrite', store => store.delete(id));
}
