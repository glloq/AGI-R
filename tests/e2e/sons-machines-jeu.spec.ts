import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('Jeu : les convoyeurs de l’Acoustic Lab démarrent en se faisant entendre, leur marche en boucle (audio v2, A5/A7)', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await openTestRoom(page, fixtureRoom('salles/acoustic-lab'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  // The belts get going at the start: their « Démarrage » phase plays (count:cue of its base).
  await expect(canvas).toHaveAttribute('data-sound-cues', /^\d+:door-open$/, { timeout: 15_000 });
  // Then their run phase loops, within the profile's cap (4 loops at once on « PC modeste »).
  await expect(canvas).toHaveAttribute('data-sound-loops', /convoyeur-\d+:/, { timeout: 15_000 });
  const loops = (await canvas.getAttribute('data-sound-loops'))!.split(' ').filter(Boolean);
  expect(loops.length).toBeGreaterThan(0);
  expect(loops.length).toBeLessThanOrEqual(4);
});
