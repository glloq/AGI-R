// Atelier « Personnages » (docs/238) : la liste, la fiche, les mêmes données que Construire, un seul atelier ouvert.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

const DOG = 'chien-hall';
/** Opens a fold of the right panel. */
/** Opens the group a movement is folded in, when the list is a long one. */
const reach = async (page: Page, hook: string) => page.locator(`[data-character-moves] ${hook}`).first().evaluate(node => { const lines = node.closest<HTMLElement>('.char-group-lines'); if (lines?.hidden) lines.previousElementSibling!.querySelector<HTMLElement>('[data-character-group]')!.click(); });
const unfold = async (page: Page, key: string) => { const fold = page.locator(`[data-character-fold="${key}"]`); if (!(await fold.evaluate(node => (node as HTMLDetailsElement).open))) await fold.locator('summary').first().click(); };

test('Personnages : le chien seul, ses mouvements d’origine et les vôtres, puis leurs déclencheurs dans Construire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  // The dog, CLERK and the vacuum cleaner of Complexe's hall, validated since (docs/178).
  await openTestRoom(page, fixtureRoom('salles/personnages-accueil'), { atelier: 'personnages' });
  const mode = page.locator(hooks.atelier.personnages);
  await expect(mode).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await expect(page.locator('[data-atelier-build]')).toHaveAttribute('aria-pressed', 'false');
  // Seven names on one line of the header at 1366 px.
  const bar = await page.locator(hooks.ateliers).boundingBox();
  expect(bar!.height).toBeLessThan(60);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  const list = page.locator('[data-character-list]');
  const sheet = page.locator('[data-character-sheet]');
  await list.locator('[data-character="@robot"]').click();
  await expect(sheet.locator('[data-robot-settings]')).toBeVisible();
  // The sheet holds in its panel, and the header on one line in narrower windows too,
  // whatever the font of the machine (the CI has a wider one than most).
  expect(await sheet.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  for (const width of [1366, 1280, 1024]) {
    await page.setViewportSize({ width, height: 768 });
    await expect.poll(async () => (await page.locator('.studio-top').boundingBox())!.height, { message: `${width} px` }).toBeLessThan(60);
  }
  await page.setViewportSize({ width: 1366, height: 768 });

  // Alone in the view.
  const masked = async () => Number(await page.locator('canvas[data-edit-hidden]').first().getAttribute('data-edit-hidden'));
  await list.locator(`[data-character="${DOG}"]`).click();
  await expect(list.locator(`[data-character="${DOG}"]`)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(masked).toBeGreaterThan(5);

  // Its walk, of the game; then the author's version, pose by pose, and back.
  const walk = page.locator('[data-character-built="goes"]'), steps = page.locator('[data-anim-step]');
  await expect(walk).toHaveAttribute('aria-pressed', 'true');
  await expect(steps).toHaveCount(0);
  await sheet.locator('[data-character-modify]').click();
  await expect(walk).toHaveAttribute('data-own', /.+/);
  await expect(steps).toHaveCount(9);
  await steps.nth(2).click();
  await page.locator('[data-anim-step-add]').click();
  await expect(steps).toHaveCount(10);
  await expect(steps.nth(3)).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-anim-step-remove]').click();
  await expect(steps).toHaveCount(9);
  await sheet.locator('[data-character-figure="width"]').fill('60');
  await expect(sheet.locator('[data-character-figure="width"]')).toHaveValue('60');
  await sheet.locator('[data-character-figure="pace"]').fill('2');
  await expect(sheet.locator('[data-character-figure="pace"]')).toHaveValue('2');
  await sheet.locator('[data-character-move-remove]').click();
  await expect(walk).not.toHaveAttribute('data-own', /.+/);
  await expect(steps).toHaveCount(0);

  // Its degrees of freedom: a limit of its own, kept within its model, one step of the history.
  await unfold(page, 'freedom');
  const more = page.locator('[data-character-more]');
  const limit = more.locator('[data-character-limit="tete-penche:to"]');
  await expect(limit).toHaveValue('30');
  await limit.fill('90');
  await limit.press('Enter');
  await expect(limit).toHaveValue('30');
  await limit.fill('12');
  await limit.press('Enter');
  await expect(more.locator('[data-character-joint="tete-penche"]')).toHaveAttribute('data-limited', '');
  await more.locator('[data-character-sweep="tete-penche"]').click();
  await page.locator('[data-edit-undo]').click();
  await expect(limit).toHaveValue('30');
  await page.locator('[data-edit-redo]').click();
  await expect(limit).toHaveValue('12');

  // Its animations by role: the one of its route, and a new one, on the sliders of its joints.
  const moves = page.locator('[data-character-move]');
  await expect(moves).toHaveCount(2);
  await page.locator('[data-character-move="chien-ecoute"]').click();
  await expect(page.locator('[data-character-move-role]')).toHaveValue('move');
  await expect(page.locator('[data-character-move-starts]')).toContainText('au point 1');
  // The slider stops where the joint does.
  expect(Number(await page.locator('[data-anim-joint="tete-penche"]').getAttribute('max'))).toBeCloseTo(0.7, 3);
  await page.locator('[data-character-move-new="action"]').click();
  await expect(moves).toHaveCount(3);
  await page.locator('[data-character-move-name]').fill('Danse à lui');
  await page.locator('[data-character-move-name]').press('Enter');
  await page.locator('[data-anim-joints] [data-anim-gestures]').selectOption('dance');
  await expect(steps).not.toHaveCount(0);
  await page.locator('[data-character-move-role]').selectOption('behaviour');
  await expect(page.locator('[data-character-move-starts]')).toHaveAttribute('data-character-move-starts', '0');

  // What starts it: the inspector of « Construire », beside its points; and back to the animation.
  await page.locator('[data-character-build]').click();
  await expect(mode).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(masked).toBeLessThan(5);
  const stage = (key: string) => page.locator(`[data-object-settings] [data-character-moment="${key}"]`);
  await expect(page.locator('[data-object-settings] [data-puppet-gestures="companion"]')).toBeVisible();
  await expect(stage('0')).toHaveValue('chien-ecoute');
  await stage('home').selectOption({ label: 'Danse à lui' });
  await page.locator('[data-object-settings] [data-character-moment-open="home"]').click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-character-move-starts]')).toContainText('à son départ');
});

