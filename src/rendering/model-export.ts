import { PropertyBinding } from 'three';
import { readGlbJson, rootNodes, writeGlbJson } from '../content/glb-json';
import type { ModelManifest } from '../content/model-manifest';

/**
 * The GLB to open in Blender (docs/36 § 6): the original bytes with the AGI-R settings written
 * into the extras, which Blender keeps as custom properties when « Custom Properties » is checked
 * on export. The first root node carries the whole manifest as a JSON string (`agirModel`); each
 * moving part carries its stable id (`agirPart`), role, axis and travel. Nothing else changes.
 */
export function modelForBlender(bytes: ArrayBuffer | Uint8Array, manifest: ModelManifest) {
  const json = readGlbJson(bytes);
  const nodes = json.nodes ?? [];
  const roots = rootNodes(json);
  const first = roots[0] !== undefined ? nodes[roots[0]] : undefined;
  if (!first) throw new Error('Le GLB n’a pas de nœud racine.');
  first.extras = { ...first.extras, agirModel: JSON.stringify(manifest), agirVersion: 1 };
  for (const part of manifest.parts) {
    // GLTFLoader cleans node names (PropertyBinding): the manifest keeps the cleaned name.
    const node = nodes.find(item => item.extras?.agirPart === part.id) ?? nodes.find(item => PropertyBinding.sanitizeNodeName(item.name ?? '') === part.node);
    if (!node) continue;
    node.extras = { ...node.extras, agirPart: part.id, agirRole: part.kind === 'turn' ? 'pivot' : 'slide', agirAxis: part.axis, agirTravel: part.travel };
  }
  return writeGlbJson(bytes, json);
}
