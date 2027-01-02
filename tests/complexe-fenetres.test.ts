// FENETRES-1 (docs/259) : les fenêtres de la carte Complexe.
import { expect, it } from 'vitest';
import { direct } from './complexe-kit';
import { checkFloorPlan } from '../src/content/floor-plan';

it('le jour à l’ouest, le grand hall par les carreaux, la nuit à l’étage de ZIA', () => {
  const room = direct();
  expect(checkFloorPlan(room.floorPlan!)).toEqual([]);
  const window = (id: string) => room.entities.find(entity => entity.id === `plan-door-${id}`)!;
  expect(window('fenetre-jour').window).toEqual({ look: 'plain', view: 'day' });
  // A room is behind: no painted view.
  expect(window('fenetre-hall').window).toEqual({ look: 'panes' });
  expect(window('fenetre-nuit').window).toEqual({ look: 'bay', view: 'night' });
  expect(window('fenetre-nuit').position[1]).toBeGreaterThan(3.9);
  // Nothing of the map stands in front of a pane.
  for (const id of ['fenetre-jour', 'fenetre-hall', 'fenetre-nuit']) {
    const pane = window(id), low = (e: typeof pane, axis: number) => e.position[axis]! - e.size[axis]! / 2, high = (e: typeof pane, axis: number) => e.position[axis]! + e.size[axis]! / 2;
    const over = room.entities.filter(item => item !== pane && !item.id.startsWith('plan-') && item.structure !== 'trigger' && [0, 1, 2].every(axis => high(item, axis) > low(pane, axis) - 0.05 && low(item, axis) < high(pane, axis) + 0.05));
    expect(over.map(item => item.id), id).toEqual([]);
  }
});
