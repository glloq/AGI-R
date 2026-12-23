/** Options a production machine can carry on its mesh, and where (docs/172): shared with the schema. */
export const FITTINGS = ['cabinet', 'power', 'extract', 'gas', 'water', 'air'] as const;
export type FittingKind = (typeof FITTINGS)[number];
export const FITTING_SIDES = ['back', 'front', 'top'] as const;
