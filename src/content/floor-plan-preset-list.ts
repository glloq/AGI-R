/** The plans of « Plan d’étage » as its header lists them (the builders are in floor-plan-presets.ts). */
export const PLAN_PRESET_LIST = [
  { id: 'single', label: 'Pièce simple', summary: 'Une pièce de 6 × 5 m, éclairée' },
  { id: 'office', label: 'Étage de bureau', summary: 'Un couloir, quatre bureaux, une salle de réunion, une salle de pause et une réserve ; portes qui s’ouvrent à l’approche' },
  { id: 'apartment', label: 'Appartement', summary: 'Entrée, séjour, cuisine, chambre et salle d’eau' },
  { id: 'lab', label: 'Laboratoire', summary: 'Un sas, un laboratoire et un local technique, portes coulissantes automatiques' },
  { id: 'hall', label: 'Hall à piliers', summary: 'Un grand hall soutenu par six piliers, entre une réserve et un bureau' },
] as const;
