import * as z from 'zod/mini';

/**
 * Neural Boot of the game (lot NB, docs/neural-boot-v77-integration.md): what an author sets for
 * the mini-world shown while the game loads, in the « Chargement » tab of the level settings (greg,
 * 2026-12-12). Read from the campaign's first level and copied into the game package's manifest,
 * which the boot reads before anything else. Presentation only: no wait, no puzzle depends on it.
 */

/** Themes of the V77 engine (light and ball), by their names in the engine. */
export const NEURAL_BOOT_THEMES = ['Vert', 'Bleu', 'Rouge', 'Violet', 'Jaune', 'Cyan'] as const;

/** Effects around the ball, as named by the engine, with their label in the Lab. */
export const NEURAL_BOOT_EFFECTS = {
  sparks: 'Étincelles', none: 'Aucun', bubbles: 'Bulles', rays: 'Rayons', orbit: 'Orbite', pulse: 'Pulsation',
  pixels: 'Pixels', rings: 'Anneaux', arcs: 'Arcs', electric: 'Électrique', streaks: 'Traînées', fireflies: 'Lucioles',
} as const;
export type NeuralBootEffect = keyof typeof NEURAL_BOOT_EFFECTS;

const bootColor = z.union([z.enum(NEURAL_BOOT_THEMES), z.string().check(z.regex(/^#[0-9a-f]{6}$/i))]);

export const neuralBootSettingsSchema = z.strictObject({
  /** The light of the cube: a theme or `#rrggbb`. Absent: Vert. */
  light: z.optional(bootColor),
  /** The ball: a theme or `#rrggbb`. Absent: Vert. */
  orb: z.optional(bootColor),
  /** Animation around the ball. Absent: sparks. */
  effect: z.optional(z.enum(Object.keys(NEURAL_BOOT_EFFECTS) as [NeuralBootEffect, ...NeuralBootEffect[]])),
  /** Rays from the open cube. Absent: none. */
  rays: z.optional(z.boolean()),
  /** The level's title in the mini-world (greg, q. 394: a field of its own). Absent: the room's title. */
  title: z.optional(z.string().check(z.minLength(1), z.maxLength(60))),
  /**
   * First message of the Zindustries panel, before the internal transmissions (the level's
   * loading texts, then the game's). Absent: the V77 notice (« En approchant… »).
   */
  text: z.optional(z.string().check(z.minLength(1), z.maxLength(160))),
});
export type NeuralBootSettings = z.infer<typeof neuralBootSettingsSchema>;
