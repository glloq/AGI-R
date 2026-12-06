// Gestes de R-01 (docs/36 § 12) : composés dans « Animer » › Robot › Gestes (une pose par clé, vue
// sur le robot dès qu'on bouge un curseur), joués par l'action « Geste » d'une animation : dans
// l'aperçu de l'atelier, puis en jeu.
import { expect, test } from '@playwright/test';
import { switchMode } from './helpers';

test('Animer : composer un geste de R-01, le voir sur le robot, le jouer dans une animation et en jeu', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.on('dialog', dialog => void dialog.accept());
  page.setDefaultTimeout(15_000);
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();

  // A new gesture from the « Salut » template: the first key (rest) is shown on the robot.
  const section = page.locator('[data-anim-gestures]');
  await expect(section).toHaveAttribute('data-anim-gestures', '0');
  await page.locator('[data-anim-gesture-new]').click();
  await expect(section).toHaveAttribute('data-anim-gestures', '1');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,0,0');
  // « Cadrer R-01 »: the view of the preview goes on the robot.
  await section.locator('[data-anim-gesture-frame]').click();
  await expect(page.locator('.anim-view')).toHaveAttribute('data-view', 'robot');
  // The second key: head leaning, looking up.
  await section.locator('[data-anim-gesture-key="1"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '0,10,15');
  // A slider moves the robot at once, and writes the key when released.
  await section.locator('[data-key="gesture.ch.yaw"]').fill('45');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', '45,10,15');
  await expect(page.locator('[data-anim-message]')).toContainText('Tête : tourner');
  // A key added after it keeps the pose.
  await section.locator('[data-anim-gesture-key-add]').click();
  await expect(section.locator('[data-anim-gesture-key]')).toHaveCount(6);
  await expect(section.locator('[data-anim-gesture-key="2"]')).toHaveAttribute('aria-pressed', 'true');

  // An animation of the robot that makes the gesture.
  await page.locator('[data-anim-robot-new]').click();
  await page.locator('[data-anim-robot-add="gesture"]').click();
  await expect(page.locator('[data-anim-robot-row][data-do="gesture"]')).toHaveCount(1);
  // Half a second into the animation (in the game, after the level's first image).
  const when = page.locator('[data-anim-robot-row][data-do="gesture"] [data-key="robot.0.t"]');
  await when.fill('0.5');
  await when.press('Enter');
  await expect(page.locator('[data-anim-robot-row][data-do="gesture"] [data-key="robot.0.t"]')).toHaveValue('0.5');
  // The inspector shows the action and its track first: the animation's settings are folded below.
  const settings = page.locator('[data-anim-clip-settings]');
  if (!await settings.evaluate(element => (element as HTMLDetailsElement).open)) await settings.locator('summary').click();
  await settings.locator('[data-key="clip.autoplay"]').check();

  // Previewed from the timeline: the robot of the view makes the gesture, then rests.
  await page.locator('[data-anim-tab="timeline"]').click();
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest');
  await page.locator('[data-anim-go="start"]').click();
  await page.locator('[data-anim-go="play"]').click();
  await expect(canvas).not.toHaveAttribute('data-edit-robot-pose', 'rest');
  await expect(canvas).toHaveAttribute('data-edit-robot-pose', 'rest', { timeout: 15_000 });

  // In the game: the clip starts with the level, R-01 plays the gesture among its moods.
  await switchMode(page);
  await expect(canvas).toHaveAttribute('data-robot-mood', 'gesture', { timeout: 15_000 });
  await expect(canvas).not.toHaveAttribute('data-robot-mood', 'gesture', { timeout: 15_000 });
});
