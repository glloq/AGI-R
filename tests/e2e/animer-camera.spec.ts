// La caméra d'une cinématique se manipule dans la vue (lot CAMERA-1, docs/144) : elle arrive prise,
// ses flèches la déplacent et « Poser une clé » l'enregistre, comme pour un objet ; on la pilote en regardant par elle ; « Viser »
// lui fait garder un objet au centre ; l'aperçu montre son image.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openFiles, openTestRoom } from './helpers';
import { hooks } from './ui';

interface Shot { t: number; view?: { position: number[]; target: number[]; follow?: string; ride?: string } }
async function exported(page: Page) {
  const dialog = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await dialog.locator('[data-room-export]').click();
  const stream = await (await pending).createReadStream();
  const parts: Buffer[] = [];
  for await (const part of stream) parts.push(part as Buffer);
  await dialog.locator(hooks.fermer).click();
  const room = JSON.parse(Buffer.concat(parts).toString()) as { animations: { clips: { tracks: { type: string; path: string; shots: Shot[] }[] }[] } };
  return room.animations.clips.at(-1)!.tracks.find(track => track.type === 'camera')!;
}

test('cinématique : prendre la caméra, la déplacer, la piloter et lui faire viser un objet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/mouvements'), { atelier: 'animer', edit: true });
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  const canvas = page.locator('canvas[data-robot-model]');
  const message = page.locator('[data-anim-message]');
  const frame = page.locator('.anim-camera-frame');
  const seek = async (seconds: number) => {
    await page.locator('[data-anim-time]').fill(String(seconds));
    await page.locator('[data-anim-time]').press('Enter');
  };
  /** Where a part of the gizmo is taken on screen. */
  const grip = async (part: string) => {
    const spots = (await frame.getAttribute('data-camera-gizmo'))!;
    return spots.split(';').find(spot => spot.startsWith(`${part}:`))!.slice(part.length + 1).split(',').map(Number) as [number, number];
  };

  // The new cinematic has its own camera, already taken, and its picture in the corner.
  await page.locator('[data-left-tab="animations"]').click();
  await page.locator('[data-anim-new-usage="cinematic"]').click();
  await expect(page.locator('[data-camera="hold"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-edit-gizmo', /^move/);
  await expect(frame).toBeVisible();
  await expect(canvas).toHaveAttribute('data-camera-inset', /,/);

  // Its green arrow at 1 s: the camera goes up, its place waits, « Poser une clé » writes it.
  await seek(1);
  const [x, y] = await grip('y');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 20, { steps: 4 });
  await page.mouse.move(x, y - 40, { steps: 4 });
  await page.mouse.up();
  await expect(message).toContainText('Caméra déplacée, en attente');
  await expect(page.locator('[data-anim-key]')).toHaveClass(/is-waiting/);
  await page.locator('[data-anim-key]').click();
  await expect(message).toContainText('1 clé(s) posée(s) à 1 s');
  let track = await exported(page);
  expect(track.path).toBe('flow');
  expect(track.shots.map(shot => shot.t)).toEqual([0, 1]);
  const raised = track.shots[1]!.view!;
  expect(raised.position[1]).toBeGreaterThan(0);

  // Undo takes the whole move back in one step, redo gives it again.
  await page.locator('[data-edit-undo]').click();
  expect((await exported(page)).shots).toHaveLength(1);
  await page.locator('[data-edit-redo]').click();
  expect((await exported(page)).shots).toHaveLength(2);

  // Looking through it: a drag turns it on the spot, and leaves the editor's own view alone.
  await seek(2);
  await page.locator('[data-camera="through"]').click();
  await expect(frame).toBeHidden();
  const stage = (await canvas.boundingBox())!;
  const [cx, cy] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy, { steps: 4 });
  await page.mouse.move(cx + 120, cy, { steps: 4 });
  await page.mouse.up();
  await expect(message).toContainText('Caméra tournée, en attente');
  await page.keyboard.press('Enter');
  await expect(message).toContainText('1 clé(s) posée(s) à 2 s');
  // Given up with Escape, a move leaves nothing behind.
  await page.mouse.wheel(0, -200);
  await expect(message).toContainText('Caméra avancée ou reculée, en attente');
  await page.keyboard.press('Escape');
  await expect(message).toContainText('Pose abandonnée');
  await page.locator('[data-camera="through"]').click();
  track = await exported(page);
  expect(track.shots[2]!.view!.position).toEqual(raised.position);
  expect(track.shots[2]!.view!.target).not.toEqual(raised.target);

  // « Vise » R-01 at 3 s, then rides with it: the settings of the inspector write the key too.
  await seek(3);
  await page.locator('[data-key="camera.aim"]').selectOption('thing:robot');
  await expect(message).toContainText('La caméra suit R-01 du regard, en attente');
  await page.keyboard.press('Escape');
  // With « Auto », each change writes its key at once.
  await page.locator('[data-anim-autokey]').check();
  await page.locator('[data-key="camera.aim"]').selectOption('thing:robot');
  await expect(message).toContainText('La caméra suit R-01 du regard : clé posée à 3 s');
  await page.locator('[data-key="camera.ride"]').selectOption('robot');
  await expect(message).toContainText('clé changée à 3 s');
  // « Viser » waits for a click in the view; Escape gives it up.
  await page.locator('[data-camera="aim"]').click();
  await expect(page.locator('[data-camera="aim"]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-camera="aim"]')).toHaveAttribute('aria-pressed', 'false');
  track = await exported(page);
  expect(track.shots.map(shot => shot.t)).toEqual([0, 1, 2, 3]);
  expect(track.shots[3]!.view).toMatchObject({ follow: 'robot', ride: 'robot' });

  // Leaving « Animer » takes the camera's marks away.
  await page.locator('[data-atelier-build]').click();
  await expect(frame).toBeHidden();
  await expect(canvas).toHaveAttribute('data-camera-inset', 'off');
});
