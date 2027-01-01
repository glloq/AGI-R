// Player et campagne.
import { expect, test, type Page } from '@playwright/test';
import { approachPrompt, driveUntil, face, faceTowards, fixtureRoom, goTo, openTestRoom, pushUntil, robotPosition, turnSteps, untilDrawn, untilPlayable, west } from './helpers';

/** Each exit shows the end-of-level table first (Z-12): « Continuer » goes on to the next room. */
async function passEndTable(page: Page) {
  const table = page.locator('[data-end-table]');
  await expect.poll(async () => { await page.clock.runFor(50).catch(() => undefined); return table.isVisible(); }, { timeout: 15_000 }).toBe(true);
  // The frames of this room out of the way before the next one is built.
  await untilDrawn(page);
  await table.locator('[data-end-table-continue]').click();
}

test('joue la liaison et passe de Lab à Player avec un seul canvas', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(page.locator('[data-hud]')).toContainText(/\d+ appels/);
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  // The scene starts again from its data when the page is reloaded.
  await page.reload();
  await expect(page.locator('[data-trace]')).toBeEmpty();
  await page.goto('./#/play');
  await expect(canvas).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  await page.reload();
  await expect(canvas).toBeVisible();
});

test('affiche la progression de la campagne du Player', async ({ page }) => {
  await page.goto('./#/play');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(page.locator('[data-progress]')).toContainText('Salle 1/7');
  await expect(page.locator('[data-completion]')).toBeHidden();
});

