import type { Entity } from './room';

/** How far the joints of a character go, in this mode (undefined: in every mode). */
export function limitsIn(entity: Pick<Entity, 'limits' | 'modeLimits'>, mode: string | undefined) {
  const own = mode === undefined ? undefined : entity.modeLimits?.[mode];
  return own ? { ...entity.limits, ...own } : entity.limits;
}
