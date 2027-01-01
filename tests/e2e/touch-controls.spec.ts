// TACTILE-2 (docs/142, greg 2026-12-22) : le jeu au doigt, téléphone couché puis debout.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { serveCampaignFixture } from './helpers';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

const canvas = 'canvas[data-robot-model]';

async function play(page: Page, scene = 'vide') {
  await page.goto(`./?page=jouer&scene=${scene}`);
  await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
}

/** Pushes the stick and holds it until `done`. */
async function push(page: Page, dx: number, dy: number, done: () => Promise<void>) {
  const box = (await page.locator('[data-touch-stick]').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy);
  await done();
  await page.mouse.up();
}

test('téléphone couché : tout l’écran, le manche conduit, la vue du robot a un grand cadre', async ({ page }) => {
  await play(page);
  const view = page.locator(canvas);
  expect(await view.boundingBox()).toMatchObject({ x: 0, y: 0, width: 844, height: 390 });
  await expect(page.locator('.game-bar')).toBeHidden();
  await expect(page.locator('[data-touch-invite]')).toBeHidden();

  const start = await view.getAttribute('data-robot-position');
  await push(page, 0, -44, () => expect(view).not.toHaveAttribute('data-robot-position', start!));
  // Let go: R-01 stops.
  await expect.poll(async () => {
    const before = await view.getAttribute('data-robot-position');
    await page.waitForTimeout(300);
    return before === await view.getAttribute('data-robot-position');
  }).toBe(true);

  await page.locator('[data-touch-button="view"]').tap();
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  await expect(page.locator('[data-touch-button="jump"]')).toBeHidden();
  const frame = (await page.locator('.photo-frame').boundingBox())!;
  expect(frame.height / 390).toBeGreaterThan(0.9);
  await expect(page.locator('.key-hints:visible')).toHaveCount(0);
  await page.locator('[data-touch-button="view"]').tap();
  await expect(view).not.toHaveAttribute('data-view-mode', 'robot');

  // Help and « Recommencer » (asked twice) are in the gear; nothing else at the upper right.
  await page.locator('[data-game-settings-button]').tap();
  await expect(page.locator('[data-commands-help]')).toBeVisible();
  const restart = page.locator('[data-restart-room]');
  await restart.tap();
  await expect(restart).toHaveAttribute('data-asked', '');
  await restart.tap();
  await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('.game-bar')).toBeHidden();
});

test('cou au doigt : sous les formes, un cran par appui, maintenu jusqu’au bout, absent en compact', async ({ page }) => {
  await play(page);
  const view = page.locator(canvas);
  const [up, down] = [page.locator('[data-touch-button="up"]'), page.locator('[data-touch-button="down"]')];
  const height = async () => Number(await view.getAttribute('data-head-height'));
  await page.locator('[data-robot-mode="tall"]').tap();
  await expect(up).toBeVisible();
  await expect.poll(height).toBe(0.02);
  // Under the modes, above the stick, over nothing else that is touched.
  const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
  const [modes, neck, stick] = [await box('[data-mode-selector]'), await box('.touch-neck'), await box('[data-touch-stick]')];
  expect(neck.y).toBeGreaterThanOrEqual(modes.y + modes.height);
  expect(neck.y + neck.height).toBeLessThan(stick.y);

  await up.tap();
  await expect.poll(height).toBe(0.04);
  const press = async (button: typeof up, end: number) => {
    const at = (await button.boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await expect.poll(height).toBe(end);
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    await page.mouse.up();
  };
  await press(up, 0.12);
  await press(down, -0.1);
  await up.tap();
  await expect.poll(height).toBe(-0.08);

  // In the robot view the neck keeps its place, clear of the head's own buttons.
  await page.locator('[data-touch-button="view"]').tap();
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  expect(await box('.touch-neck')).toEqual(neck);
  expect((await box('.head-leans')).y).toBeGreaterThanOrEqual(neck.y + neck.height);
  // Folded, the neck is fixed: no button.
  await page.locator('[data-robot-mode="compact"]').tap();
  await expect(up).toBeHidden();
});

test('replié, le manche reste en main quand une autre commande change (REJEU-1)', async ({ page }) => {
  await play(page, 'sons-r01');
  await page.locator('[data-robot-mode="compact"]').tap();
  await expect(page.locator('.touch-neck')).toBeHidden();
  const lamp = page.locator('[data-touch-button="lamp"]'), knob = page.locator('[data-touch-stick] > *').first();
  const lit = await lamp.getAttribute('aria-pressed');
  await push(page, 0, -44, async () => {
    const pushed = await knob.getAttribute('style');
    expect(pushed).toContain('-44px');
    await page.keyboard.press('KeyF');
    await expect(lamp).not.toHaveAttribute('aria-pressed', lit!);
    expect(await knob.getAttribute('style')).toBe(pushed);
  });
});

test('téléphone debout : invité à le tourner, jouable quand même, commandes sous la 3D', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await play(page);
  const invite = page.locator('[data-touch-invite]');
  await expect(invite).toBeVisible();
  await page.locator('[data-touch-upright]').tap();
  await expect(invite).toHaveCount(0);
  const view = (await page.locator(canvas).boundingBox())!;
  const stick = (await page.locator('[data-touch-stick]').boundingBox())!;
  expect(view.height).toBeGreaterThan(500);
  expect(stick.y).toBeGreaterThanOrEqual(view.y + view.height);
});

