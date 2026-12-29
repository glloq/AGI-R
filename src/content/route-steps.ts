import type { Entity, Room } from './room';

type Route = NonNullable<Entity['route']>;
/** A stage of the route of a character: while it rolls, at its own place, at a point (0: the first). */
export type RouteStep = 'move' | 'home' | number;

/** The animation a character plays at this stage (docs/238). */
export const routeStep = (route: Route, step: RouteStep): string | undefined => (step === 'move' ? route.move : step === 'home' ? route.play : route.legs?.[step]?.play);

/** The room where it plays `clip` at this stage; where it stops, it stays at least as long as the clip lasts. */
export function setRouteStep(room: Room, id: string, step: RouteStep, clip: string | undefined): Room {
  const made = room.animations?.clips.find(item => item.id === clip);
  const lasts = made && made.loop === 'none' ? Math.min(30, Math.ceil((made.delay + made.duration / made.speed) * 10) / 10) : 0;
  return { ...room, entities: room.entities.map(entity => {
    const { route } = entity;
    if (entity.id !== id || !route) return entity;
    const { move, play, legs, ...rest } = route;
    if (step === 'move') return { ...entity, route: { ...route, move: clip } };
    if (step === 'home') return { ...entity, route: { ...route, play: clip, dwell: Math.max(route.dwell, lasts) } };
    const all = route.points.map((_, index) => {
      const leg = legs?.[index] ?? {};
      if (index !== step) return leg;
      const { play: _old, ...kept } = leg;
      void _old;
      const wait = leg.wait ?? (step === route.points.length - 1 && !route.closed ? route.dwell : 0);
      return { ...kept, ...(clip ? { play: clip } : {}), ...(wait < lasts ? { wait: lasts } : {}) };
    });
    while (all.length && !Object.keys(all.at(-1)!).length) all.pop();
    return { ...entity, route: { ...rest, ...(move ? { move } : {}), ...(play ? { play } : {}), ...(all.length ? { legs: all } : {}) } };
  }) };
}
