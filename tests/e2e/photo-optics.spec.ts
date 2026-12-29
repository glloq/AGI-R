// Optique photographique (docs/27) : disquettes photo, photo d'une projection.
import { expect, test, type Page } from '@playwright/test';
import { aim, approachPrompt, east, face, fixtureRoom, followSignals, handy, openTestRoom, robotPosition, ROOM_SCHEMA_VERSION, selectEntity, signalState, stationFrame, turnSteps, west } from './helpers';
import { hooks } from './ui';

/** Heading from the robot towards a floor point. */
async function headingTo(page: Page, x: number, z: number) {
  const here = await robotPosition(page);
  return Math.atan2(-(x - here.x), -(z - here.z));
}

test('disquettes photo : la photo d’auteur ouvre le lecteur, une photo par disquette, protection et annulation', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/photo-floppy'));
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  const at = await stationFrame(page, [0, 0.8]);
  await expect(canvas).toHaveAttribute('data-photo-memory', 'none');
  // The archive floppy holds the author's photo of the cyan plate: carried, it is projected.
  await approachPrompt(page, await headingTo(page, ...at(0.45, 1.35)), 'Disquette ARCHIVE');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photo-memory', 'kept');
  await expect(canvas).toHaveAttribute('data-projected-photo', 'memory');
  await face(page, await headingTo(page, ...at(1.25, 0.8)));
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  await expect(page.locator('[data-trace]')).toContainText('photo-lock-1-door · actif');
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'off');
  // The blank floppy: the robot then carries two, and chooses which one it works with.
  await approachPrompt(page, await headingTo(page, ...at(-0.45, 1.35)), 'Disquette photo vierge');
  await page.keyboard.press('e');
  const keep = page.locator('[data-photo-memorize]');
  const next = page.locator('[data-photo-tool="next-disk"]');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.locator('[data-robot-shutter]').click();
  await expect(canvas).toHaveAttribute('data-photos', '1');
  // The archive is write-protected: recording refused, said on the button.
  await expect(keep).toBeDisabled();
  await expect(keep).toContainText('Protégée');
  await next.click();
  await expect(keep).toBeEnabled();
  await keep.click();
  await expect(canvas).toHaveAttribute('data-photo-disk', /photo-floppy.*blank|blank/);
  await expect(canvas).toHaveAttribute('data-projected-photo', 'memory');
  // A second photo replaces the first on the floppy; one undo brings it back.
  await page.locator('[data-robot-shutter]').click();
  await expect(canvas).toHaveAttribute('data-photos', '2');
  await keep.click();
  const undo = page.locator('[data-photo-tool="undo-memory"]');
  await expect(undo).toBeVisible();
  await undo.click();
  await expect(undo).toBeHidden();
  await expect(page.locator('[data-photo-tool="undo-last"]')).toBeVisible();
});

test('photo d’une projection : la photo de A projetée sur B garde l’image A et se cale sur l’écran C', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/photo-recursive'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-imported-textures', /^[1-9]/);
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await expect(canvas).toHaveAttribute('data-photo-images', 'img-share-4-a');
  await page.keyboard.press('KeyQ');
  await aim(page, east);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection-snap', /cipher-1-image-b$/);
  // Photo of the projection: screen B and, projected on it, image A.
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '2');
  await expect(canvas).toHaveAttribute('data-photo-images', /img-share-4-b/);
  await expect(canvas).toHaveAttribute('data-photo-images', /img-share-4-a/);
  // Projected on screen C, the new photo is held there: it still holds image A.
  await page.keyboard.press('KeyQ');
  await aim(page, west);
  await expect(canvas).toHaveAttribute('data-projection-snap', /image-c$/);
});

test('disquette photo de la campagne : sa photo survit au rechargement du navigateur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 60_000);
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-checkpoint]')).toHaveText(/Nouvelle visite|Progression restaurée/);
  await canvas.focus();
  await approachPrompt(page, await headingTo(page, -1.6, 2.2), 'Disquette photo');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photo-memory', 'ready');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.locator('[data-photo-memorize]').click();
  await expect(canvas).toHaveAttribute('data-photo-memory', 'kept');
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  await page.reload();
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
  // The floppy is still carried and still holds the photo (PNG read back from IndexedDB).
  await expect(canvas).toHaveAttribute('data-photo-memory', 'kept');
  await expect(canvas).toHaveAttribute('data-photo-disk', 'photo-floppy');
  await expect(page.locator('button[data-photo-slot="memory"]')).toBeVisible();
  await canvas.focus();
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
});

