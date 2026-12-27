/**
 * What CLERK can do with its body (lot CLERK-2, docs/197 § 6): played by itself at its counter, asked
 * by « Orchestrer », or laid as keys in « Animer », where the author changes them. `seconds`: how long
 * once; `loop`: it goes round while it lasts.
 */
export const CLERK_GESTURES = {
  type: { label: 'Taper et lire', seconds: 12, loop: true },
  file: { label: 'Archiver un classeur', seconds: 24, loop: true },
  check: { label: 'Contrôler le dossier', seconds: 3.2 },
  stamp: { label: 'Tamponner', seconds: 1.7 },
  refuse: { label: 'Refuser de la tête', seconds: 1.6 },
  wave: { label: 'Saluer', seconds: 2.4 },
  nod: { label: 'Approuver', seconds: 1.6 },
  point: { label: 'Montrer la sortie', seconds: 2.6 },
  shoo: { label: 'Chasser de la main', seconds: 2.4 },
  patience: { label: 'Faire patienter', seconds: 2.2 },
  knock: { label: 'Taper sur le comptoir', seconds: 1.8 },
  shrug: { label: 'Hausser les épaules', seconds: 2 },
  facepalm: { label: 'Se cacher l’œil', seconds: 2.6 },
  clap: { label: 'Applaudir', seconds: 2.4 },
  search: { label: 'Chercher du regard', seconds: 4 },
  stretch: { label: 'S’étirer', seconds: 4 },
  sleep: { label: 'Dormir', seconds: 6, loop: true },
  dance: { label: 'Danser', seconds: 4, loop: true },
} as const satisfies Record<string, { readonly label: string; readonly seconds: number; readonly loop?: true }>;
export type ClerkGesture = keyof typeof CLERK_GESTURES;
export const clerkGestures = Object.keys(CLERK_GESTURES) as [ClerkGesture, ...ClerkGesture[]];