test('termine la campagne au clavier jusqu’au message final', async ({ page }) => {
  // Several times longer on CI runners (software rendering on two cores).
  test.setTimeout(process.env.CI ? 900_000 : 360_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  const title = page.getByRole('heading', { level: 1 });
  const arrive = async (room: string) => {
    await passEndTable(page);
    await expect(title).toHaveText(room);
    await untilPlayable(page);
    await page.clock.runFor(300);
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    await canvas.focus();
  };
  await canvas.focus();
  await page.clock.runFor(300);
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // Atelier → annexe → salle des relais.
  await goTo(page, 1.075, 0.85);
  await faceTowards(page, 1.075, 0.325, 'Interrupteur');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await goTo(page, 0, 0.2);
  await goTo(page, 0, -1.35);
  await page.keyboard.press('e');
  await arrive('Annexe de liaison');
  await goTo(page, 0, -1.0);
  await page.keyboard.press('e');
  await arrive('Salle des relais');
  // Bonus : le fusible de maintenance voyage avec le robot jusqu’au cœur du complexe.
  await goTo(page, -2.2, 1.75);
  await faceTowards(page, -2.4, 2.3, 'Fusible de maintenance');
  await page.keyboard.press('e');
  // The progress line follows the periodic diagnostic (every half second of game time).
  await page.clock.runFor(1400);
  await expect(page.locator('[data-progress]')).toContainText('Transporte : Fusible de maintenance');
  await goTo(page, -2.2, 1.05);
  await faceTowards(page, -2.2, 0.6, 'Relais gauche');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await goTo(page, 2.2, 1.05);
  await faceTowards(page, 2.2, 0.6, 'Relais droit');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await goTo(page, 0, 0.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Baie optique');
  // Baie optique : trois crans de manivelle orientent le rayon rouge vers le détecteur.
  await goTo(page, 1.4, 1.35);
  await faceTowards(page, 1.4, 0.9, 'Manivelle du miroir');
  await turnSteps(page, 3, true);
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0.35, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Chambre forte');
  await page.clock.runFor(700);
  await expect(page.locator('[data-progress]')).toContainText('Transporte : Fusible de maintenance');
  // Chambre forte : code observé dans la salle des relais, puis module à rapporter sur le socle.
  await goTo(page, 1.3, 1.4);
  await faceTowards(page, 1.3, 0.9, 'Terminal d’accès');
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: 'Terminal d’accès' });
  await dialog.getByLabel('Réponse').fill('3');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await canvas.focus();
  await page.clock.runFor(100);
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0.35, -1.5);
  await goTo(page, 1.6, -1.55);
  await faceTowards(page, 1.6, -2.0, 'Module du cœur');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await expect(page.locator('[data-status]')).toContainText('Module transporté');
  await goTo(page, 0.35, -1.5);
  await goTo(page, 0.35, 0.2);
  await goTo(page, -1.5, 1.4);
  await faceTowards(page, -1.5, 0.9, 'Socle du module');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Puits des niveaux');
  // Puits des niveaux : monter l’escalier, pousser le lest en roulant dans le vide, redescendre.
  await goTo(page, 1.9, 2.75);
  await goTo(page, 1.9, 0.2);
  await expect(canvas).toHaveAttribute('data-robot-position', /^[-\d.]+,1\.200,/);
  await goTo(page, 1.95, -1.0);
  // Nothing on the screen names a thing that is only pushed (docs/142).
  await faceTowards(page, 1.5, -1.0);
  await expect(page.locator('[data-status]')).not.toContainText('Lest');
  // Against the ballast (ADR 0086) until it falls (its centre past x 1.08, the robot's at 1.40),
  // pushed 4 cm further than that threshold (robot at 1.34): stopping right at it (1.38) left the
  // ballast balanced on the edge whenever the frames fell a little differently (main red from PR 203
  // on, docs/90). Then back from the edge of the deck (x 1.2) at once, as a player does: the ballast gone,
  // nothing holds R-01 back, it coasts up to 5 cm past the edge, and a robot left with its centre
  // over the void tips after half a second (docs/56 § 4).
  await pushUntil(page, here => here.x <= 1.34, 8000, 0);
  await page.keyboard.down('s');
  try {
    for (let elapsed = 0; elapsed < 2000 && (await robotPosition(page)).x < 1.45; elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('s');
  }
  await page.clock.runFor(400);
  await expect(canvas).toHaveAttribute('data-robot-position', /^[-\d.]+,1\.200,/);
  await goTo(page, 1.9, 0.2);
  await goTo(page, 1.9, 2.75);
  await goTo(page, 0, 2.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2, 'Vers le cœur du complexe');
  await page.keyboard.press('e');
  await arrive('Cœur du complexe');
  // Cœur : pousser le bloc de lest en roulant sur la plaque, puis répondre à la console finale.
  await goTo(page, 0, 1.45);
  await faceTowards(page, 0, 1.0);
  // The plate (centre z 0.5, 34 cm) holds the block from z 0.67: the robot 32 cm behind it.
  await pushUntil(page, here => here.z <= 0.94);
  // Sideways first, so as not to push the block off the plate.
  await goTo(page, 0.5, 1.0);
  await goTo(page, 0.5, 0.6);
  await goTo(page, 0.35, -1.55);
  await faceTowards(page, 0, -2.0, 'Console de l’IA');
  await page.keyboard.press('e');
  const console = page.getByRole('dialog', { name: 'Console de l’IA' });
  await console.getByLabel('Réponse').fill('agir');
  await console.getByRole('button', { name: 'Valider' }).click();
  await expect(console.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await console.getByRole('button', { name: 'Fermer' }).click();
  await page.clock.runFor(700);
  await expect(page.locator('[data-completion]')).toContainText('Complexe R-01 terminé');
  await canvas.focus();
  // Le fusible rapporté de la salle des relais alimente le boîtier de maintenance.
  await goTo(page, 0.35, 0.2);
  await goTo(page, 1.8, 0.4);
  await goTo(page, 2.3, 1.05);
  await faceTowards(page, 2.3, 1.6, 'Boîtier de maintenance');
  await page.keyboard.press('e');
  await page.clock.runFor(1400);
  await expect(page.locator('[data-progress]')).not.toContainText('Transporte');
});

test('joue au clavier de l’atelier jusqu’à la baie optique en ouvrant la porte des relais', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  const title = page.getByRole('heading', { level: 1 });
  await canvas.focus();
  await face(page, -Math.PI / 4, true);
  await driveUntil(page, 'Interrupteur');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await face(page, west, true);
  await page.keyboard.down('w');
  await page.clock.runFor(720);
  await page.keyboard.up('w');
  await face(page, 0, true);
  await driveUntil(page, 'Vers l’annexe');
  await page.keyboard.press('e');
  await passEndTable(page);
  await expect(title).toHaveText('Annexe de liaison');
  await untilPlayable(page);
  await face(page, 0, true);
  await driveUntil(page, 'Vers la salle des relais');
  await page.keyboard.press('e');
  await passEndTable(page);
  await expect(title).toHaveText('Salle des relais');
  await untilPlayable(page);
  await expect(page.locator('[data-progress]')).toContainText('Salle 3/7');
  await face(page, Math.atan2(2.2, 0.9), true);
  await driveUntil(page, 'Relais gauche');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await goTo(page, 2.2, 1.05);
  await faceTowards(page, 2.2, 0.6, 'Relais droit');
  await page.keyboard.press('e');
  await page.clock.runFor(800);
  await goTo(page, 0, 0.2);
  await face(page, 0, true);
  await driveUntil(page, 'Vers la baie optique', 6000);
  await page.keyboard.press('e');
  await passEndTable(page);
  await expect(title).toHaveText('Baie optique');
  await untilPlayable(page);
  await page.clock.runFor(600);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
});

