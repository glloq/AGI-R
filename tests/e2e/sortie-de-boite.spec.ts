// Lots SORTIE-1/3 (note 44 de greg et sa scène, docs/123), validés et sortis de Complexe (docs/178), joués
// dans une salle à part : R-01 commence en stagiaire (camisole) ; il roule sur le plateau du poste de déballage au sud-ouest ; le plateau
// le lève et le tourne dos au bras de l'atelier, qui tire la camisole (un 1er essai raté, puis un 2e),
// la montre et la jette dans le bac (clip d'« Animer » joué par une réaction d'« Orchestrer ») ; la
// pince est rendue.
import { expect, test } from '@playwright/test';
import { face, fixtureRoom, goTo, openTestRoom } from './helpers';

test('Sortie de boîte : le bras de l’atelier ôte la camisole de R-01 sur le plateau, la pince revient', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/sortie-de-boite'));
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(500);
  // A trainee: the straitjacket on its arms, no gripper in the bar.
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'true');
  await expect(canvas).toHaveAttribute('data-robot-vest', 'true', { timeout: 20_000 });
  await expect(canvas).not.toHaveAttribute('data-capabilities', /gripper/);
  const photos = process.env.AGI_R_SAVE_PHOTOS;
  if (photos) await canvas.screenshot({ path: `${photos}/sortie-0-stagiaire.png` });
  // Onto the turntable: the zone on it starts the station.
  await goTo(page, 0.9, 4.8);
  await face(page, Math.PI, true);
  await page.keyboard.down('w');
  await expect.poll(async () => {
    const value = await canvas.getAttribute('data-cinematic');
    if (!value?.startsWith('sortie-de-boite')) await page.clock.runFor(100);
    return value;
  }, { timeout: 20_000, intervals: [50] }).toMatch(/^sortie-de-boite:all/);
  await page.keyboard.up('w');
  // The cinematic: lifted and turned, two pulls, shown around, thrown into the bin. With
  // AGI_R_SAVE_PHOTOS, a picture every quarter of a second (the frames of the report's GIF).
  if (photos) {
    for (let frame = 0; frame < 80 && await canvas.getAttribute('data-cinematic') !== 'none'; frame++) {
      await canvas.screenshot({ path: `${photos}/sortie-gif-${String(frame).padStart(2, '0')}.png` });
      await page.clock.runFor(250);
    }
  }
  await expect.poll(async () => {
    const vest = await canvas.getAttribute('data-robot-trainee');
    if (vest !== 'false') await page.clock.runFor(200);
    return vest;
    // Real time: the cinematic is drawn step by step, past 20 s on a slow runner (2026-12-22).
  }, { timeout: 60_000, intervals: [50] }).toBe('false');
  // The jacket is in the bin; the clip ends, the player has the hand again, the gripper in the bar.
  await expect.poll(async () => {
    const value = await canvas.getAttribute('data-cinematic');
    if (value !== 'none') await page.clock.runFor(250);
    return value;
    // Real time, as above: the end of the clip took more than 30 s on a slow runner (2026-12-22).
  }, { timeout: 60_000, intervals: [50] }).toBe('none');
  await expect(canvas).toHaveAttribute('data-robot-vest', 'false');
  await expect(canvas).toHaveAttribute('data-capabilities', /gripper:available/);
  await expect.poll(async () => {
    const text = await page.locator('.announcement-message').textContent() ?? '';
    if (!text.includes('Bras libérés')) await page.clock.runFor(250);
    return text;
  }, { timeout: 20_000, intervals: [50] }).toContain('Bras libérés');
  if (photos) await canvas.screenshot({ path: `${photos}/sortie-4-libre.png` });
});