test('Studio : une disquette photo reçoit une photo d’auteur et une protection en écriture', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/photo-floppy'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.editer).click();
  await selectEntity(page, 'photo-floppy-1-blank');
  const panel = page.locator('[data-panel="right"]');
  await panel.getByLabel('Photo enregistrée').selectOption('img-moire-7-a');
  // Each field applies on its own (docs/34): no « Apply » button.
  await panel.getByLabel('Code lu par un lecteur photo').fill('trame-a');
  await panel.getByLabel('Code lu par un lecteur photo').press('Tab');
  await panel.getByLabel('Protégée en écriture').check();
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  const room = JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  const disk = room.entities.find((entity: { id: string }) => entity.id === 'photo-floppy-1-blank').mechanism.disk;
  expect(disk).toMatchObject({ kind: 'photo', photo: { image: 'img-moire-7-a', code: 'trame-a' }, writeProtected: true });
});

test('photo et miroir : la photo réfléchie atteint le lecteur caché, deux miroirs allument le capteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const gpuErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader|GL_INVALID/i.test(message.text())) gpuErrors.push(message.text());
  });
  await openTestRoom(page, handy(fixtureRoom('salles/photo-mirror'), 'photo-mirror-1-lever', -0.34, -0.05));
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  const at = await stationFrame(page, [0, 0.8]);
  // Photo of the cyan plate, east of the robot.
  await face(page, east);
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photo-code', 'cyan-mirror');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  // The mirror, north: on its first detent it sends the photo back; the lever sets it.
  await face(page, await headingTo(page, ...at(-0.34, 0.75)));
  await expect(page.locator('[data-status]')).toContainText('Levier du miroir');
  await turnSteps(page, 1);
  await aim(page, 0, 0.03);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projections', /^direct;[a-z0-9-]*mirror$/);
  await expect(page.locator('[data-trace]')).toContainText('door · actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/photo-mirror.png` });
  // Two mirrors: the projector-sensitive sensor lights up.
  await openTestRoom(page, handy(fixtureRoom('salles/photo-double-mirror'), 'photo-double-mirror-1-lever', 0.34, -0.05));
  await canvas.focus();
  const second = await stationFrame(page, [0, 0.6]);
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', /[1-9]/);
  await page.keyboard.press('KeyQ');
  await face(page, await headingTo(page, ...second(0.34, 0.55)));
  await expect(page.locator('[data-status]')).toContainText('Levier du miroir B');
  await turnSteps(page, 1);
  await aim(page, 0, 0.03);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projections', /^direct;[a-z0-9-]*mirror-a;[a-z0-9-]*mirror-a>[a-z0-9-]*mirror-b$/);
  await expect(page.locator('[data-trace]')).toContainText('sensor · actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/photo-double-mirror.png` });
  expect(gpuErrors).toEqual([]);
});

test('Studio : un capteur de lumière propose « voit le projecteur du robot »', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/photo-double-mirror'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.editer).click();
  await selectEntity(page, 'photo-double-mirror-1-sensor');
  const option = page.locator('[data-panel="right"] input[data-field="projector"]');
  await expect(option).toBeChecked();
  await expect(page.locator('[data-panel="right"] input[data-field="robotLamp"]')).not.toBeChecked();
});

