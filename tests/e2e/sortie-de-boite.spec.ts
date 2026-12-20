// Lot SORTIE-1 (note 44 de greg, docs/123) : dans Complexe, R-01 sort de sa capsule en stagiaire
// (camisole) ; il roule vers les robots de l'atelier garés au sud-ouest, l'AGV sort, le drone vole
// au-dessus de lui et lui ôte la camisole (clip d'« Animer » joué par une réaction d'« Orchestrer »),
// puis la pince est rendue.
import { expect, test } from '@playwright/test';
import { goTo, untilPlayable } from './helpers';

test('Complexe : les robots de l’atelier ôtent la camisole de R-01, la pince revient', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=complexe');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  // A trainee: the straitjacket on its arms, no gripper in the bar.
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'true');
  await expect(canvas).toHaveAttribute('data-robot-vest', 'true', { timeout: 20_000 });
  await expect(canvas).not.toHaveAttribute('data-capabilities', /gripper/);
  const photos = process.env.AGI_R_SAVE_PHOTOS;
  if (photos) await canvas.screenshot({ path: `${photos}/sortie-0-stagiaire.png` });
  // Out of the capsule, then towards the parked robots: the zone in front of them calls them.
  await goTo(page, 1.4, 4.4);
  await goTo(page, 0.9, 5.3);
  await expect.poll(async () => {
    const value = await canvas.getAttribute('data-cinematic');
    if (!value?.startsWith('sortie-de-boite')) await page.clock.runFor(100);
    return value;
  }, { timeout: 20_000, intervals: [50] }).toMatch(/^sortie-de-boite:all/);
  // The cinematic: R-01 placed, the AGV out, the drone over it pulls the straitjacket off. With
  // AGI_R_SAVE_PHOTOS, a picture every quarter of a second (the frames of the report's GIF).
  if (photos) {
    for (let frame = 0; frame < 60 && await canvas.getAttribute('data-cinematic') !== 'none'; frame++) {
      await canvas.screenshot({ path: `${photos}/sortie-gif-${String(frame).padStart(2, '0')}.png` });
      await page.clock.runFor(250);
    }
  }
  await expect.poll(async () => {
    const vest = await canvas.getAttribute('data-robot-trainee');
    if (vest !== 'false') await page.clock.runFor(200);
    return vest;
  }, { timeout: 20_000, intervals: [50] }).toBe('false');
  // The jacket flew off; the clip ends, the player has the hand again, the gripper in the bar.
  await expect.poll(async () => {
    const value = await canvas.getAttribute('data-cinematic');
    if (value !== 'none') await page.clock.runFor(250);
    return value;
  }, { timeout: 30_000, intervals: [50] }).toBe('none');
  await expect(canvas).toHaveAttribute('data-robot-vest', 'false');
  await expect(canvas).toHaveAttribute('data-capabilities', /gripper:available/);
  await expect.poll(async () => {
    const text = await page.locator('.announcement-message').textContent() ?? '';
    if (!text.includes('Bras libérés')) await page.clock.runFor(250);
    return text;
  }, { timeout: 20_000, intervals: [50] }).toContain('Bras libérés');
  if (photos) await canvas.screenshot({ path: `${photos}/sortie-4-libre.png` });
});