test('Personnages : deux ateliers demandés coup sur coup, le dernier s’ouvre seul ; le test rend l’écran au jeu', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=vide&edit=1');
  await expect(page.locator(hooks.tester)).toBeVisible({ timeout: 40_000 });
  await page.evaluate(([first, last]) => {
    document.querySelector<HTMLElement>(first!)!.click();
    document.querySelector<HTMLElement>(last!)!.click();
  }, [hooks.atelier.animer, hooks.atelier.personnages]);
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  await expect(page.locator(hooks.atelier.animer)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-character-sheet]')).toBeVisible();
  await page.locator(hooks.tester).click();
  await expect(page.locator(hooks.editer)).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-character-sheet]')).toBeHidden();
  await page.locator(hooks.editer).click();
  await expect(page.locator('[data-character-sheet]')).toBeVisible({ timeout: 30_000 });
});

test('Personnages : un mode de plus, ce qu’il y joue et ses degrés de liberté, puis ce qui l’y amène dans Construire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  // The dog, CLERK and the vacuum cleaner of Complexe's hall, validated since (docs/178).
  await openTestRoom(page, fixtureRoom('salles/personnages-accueil'), { atelier: 'personnages' });
  const list = page.locator('[data-character-list]'), sheet = page.locator('[data-character-more]'), modes = page.locator('[data-character-moves] [data-character-mode]');
  const own = (hook: string) => page.locator(`[data-character-sheet] ${hook}, [data-character-more] ${hook}`);
  await expect(list.locator('[data-character="@robot"]')).toBeVisible({ timeout: 40_000 });

  // How it behaves and what it plays at each moment, here too; nothing of its way.
  await list.locator('[data-character="clerk-guichet"]').click();
  await page.locator('[data-character-behaviour="@nature"]').click();
  await page.locator('[data-character-field="range"]').fill('2');
  await expect(page.locator('[data-character-field="range"]')).toHaveValue('2');
  await page.locator('[data-character-behaviour="@moments"]').click();
  // Only the moments that play something; one more is asked for, then chosen.
  const moments = page.locator('[data-character-behaviour-sheet="@moments"]'), had = await moments.locator('[data-puppet-moment]').count();
  await expect(moments.locator('[data-puppet-moment] option:checked', { hasText: 'À sa façon' })).toHaveCount(0);
  await moments.locator('[data-character-moment-add]').selectOption({ index: 1 });
  await expect(moments.locator('[data-puppet-moment]')).toHaveCount(had + 1);
  await expect(moments.locator('[data-puppet-moment]:focus')).toHaveCount(1);

  // The dog of the level has two: what it plays in one is shown there alone.
  await list.locator(`[data-character="${DOG}"]`).click();
  await expect(modes).toHaveCount(3);
  await page.locator('[data-character-moves] [data-character-mode="Content"]').click();
  await expect(page.locator('[data-character-move="chien-boude"]')).toHaveCount(0);
  await page.locator('[data-character-moves] [data-character-mode="Vexé"]').click();
  await unfold(page, 'mode');
  await unfold(page, 'freedom');
  await expect(sheet.locator('[data-character-mode-play="stay"]')).toHaveValue('chien-boude');
  await expect(sheet.locator('[data-character-limit="tete-tourne:to"]')).toHaveValue('15');

  // CLERK has none: « + Humeur » gives it two, the new one opens in full and its name waits; its arm goes less far there.
  await list.locator('[data-character="clerk-guichet"]').click();
  await expect(modes).toHaveCount(0);
  await expect(page.locator('[data-character-move-new="move"]')).toHaveCount(0);
  await page.locator('[data-character-moves] [data-character-mode-add]').click();
  await own('[data-character-mode-name]').fill('Furieux');
  await own('[data-character-mode-name]').press('Enter');
  await expect(page.locator('[data-character-moves] [data-character-mode="Furieux"]')).toHaveAttribute('aria-pressed', 'true');
  // SOUVENIR-1: its mood found again in the next level, under a name; what a test left can be forgotten.
  await expect(own('[data-character-mode-carry-name]')).toHaveCount(0);
  await own('[data-character-mode-carry]').check();
  await own('[data-character-mode-carry-name]').fill('Bras');
  await page.evaluate(() => { localStorage.setItem('agi-r.carried', '{"Bras":"Furieux","Rex":"Ami"}'); });
  await own('[data-character-mode-carry-name]').press('Enter');
  await own('[data-character-mode-forget]').click();
  await expect(own('[data-character-mode-forget]')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('agi-r.carried'))).toBe('{"Rex":"Ami"}');
  await own('[data-character-mode-carry]').uncheck();
  await expect(own('[data-character-mode-carry-name]')).toHaveCount(0);
  const limit = sheet.locator('[data-character-limit="coude-droit:to"]');
  await limit.fill('60');
  await limit.press('Enter');
  await expect(sheet.locator('[data-character-joint="coude-droit"]')).toHaveAttribute('data-limited', '');
  await page.locator('[data-character-moves] [data-character-mode=""]').click();
  await expect(sheet.locator('[data-character-joint="coude-droit"]')).not.toHaveAttribute('data-limited', '');
  await page.locator('[data-character-moves] [data-character-mode="Furieux"]').click();
  await expect(own('[data-character-mode-ways]')).toHaveAttribute('data-character-mode-ways', '0');

  // What brings it there is chosen on the spot, and is the very same line in « Construire ».
  await own('[data-character-passage-add]').click();
  await expect(own('[data-character-mode-ways]')).toHaveAttribute('data-character-mode-ways', '1');
  await own('[data-character-passage-field="who"]').selectOption('~time');
  await own('[data-character-passage-field="figure"]').fill('3');
  await own('[data-character-passage-field="figure"]').press('Enter');
  await own('[data-character-mode-build]').click();
  const build = page.locator('[data-object-settings]');
  await expect(build.locator('[data-character-passage-field="to"]')).toHaveValue('Furieux');
  await expect(build.locator('[data-character-passage-field="figure"]')).toHaveValue('3');
  await build.locator('[data-character-mode="Furieux"]').click();
  await expect(build.locator('[data-puppet-moment]').first().locator('option').first()).toHaveText('Comme dans toutes les humeurs');
});

