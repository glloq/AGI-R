// Visage animé de la console (TF-1, TF-2, docs/71) : dans la salle, l'écran charge le module du
// visage à la demande et ne redessine pas au repos (ses réglages dans la page « Terminaux » ont
// quitté le Lab avec la partie terminal, docs/108 § 6).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('visage animé : module à la demande, rien redessiné au repos', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const loaded: string[] = [];
  page.on('request', request => { if (/\/motion-[^/]*\.js$/.test(request.url())) loaded.push(request.url()); });
  await openTestRoom(page, fixtureRoom('salles/terminals'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // The console screen: the face module came with the first console, and a face at rest has no step.
  await expect.poll(() => loaded.length, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(canvas).toHaveAttribute('data-console-screens', /^face\|neutral\|.*m;$/, { timeout: 15_000 });
});
