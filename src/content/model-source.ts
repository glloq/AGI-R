import { readGlbJson, writeGlbJson } from './glb-json';

/**
 * A model as a game carries it: the same file without the editable source Meshs embeds in it
 * (`agirMeshAsset`), which only the Lab reads. The working level keeps it, so a model can still be
 * edited from another computer.
 */
export function withoutAuthorSource(bytes: Uint8Array): Uint8Array {
  const json = readGlbJson(bytes);
  let found = false;
  const nodes = json.nodes?.map(node => {
    if (node.extras?.agirMeshAsset === undefined) return node;
    found = true;
    const { agirMeshAsset: _source, ...extras } = node.extras;
    void _source;
    return { ...node, extras };
  });
  return found && nodes ? writeGlbJson(bytes, { ...json, nodes }) : bytes;
}
