// Lot TEL-1 (docs/187, greg 2026-12-25) : au téléphone, une conversation par IA et un menu qui dit
// qui écrit, ce qui n'est pas lu et qui attend une réponse. Une IA qui n'a rien dit n'y est pas.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

test('Téléphone : menu des IA, conversations séparées, réponse à Rouge sans toucher à celle de ZIA', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  await openTestRoom(page, {
    // Rouge's question stays a notification: the menu comes first.
    ...fixture, title: 'Deux IA au téléphone', settings: { ...fixture.settings, voices: { noir: { quiet: true } } },
    ziaKeywords: { entries: [{ id: 'merci', words: ['merci'], text: 'De rien, petit robot.' }] },
    dialogues: [{ id: 'question', label: 'Question', who: 'noir', nodes: [
      { kind: 'start', id: 'debut', next: 'demande' },
      { kind: 'typed', id: 'demande', text: 'L’employé du mois ?', outs: [{ label: 'juste', words: ['plante'], next: 'juste' }], other: { next: 'demande' } },
      { kind: 'say', id: 'juste', channel: 'phone', text: 'Exact.', next: 'fin' },
      { kind: 'end', id: 'fin' },
    ] }],
    reactions: [{ id: 'appel', label: 'Appel', when: [{ on: 'level-starts' }], rerun: 'ignore',
      do: [{ do: 'zia', text: 'Bienvenue au labo.' }, { do: 'wait', seconds: 1 }, { do: 'dialogue', dialogue: 'question' }] }],
  }, { start: 'sandbox' });
  const wifi = page.locator('[data-zia-network]');
  const phone = page.locator('[data-zia-phone]');
  await expect(wifi).toHaveAttribute('data-unread', '2');
  await expect(page.locator('[data-zia-notify] .zia-notify-name')).toHaveText('Rouge');
  await wifi.click();
  // The menu: only the two AIs of this level, the last to write first.
  const rows = phone.locator('[data-zia-contact]');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toHaveAttribute('data-zia-contact', 'noir');
  await expect(rows.nth(0)).toHaveAttribute('data-unread', '1');
  await expect(rows.nth(0)).toContainText('Attend ta réponse');
  await expect(rows.nth(1)).toContainText('Bienvenue au labo.');
  await page.screenshot({ path: test.info().outputPath('telephone-menu.png') });
  // ZIA's conversation holds only hers; what is written there does not answer Rouge.
  await rows.nth(1).click();
  await expect(phone).toContainText('Bienvenue au labo.');
  await expect(phone).not.toContainText('L’employé du mois ?');
  await expect(phone.locator('[data-zia-back]')).toHaveAttribute('data-unread', '1');
  const field = phone.locator('.zia-phone-input');
  await field.fill('merci la plante');
  await field.press('Enter');
  await expect(phone).toContainText('De rien, petit robot.');
  await phone.locator('[data-zia-back]').click();
  await expect(rows.filter({ hasText: 'Rouge' })).toContainText('Attend ta réponse');
  // Rouge's: her question, the player's words under it, her answer.
  await rows.filter({ hasText: 'Rouge' }).click();
  await field.fill('la plante verte');
  await field.press('Enter');
  await expect(phone.locator('.zia-phone-mine')).toHaveText('la plante verte');
  await expect(phone).toContainText('Exact.');
  // JOUEUR-2: the phone wears the colours of the AI it shows.
  await expect(phone).toHaveAttribute('data-ai', 'noir');
  await expect(phone).not.toContainText('De rien');
  await expect(field).toBeHidden();
  await expect(wifi).toHaveAttribute('data-unread', '');
  await page.screenshot({ path: test.info().outputPath('telephone-rouge.png') });
});
