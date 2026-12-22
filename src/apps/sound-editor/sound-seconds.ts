import { CUE_ASSETS, type SynthAsset } from '../../audio/cue-assets';
import type { VariantId } from '../../audio/cues';
import { ZZFX_RATE, zzfxLength } from '../../audio/zzfx';
import { isEngineCue, type SoundEdges, type SoundPart } from '../../content/sound-bank';
import type { Room } from '../../content/room';

/** Seconds a layered synth sound lasts. */
const layersSeconds = (layers: SynthAsset, speed = 1) => layers.reduce((most, layer) => Math.max(most, (layer.delay ?? 0) + layer.seconds), 0) / speed;

/** How long a sound of the engine or of the level lasts (for its block on the timeline). */
export function soundSeconds(room: Room | undefined, ref: string, depth = 0, pitch = 1): number {
  if (isEngineCue(ref)) {
    const own = room?.settings?.audio?.[ref];
    return layersSeconds(own?.layers ?? CUE_ASSETS[ref], own?.speed);
  }
  const variant = room?.settings?.soundLibrary?.[ref as VariantId];
  if (!variant || depth > 3) return 0.2;
  const speed = variant.recipe.speed ?? 1;
  const tone = pitch * (variant.recipe.pitch ?? 1);
  if (variant.zzfx) return zzfxLength(variant.zzfx) / (ZZFX_RATE * speed * tone);
  if (variant.sample) return (room?.settings?.soundFiles?.[variant.sample]?.seconds ?? 0.5) / (speed * tone);
  if (variant.parts) return partsSeconds(room, variant.parts, depth + 1, tone) / speed;
  return layersSeconds(variant.recipe.layers ?? CUE_ASSETS[variant.base], speed);
}

/** How long the tracks last together: the end of the last play of the longest. */
export const trimmed = (length: number, part: SoundEdges) => length * (1 - Math.abs(part.trim ?? 0));

export function partsSeconds(room: Room | undefined, parts: readonly SoundPart[], depth = 0, pitch = 1) {
  return parts.reduce((most, part) => Math.max(most, (part.delay ?? 0) + ((part.repeat ?? 1) - 1) * (part.every ?? 0.25) + trimmed(soundSeconds(room, part.ref, depth, pitch * (part.pitch ?? 1)), part)), 0);
}
