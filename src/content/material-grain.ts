import * as z from 'zod/mini';

/** Game data only: a shared 64² recipe, not an image or executable shader. */
export const grainPatterns = ['concrete', 'board-concrete', 'resin', 'painted'] as const;
export type GrainPattern = (typeof grainPatterns)[number];
export const grainLabels: Record<GrainPattern, string> = {
  concrete: 'Béton brut', 'board-concrete': 'Béton banché', resin: 'Résine mate', painted: 'Métal peint',
};
export const grainLevels = ['off', 'fine', 'medium', 'strong'] as const;
export const grainLevelLabels = { off: 'Aucun', fine: 'Fin', medium: 'Moyen', strong: 'Marqué' } as const;
export const grainLevelSchema = z.enum(grainLevels);
export type GrainLevel = z.infer<typeof grainLevelSchema>;
export const grainStrength = { off: 0, fine: 0.35, medium: 0.65, strong: 1 } as const;

export const grainSchema = z.strictObject({
  pattern: z.enum(grainPatterns),
  level: grainLevelSchema,
  tile: z.number().check(z.minimum(0.1), z.maximum(4)),
  relief: z.number().check(z.minimum(0), z.maximum(1)),
});
export type MaterialGrain = z.infer<typeof grainSchema>;
export const defaultGrain = (pattern: GrainPattern): MaterialGrain => ({ pattern, level: 'medium', tile: 0.65, relief: 0.6 });

export function grainForSurface(material: string): GrainPattern | undefined {
  switch (material) {
    case 'concrete': case 'board-concrete': case 'resin': return material;
    case 'painted': return 'painted';
  }
}

/** Stable within one published GLB; the next publication gets a new model id. */
export const GRAIN_ZONE = /^(?:[0-9]|1[0-9]|2[0-3])$/;
export const grainZoneSchema = z.string().check(z.regex(GRAIN_ZONE));
