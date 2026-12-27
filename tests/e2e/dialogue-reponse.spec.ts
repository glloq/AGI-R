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
  await expect(notify).toContainText('L’employé du mois ?');
  await notify.click();
  const phone = page.locator('[data-zia-phone]');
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
  await page.locator('[data-zia-notify]').click();
  const phone = page.locator('[data-zia-phone]');
  const field = phone.locator('.zia-phone-input');
  await field.fill('Tu aimes la musique ?');
  await field.press('Enter');
  await expect(phone).toContainText('Le silence me suffit.');
  await field.fill('La plante verte');
  await field.press('Enter');
  await expect(phone).toContainText('Exact.');
});