test('Personnages : un boss fait de zéro sans quitter l’onglet, et R-01 dont les boutons mènent quelque part', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 80_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  // The biggest of them finds its place too in a small room.
  await page.locator('[data-character-add]').click();
  await page.locator('[data-character-cast="kit:pallet-truck"]').click();
  await expect(page.locator('[data-character-list] [data-character][aria-pressed="true"]')).toContainText('Camion autonome');
  await page.locator('[data-character-add]').click();
  await page.locator('[data-character-cast="slime"]').click();
  await expect(page.locator('[data-character-list] [data-character][aria-pressed="true"]')).toHaveText('Slime');
  const sheet = page.locator('[data-character-sheet]'), add = page.locator('[data-character-moves] [data-character-mode-add]');
  // Nothing fires in this level: the laser is given from here.
  await page.locator('[data-character-behaviour="@fight"]').click();
  await sheet.locator('[data-character-fight-laser]').click();
  await expect(sheet.locator('[data-character-fight-laser]')).toHaveCount(0);
  for (const [index, label] of ['Phase 2', 'Vaincu'].entries()) {
    await add.click();
    await expect(sheet.locator('[data-character-mode-name]')).toBeFocused();
    await sheet.locator('[data-character-mode-name]').fill(label);
    await sheet.locator('[data-character-mode-name]').press('Enter');
    await expect(page.locator(`[data-character-moves] [data-character-mode="${label}"]`)).toHaveAttribute('aria-pressed', 'true');
    // A shot is what the new way proposes, from the mood before.
    await sheet.locator('[data-character-passage-add]').click();
    await expect(sheet.locator('[data-character-passage-field="from"] option:checked')).toHaveText(index ? 'Phase 2' : 'Normal');
    await expect(sheet.locator('[data-character-mode-ways] option:checked', { hasText: 'reçoit un tir laser' })).toHaveCount(1);
  }

  await page.locator('[data-character="@robot"]').click();
  await sheet.locator('[data-robot-gesture-new]').evaluate(node => (node as HTMLButtonElement).click());
  await expect(page.locator('[data-character-gesture][aria-pressed="true"]')).toHaveCount(1);
  await page.locator('[data-character-behaviour="@settings"]').click();
  // Its start, its stations, its battery and its falls are the level's: « Construire », on its sheet.
  await expect(sheet.locator('[data-robot-group="start"], [data-robot-group="stations"], [data-robot-group="battery"], [data-robot-group="fall"]')).toHaveCount(0);
  await sheet.locator('[data-robot-build]').click();
  await expect(page.locator(hooks.atelier.construire)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-object-settings]')).toContainText('Stations de recharge');
});

