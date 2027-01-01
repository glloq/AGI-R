// Animer : une courbe dessinée à la main, et les sons de « Voir tourner » (docs/227).
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

/** The animation of the orange arm of Complexe, validated (docs/178), on the key it reaches with a drawn curve. */
async function openSwing(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bras-orange'), { atelier: 'animer' });
  await expect(page.locator('[data-animate-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-anim-tab="timeline"]').click();
  await page.locator('[data-anim-clip]').selectOption('bras-orange-prend');
  await page.locator('[data-anim-track="bras-orange-tourelle"] .anim-head-name').click();
  // Its key at 4.2 s, by the point of the track's graph.
  await page.locator('[data-anim-track-dot="3:0"]').click();
}

test('Animer : la courbe d’une clé se dessine, point par point ou d’un trait', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await openSwing(page);
  const item = page.locator('[data-anim-item]');
  const ease = item.locator('[data-key="item.ease"]');
  const pad = item.locator('[data-anim-ease-pad]');
  const dots = item.locator('[data-anim-ease-dot]');
  await expect(ease).toHaveValue('drawn');
  await expect(dots).toHaveCount(4);
  const at = async (t: number, share: number) => {
    const box = (await pad.boundingBox())!;
    return [box.x + box.width * t, box.y + box.height * share] as const;
  };

  // Un clic ajoute un point, un double-clic le retire, « Suppr » aussi (sans toucher la clé).
  await pad.scrollIntoViewIfNeeded();
  await page.mouse.click(...await at(0.1, 0.6));
  await expect(dots).toHaveCount(5);
  await dots.nth(0).dblclick();
  await expect(dots).toHaveCount(4);
  await dots.nth(0).focus();
  await page.keyboard.press('Delete');
  await expect(dots).toHaveCount(3);
  await expect(page.locator('[data-anim-track-dot]')).toHaveCount(6);
  // Les flèches déplacent le point, qui garde le focus.
  await expect(dots.nth(0)).toBeFocused();
  const before = Number(await dots.nth(0).getAttribute('aria-valuenow'));
  await page.keyboard.press('ArrowUp');
  await expect(dots.nth(0)).toHaveAttribute('aria-valuenow', String(before + 2));
  await expect(dots.nth(0)).toBeFocused();

  // Un trait redessine la courbe : elle passe là où la souris est passée.
  const curve = async () => (await pad.locator('.anim-curve-line').getAttribute('d'))!;
  const old = await curve();
  await page.mouse.move(...await at(0.02, 0.75));
  await page.mouse.down();
  for (const [t, share] of [[0.25, 0.2], [0.5, 0.5], [0.75, 0.2], [0.98, 0.22]] as const) await page.mouse.move(...await at(t, share), { steps: 6 });
  await page.mouse.up();
  await expect.poll(curve).not.toBe(old);
  const heights = [...(await curve()).matchAll(/[ML]([\d.]+) ([\d.-]+)/g)].map(match => [Number(match[1]), Number(match[2])] as const);
  expect(Math.abs(heights.find(([t]) => t === 25)![1] - 20)).toBeLessThan(5);
  expect(Math.abs(heights.find(([t]) => t === 50)![1] - 50)).toBeLessThan(5);

  // Échap pendant un geste : rien n'est changé.
  const kept = await curve();
  await page.mouse.move(...await at(0.3, 0.9));
  await page.mouse.down();
  await page.mouse.move(...await at(0.6, 0.9), { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  expect(await curve()).toBe(kept);

  // Une allure de la liste remplace la courbe ; « Dessinée » repart d'elle.
  await ease.selectOption('ease-in');
  await expect(pad).toHaveCount(0);
  await ease.selectOption('drawn');
  await expect(dots.first()).toBeVisible();
});

test('Animer : « Voir tourner » s’entend, « Sons » le fait taire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=usine&edit=1&atelier=animer');
  const run = page.locator('[data-cycle-run]');
  const dock = page.locator('[data-anim-dock]');
  await expect(run).toBeVisible({ timeout: 40_000 });
  await run.click();
  const sound = page.locator('[data-cycle-sound]');
  await expect(sound).toBeChecked();
  await expect(dock).toHaveAttribute('data-anim-live-sounds', /^\d+:/, { timeout: 20_000 });
  await expect.poll(async () => Number((await dock.getAttribute('data-anim-live-loops')) ?? 0)).toBeGreaterThan(0);
  await sound.uncheck();
  await expect(dock).toHaveAttribute('data-anim-live-loops', '0');
  // Le choix est gardé pour la marche suivante.
  await run.click();
  await expect(sound).toHaveCount(0);
  await expect(run).toHaveAttribute('aria-pressed', 'false');
  await run.click();
  await expect(sound).not.toBeChecked();
});
