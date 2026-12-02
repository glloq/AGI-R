/** Room models offered by « Nouvelle scène » (labels only; the builders are in room-templates.ts). */
export const roomTemplates = {
  empty: { label: 'Salle vide', description: 'Base neutre pour une nouvelle énigme.' },
  'tech-lab': { label: 'Laboratoire technique', description: 'Paillasses, panneaux et instruments.' },
  workshop: { label: 'Atelier industriel', description: 'Machines, obstacles et mécanismes.' },
  'optics-lab': { label: 'Laboratoire optique', description: 'Projection, miroirs, lumière et ombres.' },
  office: { label: 'Bureau', description: 'Poste de travail, classeurs, tableau de liège.' },
  'break-room': { label: 'Salle de pause', description: 'Cuisine, distributeur, table et chaises.' },
  'living-room': { label: 'Salon', description: 'Canapé, tapis, table basse, bibliothèque.' },
  storage: { label: 'Réserve', description: 'Rayonnages, cartons et palettes.' },
} as const;

export type TemplateId = keyof typeof roomTemplates;
