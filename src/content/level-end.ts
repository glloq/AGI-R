import type { Entity } from './room';

/** Box of a point « Fin du niveau »: wide enough that R-01 driving through a passage crosses it. */
export const LEVEL_END_SIZE = [0.8, 0.5, 0.8] as const;

/** An exit drawn in play (the hatch of older levels) made into the invisible point, on the same spot. */
export function asLevelEnd(entity: Entity): Entity {
  if (entity.mechanism?.type !== 'exit') return entity;
  const { model: _model, importedModel: _imported, ...rest } = entity;
  void _model;
  void _imported;
  const [width, height, depth] = entity.size;
  const [x, y, z] = entity.position;
  return {
    ...rest, position: [x, y - height / 2 + LEVEL_END_SIZE[1] / 2, z],
    size: [Math.max(width, LEVEL_END_SIZE[0]), LEVEL_END_SIZE[1], Math.max(depth, LEVEL_END_SIZE[2])],
    mechanism: { ...entity.mechanism, walk: true },
  };
}
