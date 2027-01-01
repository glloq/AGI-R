import type { PhysicsMaterialId } from './physics-materials';
import { isPictureId, surfaceMaterials, type ProceduralMaterialId } from './surface-materials';

/**
 * Surface presets of the rooms (lot MS-1, docs/78): the short list of materials each use offers
 * (floor in MS-1; walls and ceiling in MS-2), in place of the 24 procedural materials offered
 * everywhere. A preset is a procedural material: its look and finish defaults stay in
 * `surface-materials.ts`; here, what the use adds (the noise R-01 makes rolling on a floor, the
 * physical material that fits it) and the closest preset of a material left out, for old levels.
 * Objects (crates, furniture, forms) keep every material.
 */

/** Rolling noise of R-01 on a floor (data now, heard with lot MS-4). */
export const ROLL_SOUNDS = {
  concrete: 'béton', metal: 'métal', grate: 'grille', tile: 'carrelage', wood: 'bois', carpet: 'moquette', rubber: 'caoutchouc',
} as const;
export type RollSound = keyof typeof ROLL_SOUNDS;

export interface FloorPreset {
  readonly material: ProceduralMaterialId;
  readonly roll: RollSound;
  /** The physical material that fits it (offered, never forced: a puzzle may rely on grip). */
  readonly physics: PhysicsMaterialId;
}

/** The floors of greg's list (2026-12-11), in his order, and the carpet tiles he added (2026-12-21). */
export const FLOOR_PRESETS: readonly FloorPreset[] = [
  { material: 'concrete', roll: 'concrete', physics: 'concrete' },
  { material: 'tread-plate', roll: 'metal', physics: 'metal' },
  { material: 'tiles', roll: 'tile', physics: 'plastic' },
  { material: 'wood', roll: 'wood', physics: 'wood' },
  { material: 'grating', roll: 'grate', physics: 'metal' },
  { material: 'panels', roll: 'metal', physics: 'metal' },
  { material: 'carpet', roll: 'carpet', physics: 'rubber' },
  { material: 'carpet-tiles', roll: 'carpet', physics: 'rubber' },
  { material: 'resin', roll: 'rubber', physics: 'plastic' },
  { material: 'checker', roll: 'tile', physics: 'plastic' },
  { material: 'perforated', roll: 'grate', physics: 'metal' },
  { material: 'rubber-floor', roll: 'rubber', physics: 'rubber' },
  { material: 'marble', roll: 'tile', physics: 'polished' },
];

/** The closest floor preset of each material left out of the list (docs/78 § 2). */
const FLOOR_FALLBACK: Partial<Record<ProceduralMaterialId, ProceduralMaterialId>> = {
  'brushed-metal': 'tread-plate', corrugated: 'tread-plate', 'duct-sheet': 'tread-plate', rust: 'tread-plate', hazard: 'tread-plate',
  painted: 'concrete', plaster: 'concrete', brick: 'concrete', stone: 'concrete',
  linoleum: 'resin', terrazzo: 'marble', wallpaper: 'carpet', acoustic: 'carpet', 'ceiling-tiles': 'panels', 'board-concrete': 'concrete',
};

/** The walls of the list (MS-2, docs/78, answer 262: plus board-formed concrete). */
export const WALL_PRESETS: readonly ProceduralMaterialId[] = [
  'plaster', 'painted', 'wallpaper', 'brick', 'panels', 'concrete', 'board-concrete', 'corrugated', 'tiles', 'wood', 'acoustic', 'stone', 'rust',
];
/** The ceilings of the list (MS-2, answer 263). The ducts' black ceilings (GR-11) are not rooms'. */
export const CEILING_PRESETS: readonly ProceduralMaterialId[] = [
  'ceiling-tiles', 'plaster', 'concrete', 'panels', 'grating', 'perforated', 'corrugated', 'wood',
];

const WALL_FALLBACK: Partial<Record<ProceduralMaterialId, ProceduralMaterialId>> = {
  'brushed-metal': 'panels', 'duct-sheet': 'panels', 'tread-plate': 'panels', grating: 'panels', perforated: 'corrugated', hazard: 'painted',
  carpet: 'acoustic', 'carpet-tiles': 'acoustic', 'rubber-floor': 'acoustic', checker: 'tiles', marble: 'stone', terrazzo: 'stone', linoleum: 'painted',
  resin: 'painted', 'ceiling-tiles': 'panels',
};
const CEILING_FALLBACK: Partial<Record<ProceduralMaterialId, ProceduralMaterialId>> = {
  'brushed-metal': 'panels', 'duct-sheet': 'panels', 'tread-plate': 'panels', tiles: 'ceiling-tiles', painted: 'plaster', brick: 'concrete', hazard: 'concrete',
  carpet: 'ceiling-tiles', 'carpet-tiles': 'ceiling-tiles', wallpaper: 'plaster', checker: 'ceiling-tiles', marble: 'plaster', linoleum: 'plaster', terrazzo: 'concrete',
  rust: 'corrugated', 'rubber-floor': 'ceiling-tiles', stone: 'concrete', acoustic: 'ceiling-tiles', resin: 'plaster', 'board-concrete': 'concrete',
};

export type SurfaceUse = 'floor' | 'walls' | 'ceiling';

export function surfacePresets(use: SurfaceUse): readonly ProceduralMaterialId[] {
  return use === 'floor' ? FLOOR_PRESETS.map(preset => preset.material) : use === 'walls' ? WALL_PRESETS : CEILING_PRESETS;
}

export function floorPreset(material: string): FloorPreset | undefined {
  return FLOOR_PRESETS.find(preset => preset.material === material);
}

export function presetLabel(material: string) {
  return Object.hasOwn(surfaceMaterials, material) ? surfaceMaterials[material as ProceduralMaterialId].label : 'Image importée';
}

/**
 * The material a surface of this use shows: itself when it is a preset or a picture (an imported
 * texture or bundled image is never replaced: it may be a clue), else its closest preset.
 */
export function presetMaterial(use: SurfaceUse, material: string): string {
  if (isPictureId(material) || surfacePresets(use).includes(material as ProceduralMaterialId)) return material;
  const fallback = { floor: FLOOR_FALLBACK, walls: WALL_FALLBACK, ceiling: CEILING_FALLBACK }[use];
  return fallback[material as ProceduralMaterialId] ?? surfacePresets(use)[0]!;
}