test('le jeu publié : l’invitation vient avant l’écran de démarrage, les commandes après', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // The light game (one empty room): what is looked at is the player, not the level.
  await serveCampaignFixture(page, 'jeu-n1');
  await page.goto('./');
  const invite = page.locator('[data-touch-invite]');
  await expect(invite).toBeVisible();
  // The boot screen waits for the answer; « Continuer sans » is kept for the visit.
  await expect(page.locator('[data-neural-first-frame]')).toHaveCount(0);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(invite).toBeVisible();
  await page.locator('[data-touch-upright]').tap();
  await expect(invite).toHaveCount(0);
  await expect(page.locator('[data-neural-first-frame]')).toHaveCount(1);
  await page.goto('./?boot=classique');
  await expect(invite).toHaveCount(0);
  await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
  await expect(page.locator('[data-touch-stick]')).toBeInViewport({ ratio: 1 });
});

test('vue rapprochée : « Fermer » visible et touchable, toucher à côté ferme aussi', async ({ page }) => {
  // A light game with a poster to read beside the start.
  const manifest = JSON.parse(readFileSync('tests/fixtures/jeu-n1/campaign.json', 'utf8')) as { levels: { id: string; file: string; bytes: number }[] };
  const level = manifest.levels[0]!;
  const room = JSON.parse(readFileSync(`tests/fixtures/jeu-n1/${level.file}`, 'utf8')) as { spawn: [number, number, number]; entities: { mechanism?: { type: string } }[] };
  const { spawn: [x, , z] } = room;
  const poster = { id: 'affiche', label: 'Affiche', position: [x, 0.5, z - 0.8], size: [0.5, 0.7, 0.03], color: '#d8c79a', solid: false, inspect: { title: 'Affiche', text: 'Règlement du labo. '.repeat(28) } };
  const body = JSON.stringify({ ...room, entities: [...room.entities.filter(entity => entity.mechanism?.type !== 'capsule'), poster] });
  level.bytes = Buffer.byteLength(body);
  const contentType = 'application/json';
  await page.route('**/game/campaign.json', route => route.fulfill({ contentType, body: JSON.stringify(manifest) }));
  await page.route(`**/game/${level.file}`, route => route.fulfill({ contentType, body }));
  await page.addInitScript(() => sessionStorage.setItem('agi-r-upright', 'on'));
  await page.goto('./?boot=classique');
  await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
  const panel = page.locator('dialog.focus-panel');
  const closed = page.locator('.stage');
  await expect(closed).toHaveAttribute('data-touch', '');
  // R-01 starts folded, in its own eyes: standing up gives the view of the room back.
  await page.locator('.robot-modes button').nth(1).tap();
  const button = page.locator('[data-interact]');
  await button.tap();
  await expect(panel).toBeVisible();
  // Playwright refuses the tap when something else covers the button.
  await panel.locator('[data-focus-close]').tap();
  await expect(panel).toHaveCount(0);
  await button.tap();
  await expect(panel).toBeVisible();
  const view = (await page.locator(canvas).boundingBox())!;
  await page.touchscreen.tap(view.x + 40, view.y + view.height / 2);
  await expect(panel).toHaveCount(0);
});

