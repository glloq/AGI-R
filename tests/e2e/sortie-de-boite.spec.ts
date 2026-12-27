// Lots SORTIE-1/3/4 (scène de greg du 2026-12-20, docs/189) sur sa petite carte, « Retrait de la camisole » :
// R-01 commence en stagiaire (camisole) ; il roule sur le plateau, des cales tiennent ses chenilles, le
// plateau le lève et le tourne dos au bras, qui tire la camisole (un 1er essai raté, puis un 2e), la montre
// et la jette dans le chariot à linge ; ses bras sortent, la pince est rendue.
import { expect, test } from '@playwright/test';
import { untilPlayable } from './helpers';

test('Retrait de la camisole : le bras l’ôte à R-01 sur le plateau, ses bras et la pince reviennent', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await page.goto('./?page=jouer&scene=camisole');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  /** Runs the page's clock until an attribute of the canvas matches. */
  const until = (name: string, value: RegExp, step: number) => expect.poll(async () => {
    const now = await canvas.getAttribute(name) ?? '';
    if (!value.test(now)) await page.clock.runFor(step);
    return now;
    // Real time: the cinematic is drawn step by step, past 20 s on a slow runner (2026-12-22).
  }, { timeout: 60_000, intervals: [50] }).toMatch(value);
  // A trainee: the straitjacket on its arms, no gripper in the bar.
  await until('data-robot-vest', /^true$/, 100);
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'true');
  await expect(canvas).not.toHaveAttribute('data-capabilities', /gripper/);
  // Straight ahead, onto the turntable: the zone on it starts the scene.
  await page.keyboard.down('w');
  await until('data-cinematic', /^retrait-camisole:all/, 100);
  await page.keyboard.up('w');
  // With AGI_R_SAVE_PHOTOS, a picture every quarter of a second (the frames of the report's GIF).
  const photos = process.env.AGI_R_SAVE_PHOTOS;
  if (photos) {
    for (let frame = 0; frame < 80 && await canvas.getAttribute('data-cinematic') !== 'none'; frame++) {
      await canvas.screenshot({ path: `${photos}/camisole-${String(frame).padStart(2, '0')}.png` });
      await page.clock.runFor(250);
    }
  }
  await until('data-robot-trainee', /^false$/, 200);
  await until('data-cinematic', /^none$/, 250);
  await expect(canvas).toHaveAttribute('data-capabilities', /gripper:available/);
  await expect.poll(async () => {
    const text = await page.locator('.announcement-message').textContent() ?? '';
    if (!text.includes('Bras libérés')) await page.clock.runFor(250);
    return text;
  }, { timeout: 20_000, intervals: [50] }).toContain('Bras libérés');
});
