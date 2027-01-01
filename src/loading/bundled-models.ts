import { bundledModel } from '../content/bundled-models';
import { fetchModelFile } from './model-file';

/**
 * A model shipped with the game (ADR 0065), fetched from the game's own folder when a room names
 * it, in the shape of a model of the browser store. Undefined for any other id.
 */
export async function readBundledModel(id: string) {
  const model = bundledModel(id);
  if (!model) return undefined;
  const response = await fetchModelFile(`${import.meta.env.BASE_URL}${model.file}`);
  if (!response) return undefined;
  return { id: model.id, label: model.label, manifest: model.manifest, bytes: await response.blob() };
}