test('Personnages : un slime boss en trois phases tout prêt, et une animation jouée quand on veut depuis Construire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 80_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  // Not in the level yet: put there from the list itself.
  await expect(page.locator('[data-character-cast]')).toHaveCount(0);
  await page.locator('[data-character-add]').click();
  await page.locator('[data-character-cast="slime"]').click();
  await expect(page.locator('[data-character-list] [data-character][aria-pressed="true"]')).toHaveText('Slime');
  await expect(page.locator('[data-character-cast="slime"]')).toHaveCount(0);
  await page.locator('[data-character-mode-ready]').selectOption('boss');
  const chips = page.locator('[data-character-moves] [data-character-mode]');
  await expect(chips).toHaveText(['Toutes', 'Phase 1', 'Phase 2', 'Phase 3', 'Vaincu']);
  await expect(page.locator('[data-character-mode-speed]')).toHaveValue('1.4');
  await chips.last().click();
  // Beaten, it is out of action: nothing of its speed is left to set.
  await expect(page.locator('[data-character-mode-end]')).toHaveValue('beaten');
  await expect(page.locator('[data-character-mode-speed]')).toHaveCount(0);

  // A new animation, named on the spot, that nothing plays yet; the way there opens the right lines.
  await page.locator('[data-character-move-new="reaction"]').click();
  const name = page.locator('[data-character-move-name]');
  await name.fill('Grossit');
  await name.press('Enter');
  await expect(page.locator('[data-character-move][aria-pressed="true"]')).toContainText('Grossit');
  await page.locator('[data-character-move-when]').click();
  const triggers = page.locator('[data-object-settings] [data-character-triggers]');
  await expect(triggers).toBeInViewport({ timeout: 15_000 });
  await triggers.locator('[data-character-play-add]').click();
  await expect(triggers.locator('[data-character-play-field="clip"] option:checked')).toHaveText('Grossit');
  await expect(triggers.locator('[data-character-play]')).toContainText('Vaincu');
  await expect(page.locator('[data-object-settings] [data-character-passage]')).toHaveCount(3);

  // Deleted with what was written to play it.
  await page.locator(hooks.atelier.personnages).click();
  await expect(page.locator('[data-character-move-starts]')).toHaveAttribute('data-character-move-starts', '1');
  await page.locator('[data-character-move-remove]').click();
  await expect(page.locator('[data-character-move]')).toHaveCount(0);
});

test('Personnages : un aspirateur a un trajet à lui quand il est en colère, réglé dans Construire et sur ses points dans la vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 80_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  // The dog, CLERK and the vacuum cleaner of Complexe's hall, validated since (docs/178).
  await openTestRoom(page, fixtureRoom('salles/personnages-accueil'), { atelier: 'personnages' });
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-character="robot-aspirateur-detour"]').click();
  await page.locator('[data-character-mode-ready]').selectOption('angry');
  await page.locator('[data-character-mode-build]').click();
  const sheet = page.locator('[data-object-settings]');
  const way = sheet.locator('[data-character-mode-way]');
  await expect(way).toBeVisible({ timeout: 15_000 });
  await expect(way).toHaveValue('');
  // The three points of its common way, first; then a way traced for this mode alone.
  await way.selectOption('back');
  await sheet.locator('[data-character-mode-trace]').click();
  const view = (await page.locator('canvas:visible').first().boundingBox())!;
  for (const [x, y] of [[0.45, 0.6], [0.55, 0.65]] as const) await page.mouse.click(view.x + view.width * x, view.y + view.height * y);
  await page.locator('[data-way="finish"]').click();
  await expect(way).toHaveValue('back');
  // « Il reste à sa place » is a way too.
  await way.selectOption('home');
  await expect(sheet.locator('[data-character-mode-trace]')).toHaveCount(0);
  await sheet.locator('[data-character-modes] [data-character-mode=""]').click();
  await expect(way).toHaveCount(0);
});

test('Personnages : la conduite de R-01 se règle pour toutes ses formes ou pour une seule', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-character="@robot"]').click();
  const drive = page.locator('[data-robot-group="drive"]:visible'), speed = drive.locator('[data-robot-drive="speed"]');
  await drive.locator(':scope > summary').click();
  await expect(speed).toHaveValue('1');
  await expect(drive).toContainText('1,3 m/s');
  await drive.locator('[data-robot-drive="push"]').fill('2');
  await expect(drive).toContainText('80 kg');
  await drive.locator('[data-robot-drive-reset="push"]').click();
  await expect(drive).toContainText('40 kg');
  await drive.locator('[data-robot-drive-style]').selectOption('lively');
  await expect(speed).toHaveValue('1.3');
  await expect(drive).toContainText('1,69 m/s');
  // One form apart: it starts from the common figures, then goes its own way, and comes back.
  await drive.locator('[data-robot-drive-form="compact"]').click();
  await expect(speed).toHaveValue('1.3');
  await speed.fill('0.5');
  await expect(drive.locator('[data-robot-drive-form="compact"]')).toContainText('•');
  await drive.locator('[data-robot-drive-form=""]').click();
  await expect(speed).toHaveValue('1.3');
  await drive.locator('[data-robot-drive-form="compact"]').click();
  await expect(speed).toHaveValue('0.5');
  await drive.locator('[data-robot-drive-reset="speed"]').click();
  await expect(speed).toHaveValue('1.3');
});

