import type { Entity } from './room';

// Dimensions, centre of the glass relative to the box centre and tilt measured on
// the validated neutral models (metres). The original G1 keeps its own layout.
export const compactCabinets = {
  g0: { label: 'CRT compact', size: [0.36144, 0.411, 0.445405], glass: [0.26, 0.26], offset: [0.0335, 0.05028], tilt: 20 },
  g2: { label: 'Pupitre industriel', size: [0.472, 0.345, 0.282], glass: [0.353, 0.19856], offset: [0.0215, -0.0121], tilt: 15 },
  g3: { label: 'Console sur dock', size: [0.517, 0.271, 0.178], glass: [0.353, 0.1823], offset: [0.0175, 0.03], tilt: 6.84 },
} as const;

export function compactModel(entity: Pick<Entity, 'mechanism'> & { readonly model?: string; readonly importedModel?: string }) {
  if (entity.model !== 'arcade-cabinet' || entity.importedModel || entity.mechanism?.type !== 'terminal') return;
  const id = entity.mechanism.grid?.generation;
  return id && id !== 'g1' ? id : undefined;
}
