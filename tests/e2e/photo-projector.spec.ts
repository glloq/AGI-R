// Projecteur fixe à disquette (docs/engine/20) : la disquette insérée se projette sans le robot,
// dans tous les profils, et la disquette rendue revient à l'inventaire.
import { expect, test, type Page } from '@playwright/test';
import { approachPrompt, fixtureRoom, openTestRoom, robotPosition, setProfile, stationFrame } from './helpers';

/** Heading from the robot towards a floor point. */
async function headingTo(page: Page, x: number, z: number) {
  const here = await robotPosition(page);
  return Math.atan2(-(x - here.x), -(z - here.z));
}

/** Share of the pixels of a region of the view that changed between two captures. */
async function changed(page: Page, before: Buffer, after: Buffer) {
  return page.evaluate(async ([a, b]) => {
    const load = async (data: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, image.width, image.height).data;
    };
    const [first, second] = [await load(a!), await load(b!)];
    let count = 0;
    for (let i = 0; i < first.length; i += 4) {
      if (Math.abs(first[i]! - second[i]!) + Math.abs(first[i + 1]! - second[i + 1]!) + Math.abs(first[i + 2]! - second[i + 2]!) > 24) count++;
    }
    return count / (first.length / 4);
  }, [before.toString('base64'), after.toString('base64')]);
}

test('projecteur à disquette : la disquette insérée se projette sur le lecteur, rendue elle revient au robot', async ({ page }, info) => {
  test.setTimeout(process.env.CI ? 150_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/photo-projector'));
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  const at = await stationFrame(page, [0, 1.2]);
  const status = page.locator('[data-status]');
  await expect(canvas).toHaveAttribute('data-projection', 'off');
  const dark = await canvas.screenshot();
  await approachPrompt(page, await headingTo(page, ...at(0.6, 0.9)), 'Disquette ARCHIVE');
  await page.keyboard.press('e');
  await expect(status).toContainText('Module transporté');
  await approachPrompt(page, await headingTo(page, ...at(0, -0.2)), 'Projecteur à disquette · insérer la disquette');
  await page.keyboard.press('e');
  // The fixed projector projects by itself: the robot's own projector stays off.
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  await expect(canvas).toHaveAttribute('data-projections', /photo-projector-1-slide|slide/);
  await expect(canvas).toHaveAttribute('data-projected-photo', 'none');
  await expect(page.locator('[data-trace]')).toContainText('door · actif');
  await expect(status).not.toContainText('Module transporté');
  await expect(status).toContainText('reprendre la disquette');
  const lit = await canvas.screenshot();
  await info.attach('projecteur-allume', { body: lit, contentType: 'image/png' });
  // The picture is on the screen: a visible share of the view changed.
  expect(await changed(page, dark, lit)).toBeGreaterThan(0.01);
  // The same projection in the economy profile: the clue is never removed.
  await setProfile(page, 'eco');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  await expect(canvas).toHaveAttribute('data-projections', /slide/);
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-projection', 'off');
  await expect(status).toContainText('Module transporté');
  await expect(status).toContainText('insérer la disquette');
});