test('lentilles : le laser se concentre au foyer, la photo s’étire par la lentille cylindrique', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const gpuErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader|GL_INVALID/i.test(message.text())) gpuErrors.push(message.text());
  });
  await openTestRoom(page, fixtureRoom('salles/lens-convergent'));
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  const at = await stationFrame(page, [0.6, 1.2]);
  await face(page, await headingTo(page, ...at(0.35, 1.3)));
  await expect(page.locator('[data-status]')).toContainText('Interrupteur du laser');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('laser · actif');
  await approachPrompt(page, 0, 'Levier de la lentille');
  await turnSteps(page, 1);
  await expect(page.locator('[data-trace]')).toContainText('door · actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/lens-convergent.png` });
  // Cylindrical lens: the photo stretched across lights both side sensors.
  await openTestRoom(page, handy(fixtureRoom('salles/lens-cylinder'), 'lens-cylinder-1-lever', 0.34, -0.1));
  await canvas.focus();
  const cylinder = await stationFrame(page, [0, 1.0]);
  await face(page, await headingTo(page, ...cylinder(0.34, 0.9)));
  await expect(page.locator('[data-status]')).toContainText('Levier de la lentille');
  await turnSteps(page, 1);
  await aim(page, 0, 0.03);
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-transition', 'done');
  await page.keyboard.press('e');
  // The state of the view goes with a failure: a photo refused, a capture that failed or a view that
  // is not the robot's all leave the same counter at 0.
  // A slow runner draws this photo in a little over 10 s: the counter read 1 just after the wait gave up.
  await expect(canvas).toHaveAttribute('data-photos', /[1-9]/, { timeout: process.env.CI ? 30_000 : 5_000 }).catch(async (error: Error) => {
    const state = await canvas.evaluate(element => JSON.stringify((element as HTMLElement).dataset));
    throw new Error(`${await page.locator('[data-status]').textContent()}\n${state}\n${gpuErrors.join('\n')}\n${error.message}`);
  });
  await page.keyboard.press('KeyQ');
  await aim(page, 0, 0.03);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projections', /^direct;[a-z0-9-]*lens$/);
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/lens-cylinder.png` });
  expect(gpuErrors).toEqual([]);
});

test('filtre partiel, diaphragme et matrice photosensible', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const gpuErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader|GL_INVALID/i.test(message.text())) gpuErrors.push(message.text());
  });
  const canvas = page.locator('canvas[data-robot-model]');
  const photoNorth = async () => {
    await canvas.focus();
    await aim(page, 0, 0.03);
    await page.keyboard.press('KeyQ');
    await expect(canvas).toHaveAttribute('data-view-transition', 'done');
    await page.keyboard.press('e');
    await expect(canvas).toHaveAttribute('data-photos', /[1-9]/);
    await page.keyboard.press('KeyQ');
    await aim(page, 0, 0.03);
    await page.keyboard.press('p');
    await expect(canvas).toHaveAttribute('data-projection', 'visible');
  };
  await openTestRoom(page, fixtureRoom('salles/photo-filter'));
  await photoNorth();
  await expect(canvas).toHaveAttribute('data-projections', /^direct;[a-z0-9-]*filter$/);
  await expect(page.locator('[data-trace]')).toContainText('door · actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/photo-filter.png` });
  await openTestRoom(page, handy(fixtureRoom('salles/photo-matrix'), 'photo-matrix-1-lever', 0.34, -0.05));
  // While the robot aims, its beam sweeps the sensors of the station next door: their lines fill
  // the twelve-line trace and push the door's line out (one run in four). Follow each state instead.
  await followSignals(page);
  await photoNorth();
  const at = await stationFrame(page, [0, 1.0]);
  await face(page, await headingTo(page, ...at(0.34, 0.95)));
  await expect(page.locator('[data-status]')).toContainText('Levier du diaphragme');
  await turnSteps(page, 1);
  await aim(page, 0, 0.03);
  await expect.poll(() => signalState(page, 'matrix-1-door')).toBe('actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/photo-matrix.png` });
  expect(gpuErrors).toEqual([]);
});

test('séparateur et prisme : deux détecteurs à la fois, les couleurs du laser séparées', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const canvas = page.locator('canvas[data-robot-model]');
  for (const scene of ['beam-splitter', 'optical-prism']) {
    await openTestRoom(page, fixtureRoom(`salles/${scene}`));
    await canvas.focus();
    const at = await stationFrame(page, [0.6, 1.2]);
    await face(page, await headingTo(page, ...at(0.35, 1.3)));
    await expect(page.locator('[data-status]')).toContainText('Interrupteur du laser');
    await page.keyboard.press('e');
    await approachPrompt(page, await headingTo(page, ...at(0.6, 0.6)), /E · Levier du (séparateur|prisme)/);
    await turnSteps(page, 1);
    await expect(page.locator('[data-trace]')).toContainText('door · actif');
    if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/${scene}.png` });
  }
});

test('banc optique : cardan sur deux axes et chariot de lentille sur le rail', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const canvas = page.locator('canvas[data-robot-model]');
  await openTestRoom(page, fixtureRoom('salles/optical-bench'));
  await canvas.focus();
  const at = await stationFrame(page, [0, 1.5]);
  await approachPrompt(page, await headingTo(page, ...at(-0.65, 0.75)), 'E · Interrupteur du laser');
  await page.keyboard.press('e');
  await approachPrompt(page, await headingTo(page, ...at(0.3, 0.8)), 'E · Levier du cardan (tourner)');
  await turnSteps(page, 1);
  await approachPrompt(page, await headingTo(page, ...at(0.75, 0.8)), 'E · Levier du cardan (incliner)');
  await turnSteps(page, 1);
  await approachPrompt(page, await headingTo(page, ...at(-0.25, 0.8)), 'E · Manivelle du chariot');
  await turnSteps(page, 2);
  await expect(page.locator('[data-trace]')).toContainText('door · actif');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/optical-bench.png` });
});
