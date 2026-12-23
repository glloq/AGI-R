/** Options a production machine can carry on its mesh, and where (docs/172): shared with the schema. */
export const FITTINGS = ['cabinet', 'power', 'extract', 'gas', 'water', 'air', 'drain', 'vacuum', 'oil', 'data', 'beacon'] as const;
export type FittingKind = (typeof FITTINGS)[number];
/** The options where a cable or a pipe plugs in. */
export type PortKind = Exclude<FittingKind, 'cabinet' | 'beacon'>;
export const isPort = (kind: FittingKind): kind is PortKind => kind !== 'cabinet' && kind !== 'beacon';
export const FITTING_SIDES = ['back', 'front', 'top'] as const;