test('Personnages : les réactions et les gestes de R-01 se règlent comme les mouvements des autres', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-character="@robot"]').click();
  await expect(page.locator('[data-character-sheet] [data-robot-settings]')).toBeVisible();
  const list = page.locator('[data-character-moves]'), sheet = page.locator('[data-character-sheet]'), steps = page.locator('[data-anim-steps="gesture"]');
  // One of its own reactions: the original, then the author's version, its steps and the pose of one.
  const victory = list.locator('[data-character-built="victory"]');
  await expect(victory).not.toContainText('modifié');
  await reach(page, '[data-character-built="victory"]');
  await victory.click();
  await expect(steps).toBeHidden();
  await sheet.locator('[data-character-modify]').click();
  await expect(victory).toContainText('modifié');
  await steps.locator('[data-anim-step="2"]').click();
  const pose = page.locator('[data-character-pose="2"]'), turn = pose.locator('[data-character-channel="yaw"]');
  await turn.fill('45');
  await expect(page.locator('canvas[data-edit-robot-pose]')).toHaveAttribute('data-edit-robot-pose', /^45,/);
  await expect(turn).toHaveValue('45');
  const count = await steps.locator('[data-anim-step]').count();
  await steps.locator('[data-anim-step-add]').click();
  await expect(steps.locator('[data-anim-step]')).toHaveCount(count + 1);
  await sheet.locator('[data-character-figure="length"]').fill('3');
  await expect(steps.locator('[data-anim-step]').last()).toContainText('3 s');
  await sheet.locator('[data-character-move-remove]').click();
  await expect(victory).not.toContainText('modifié');
  // docs/245: the side it is played on, kept from one play to the next; nothing to choose where it does not show.
  const side = sheet.locator('[data-character-move-side]');
  await reach(page, '[data-character-built="yes"]');
  await list.locator('[data-character-built="yes"]').click();
  await expect(side).toHaveCount(0);
  await reach(page, '[data-character-built="look-player"]');
  await list.locator('[data-character-built="look-player"]').click();
  await expect(side).toHaveValue('random');
  for (const [value, turned] of [['mirror', /^-\d\d/], ['same', /^\d\d/]] as const) {
    await side.selectOption(value);
    await expect(page.locator('canvas[data-edit-robot-pose]')).toHaveAttribute('data-edit-robot-pose', turned);
    await expect(side).toHaveValue(value);
  }
  // A ready-made gesture, added, then played in place of a reaction.
  await reach(page, '[data-character-template="coucou"]');
  await list.locator('[data-character-template="coucou"]').click();
  await expect(page.locator('[data-character-mode="compact"]')).toHaveCount(0);
  await sheet.locator('[data-character-modify]').click();
  await expect(steps).toContainText('Coucou de la main');
  await sheet.locator('[data-character-instead]').selectOption('answer');
  await expect(list.locator('[data-character-built="answer"]')).toHaveAttribute('data-own', /coucou/);
  // docs/245: the humanoid has its own movements; its version leaves the other shapes alone.
  await page.locator('[data-character-mode="humanoid"]').click();
  await expect(page.locator('canvas[data-edit-robot-form]')).toHaveAttribute('data-edit-robot-form', 'humanoid');
  await reach(page, '[data-character-built="stretch"]');
  await list.locator('[data-character-built="stretch"]').click();
  await sheet.locator('[data-character-modify]').click();
  await expect(list.locator('[data-character-built="stretch"]')).toHaveAttribute('data-own', /.+/);
  await expect(page.locator('canvas[data-edit-robot-form]')).toHaveAttribute('data-edit-robot-form', 'humanoid');
  // Looked for by its name.
  await page.locator('[data-character-move-search]').fill('non');
  await list.locator('[data-character-built="no"]').click();
  await page.locator('[data-character-move-search]').fill('');
  await sheet.locator('[data-character-modify]').click();
  await expect(list.locator('[data-character-built="no"]')).toContainText('modifié');
  await page.locator('[data-character-mode="tall"]').click();
  await expect(list.locator('[data-character-built="no"]')).not.toContainText('modifié');
  await expect(list.locator('[data-character-built="stretch"]')).toHaveCount(0);
  // Its settings are one click away, and another character has its own movements.
  await page.locator('[data-character-behaviour="@settings"]').click();
  await expect(page.locator('[data-character-sheet] [data-robot-settings]')).toBeVisible();
});