test('sans plein écran (iPhone) : invité à tourner, et tourner suffit', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(document, 'fullscreenEnabled', { value: false }));
  await page.setViewportSize({ width: 390, height: 844 });
  // The light game (one empty room): what is looked at is the player, not the level.
  await serveCampaignFixture(page, 'jeu-n1');
  await page.goto('./');
  await expect(page.locator('[data-touch-invite]')).toBeVisible();
  await expect(page.locator('[data-touch-fullscreen]')).toHaveCount(0);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator('[data-touch-invite]')).toBeHidden();
  await expect(page.locator('[data-neural-first-frame]')).toHaveCount(1);
});

for (const [name, size] of [['couché', { width: 844, height: 390 }], ['debout', { width: 390, height: 844 }]] as const) {
  test(`saut en compact au doigt, téléphone ${name} : le bouton garde sa place, à côté de la photo`, async ({ page }) => {
    await page.setViewportSize(size);
    // The light game, with every control the right thumb can have.
    const manifest = JSON.parse(readFileSync('tests/fixtures/jeu-n1/campaign.json', 'utf8')) as { levels: { file: string; bytes: number }[] };
    const level = manifest.levels[0]!;
    const room = JSON.parse(readFileSync(`tests/fixtures/jeu-n1/${level.file}`, 'utf8')) as { settings?: object; entities: { mechanism?: { type: string } }[] };
    const capabilities = { jump: 'start', camera: 'start', zoom: 'start', projector: 'start', lamp: 'start', boost: 'start', laser: 'start' };
    const body = JSON.stringify({ ...room, settings: { ...room.settings, capabilities }, entities: room.entities.filter(entity => entity.mechanism?.type !== 'capsule') });
    level.bytes = Buffer.byteLength(body);
    const contentType = 'application/json';
    await page.route('**/game/campaign.json', route => route.fulfill({ contentType, body: JSON.stringify(manifest) }));
    await page.route(`**/game/${level.file}`, route => route.fulfill({ contentType, body }));
    await page.addInitScript(() => sessionStorage.setItem('agi-r-upright', 'on'));
    await page.goto('./?boot=classique');
    await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
    // It starts folded: standing up first, to see where the jump is.
    await page.locator('[data-robot-mode="tall"]').tap();
    await expect(page.locator(canvas)).not.toHaveAttribute('data-view-mode', 'robot');
    const jump = page.locator('[data-touch-button="jump"]');
    await expect(jump).toBeVisible();
    const before = await jump.boundingBox();
    await page.locator('[data-robot-mode="compact"]').tap();
    await expect(page.locator(canvas)).toHaveAttribute('data-view-mode', 'robot');
    await expect(page.locator('.robot-shutter')).toBeVisible();
    expect(await jump.boundingBox()).toEqual(before);
    if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/saut-compact-${name}.png` });
    // Over nothing else that is touched.
    const boxes = await page.locator('.robot-shutter:visible, .robot-projector:visible, .zoom-slider:visible, .touch-controls .touch-button:visible, [data-touch-stick]').evaluateAll(elements => elements.map(element => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { name: element.className, left, top, right, bottom }; }));
    for (const [i, a] of boxes.entries()) for (const b of boxes.slice(i + 1)) expect(a.left >= b.right || b.left >= a.right || a.top >= b.bottom || b.top >= a.bottom, `${a.name} sur ${b.name}`).toBe(true);
    await jump.tap();
    await expect.poll(async () => Number((await page.locator(canvas).getAttribute('data-robot-position'))!.split(',')[1]), { intervals: [20] }).toBeGreaterThan(0.1);
  });
}
