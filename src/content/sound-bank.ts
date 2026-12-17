import { CUES, type Cue, type VariantId } from './sound-cues';

/**
 * The sound bank of a level (chantier audio v2, A2): its variants (`settings.soundLibrary`, ids
 * `son-…`, stable) are the components of every sound. Each is of one kind:
 *
 * - `synth`: layers of oscillators and filtered noise, played live by Web Audio (SO-V5);
 * - `zzfx`: ZzFX parameters and a seed, made into samples once (A3, `audio/zzfx.ts`);
 * - `sample`: an imported file of the level (A4);
 * - `composite`: other components played together, each with its delay, loudness and pitch.
 *
 * A composite names components by id: references are checked (they exist, no cycle, not too deep)
 * when the level is read, like every other reference of the schema. Its version is the room's: a
 * change of shape goes through `content/migrations` (MIGRATION_ORDER), as any other field.
 */
export type SoundComponentKind = 'synth' | 'zzfx' | 'sample' | 'composite';

/** Parts of a composite at most, and composites inside composites. */
export const MAX_SOUND_PARTS = 8;
/** Plays of a part (its repeats), and plays of a composite's parts in all, at most. */
export const MAX_PART_REPEAT = 16;
export const MAX_SOUND_HITS = 32;
export const MAX_SOUND_DEPTH = 3;

/**
 * One track of a composite: a sound of the bank or of the engine (a cue), at its delay, loudness
 * and pitch; `repeat` times in all (1 by default), `every` seconds apart (the timeline of the
 * atelier's compositor, greg 2026-12-13).
 */
/** Optional non-destructive edit, in fractions: trim > 0 cuts the start, < 0 cuts the end. Fades
 * are fractions of the remaining sound. Only buffered sounds (ZzFX or imports) use these. */
export interface SoundEdges { readonly trim?: number; readonly fadeIn?: number; readonly fadeOut?: number }
export interface SoundPart extends SoundEdges { readonly ref: VariantId | Cue; readonly delay?: number; readonly gain?: number; readonly pitch?: number; readonly repeat?: number; readonly every?: number; /** Authoring row, omitted from player exports. */ readonly lane?: number }

/** Whether a part names a sound of the engine rather than one of the bank. */
export const isEngineCue = (ref: string): ref is Cue => (CUES as readonly string[]).includes(ref);

/** What the bank reads of a variant (the room's schema says the rest). */
export interface BankVariant {
  readonly zzfx?: readonly (number | null)[];
  readonly sample?: string;
  readonly parts?: readonly SoundPart[];
}

export function componentKind(variant: BankVariant): SoundComponentKind {
  return variant.parts ? 'composite' : variant.zzfx ? 'zzfx' : variant.sample ? 'sample' : 'synth';
}

/** Every component `ids` play, theirs included, through the composites (the export keeps these, A6). */
export function soundDependencies(library: Readonly<Partial<Record<VariantId, BankVariant>>> | undefined, ids: Iterable<string>): Set<VariantId> {
  const found = new Set<VariantId>();
  const visit = (id: string) => {
    const variant = library?.[id as VariantId];
    if (!variant || found.has(id as VariantId)) return;
    found.add(id as VariantId);
    for (const part of variant.parts ?? []) visit(part.ref);
  };
  for (const id of ids) visit(id);
  return found;
}

/**
 * Problems of the composites of a library: a part that names nothing, a cycle, too deep. In French,
 * each with the variant it is about.
 */
export function soundBankIssues(library: Readonly<Partial<Record<VariantId, BankVariant>>> | undefined): { id: VariantId; message: string }[] {
  const issues: { id: VariantId; message: string }[] = [];
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const measure = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return Infinity;
    visiting.add(id);
    let deepest = 0;
    for (const part of library?.[id as VariantId]?.parts ?? []) deepest = Math.max(deepest, 1 + measure(part.ref));
    visiting.delete(id);
    depth.set(id, deepest);
    return deepest;
  };
  for (const [id, variant] of Object.entries(library ?? {}) as [VariantId, BankVariant | undefined][]) {
    for (const part of variant?.parts ?? []) {
      if (!isEngineCue(part.ref) && !library?.[part.ref]) issues.push({ id, message: `${id} : composant introuvable ${part.ref}.` });
      if (part.trim || part.fadeIn || part.fadeOut) {
        const source = library?.[part.ref as VariantId];
        if (!source || source.parts || (!source.zzfx && !source.sample)) issues.push({ id, message: `${id} : coupe et fondus nécessitent un son ZzFX ou importé (${part.ref}).` });
      }
    }
    const hits = (variant?.parts ?? []).reduce((sum, part) => sum + (part.repeat ?? 1), 0);
    if (hits > MAX_SOUND_HITS) issues.push({ id, message: `${id} : au plus ${MAX_SOUND_HITS} sons joués en tout (pistes et répétitions).` });
    const levels = measure(id);
    if (levels === Infinity) issues.push({ id, message: `${id} : un son composé ne peut pas se contenir lui-même.` });
    else if (levels > MAX_SOUND_DEPTH) issues.push({ id, message: `${id} : au plus ${MAX_SOUND_DEPTH} niveaux de sons composés.` });
  }
  return issues;
}
