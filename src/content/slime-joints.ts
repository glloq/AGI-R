/*
 * What an animation moves on a slime (docs/238 § 6), in the units its author reads. Its names, its rest and how it is
 * drawn (`rendering/slime/lot.ts`) follow this list; what a clip leaves alone goes on by itself.
 */
export const SLIME_TRAVELS = {
  'corps-hauteur': [40, 170, 100], 'corps-largeur': [40, 170, 100], 'corps-monte': [0, 1, 0],
  'corps-bascule': [-45, 45, 0], 'corps-penche': [-45, 45, 0], 'corps-tourne': [-180, 180, 0],
  paupieres: [0, 100, 0], 'regard-cote': [-100, 100, 0], 'regard-haut': [-100, 100, 0],
  chenille: [-360, 360, 0], canons: [0, 100, 0],
} as const satisfies Record<string, readonly [from: number, to: number, rest: number]>;
export type SlimeJoint = keyof typeof SLIME_TRAVELS;
