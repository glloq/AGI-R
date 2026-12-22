import type { Generation } from './mini-game-generations';
import type { Entity } from './room';

// Dimensions, centre of the glass relative to the box centre and tilt measured on
// the validated neutral models (metres). The original G1 keeps its own layout.
export const compactCabinets = {
  g0: { label: 'CRT compact', size: [0.36144, 0.411, 0.445405], glass: [0.26, 0.26], offset: [0.0335, 0.05028], tilt: 20 },
  g2: { label: 'Pupitre industriel', size: [0.472, 0.345, 0.282], glass: [0.353, 0.19856], offset: [0.0215, -0.0121], tilt: 15 },
} as const;

export function compactModel(entity: Pick<Entity, 'mechanism'> & { readonly model?: string; readonly importedModel?: string }) {
  if (entity.model !== 'arcade-cabinet' || entity.importedModel || entity.mechanism?.type !== 'terminal') return;
  const id = entity.mechanism.grid?.generation;
  return id === 'g0' || id === 'g2' ? id : undefined;
}

export function cabinetBox(item: Entity, generation: Generation) {
  if (item.model !== 'arcade-cabinet' || item.importedModel || item.mechanism?.type !== 'terminal' || item.mechanism.grid?.generation === generation) return {};
  const [w, h, d] = generation in compactCabinets ? compactCabinets[generation as keyof typeof compactCabinets].size : [0.62, 1.5, 0.6] as const;
  const size: Entity['size'] = (item.yaw ?? 0) % 2 ? [d, h, w] : [w, h, d];
  const [x, y, z] = item.position;
  const position: Entity['position'] = [x, y + (h - item.size[1]) / 2, z];
  return { size, position };
}