test('Personnages : essayer une réaction sur place, puis suivre le personnage pendant le test', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-character="boss"]').click();
  await page.locator('[data-character-trial="shot"]').click();
  const trial = page.locator('[data-character-trial-sheet]');
  await expect(trial.locator('[data-watch-log] [data-kind="mood"]')).toContainText('Phase 2', { timeout: 30_000 });
  await trial.locator('[data-character-trial-end]').click();
  await expect(trial).toHaveCount(0);
  await expect(page.locator('[data-character-move-remove], [data-character-modify]').first()).toBeVisible();
  // The level itself, this character told beside it, then back to its settings.
  await page.locator('[data-character="slime"]').click();
  await page.locator('[data-character-follow]').click();
  const followed = page.locator('[data-test-section="characters"]');
  await expect(followed.locator('[data-test="character"]')).toHaveValue('slime', { timeout: 40_000 });
  await expect(followed.locator('[data-watch-sees]')).toContainText('R-01 est trop loin', { timeout: 40_000 });
  await followed.locator('[data-test="character"]').selectOption('chien');
  await followed.locator('[data-test="character-edit"]').click();
  await expect(page.locator('[data-character="chien"]')).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
});

test('Personnages : son regard et son repos, une variante tirée au hasard, et l’image de chaque étape', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-character="chien"]').click();
  // Its walk of the author: a picture on each step, the timeline folded until it is asked for.
  await page.locator('[data-character-modify]').click();
  await page.locator('[data-character-variant-add]').click();
  await expect(page.locator('[data-character-variants] [data-character-variant]')).toHaveCount(2);
  await expect(page.locator('[data-anim-step-picture]').first()).toHaveAttribute('data-drawn', '', { timeout: 30_000 });
  const body = page.locator('[data-anim-body]');
  await expect(body).toBeHidden();
  await page.locator('[data-anim-steps-fine]').click();
  await expect(body).toBeVisible();
  await page.locator('[data-anim-steps-fine]').click();
  await expect(body).toBeHidden();
  // What it does when nothing happens: chosen, then seen live.
  const nature = page.locator('[data-character-behaviour="@nature"]');
  await nature.click();
  await unfold(page, 'life');
  const life = page.locator('[data-character-life]');
  await expect(life.locator('[data-character-life-play="shake"]')).toBeChecked();
  await life.locator('[data-character-life-play="shake"]').uncheck();
  await expect(nature).toHaveAttribute('title', /1 tic/);
  await life.locator('[data-character-life-watch]').selectOption('slime');
  await expect(nature).toHaveAttribute('title', /suit un objet/);
  await life.locator('[data-character-life-see]').click();
  await expect(page.locator('[data-character-trial-sheet]')).toBeVisible({ timeout: 30_000 });
});

test('Personnages : combat, fin du personnage et schéma de ses humeurs', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await page.locator('[data-character="boss"]').click();
  // Its weak points: one side left out, and a trial that shows the shot turned away.
  const fight = page.locator('[data-character-behaviour="@fight"]'), sheet = page.locator('[data-character-fight]');
  await fight.click();
  await expect(page.locator('[data-character-trial="parry"]')).toHaveCount(0);
  await sheet.locator('[data-character-fight-side="front"]').uncheck();
  await expect(fight).toHaveAttribute('title', /point faible/);
  await expect(page.locator('[data-character-trial="parry"]')).toBeVisible();
  await sheet.locator('[data-character-figure="hits"]').fill('3');
  await expect(fight).toHaveAttribute('title', /3 tirs/);
  await sheet.locator('[data-character-figure="aim"]').fill('2');
  await expect(fight).toHaveAttribute('title', /vise 2 s/);
  // Its life bar, shown by default, is its author's to take away.
  const bar = sheet.locator('[data-character-fight-life]');
  await expect(bar).toBeChecked();
  await bar.uncheck();
  await expect(bar).not.toBeChecked();
  await expect(page.locator('[data-character-fight-beaten]')).toHaveCount(0);
  await sheet.locator('[data-character-fight-reactions]').click();
  await expect(page.locator('[data-character-moment-add] option', { hasText: 'tir encaissé' })).toHaveCount(2);
  // Its moods at a glance; one opens, and it may be out of action there.
  await page.locator('[data-character-behaviour="@map"]').click();
  const map = page.locator('[data-character-map]');
  await expect(map.locator('[data-character-map-mood]')).toHaveCount(4);
  await expect(map).toHaveAttribute('data-character-map', '3');
  await map.locator('[data-character-map-mood="Phase 1"]').click();
  await expect(page.locator('[data-character-moves] [data-character-mode="Phase 1"]')).toHaveAttribute('aria-pressed', 'true');
  const end = page.locator('[data-character-mode-end]');
  await expect(end).toHaveValue('');
  await end.selectOption('asleep');
  await expect(end).toHaveValue('asleep');
  await expect(page.locator('[data-character-built="sleep"]')).toHaveAttribute('data-own', /.+/);
  await page.locator('[data-edit-undo]').click();
  await expect(end).toHaveValue('');
  await expect(page.locator('[data-character-built="sleep"]')).not.toHaveAttribute('data-own', /.+/);
});

