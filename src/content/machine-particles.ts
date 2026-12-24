/**
 * What flies out of a machine while it works (docs/172, greg 2026-12-24): drops, steam, chips,
 * sparks. They are parts of its one mesh, drawn by its own movement; the author sets how large they
 * are and how many, or takes them off, and then nothing of them is left in the mesh. Pure.
 */
export interface Particles { readonly size?: number | undefined; readonly amount?: number | undefined }
/** Shares of what the machine is drawn with: 1 as modelled; an amount of 0 takes them off. */
export const PARTICLE_SIZES = [0.25, 2] as const;
export const PARTICLE_AMOUNTS = [0, 2] as const;

/** The machines that have some, and what they are. */
export const MACHINE_PARTICLES: Readonly<Partial<Record<string, string>>> = {
  'wash-tunnel': 'Gouttes d’eau', 'heat-tunnel': 'Vapeur', 'cool-tunnel': 'Air froid', 'polish-tunnel': 'Étincelles', 'part-grinder': 'Miettes', 'cube-press': 'Jets de vapeur', 'paint-booth': 'Jets de peinture',
  'part-drill': 'Copeaux', 'cube-saw': 'Copeaux', 'part-rounder': 'Copeaux', 'carton-opener': 'Morceaux de carton', 'part-welder': 'Étincelles',
};
/** Jets that stay on their nozzle: larger or off, never more of them. */
export const FIXED_PARTICLES: ReadonlySet<string> = new Set(['paint-booth']);

/** Which of `count` particles are drawn at this share of them, spread evenly; at least one unless it is 0. */
export function keptParticles(count: number, share: number): number[] {
  const kept = Array.from({ length: count }, (_, k) => k).filter(k => Math.floor((k + 1) * share + 1e-6) > Math.floor(k * share + 1e-6));
  return kept.length || share <= 0 || !count ? kept : [0];
}
