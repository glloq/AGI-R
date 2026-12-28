import type { Entity, Room } from './room';
import type { VariantId } from './sound-cues';
import type { PhysicsMaterialId } from './physics-materials';
import { kitFinish, type KitAssetId, type KitFinish } from './asset-kit';
import { floorPreset, presetMaterial, ROLL_SOUNDS, type RollSound } from './surface-presets';

/**
 * Sounds of the materials (audio v2, A9, questions 620-624): every surface and every object
 * belongs to one of the seven families of the rolling noise (béton, métal, grille, carrelage,
 * bois, moquette, caoutchouc). The engine gives each family a rolling noise and a knock, so
 * nothing needs a sound of its own; a level may change a family's, and only what it changes is
 * written (`settings.materialSounds`).
 */
export type SoundFamily = RollSound;
export const SOUND_FAMILIES = Object.keys(ROLL_SOUNDS) as SoundFamily[];
export const SOUND_FAMILY_LABELS: Readonly<Record<SoundFamily, string>> = ROLL_SOUNDS;

/** The family of a surface material (floor, wall, object face): its floor preset's, the closest one's, concrete for none. */
export function surfaceFamily(material: string | undefined): SoundFamily {
  if (!material) return 'concrete';
  return floorPreset(material)?.roll ?? floorPreset(presetMaterial('floor', material))?.roll ?? 'concrete';
}

/** The family of a physical material (ADR 0132), what an object knocks with. */
const PHYSICS_FAMILY: Readonly<Record<PhysicsMaterialId, SoundFamily>> = {
  concrete: 'concrete', metal: 'metal', polished: 'tile', oily: 'metal', wood: 'wood', rubber: 'rubber',
  ice: 'tile', plastic: 'rubber', gravel: 'concrete', custom: 'concrete',
};

/** The physical material a kit model's finish stands for (ASSETS-2, docs/116): painted or bare metal, wood-like matte, plastic gloss. */
const FINISH_PHYSICS: Readonly<Record<KitFinish, PhysicsMaterialId>> = { metal: 'metal', paint: 'metal', matte: 'wood', gloss: 'plastic' };

/**
 * The family of an object: the material of its faces (what it looks like it is made of), else
 * its physical material, else the finish of its kit model (a wardrobe knocks like wood, a washing
 * machine like plastic: ASSETS-2), else concrete. A wall, a crate, a ramp, a floor: the same rule.
 */
export function entityFamily(entity: Pick<Entity, 'physics' | 'surface' | 'model'> | undefined): SoundFamily {
  if (entity?.surface?.material) return surfaceFamily(entity.surface.material);
  const physics = entity?.physics?.material ?? (entity?.model ? FINISH_PHYSICS[kitFinish(entity.model as KitAssetId)] : undefined);
  return physics ? PHYSICS_FAMILY[physics] : 'concrete';
}

export interface FamilySounds {
  readonly roll?: VariantId;
  readonly impact?: VariantId;
  /** An object pushed or dragged over it (docs/228); « silent »: none. */
  readonly push?: VariantId | 'silent';
}

/** The sound the level gives a family for this use, undefined for the engine's. */
export function familySound<U extends keyof FamilySounds>(room: Pick<Room, 'settings'>, family: SoundFamily, use: U): FamilySounds[U] {
  return room.settings?.materialSounds?.[family]?.[use];
}

/** Every sound of the bank the families name (export, diagnostic, renaming). */
export function materialSoundRefs(room: Pick<Room, 'settings'>): VariantId[] {
  return Object.values(room.settings?.materialSounds ?? {}).flatMap(sounds => sounds ? [sounds.roll, sounds.impact, sounds.push].filter((id): id is VariantId => !!id && id !== 'silent') : []);
}

/**
 * The knock of one object (lot SONS-2, greg's note 65): its own choc (`soundCues.thud`, a sound of
 * the level's bank or « silent »), else undefined (its family's then plays).
 */
export function objectImpact(entity: Pick<Entity, 'soundCues'> | undefined): VariantId | 'silent' | undefined {
  const own = entity?.soundCues?.thud;
  if (own === 'silent') return 'silent';
  return own && own.startsWith('son-') ? own as VariantId : undefined;
}

/** Objects R-01 can knock into (solid, not a wall, floor or ceiling of the plan): the ones a choc can be set on. */
export const knockable = (entity: Entity) => entity.solid && !entity.structure && !entity.id.startsWith('plan-');