test('Personnages : un modèle de caractère, sa vue et son ouïe, une étape sonore, une copie et sa mémoire', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=personnages&edit=1&atelier=personnages');
  await expect(page.locator(hooks.atelier.personnages)).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  const list = page.locator('[data-character-moves]'), sheet = page.locator('[data-character-sheet]');
  await page.locator('[data-character="boss"]').click();
  await page.locator('[data-character-behaviour="@nature"]').click();
  await sheet.locator('[data-character-temper]').selectOption('fierce');
  await expect(sheet.locator('[data-character-senses]')).toHaveAttribute('data-character-senses', '10:10');
  // Changed by hand, it is its author's again.
  await sheet.locator('[data-character-figure="hears"]').fill('4');
  await expect(sheet.locator('[data-character-senses]')).toHaveAttribute('data-character-senses', '10:4');
  await expect(sheet.locator('[data-character-temper]')).toHaveValue('');
  // CLERK hears too, and may play something else than its call for silence.
  await page.locator('[data-character="clerk"]').click();
  await page.locator('[data-character-behaviour="@nature"]').click();
  await sheet.locator('[data-character-temper]').selectOption('guard');
  await expect(sheet.locator('[data-character-senses]')).toHaveAttribute('data-character-senses', '3:5');
  await page.locator('[data-character="boss"]').click();
  // A movement of the last phase: a sound on a step, then a copy for the other slime.
  await list.locator('.char-modes button', { hasText: 'Phase 3' }).click();
  await list.locator('[data-character-built="rests"]').click();
  const steps = page.locator('[data-anim-steps=""]');
  await steps.locator('[data-anim-step="1"]').click();
  await steps.locator('[data-anim-step-sound]').selectOption('s:thud');
  await expect(steps.locator('[data-anim-step="1"]')).toContainText('♪');
  await sheet.locator('[data-character-copy="move"]').selectOption({ index: 1 });
  await page.locator('[data-character="slime"]').click();
  await expect(list.locator('[data-character-built="rests"]')).toContainText('modifié');
  // What it remembers of R-01: three moods and what leads to each.
  await page.locator('[data-character="z-pet"]').click();
  await list.locator('[data-character-mode-ready]').selectOption('remembers');
  await page.locator('[data-character-behaviour="@map"]').click();
  await expect(sheet.locator('[data-character-map-mood]')).toHaveCount(3);
});

test('Personnages : R-01 fonce dans le flanc du chien, il tombe ; la force et le temps au sol se règlent', async ({ page }) => {
  await page.goto('/?page=studio&scene=personnages&edit=1&atelier=personnages');
  await page.locator('[data-character="chien"]').click({ timeout: 60_000 });
  await page.locator('[data-character-behaviour="@nature"]').click();
  await expect(page.locator('[data-companion-knock="falls"]:visible')).toHaveValue('1.4');
  await page.locator('[data-companion-knock="down"]:visible').fill('3');
  await page.locator('[data-character-trial="ram"]').click();
  await expect(page.locator('[data-character-trial-sheet="ram"]')).toContainText('Tomber sur le côté', { timeout: 40_000 });
  await page.locator('[data-character-trial-end]').first().click();
  await page.locator('[data-companion-set="knock"]:visible').uncheck();
  await expect(page.locator('[data-companion-knock]:visible')).toHaveCount(0);
  await expect(page.locator('[data-character-trial="ram"]')).toHaveCount(0);
});

test('Personnages : un geste tout fait du robot aspirateur s’ouvre étape par étape, son corps se règle', async ({ page }) => {
  await page.goto('/?page=studio&scene=personnages&edit=1&atelier=personnages');
  await page.locator('[data-character="aspirateur"]').click({ timeout: 60_000 });
  await page.locator('[data-character-move-from]').selectOption('hello');
  await expect(page.locator('[data-anim-step]')).toHaveCount(5);
  await page.locator('[data-anim-step]').nth(1).click();
  await expect(page.locator('[data-anim-joint="corps-cabre"]:visible')).toHaveCount(1);
});

test('Personnages : le robot aspirateur remarque R-01, sans les réglages du chien, et l’essai le montre', async ({ page }) => {
  await page.goto('/?page=studio&scene=personnages&edit=1&atelier=personnages');
  await page.locator('[data-character="aspirateur"]').click({ timeout: 60_000 });
  await page.locator('[data-character-behaviour="@nature"]').click();
  const sheet = page.locator('[data-companion="on"]:visible');
  await expect(sheet.locator('[data-companion-range]')).toHaveValue('1');
  await expect(sheet.locator('[data-companion-set="wait"]')).toHaveCount(1);
  await expect(sheet.locator('[data-companion-set="watch"], [data-companion-set="knock"]')).toHaveCount(0);
  await page.locator('[data-character-behaviour="@moments"]').click();
  await expect(page.locator('[data-character-moment="arrives"]:visible').locator('option:checked')).toHaveText(/Sursauter/);
  await page.locator('[data-character-trial="near"]').click();
  await expect(page.getByText('Sursauter (Robot aspirateur)').first()).toBeVisible({ timeout: 30_000 });
});

