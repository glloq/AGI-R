import { expect, test } from 'vitest';
import { beforeDoor, insideRoom, mainDoor, passStep } from '../src/apps/test-panel/passing';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { TICK_SECONDS } from '../src/core/clock';
import { World } from '../src/runtime/world';
import '../src/runtime/families-all';

const run = (world: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) world.step(0, 0, TICK_SECONDS); };

for (const [name, make] of [['niveau 1', niveau1Room], ['niveau 2', niveau2Room]] as const) {
  test(`Test : chaque étape du ${name} se passe dans l’ordre, avec les portes qu’elle ouvre`, () => {
    const world = new World(make());
    run(world, 3);
    for (const [index, objective] of world.room.objectives!.steps.entries()) {
      const { route, doors } = passStep(world, objective);
      run(world, 25);
      // Both levels write their steps in reactions: they are passed by them.
      expect(route.by, objective.label).toBe('reaction');
      expect(world.objectiveProgress!.proven).toContain(index);
      const door = mainDoor(world.room, doors);
      if (!door) continue;
      expect(world.active(door.id), door.id).toBe(true);
      const place = beforeDoor(world, door);
      expect(place, door.id).toBeDefined();
      expect(world.testPlace(place!.position, place!.heading)).toBe(true);
      // « Poser un repère » then « Y revenir ».
      const back = World.restore(world.room, world.snapshot());
      expect(back?.player, objective.label).toEqual(world.player);
      expect(back?.objectiveProgress!.proven).toEqual(world.objectiveProgress!.proven);
    }
    expect(world.objectiveProgress!.complete).toBe(true);
  });

  test(`Test : R-01 trouve une place libre dans chaque pièce du ${name}`, () => {
    const world = new World(make());
    run(world, 3);
    for (const room of world.room.floorPlan!.rooms) {
      const place = insideRoom(world, room.id);
      expect(place, room.label).toBeDefined();
      expect(world.testPlace(place!.position, place!.heading)).toBe(true);
      run(world, 0.5);
      expect(Math.abs(world.player[1] - place!.position[1]), room.label).toBeLessThan(0.3);
    }
  });
}
