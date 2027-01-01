/**
 * Surface materials for walls, floors and ceilings. Procedural ids are generated in the browser
 * (no download); `tex-…` ids refer to imported textures stored locally (see texture packs).
 * `tile` is the physical size of one texture repeat, in metres.
 */
export const surfaceMaterials = {
  concrete: { label: 'Dalle béton', tile: 1.2 },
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
  /** Office carpet tiles of 50 cm, the pile turned a quarter from one to the next. */
  'carpet-tiles': { label: 'Moquette en dalles', tile: 1 },
  wallpaper: { label: 'Papier peint rayé', tile: 0.6 },
  plaster: { label: 'Plâtre lisse', tile: 2 },
  checker: { label: 'Damier', tile: 0.6 },
  'ceiling-tiles': { label: 'Dalles de faux plafond', tile: 1.2 },
  marble: { label: 'Marbre', tile: 1.2 },
  linoleum: { label: 'Linoléum', tile: 1.5 },
  terrazzo: { label: 'Terrazzo', tile: 0.8 },
  corrugated: { label: 'Tôle ondulée', tile: 0.6 },
  /** Smooth sheet of a ventilation duct, a flange every 1.2 m (CONDUITS-29). */
  'duct-sheet': { label: 'Tôle de gaine', tile: 1.2 },
  rust: { label: 'Métal rouillé', tile: 1 },
  'rubber-floor': { label: 'Sol caoutchouc à pastilles', tile: 0.5 },
  stone: { label: 'Pierre de taille', tile: 1.2 },
  acoustic: { label: 'Tissu acoustique', tile: 0.4 },
  perforated: { label: 'Tôle perforée', tile: 0.4 },
  /** Jointed plastic mats of a factory floor (MS-1, docs/78, greg's question 260): large rectangles, fine diamonds. */
  resin: { label: 'Sol siliconé', tile: 2.4 },
  /** Board-formed concrete (MS-2, docs/78, answer 262): the boards' imprint in the picture, no mesh. */
  'board-concrete': { label: 'Béton banché', tile: 1.2 },
} as const;

export type ProceduralMaterialId = keyof typeof surfaceMaterials;

/** Finish of each procedural material when the author sets none (rendering and inspector). */
const defaultRoughness: Partial<Record<ProceduralMaterialId, number>> = {
  'brushed-metal': 0.45, 'tread-plate': 0.5, tiles: 0.55, marble: 0.3, checker: 0.5, carpet: 1, 'carpet-tiles': 1,
  linoleum: 0.6, terrazzo: 0.45, corrugated: 0.5, 'duct-sheet': 0.6, rust: 0.95, 'rubber-floor': 0.9, stone: 0.95, acoustic: 1, perforated: 0.45, resin: 0.6,
};
const defaultMetalness: Partial<Record<ProceduralMaterialId, number>> = { 'brushed-metal': 0.6, 'tread-plate': 0.5, grating: 0.4, corrugated: 0.5, rust: 0.25, perforated: 0.55 };

/** Roughness and metalness a surface gets by default (imported textures: 0.8 and 0.05). */
export function finishDefaults(material: string) {
  const procedural = Object.hasOwn(surfaceMaterials, material) ? material as ProceduralMaterialId : undefined;
  return {
    roughness: procedural ? defaultRoughness[procedural] ?? 0.85 : 0.8,
    metalness: procedural ? defaultMetalness[procedural] ?? 0.05 : 0.05,
  };
}
export const proceduralMaterialIds = Object.keys(surfaceMaterials) as [ProceduralMaterialId, ...ProceduralMaterialId[]];

/** Imported texture ids: `tex-` followed by the first 16 hex digits of the SHA-256 of the file. */
export const TEXTURE_ID = /^tex-[0-9a-f]{16}$/;

/** Images bundled with the game (src/content/images/library.json): `img-` and a readable name. */
export const IMAGE_ID = /^img-[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Affiches du jeu (src/content/images/posters.json): bundled images loaded on demand, so their
 * list is not in the game's first load; a room naming one that does not exist shows the visible
 * fallback, and the Lab only offers those that exist.
 */
export const POSTER_ID = /^img-poster-[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

export const markingSymbols = ['arrow', 'circle', 'cross', 'triangle', 'square', 'star', 'eye', 'key', 'bolt', 'wave',
  // Lot AF-7 (docs/77): a library of signs, vector, painted in the posters' atlas.
  'exit', 'wc', 'info', 'warning', 'no-entry', 'forbidden', 'first-aid', 'fire', 'arrow-up', 'stairs', 'elevator', 'bell'] as const;

/** Procedural pictures for posters, paintings, photos and plans (no download). */
export const artworkIds = ['landscape', 'abstract', 'portrait', 'city', 'blueprint', 'chart', 'map', 'safety-poster', 'robot-poster', 'team-photo', 'machine-photo', 'diagram', 'floppy', 'plant-portrait', 'robot-force'] as const;
export const artworkNames: Record<(typeof artworkIds)[number], string> = {
  landscape: 'Paysage', abstract: 'Abstrait', portrait: 'Portrait', city: 'Ville la nuit', blueprint: 'Plan technique', chart: 'Graphique',
  map: 'Carte', 'safety-poster': 'Affiche de sécurité', 'robot-poster': 'Affiche R-01', 'team-photo': 'Photo d’équipe', 'machine-photo': 'Photo de machine', diagram: 'Schéma',
  floppy: 'Disquette soldée', 'plant-portrait': 'Portrait de la plante verte', 'robot-force': 'Publicité « force robotique »',
};
export const frameStyles = ['none', 'thin', 'wood', 'metal', 'paper', 'gold'] as const;
