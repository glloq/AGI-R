// Lot Z-3 (docs/72 ; greg 2026-12-10, réponses 113 à 115) : la boîte de messages de ZIA. Un haut-
// parleur à portée parle : son message arrive dans la boîte, qui se rouvre réduite à l'en-tête avec
// un message non lu ; ouverte, réduite, fermée ; fermée, « Se connecter » la rouvre.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

test('boîte de ZIA : message d’un haut-parleur à portée, en-tête, ouverte, fermée, « Se connecter »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'Boîte de ZIA',
    entities: [...fixture.entities,
      { id: 'mise-en-route', label: 'Mise en route', position: [2.3, 0.6, 2.6], size: [0.1, 0.14, 0.04], color: '#d8a45f', solid: false, backstage: false, mechanism: { type: 'switch', initial: true } },
      { id: 'hp-zia', label: 'Haut-parleur du couloir', position: [0.8, 2.2, 2.4], size: [0.3, 0.2, 0.2], color: '#3a3f44', solid: false, mechanism: { type: 'speaker', message: 'Bonjour R-01. Je suis ZIA.', tones: '', seconds: 30 } },
    ],
    links: [{ from: 'mise-en-route', to: 'hp-zia', input: 'in' }],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  const box = page.locator('[data-zia-window]');
  // Her message reopens the box, reduced to its header, one message unread.
  await expect(view).toHaveAttribute('data-zia-box', 'header|1|hp-zia');
  await expect(box.locator('[data-zia-unread]')).toHaveText('1');
  await expect(box.locator('.zia-box-messages')).toBeHidden();
  // Open: the conversation, nothing unread; the subtitle gives way to the box.
  await box.locator('[data-zia-toggle]').click();
  await expect(view).toHaveAttribute('data-zia-box', 'open|0|hp-zia');
  await expect(box.locator('.zia-box-message')).toContainText('Bonjour R-01. Je suis ZIA.');
  await expect(page.locator('[data-announcement-hud]')).toBeHidden();
  await page.screenshot({ path: test.info().outputPath('zia-boite.png') });
  // Reduced, then closed: within reach, « Se connecter » opens it again.
  await box.locator('[data-zia-reduce]').click();
  await expect(view).toHaveAttribute('data-zia-box', 'header|0|hp-zia');
  await box.locator('[data-zia-close]').click();
  await expect(box).toBeHidden();
  const connect = page.locator('[data-zia-connect]');
  await expect(connect).toBeVisible();
  await connect.click();
  await expect(view).toHaveAttribute('data-zia-box', 'open|0|hp-zia');
});
