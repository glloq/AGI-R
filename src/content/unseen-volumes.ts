import type { Entity } from './room';

/**
 * Volumes the game never draws: trigger zones, hidden teleports, where a line merges or takes parts
 * away. The editor shows them as translucent boxes (`rendering/view.ts`); they have no model to
 * open in Meshs (docs/169). A pit and a checkpoint have a marking on the floor, seen in play;
 * a sensor of pieces is seen when it has a model (docs/172).
 */
export function unseenVolume(entity: Pick<Entity, 'mechanism' | 'model'>) {
  const { mechanism } = entity;
  if (mechanism?.type === 'zone') return !mechanism.pit && !mechanism.checkpoint && !(mechanism.part && entity.model);
  return mechanism?.type === 'teleport' || mechanism?.type === 'part-merge' || mechanism?.type === 'part-exit';
}
