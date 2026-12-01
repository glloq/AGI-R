// Player et campagne.
import { expect, test } from '@playwright/test';
import { west, face, approachPrompt, driveUntil, goTo, faceTowards } from './helpers';

test('joue la liaison et passe de Lab à Player avec un seul canvas', async ({ page }) => {
  await page.goto('./?page=studio&scene=switch');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(page.locator('[data-hud]')).toContainText(/\d+ appels/);
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  await page.getByRole('button', { name: 'Réinitialiser la scène' }).click();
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
  await expect(page.locator('[data-progress]')).toContainText('Salle 1/6');
  await expect(page.locator('[data-completion]')).toBeHidden();
});

test('termine la campagne au clavier jusqu’au message final', async ({ page }) => {
  // Several times longer on CI runners (software rendering on two cores).
  test.setTimeout(process.env.CI ? 600_000 : 240_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  const title = page.getByRole('heading', { level: 1 });
  const arrive = async (room: string) => {
    await expect(title).toHaveText(room);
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
  await page.clock.runFor(100);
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
  await page.clock.runFor(700);
  await expect(page.locator('[data-progress]')).toContainText('Transporte : Fusible de maintenance');
  await goTo(page, -2.2, 1.05);
  await faceTowards(page, -2.2, 0.6, 'Relais gauche');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 2.2, 1.05);
  await faceTowards(page, 2.2, 0.6, 'Relais droit');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0, 0.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Baie optique');
  // Baie optique : trois crans de manivelle orientent le rayon rouge vers le détecteur.
  await goTo(page, 1.4, 1.35);
  await faceTowards(page, 1.4, 0.9, 'Manivelle du miroir');
  for (let press = 0; press < 3; press++) {
    await page.keyboard.press('e');
    await page.clock.runFor(100);
  }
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
  await page.clock.runFor(100);
  await expect(page.locator('[data-status]')).toContainText('Module transporté');
  await goTo(page, 0.35, -1.5);
  await goTo(page, 0.35, 0.2);
  await goTo(page, -1.5, 1.4);
  await faceTowards(page, -1.5, 0.9, 'Socle du module');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Cœur du complexe');
  // Cœur : pousser le bloc de lest deux fois sur la plaque, puis répondre à la console finale.
  await goTo(page, 0, 1.45);
  await faceTowards(page, 0, 1.0, 'Bloc de lest');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0, 1.2);
  await faceTowards(page, 0, 0.75, 'Bloc de lest');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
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
  // Le carnet (N) a gardé la question et la réponse du terminal de la chambre forte.
  await canvas.focus();
  await page.keyboard.press('n');
  const notebook = page.getByRole('dialog', { name: 'Carnet du robot' });
  await expect(notebook).toContainText('Chambre forte');
  await expect(notebook).toContainText('Réponse acceptée : 3');
  await page.keyboard.press('n');
  await expect(notebook).toBeHidden();
  // Le fusible rapporté de la salle des relais alimente le boîtier de maintenance.
  await goTo(page, 0.35, 0.2);
  await goTo(page, 1.8, 0.4);
  await goTo(page, 2.3, 1.05);
  await faceTowards(page, 2.3, 1.6, 'Boîtier de maintenance');
  await page.keyboard.press('e');
  await page.clock.runFor(700);
  await expect(page.locator('[data-progress]')).not.toContainText('Transporte');
});

test('joue au clavier de l’atelier jusqu’à la baie optique en ouvrant la porte des relais', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  const title = page.getByRole('heading', { level: 1 });
  await canvas.focus();
  await face(page, -Math.PI / 4, true);
  await driveUntil(page, 'Interrupteur');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await face(page, west, true);
  await page.keyboard.down('w');
  await page.clock.runFor(720);
  await page.keyboard.up('w');
  await face(page, 0, true);
  await driveUntil(page, 'Vers l’annexe');
  await page.keyboard.press('e');
  await expect(title).toHaveText('Annexe de liaison');
  await face(page, 0, true);
  await driveUntil(page, 'Vers la salle des relais');
  await page.keyboard.press('e');
  await expect(title).toHaveText('Salle des relais');
  await expect(page.locator('[data-progress]')).toContainText('Salle 3/6');
  await face(page, Math.atan2(2.2, 0.9), true);
  await driveUntil(page, 'Relais gauche');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await face(page, Math.atan2(-3.65, 0.6), true);
  await driveUntil(page, 'Relais droit', 6000);
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await face(page, Math.atan2(1.15, 2.05), true);
  await driveUntil(page, 'Vers la baie optique', 6000);
  await page.keyboard.press('e');
  await expect(title).toHaveText('Baie optique');
  await page.clock.runFor(600);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
});

test('visite l’annexe du Player et retraverse la porte déjà ouverte', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  await canvas.focus();
  await face(page, -Math.PI / 4, true);
  await page.keyboard.down('w');
  await page.clock.runFor(1120);
  await expect(status).toContainText('Interrupteur');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await face(page, west, true);
  await page.keyboard.down('w');
  await page.clock.runFor(720);
  await page.keyboard.up('w');
  await face(page, 0, true);
  await page.keyboard.down('w');
  await page.clock.runFor(1700);
  await expect(status).toContainText('Vers l’annexe');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annexe de liaison');
  await expect(canvas).toHaveCount(1);
  await page.clock.runFor(100);
  await expect(status).toContainText('Retour vers l’atelier');
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  await page.reload();
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annexe de liaison');
  await canvas.focus();
  await page.clock.runFor(100);
  await expect(status).toContainText('Retour vers l’atelier');
  await page.keyboard.press('e');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  await page.keyboard.down('w');
  await page.clock.runFor(700);
  await expect(status).toContainText('Vers l’annexe');
  await page.keyboard.up('w');
});
