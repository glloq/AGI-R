// « Nouveau niveau » compacte (CONSTRUIRE-2) : chaque style est un plan valide qui se construit.
import { describe, expect, it } from 'vitest';
import { checkFloorPlan, floorPlanRoom } from '../src/content/floor-plan';
import { NEW_SCENE_STYLES } from '../src/content/new-scene-styles';

describe('styles de nouvelle scène', () => {
  for (const style of NEW_SCENE_STYLES) {
    it(`${style.label} : plan sans problème, salle construite`, () => {
      const plan = style.make();
      expect(checkFloorPlan(plan)).toEqual([]);
      const room = floorPlanRoom(plan, `style-${style.id}`, style.label);
      expect(room.entities.length).toBeGreaterThan(4);
    });
  }
  it('identifiants uniques', () => {
    expect(new Set(NEW_SCENE_STYLES.map(style => style.id)).size).toBe(NEW_SCENE_STYLES.length);
  });
});
