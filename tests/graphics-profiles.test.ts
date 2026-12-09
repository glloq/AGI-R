import { expect, it } from 'vitest';
import { GRAPHICS_PROFILE_IDS, GRAPHICS_PROFILES, graphicsProfileOf } from '../src/core/graphics-profiles';
import { LIGHT_BUDGET } from '../src/content/light-budget';

// Lot G1, C8: one table of the graphics profiles, read by the session and the light planner.
it('une seule table : le budget des lumières est celui des profils graphiques', () => {
  expect(LIGHT_BUDGET).toBe(GRAPHICS_PROFILES);
  expect(Object.keys(GRAPHICS_PROFILES)).toEqual([...GRAPHICS_PROFILE_IDS]);
});

it('cadence 20 FPS, plafond 30 dans tous les profils ; Éco réduit l’échelle et les ombres', () => {
  for (const id of GRAPHICS_PROFILE_IDS) expect([20, 30]).toContain(GRAPHICS_PROFILES[id].rate);
  expect(GRAPHICS_PROFILES.normal.rate).toBe(20);
  expect(GRAPHICS_PROFILES.eco.scale).toBeLessThan(GRAPHICS_PROFILES.normal.scale);
  expect(GRAPHICS_PROFILES.eco.shadows).toBeLessThan(GRAPHICS_PROFILES.normal.shadows);
  // ADR 0149 : Normal dessine l'image de Qualité à 20 images par seconde ; Éco garde 512.
  expect(GRAPHICS_PROFILE_IDS.map(id => GRAPHICS_PROFILES[id].map)).toEqual([512, 1024, 1024]);
  expect({ ...GRAPHICS_PROFILES.normal, rate: 30 }).toEqual(GRAPHICS_PROFILES.fluid);
  expect(GRAPHICS_PROFILES.fluid.rate).toBe(30);
  expect(GRAPHICS_PROFILES.eco.dynamic).toBeGreaterThanOrEqual(2);
});

it('un nom inconnu donne « normal »', () => {
  expect(graphicsProfileOf('fluid')).toBe('fluid');
  expect(graphicsProfileOf('ultra')).toBe('normal');
});
