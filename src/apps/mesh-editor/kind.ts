import type { MeshAsset } from '../../content/mesh-asset';

/**
 * What an asset is, read from its content (docs/59 § 4): a single piece, an assembly of several
 * pieces (or of other assets), or a mechanism (moving parts, clips). Nothing is stored: adding a
 * second piece makes an assembly, adding a moving part a mechanism.
 */
export type AssetKind = 'empty' | 'piece' | 'assembly' | 'mechanism';

export const assetKinds: Record<AssetKind, { label: string; hint: string }> = {
  empty: { label: 'Vide', hint: 'Asset vide : ajoutez une pièce depuis la bibliothèque' },
  piece: { label: 'Pièce', hint: 'Pièce simple : un seul mesh' },
  assembly: { label: 'Assemblage', hint: 'Assemblage : plusieurs pièces ou d’autres assets' },
  mechanism: { label: 'Mécanisme', hint: 'Mécanisme : pièces mobiles ou animations' },
};

export function assetKind(asset: MeshAsset): AssetKind {
  if (asset.config.parts.length || asset.config.clips.length) return 'mechanism';
  const shown = asset.nodes.filter(node => node.kind === 'mesh' && !node.collider);
  if (!shown.length) return 'empty';
  if (shown.length > 1 || shown.some(node => node.asset)) return 'assembly';
  return 'piece';
}

const paths: Record<AssetKind, string> = {
  empty: '<rect x="3.5" y="3.5" width="9" height="9" rx="1" stroke-dasharray="2 1.5"/>',
  piece: '<path d="M8 2.5 13 5v6l-5 2.5L3 11V5z"/><path d="M3 5l5 2.5L13 5M8 7.5v6"/>',
  assembly: '<path d="M5 2.5 8 4v3.2L5 8.7 2 7.2V4z"/><path d="M11 2.5 14 4v3.2l-3 1.5-3-1.5"/><path d="M8 8.2l3 1.5v3.3l-3 1.5-3-1.5V9.7z"/>',
  mechanism: '<circle cx="8" cy="8" r="2.2"/><path d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6 5 5M11 11l1.4 1.4M3.6 12.4 5 11M11 5l1.4-1.4"/>',
};

/** A 16 px icon of the kind (Studio only: kept out of the game's `icons.ts`). */
export function kindIcon(kind: AssetKind) {
  const span = document.createElement('span');
  span.className = 'mesh-kind';
  span.dataset.meshKind = kind;
  span.title = assetKinds[kind].hint;
  span.setAttribute('role', 'img');
  span.setAttribute('aria-label', assetKinds[kind].label);
  span.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" aria-hidden="true">${paths[kind]}</svg>`;
  return span;
}
