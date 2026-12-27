// Niveau 01 (docs/183) : la question à réponse libre d'un dialogue s'écrit au téléphone, même dans un
// niveau sans mots-clés : le champ paraît avec la question et s'en va une fois la bonne réponse donnée.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

test('Téléphone : répondre en texte libre à la question de Rouge, sans mots-clés dans le niveau', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const outs = [{ label: 'juste', words: ['plante'], next: 'juste' }];
  await openTestRoom(page, {
    ...fixture, title: 'Question libre',
    dialogues: [{ id: 'question', label: 'Question', who: 'noir', nodes: [
      { kind: 'start', id: 'debut', next: 'demande' },
      { kind: 'typed', id: 'demande', text: 'L’employé du mois ?', outs, other: { next: 'faux' } },
      { kind: 'say', id: 'faux', channel: 'phone', text: 'Faux. Quelle mémoire.', next: 'demande' },
      { kind: 'say', id: 'juste', channel: 'phone', text: 'Exact.', next: 'fin' },
      { kind: 'end', id: 'fin' },
    ] }],
    reactions: [{ id: 'appel', label: 'Appel', when: [{ on: 'level-starts' }], rerun: 'ignore', do: [{ do: 'dialogue', dialogue: 'question' }] }],
  }, { start: 'sandbox' });
  const notify = page.locator('[data-zia-notify]');
  // TEL-2 (greg, 2026-12-27): the question opens the phone by itself, on her conversation.
  const phone = page.locator('[data-zia-phone]');
  await expect(phone).toBeVisible();
  await expect(phone).toContainText('L’employé du mois ?');
  await expect(notify).toBeHidden();
  const field = phone.locator('.zia-phone-input');
  await expect(phone.locator('[data-zia-type="noir"]')).toBeVisible();
  await field.fill('le chef');
  await field.press('Enter');
  await expect(phone).toContainText('Faux. Quelle mémoire.');
  await expect(field).toBeVisible();
  await field.fill('La plante verte');
  await field.press('Enter');
  await expect(phone).toContainText('Exact.');
  await expect(field).toBeHidden();
});

test('Téléphone : hors sujet, l’IA répond de sa base de discussion et attend toujours la bonne réponse (docs/192)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, {
    ...fixture, title: 'Question avec discussion', ziaKeywords: { entries: [], talk: { noir: { lines: { musique: { warm: ['Le silence me suffit.'] } } } } },
    dialogues: [{ id: 'question', label: 'Question', who: 'noir', nodes: [
      { kind: 'start', id: 'debut', next: 'demande' },
      { kind: 'typed', id: 'demande', text: 'L’employé du mois ?', outs: [{ label: 'juste', words: ['plante'], next: 'juste' }], chat: true },
      { kind: 'say', id: 'juste', channel: 'phone', text: 'Exact.', next: 'fin' },
      { kind: 'end', id: 'fin' },
    ] }],
    reactions: [{ id: 'appel', label: 'Appel', when: [{ on: 'level-starts' }], rerun: 'ignore', do: [{ do: 'dialogue', dialogue: 'question' }] }],
  }, { start: 'sandbox' });
  const phone = page.locator('[data-zia-phone]');
  await expect(phone).toBeVisible();
  const field = phone.locator('.zia-phone-input');
  await field.fill('Tu aimes la musique ?');
  await field.press('Enter');
  await expect(phone).toContainText('Le silence me suffit.');
  await field.fill('La plante verte');
  await field.press('Enter');
  await expect(phone).toContainText('Exact.');
});

test('TEL-2 : la question ouvre le téléphone une fois R-01 à l’arrêt, un message non ; il se range quand R-01 repart, répondu', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, {
    ...fixture, title: 'Téléphone automatique', settings: { ...fixture.settings, voices: { roux: { quiet: true } } },
    reactions: [
      { id: 'appel', label: 'Appel', when: [{ on: 'level-starts' }], rerun: 'ignore', do: [{ do: 'zia', text: 'Un simple message.' }, { do: 'wait', seconds: 3 },
        { do: 'zia', who: 'roux', text: 'Tu dors ?', choices: [{ label: 'Oui', send: 'rien' }] }, { do: 'wait', seconds: 3 },
        { do: 'zia', text: 'Prêt ?', choices: [{ label: 'Oui', send: 'pret' }] }] },
      { id: 'pret', label: 'Prêt', when: [{ on: 'message', message: 'pret' }], rerun: 'ignore', do: [{ do: 'zia', text: 'Parfait.' }] },
    ],
  }, { start: 'sandbox' });
  const phone = page.locator('[data-zia-phone]'), notify = page.locator('[data-zia-notify]');
  // A message, then the question of an AI set to stay quiet: both only announced.
  await expect(notify).toContainText('Un simple message.');
  await expect(phone).toBeHidden();
  await expect(notify).toContainText('Tu dors ?');
  await expect(phone).toBeHidden();
  // Turning on the spot when ZIA asks: the phone waits until R-01 stops.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.down('ArrowLeft');
  await expect(notify).toContainText('Prêt ?', { timeout: 30_000 });
  await page.waitForTimeout(1_500);
  await expect(phone).toBeHidden();
  await page.keyboard.up('ArrowLeft');
  await expect(phone).toBeVisible();
  await expect(phone).toHaveAttribute('data-shows', 'zia');
  // Not answered yet: it stays while R-01 turns. Answered: R-01 drives off, it goes away.
  await page.keyboard.press('ArrowLeft', { delay: 400 });
  await expect(phone).toBeVisible();
  await phone.locator('[data-zia-choice]').click();
  await expect(phone).toContainText('Parfait.');
  await page.keyboard.press('ArrowLeft', { delay: 400 });
  await expect(phone).toBeHidden();
});
