import type { Entity } from './room';

/**
 * The point « Fin du niveau » (FIN-1, docs/183): an exit taken by driving onto it, with no model of
 * its own. The game draws at most its mark on the floor, when the author asks for it; an exit of an older level keeps its hatch.
 */
export const isLevelEnd = (entity: Pick<Entity, 'mechanism' | 'model' | 'importedModel'>) =>
  entity.mechanism?.type === 'exit' && entity.mechanism.walk === true && !entity.model && !entity.importedModel;

/**
 * Volumes the game never draws: trigger zones, hidden teleports, the end of the level, where a line merges or takes parts
 * away. The editor shows them as translucent boxes (`rendering/view.ts`); they have no model to
 * open in Meshs (docs/169). A pit and a checkpoint have a marking on the floor, seen in play;
 * a sensor of pieces is seen when it has a model, and a safety mat always (docs/172).
 */
export function unseenVolume(entity: Pick<Entity, 'mechanism' | 'model' | 'importedModel'>) {
  const { mechanism } = entity;
  if (mechanism?.type === 'zone') return !mechanism.pit && !mechanism.checkpoint && !(entity.model && (mechanism.part || entity.model === 'safety-mat'));
  return isLevelEnd(entity) || mechanism?.type === 'teleport' || mechanism?.type === 'part-merge' || mechanism?.type === 'part-exit';
}
