// Lot PROJ-1 (greg 2026-12-21, docs/135) : l’outil « Projecteurs » pose un appareil qui projette
// aussitôt ; image, animation, aspect, largeur et commande se règlent dans l’inspecteur.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('projecteur : posé, il projette une image ; animation, autre aspect, puis sur commande (PROJ-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Projecteurs');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model^="projector:"]')).toHaveCount(7);
  await expect(side.locator('[data-equipment-model="kit:projection-screen"], [data-equipment-model="kit:tripod-canvas"]')).toHaveCount(2);
  await side.locator('[data-equipment-model="projector:desk-projector"]').press('Enter');
  const id = (await view.getAttribute('data-edit-selection'))!;
  expect(id).not.toBe('');
  const picture = page.locator('[data-screen-section]');
  const section = page.locator('[data-projector-section]');
  await expect(picture.locator('[data-screen-show]')).toHaveValue('image');
  await expect(section.locator('[data-projection-where]')).toContainText('Image de');
  await expect(view).toHaveAttribute('data-projectors', new RegExp(id));

  // An animation of the engine, said in the list of the tool.
  await picture.locator('[data-screen-show]').selectOption('clip');
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toContainText('Animation :');

  // Another look: same picture, same settings.
  await section.locator('[data-projector-model]').selectOption('film-projector');
  await expect(section.locator('[data-projector-model]')).toHaveValue('film-projector');
  await expect(picture.locator('[data-screen-show]')).toHaveValue('clip');
  await section.locator('[data-projector-format]').selectOption('4:3');
  await expect(section.locator('[data-projector-format]')).toHaveValue('4:3');

  // On command: it goes to Orchestrer like any commanded object; the Lab still shows its picture.
  await section.locator('[data-projector-power]').selectOption('signal');
  await expect(section.locator('[data-projector-power]')).toHaveValue('signal');
  await expect(view).toHaveAttribute('data-projectors', new RegExp(id));
  await page.screenshot({ path: test.info().outputPath('projecteur.png') });
});

/** Share of the wall that is bright: in this dark room only the picture is, and no control of the view lies over it. */
async function brightShare(page: Page) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(canvas.width * 0.52, canvas.height * 0.18, canvas.width * 0.2, canvas.height * 0.32).data;
    let bright = 0;
    for (let i = 0; i < pixels.length; i += 4) if (Math.max(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!) > 190) bright++;
    return bright / (pixels.length / 4);
  }, shot);
}

test('projecteur : une caisse devant la lentille coupe une partie de l’image (PROJ-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/projecteur-ombre') as ReturnType<typeof fixtureRoom> & { entities: { id: string; position: number[] }[] };
  const view = page.locator('canvas[data-robot-model]');
  const crate = room.entities.find(item => item.id === 'caisse')!;
  // Out of the beam first, then in it: the same objects on the picture both times.
  const [x, y, z] = crate.position;
  crate.position = [-3.5, y!, 2];
  await openTestRoom(page, room, { atelier: 'construire' });
  await expect(view).toHaveAttribute('data-projectors', /projecteur:north@/);
  await page.waitForTimeout(500);
  const clear = await brightShare(page);
  expect(clear).toBeGreaterThan(0.05);
  crate.position = [x!, y!, z!];
  await openTestRoom(page, room, { atelier: 'construire' });
  await expect(view).toHaveAttribute('data-projector-shadows', /^[1-9]/);
  await expect.poll(() => brightShare(page), { timeout: 15_000 }).toBeLessThan(clear * 0.9);
  expect(await brightShare(page)).toBeGreaterThan(clear * 0.2);
  await page.screenshot({ path: test.info().outputPath('ombre.png') });
  // R-01 in the beam, the crate out: its head and its neck stand in the light too.
  crate.position = [-3.5, y!, 2];
  await openTestRoom(page, { ...room, spawn: [0, 0, 0.6] }, { atelier: 'construire' });
  await expect.poll(() => brightShare(page), { timeout: 15_000 }).toBeLessThan(clear * 0.97);
  await page.screenshot({ path: test.info().outputPath('ombre-robot.png') });
});
