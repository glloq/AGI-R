// Téléportation cachée entre deux conduits (PL-11, docs/57 § 2.3), jouée. Depuis le 2026-12-12
// (greg), les conduits et leurs téléportations se règlent dans la vue 3D (Outils › Conduits,
// tests/e2e/construire-conduits.spec.ts) ; le plan 2D les montre seulement.
import { expect, test, type Page } from '@playwright/test';
import { face, fixtureRoom, goTo, openTestRoom, robotPosition, untilPlayable } from './helpers';

test('conduits jumeaux joués : R-01 passe du hall au coffre sans que l’image saute', async ({ page }) => {
  // 160 to 245 s on main's CI runners (2026-12-11): room for the slow ones.
  test.setTimeout(process.env.CI ? 420_000 : 150_000);
  // Every simulated frame is drawn in software, and its cost follows the size of the page: at
  // 1280 × 720 this test took 370 to 440 s there (2026-12-22). The differences below are means per pixel.
  await page.setViewportSize({ width: 960, height: 540 });
  await page.clock.install({ time: new Date('2026-12-08T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/conduits-jumeaux'));
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  // Folded up, in through the hall duct's mouth (−3.5, 4.5), down to its first bend.
  await page.keyboard.press('Digit1');
  await expect.poll(async () => { await page.clock.runFor(100); return view.getAttribute('data-head-height'); }).toBe('-0.10');
  await goTo(page, -3.5, 5.3);
  await goTo(page, -3.5, 3.05);
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  await goTo(page, -3.1, 3);
  // Along +x (heading −π/2), towards the hidden place at x = −2.
  await face(page, -Math.PI / 2, true);
  // Pushes of the same length from a stop move R-01 the same distance: the push across the jump
  // changes the picture no more than the push before it.
  const push = async () => {
    await page.keyboard.down('w');
    try {
      await page.clock.runFor(300);
    } finally {
      await page.keyboard.up('w');
    }
    await page.clock.runFor(800);
    return { at: await robotPosition(page), shot: await view.screenshot() };
  };
  const shots = [{ at: await robotPosition(page), shot: await view.screenshot() }];
  while (shots.at(-1)!.at.z > 0 && shots.length < 8) shots.push(await push());
  const jumped = shots.findIndex(item => item.at.z < 0);
  expect(jumped, 'saut dans le coffre').toBeGreaterThan(1);
  expect(Math.abs(shots[jumped]!.at.z + 3), 'au même endroit du coffre').toBeLessThan(0.15);
  const usual = await difference(page, shots[jumped - 2]!.shot, shots[jumped - 1]!.shot);
  const jump = await difference(page, shots[jumped - 1]!.shot, shots[jumped]!.shot);
  test.info().annotations.push({ type: 'image', description: `écart au saut ${jump.toFixed(2)}, à la poussée d’avant ${usual.toFixed(2)}` });
  if (process.env.AGI_R_SAVE_PHOTOS) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(`${process.env.AGI_R_SAVE_PHOTOS}/portal-before.png`, shots[jumped - 1]!.shot);
    writeFileSync(`${process.env.AGI_R_SAVE_PHOTOS}/portal-after.png`, shots[jumped]!.shot);
  }
  expect(jump).toBeLessThan(Math.max(usual * 1.5, 2));
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
});

/** Mean difference of two screenshots, 0 to 255, computed in the page (no image library). */
async function difference(page: Page, a: Buffer, b: Buffer) {
  return page.evaluate(async ([one, two]) => {
    const pixels = async (data: string) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    };
    const [p, q] = [await pixels(one!), await pixels(two!)];
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) sum += (Math.abs(p[i]! - q[i]!) + Math.abs(p[i + 1]! - q[i + 1]!) + Math.abs(p[i + 2]! - q[i + 2]!)) / 3;
    return sum / (p.length / 4);
  }, [a.toString('base64'), b.toString('base64')]);
}
