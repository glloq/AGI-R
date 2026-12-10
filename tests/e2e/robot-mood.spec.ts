// Humeurs de R-01 (docs/36-animations-robot.md) : présentation seulement, jamais le jeu.
import { expect, test } from '@playwright/test';
import { fixtureRoom, goTo, openTestRoom, stationFrame, untilPlayable } from './helpers';

/**
 * A mood ends on the first frame drawn after its time. Normal draws the image of Qualité
 * (ADR 0149): the software rendering of the CI runners (2 cores, SwiftShader) draws those frames
 * several times slower than a workstation, as playwright.config.ts already allows for.
 */
const within = (ms: number) => ({ timeout: process.env.CI ? ms * 3 : ms });

test('vertige au bord après le délai du niveau, sans bouger le robot ; une touche l’arrête', async ({ page }) => {
  test.setTimeout(90_000);
  await openTestRoom(page, fixtureRoom('salles/humeurs'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none');
  const position = await canvas.getAttribute('data-robot-position');
  // Nothing touched for the level's 10 s: vertigo at the edge of the crate, then the edge pose.
  await expect(canvas).toHaveAttribute('data-robot-mood', /^(vertigo|edge)$/, { timeout: 20_000 });
  await expect(canvas).toHaveAttribute('data-robot-mood', 'edge', within(5_000));
  // A held pose: no frame is drawn while it lasts.
  await expect(canvas).toHaveAttribute('data-render-state', 'idle');
  // The world never moved: no braking, no step back.
  expect(await canvas.getAttribute('data-robot-position')).toBe(position);
  await canvas.focus();
  await page.keyboard.press('Shift');
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(2_000));
  await expect(canvas).toHaveAttribute('data-render-state', 'idle');
});

test('animations réduites : ni attente ni vertige ; une mauvaise réponse fait toujours baisser la tête', async ({ page }) => {
  test.setTimeout(90_000);
  await page.addInitScript(() => localStorage.setItem('agi-r-reduced-motion', 'on'));
  await openTestRoom(page, fixtureRoom('salles/humeurs'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.waitForTimeout(12_000);
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none');
  // The terminal of the archives room is within reach from the start.
  await openTestRoom(page, fixtureRoom('salles/archives'), { start: 'sandbox' });
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await expect(page.locator('[data-status]')).toContainText('Terminal du relais');
  await page.keyboard.press('e');
  const terminal = page.getByRole('dialog', { name: 'Terminal du relais' });
  await terminal.getByLabel('Réponse').fill('rouge');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(canvas).toHaveAttribute('data-robot-mood', 'wrong');
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(3_000));
  await terminal.getByLabel('Réponse').fill('vert');
  await terminal.getByRole('button', { name: 'Valider' }).click();
  await expect(canvas).toHaveAttribute('data-robot-mood', 'answer');
});

test('le délai d’inactivité se règle dans l’onglet Robot des réglages du niveau et s’exporte', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/archives'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Robot' }).click();
  const delay = level.locator('[data-idle-delay]');
  await expect(delay).toHaveValue('30');
  await delay.fill('45');
  await delay.press('Tab');
  await expect(level.getByText(/Sans touche ni souris pendant 45 s/)).toBeVisible();
  await level.getByRole('button', { name: 'Fermer' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  const room = JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
  expect(room.settings.idleReactions).toEqual({ enabled: true, delay: 45 });
  await page.getByRole('button', { name: 'Réglages niveau', exact: true }).click();
  await level.getByRole('tab', { name: 'Robot' }).click();
  await level.locator('[data-idle-enabled]').uncheck();
  await expect(level.locator('[data-idle-delay]')).toBeDisabled();
});

test('découragement (E3) : trois mauvaises réponses en moins d’une minute, puis un long soupir et un regard au joueur', async ({ page }) => {
  test.setTimeout(90_000);
  await openTestRoom(page, fixtureRoom('salles/archives'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await expect(page.locator('[data-status]')).toContainText('Terminal du relais');
  await page.keyboard.press('e');
  const terminal = page.getByRole('dialog', { name: 'Terminal du relais' });
  for (let attempt = 1; attempt <= 3; attempt++) {
    await terminal.getByLabel('Réponse').fill('rouge');
    await terminal.getByRole('button', { name: 'Valider' }).click();
    await expect(canvas).toHaveAttribute('data-robot-mood', 'wrong');
    // The « wrong » reaction ends before the next answer. The robot may then notice the terminal
    // within reach for the first time (B1) when it had no still moment before the terminal opened
    // (slow software rendering): that reaction is not the one checked here.
    if (attempt < 3) await expect(canvas).not.toHaveAttribute('data-robot-mood', 'wrong', within(3_000));
  }
  // The third failure shown, the discouragement follows, then the robot is itself again.
  await expect(canvas).toHaveAttribute('data-robot-mood', 'discouraged', within(3_000));
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(4_000));
});

test('choc (T6) : lancé à reculons contre un mur, le robot bascule et secoue la tête ; il ne recommence pas en poussant', async ({ page }) => {
  test.setTimeout(90_000);
  await openTestRoom(page, fixtureRoom('salles/archives'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // Every mood the page shows, however short (the shock lasts 0.4 s).
  await canvas.evaluate(element => {
    const seen: string[] = [];
    (window as unknown as { moods: string[] }).moods = seen;
    new MutationObserver(() => seen.push(element.getAttribute('data-robot-mood') ?? '')).observe(element, { attributeFilter: ['data-robot-mood'] });
  });
  const moods = () => page.evaluate(() => (window as unknown as { moods: string[] }).moods.slice());
  await canvas.focus();
  await page.keyboard.down('s');
  await expect.poll(moods, { timeout: 15_000 }).toContain('bump');
  // Still pushing against the wall: no second shock.
  await page.waitForTimeout(1_500);
  await page.keyboard.up('s');
  expect((await moods()).filter(mood => mood === 'bump')).toHaveLength(1);
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none');
});

test('effort (T7) : en poussant la caisse, R-01 se penche et tremble ; lâchée, il se redresse', async ({ page }) => {
  test.setTimeout(90_000);
  await openTestRoom(page, fixtureRoom('salles/poussee'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none');
  await canvas.focus();
  await page.keyboard.down('w');
  try {
    await expect(canvas).toHaveAttribute('data-robot-mood', 'strain', { timeout: 10_000 });
    // It trembles: frames keep being drawn while the effort lasts.
    await expect(canvas).not.toHaveAttribute('data-render-state', 'idle');
  } finally {
    await page.keyboard.up('w');
  }
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(3_000));
});

test('démarrage (B3) à l’arrivée dans la salle, puis « hors de portée » (E5) quand E ne trouve rien', async ({ page }) => {
  test.setTimeout(90_000);
  // Every mood the page shows, from the very first frame.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { moods: string[] }).moods = seen;
    new MutationObserver(records => {
      for (const record of records) seen.push((record.target as Element).getAttribute('data-robot-mood') ?? '');
    }).observe(document, { subtree: true, attributeFilter: ['data-robot-mood'] });
  });
  const moods = () => page.evaluate(() => (window as unknown as { moods: string[] }).moods.slice());
  await openTestRoom(page, fixtureRoom('salles/humeurs'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect.poll(moods).toContain('boot');
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(3_000));
  await canvas.focus();
  await page.keyboard.press('e');
  await expect.poll(moods).toContain('reach');
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(3_000));
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('entrée dans le noir (T10) : lampe éteinte, R-01 quitte la lumière du lampadaire, rentre le cou et balaie de la tête ; lampe allumée, rien', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { moodsSeen: string[] }).moodsSeen = seen;
    new MutationObserver(records => {
      for (const record of records) seen.push((record.target as Element).getAttribute('data-robot-mood') ?? '');
    }).observe(document, { subtree: true, attributeFilter: ['data-robot-mood'] });
  });
  const canvas = page.locator('canvas[data-robot-model]');
  const seen = () => page.evaluate(() => (window as unknown as { moodsSeen: string[] }).moodsSeen);
  const robotZ = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[2]);
  const drive = async (lamp: boolean) => {
    await openTestRoom(page, fixtureRoom('salles/lighting'), { start: 'sandbox' });
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(5_000));
    // Each drive starts its own record (the room is reloaded in the same page).
    await page.evaluate(() => { (window as unknown as { moodsSeen: string[] }).moodsSeen.length = 0; });
    await canvas.focus();
    if (lamp) {
      await page.keyboard.press('f');
      await expect(canvas).toHaveAttribute('data-robot-lamp', 'on');
    }
    // From the floor lamp's light towards the middle of the room, out of reach of every light on.
    await page.keyboard.down('w');
    // With the lamp: as far as the dark part of the room, however slow the machine (a fixed wait
    // left the robot short of it on slow runners).
    if (lamp) await expect.poll(robotZ, { timeout: 30_000 }).toBeLessThan(0.7);
  };
  await drive(false);
  try {
    await expect.poll(seen, { timeout: 10_000 }).toContain('dark');
  } finally {
    await page.keyboard.up('w');
  }
  await expect(canvas).toHaveAttribute('data-robot-mood', 'none', within(3_000));
  try {
    await drive(true);
  } finally {
    await page.keyboard.up('w');
  }
  // It drove into the dark part of the room, lamp on, and stays there a moment: no fear of the dark.
  await page.waitForTimeout(2_000);
  expect(await seen()).not.toContain('dark');
});

test('pente forte (T8) : tête basse en montant la rampe, levée en la descendant ; à plat, rien', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { inclines: string[] }).inclines = seen;
    new MutationObserver(records => {
      for (const record of records) seen.push((record.target as Element).getAttribute('data-robot-incline') ?? '');
    }).observe(document, { subtree: true, attributeFilter: ['data-robot-incline'] });
  });
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/terrain'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  const inclines = () => page.evaluate(() => (window as unknown as { inclines: string[] }).inclines.splice(0));
  const at = await stationFrame(page, [0, 2.2]);
  await goTo(page, ...at(1.6, 1.9));
  await expect(canvas).toHaveAttribute('data-robot-incline', '0');
  await inclines();
  // Up the ramp (0.3 m over 1.4 m) to the deck, then back down.
  await goTo(page, ...at(1.6, 0));
  expect(await inclines()).toContain('1');
  await expect(canvas).toHaveAttribute('data-robot-incline', '0');
  await goTo(page, ...at(1.6, 1.9));
  expect(await inclines()).toContain('-1');
  await expect(canvas).toHaveAttribute('data-robot-incline', '0');
});