test('Personnages : cliquer son corps ouvre ses curseurs, le dupliquer garde ses humeurs, et la tablette montre tout sans rien couper', async ({ page }) => {
  await page.goto('/?page=studio&scene=personnages&edit=1&atelier=personnages');
  await page.locator('[data-character="chien"]').click({ timeout: 60_000 });
  const view = page.locator('.stage canvas').first(), head = page.locator('[data-anim-joint-fold="Tête et antenne"]'), body = page.locator('[data-anim-joint-fold="Corps"]');
  await page.locator('[data-character-modify]').click();
  await page.locator('[data-anim-step="1"]').click();
  // Its head: the upper left of its body, seen three-quarter.
  const touchHead = async () => { const box = (await view.boundingBox())!; await page.mouse.click(box.x + box.width * 0.5 - box.height * 0.1, box.y + box.height * 0.45); };
  await expect(async () => { await touchHead(); await expect(head).toHaveAttribute('open', '', { timeout: 1000 }); await expect(body).not.toHaveAttribute('open', '', { timeout: 1000 }); }).toPass({ timeout: 30_000 });
  // The whole character once more.
  await page.locator('[data-character="boss"]').click();
  await page.locator('[data-character-duplicate]').click();
  await expect(page.locator('[data-character-list] [data-character][aria-pressed="true"]')).toHaveText('Boss 2');
  await expect(page.locator('[data-character-moves] [data-character-mode]')).toHaveText(['Toutes', 'Phase 1', 'Phase 2', 'Phase 3', 'Vaincu']);
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-character-list] [data-character]', { hasText: 'Boss 2' })).toHaveCount(0);
  // Held upright, then a phone: nothing wider than the screen, the view before what it shows, the sheet reached.
  for (const [width, height] of [[820, 1180], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await page.locator('[data-character="slime"]').click();
    await expect(page.locator('[data-character-trials]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} px`).toBe(true);
    const at = async (hook: string) => (await page.locator(hook).first().boundingBox())!.y;
    expect(await at('.stage')).toBeLessThan(await at('[data-character-trials]'));
    await page.locator('[data-character-behaviour="@fight"]').click();
    await expect(page.locator('[data-slime-laser="stun"]:visible')).toHaveCount(1);
  }
});

test('Ennemis : Construire n’a plus les onglets de Personnages, et les dégâts d’un slime au contact se règlent à côté de ceux de son tir', async ({ page }) => {
  await page.goto('/?page=studio&scene=personnages&edit=1&atelier=personnages');
  await page.locator('[data-character="boss"]').click({ timeout: 60_000 });
  const tabs = page.locator('.char-tabs'), fight = page.locator('[data-character-fight]');
  await page.locator('[data-character-behaviour="@fight"]').click();
  // The boss hunts in its last phase only.
  await expect(fight).toContainText('Seulement quand il est chasseur : « Phase 3 »');
  await expect(fight.locator('[data-slime="grab"]')).toBeVisible();
  await expect(fight.locator('[data-slime="damage"]')).toBeVisible();
  // From a mood, straight to what holds in all.
  await page.locator('[data-character-moves] [data-character-mode]', { hasText: 'Phase 3' }).click();
  await page.locator('[data-character-behaviour="@fight"]').click();
  await page.locator('[data-character-fight-common]').click();
  await expect(fight.locator('[data-slime="grab"]')).toBeVisible();
  // Construire: no tab of Personnages over its sheet, and a way back to the fight.
  await page.locator('[data-character-behaviour="@moments"]').click();
  await page.locator('[data-character-build]').click();
  await expect(page.locator('[data-slime-settings]:visible')).toHaveCount(1);
  await expect(tabs).toBeHidden();
  const open = page.locator('[data-open-fight="boss"]');
  await open.click();
  await expect(fight).toBeVisible();
  await expect(page.locator('[data-character-behaviour="@fight"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Ennemis : un slime curieux dit pourquoi il ne blesse pas au contact, et devient chasseur d’un clic', async ({ page }) => {
  await page.goto('/?page=studio&scene=vide&edit=1&atelier=personnages');
  await page.locator('[data-character-add]').click({ timeout: 60_000 });
  await page.locator('[data-character-cast="slime"]').click();
  await page.locator('[data-character-behaviour="@fight"]').click();
  const fight = page.locator('[data-character-fight]');
  await expect(fight).toContainText('sans le blesser');
  await expect(fight.locator('[data-slime="grab"]')).toHaveCount(0);
  await fight.locator('[data-slime-hunt]').click();
  const grab = fight.locator('[data-slime="grab"]');
  await grab.fill('12');
  await expect(grab.locator('xpath=../output')).toHaveText('12 %');
});
