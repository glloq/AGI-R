// Complexe, la guirlande du grand hall (docs/209) : plus de seize lampes allumées à la fois.
import * as T from 'three';
import { expect, it } from 'vitest';
import { planLights, plannedLights } from '../src/content/light-budget';
import { GARLAND } from './fixtures/maps/complexe-valides-accueil/43-guirlande';
import { RoomLights } from '../src/rendering/room-lights';
import { World } from '../src/runtime/world';
import { directAccueil } from './complexe-kit';

it('Complexe : dix-huit lampes dans une seule pièce, plus celles du reste du niveau, toutes éclairent dans chaque profil', () => {
  const room = directAccueil();
  const lamps = plannedLights(room.entities);
  expect(GARLAND).toBe(18);
  expect(lamps.length).toBeGreaterThan(GARLAND);
  for (const profile of ['eco', 'normal', 'fluid'] as const) {
    const plan = planLights(lamps, profile, false);
    expect(lamps.every((_, index) => plan.enabled[index] || plan.fixed[index]), profile).toBe(true);
    const world = new World(room);
    const lights = new RoomLights(new T.Scene(), world);
    lights.setBudget(profile, false);
    lights.update(world);
    expect(lights.fixedCount).toBeGreaterThanOrEqual(GARLAND);
    expect(lights.culled).toBe(0);
  }
});