test('visite l’annexe du Player et retraverse la porte déjà ouverte', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  await canvas.focus();
  await face(page, -Math.PI / 4, true);
  await driveUntil(page, 'Interrupteur');
  await page.keyboard.press('e');
  await face(page, west, true);
  await page.keyboard.down('w');
  await page.clock.runFor(720);
  await page.keyboard.up('w');
  await face(page, 0, true);
  await driveUntil(page, 'Vers l’annexe');
  await page.keyboard.press('e');
  await passEndTable(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annexe de liaison');
  await untilPlayable(page);
  await expect(canvas).toHaveCount(1);
  await page.clock.runFor(100);
  await expect(status).toContainText('Retour vers l’atelier');
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  await page.reload();
  await untilPlayable(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annexe de liaison');
  await untilPlayable(page);
  await canvas.focus();
  await page.clock.runFor(100);
  await expect(status).toContainText('Retour vers l’atelier');
  await page.keyboard.press('e');
  await passEndTable(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  await untilPlayable(page);
  await page.keyboard.down('w');
  await page.clock.runFor(700);
  await expect(status).toContainText('Vers l’annexe');
  await page.keyboard.up('w');
});

test('joue une salle de démo sans aucun outil du Lab', async ({ page }) => {
  await page.goto('./?page=jouer&scene=complexe');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Complexe');
  // The game view alone, over the whole window (greg, 2026-12-27): no button around it.
  await expect(page.locator('.game-shell > :not(.stage, dialog) button')).toHaveCount(0);
  const { width, height } = page.viewportSize()!;
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width, height });
  expect(await page.evaluate(() => [document.documentElement.scrollHeight - innerHeight, document.documentElement.scrollWidth - innerWidth])).toEqual([0, 0]);
  await expect(page.locator('[data-edit-mode], [data-open-load], [data-open-export], [data-open-test], [data-open-why]')).toHaveCount(0);
  await canvas.focus();
  // Restart, help and the other settings are in the gear of the view.
  await page.locator('[data-game-settings-button]').click();
  await expect(page.locator('[data-commands-help]')).toBeVisible();
  await expect(page.locator('[data-more-settings]')).toBeVisible();
  await expect(page.locator('[data-open-menu]')).toHaveCount(0);
  const first = await canvas.elementHandle();
  await page.locator('[data-restart-room]').click();
  await page.locator('[data-restart-room]').click();
  await expect.poll(() => first!.evaluate(node => node.isConnected)).toBe(false);
  await expect(canvas).toHaveCount(1);
});

test('ouvre le Lab directement en édition avec edit=1', async ({ page }) => {
  await page.goto('./?page=studio&scene=complexe&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true');
});

test('ouvre le Lab directement dans un atelier avec atelier=… ; un nom inconnu est signalé', async ({ page }) => {
  // Each link loads Complexe, the largest map (about 5 s in software rendering): the atelier is
  // checked once it is open, not against the load time.
  const loaded = { timeout: 20_000 };
  await page.goto('./?page=studio&scene=complexe&atelier=meshs');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', loaded);
  // Meshs reads the level again after that: 5 s here, over 10 s on a slow machine.
  await expect(page.locator('[data-mesh-dock]')).toBeVisible(loaded);
  await page.goto('./?page=studio&scene=complexe&atelier=animer');
  await expect(page.locator('[data-animate-mode]')).toHaveAttribute('aria-pressed', 'true', loaded);
  await page.goto('./?page=studio&scene=complexe&atelier=constructor');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', loaded);
  await expect(page.locator('[data-edit-status]')).toContainText('Atelier « constructor » inconnu');
});

test('page joueur : pas de bouton d’exposition ; le clic droit allume la lampe du robot, sans bouger la caméra', async ({ page }) => {
  // Camisole: R-01 free on the floor, its lamp given, in the outside view (Complexe starts it in its capsule, its eyes held: CX-1).
  await page.goto('./?page=jouer&scene=camisole');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
  // R-01 starts up first, seen through its eyes: the view key answers once it is done.
  await expect(canvas).toHaveAttribute('data-robot-boot', 'done', { timeout: 30_000 });
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(page.locator('[data-photo-tool="exposure"]')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Expo/ })).toHaveCount(0);
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  const box = (await canvas.boundingBox())!;
  const camera = async () => [await canvas.getAttribute('data-orbit-yaw'), await canvas.getAttribute('data-orbit-pitch'), await canvas.getAttribute('data-view-zoom')];
  const before = await camera();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
  expect(await camera()).toEqual(before);
  // A right drag does not turn the view either; a second right click switches the lamp off.
  // The drag is dispatched in one go: held past 300 ms the right button is the boost (HJ-3),
  // which a slow runner reached with real mouse steps (the lamp then stayed on).
  await canvas.evaluate((element, start) => {
    const at = (x: number, y: number, buttons: number) => ({ bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 2, buttons, clientX: x, clientY: y });
    element.dispatchEvent(new PointerEvent('pointerdown', at(start[0]!, start[1]!, 2)));
    for (let step = 1; step <= 6; step++) element.dispatchEvent(new PointerEvent('pointermove', { ...at(start[0]! + step * 20, start[1]! + step * 7, 2), button: -1 }));
    element.dispatchEvent(new PointerEvent('pointerup', at(start[0]! + 120, start[1]! + 40, 0)));
  }, [box.width / 2, box.height / 2].map((value, index) => value + (index ? box.y : box.x)));
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
  expect(await camera()).toEqual(before);
});

test('le clic droit respecte la capacité « Lampe » du niveau', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/hangar'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
  await expect(page.locator('[data-status]')).toContainText('Lampe : module à installer (disquette)');
  await expect(canvas).toHaveAttribute('data-robot-lamp', 'off');
});
