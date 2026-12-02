import { runAssets } from './asset-db';
import { MODEL_ID, MODEL_LIMITS, modelManifestSchema, type ModelManifest } from '../content/model-manifest';

/**
 * Imported models kept in the browser (store `models` of `agi-r-assets`), shared by Studio,
 * Sandbox and Player like imported textures. The original GLB bytes are kept and validated
 * again whenever they are drawn. `previous` is the version before the last replacement: one
 * level of undo for a reimport (P3d).
 */
export interface StoredModel {
  readonly id: string;
  readonly label: string;
  readonly bytes: Blob;
  readonly manifest: ModelManifest;
  /** Catalogue picture (PNG data URL) rendered by the importer. */
  readonly picture?: string;
  readonly importedAt: string;
  readonly previous?: { readonly bytes: Blob; readonly manifest: ModelManifest; readonly picture?: string; readonly replacedAt: string };
}

const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => runAssets('models', mode, action);

function valid(value: unknown): value is StoredModel {
  const record = value as Partial<StoredModel> | undefined;
  return typeof record?.id === 'string' && MODEL_ID.test(record.id) && record.bytes instanceof Blob &&
    typeof record.label === 'string' && modelManifestSchema.safeParse(record.manifest).success;
}

/** Stored models, each with its manifest validated again (a damaged record is skipped). */
export async function listModels(): Promise<StoredModel[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const values: unknown[] = await run('readonly', store => store.getAll());
    return values.filter(valid).map(record => ({ ...record, manifest: modelManifestSchema.parse(record.manifest) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  } catch {
    return [];
  }
}

export async function readModel(id: string): Promise<StoredModel | undefined> {
  if (typeof indexedDB === 'undefined' || !MODEL_ID.test(id)) return undefined;
  try {
    const value: unknown = await run('readonly', store => store.get(id));
    return valid(value) ? { ...value, manifest: modelManifestSchema.parse(value.manifest) } : undefined;
  } catch {
    return undefined;
  }
}

/** Stores a model checked by the importer. An existing id keeps its previous version (undo). */
export async function storeModel(record: Omit<StoredModel, 'importedAt' | 'previous'>, keepPrevious = true): Promise<StoredModel> {
  if (!MODEL_ID.test(record.id)) throw new Error('Identifiant de modèle invalide.');
  if (record.bytes.size > MODEL_LIMITS.bytes) throw new Error('Le modèle dépasse 25 Mio.');
  const manifest = modelManifestSchema.parse(record.manifest);
  const existing = await readModel(record.id);
  if (!existing && (await listModels()).length >= MODEL_LIMITS.stored) throw new Error(`Au plus ${MODEL_LIMITS.stored} modèles importés.`);
  const stored: StoredModel = {
    ...record, manifest, label: manifest.label, importedAt: new Date().toISOString(),
    ...(existing && keepPrevious ? { previous: { bytes: existing.bytes, manifest: existing.manifest, picture: existing.picture, replacedAt: new Date().toISOString() } } : {}),
  };
  await run('readwrite', store => store.put(stored, record.id));
  return stored;
}

/** Puts the version before the last replacement back (the replaced one is dropped). */
export async function restorePreviousModel(id: string) {
  const existing = await readModel(id);
  if (!existing?.previous) throw new Error('Aucune version précédente pour ce modèle.');
  const { previous } = existing;
  const restored: StoredModel = {
    id, label: previous.manifest.label, bytes: previous.bytes, manifest: previous.manifest,
    ...(previous.picture ? { picture: previous.picture } : {}), importedAt: new Date().toISOString(),
  };
  await run('readwrite', store => store.put(restored, id));
  return restored;
}

export function deleteModel(id: string) {
  return run('readwrite', store => store.delete(id));
}
