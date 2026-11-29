import { z } from 'zod';
import { World } from './world';

const manifestSchema = z.strictObject({
  entry: z.string(),
  routes: z.array(z.strictObject({
    from: z.string(), exit: z.string(), to: z.string(),
    spawn: z.tuple([z.number().min(-100).max(100), z.number().min(-100).max(100), z.number().min(-100).max(100)]),
  })),
});

export class Journey {
  private readonly rooms: Map<string, World>;
  private readonly routes = new Map<string, z.infer<typeof manifestSchema>['routes'][number]>();
  active: World;

  constructor(rooms: unknown[], manifest: unknown) {
    const parsed = manifestSchema.parse(manifest);
    const worlds = rooms.map(room => new World(room));
    this.rooms = new Map(worlds.map(world => [world.room.id, world]));
    const entry = this.rooms.get(parsed.entry);
    if (!entry || this.rooms.size !== worlds.length) throw new Error('Salles de liaison invalides.');
    this.active = entry;
    for (const route of parsed.routes) {
      const source = this.rooms.get(route.from);
      const destination = this.rooms.get(route.to);
      const key = this.key(route.from, route.exit);
      if (!source?.room.entities.some(entity => entity.id === route.exit && entity.mechanism?.type === 'exit') ||
          !destination || this.routes.has(key) || !destination.canSpawn(route.spawn)) {
        throw new Error(`Liaison invalide : ${key}`);
      }
      this.routes.set(key, route);
    }
  }

  private key(room: string, exit: string) {
    return `${room}/${exit}`;
  }

  enter(exit: string): World | undefined {
    const target = this.active.nearestInteractable();
    const route = this.routes.get(this.key(this.active.room.id, exit));
    if (!route || target?.id !== exit || !this.active.canExit(target)) return;
    const next = this.rooms.get(route.to);
    if (!next?.canSpawn(route.spawn)) return;
    next.player.splice(0, 3, ...route.spawn);
    next.moving = false;
    this.active = next;
    return next;
  }
}
