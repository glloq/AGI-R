/**
 * Surface materials for walls, floors and ceilings. Procedural ids are generated in the browser
 * (no download); `tex-…` ids refer to imported textures stored locally (see texture packs).
 * `tile` is the physical size of one texture repeat, in metres.
 */
export const surfaceMaterials = {
  concrete: { label: 'Béton', tile: 1.2 },
  'brushed-metal': { label: 'Métal brossé', tile: 0.8 },
  'tread-plate': { label: 'Tôle à pastilles', tile: 0.6 },
  tiles: { label: 'Carrelage', tile: 0.6 },
  wood: { label: 'Bois en lames', tile: 1 },
  painted: { label: 'Peinture écaillée', tile: 1.5 },
  grating: { label: 'Caillebotis', tile: 0.5 },
  panels: { label: 'Panneaux industriels', tile: 1.2 },
  brick: { label: 'Briques', tile: 0.9 },
  hazard: { label: 'Bandes de sécurité', tile: 0.5 },
  carpet: { label: 'Moquette', tile: 0.8 },
  wallpaper: { label: 'Papier peint rayé', tile: 0.6 },
  plaster: { label: 'Plâtre lisse', tile: 2 },
  checker: { label: 'Damier', tile: 0.6 },
  'ceiling-tiles': { label: 'Dalles de faux plafond', tile: 1.2 },
  marble: { label: 'Marbre', tile: 1.2 },
} as const;

export type ProceduralMaterialId = keyof typeof surfaceMaterials;
export const proceduralMaterialIds = Object.keys(surfaceMaterials) as [ProceduralMaterialId, ...ProceduralMaterialId[]];

/** Imported texture ids: `tex-` followed by the first 16 hex digits of the SHA-256 of the file. */
export const TEXTURE_ID = /^tex-[0-9a-f]{16}$/;

/** Images bundled with the game (src/content/images/library.json): `img-` and a readable name. */
export const IMAGE_ID = /^img-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A picture reference: an imported texture (browser store) or a bundled image. */
export function isPictureId(id: string) {
  return TEXTURE_ID.test(id) || (IMAGE_ID.test(id) && id.length <= 48);
}

export function isSurfaceMaterial(id: string) {
  return Object.hasOwn(surfaceMaterials, id) || isPictureId(id);
}

/** Faces of an entity box, named for authoring (north = -Z, as the robot starts facing it). */
export const faces = ['top', 'bottom', 'north', 'south', 'east', 'west'] as const;
export type Face = (typeof faces)[number];

export const markingSymbols = ['arrow', 'circle', 'cross', 'triangle', 'square', 'star', 'eye', 'key', 'bolt', 'wave'] as const;

/** Procedural pictures for posters, paintings, photos and plans (no download). */
export const artworkIds = ['landscape', 'abstract', 'portrait', 'city', 'blueprint', 'chart', 'map', 'safety-poster', 'robot-poster', 'team-photo', 'machine-photo', 'diagram'] as const;
export const artworkNames: Record<(typeof artworkIds)[number], string> = {
  landscape: 'Paysage', abstract: 'Abstrait', portrait: 'Portrait', city: 'Ville la nuit', blueprint: 'Plan technique', chart: 'Graphique',
  map: 'Carte', 'safety-poster': 'Affiche de sécurité', 'robot-poster': 'Affiche R-01', 'team-photo': 'Photo d’équipe', 'machine-photo': 'Photo de machine', diagram: 'Schéma',
};
export const frameStyles = ['none', 'thin', 'wood', 'metal', 'paper'] as const;
