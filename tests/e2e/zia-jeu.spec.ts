// Lots Z-3 à Z-7 (docs/72 § 7 ; greg 2026-12-12) : ZIA écrit, sa notification s'ouvre en haut au
// centre ; l'icône réseau du coin joueur montre ses barres ; le téléphone (clic ou C) permet de lui
// répondre ; sa réponse envoie un message aux réactions (image, humeur) ; réseau coupé : elle parle
// par une bulle près du haut-parleur, sans bouton.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

test('ZIA : notification en haut, téléphone et réponse, image, réseau coupé et bulle du haut-parleur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    // Her questions stay a notification here: what this test looks at first.
    ...fixture, title: 'ZIA en jeu', settings: { ...fixture.settings, voices: { zia: { quiet: true } } },
    entities: [...fixture.entities,
      { id: 'hp-zia', label: 'Haut-parleur', position: [0.3, 0.9, 0.8], size: [0.3, 0.2, 0.2], color: '#3a3f44', solid: false, mechanism: { type: 'speaker', message: 'Bip.', tones: '', seconds: 2 } },
    ],
    reactions: [
      { id: 'bonjour', label: 'Bonjour', when: [{ on: 'level-starts' }], rerun: 'ignore',
        do: [{ do: 'zia', text: 'Bonjour R-01. Tu m’entends ?', choices: [{ label: 'Oui', send: 'oui' }, { label: 'Non', send: 'non' }] }] },
      { id: 'oui', label: 'Oui', when: [{ on: 'message', message: 'oui' }], rerun: 'ignore',
        do: [{ do: 'zia', text: 'Merci ! Un souvenir pour toi.', mood: 'happy', image: 'landscape' }, { do: 'wait', seconds: 1.5 },
          { do: 'zia-network', value: 0 }, { do: 'zia', text: 'Coupure : je parle par le haut-parleur.' },
          { do: 'zia', text: 'Ça va ?', choices: [{ label: 'Oui', send: 'ok' }] },
          { do: 'wait', seconds: 12 }, { do: 'zia-network', value: 3 }] },
    ],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  const notify = page.locator('[data-zia-notify]');
  const wifi = page.locator('[data-zia-network]');
  // Her notification, at the top centre; the network icon in the corner, before the gear.
  await expect(notify).toBeVisible();
  await expect(notify).toContainText('Bonjour R-01. Tu m’entends ?');
  await expect(wifi).toHaveAttribute('data-level', '3');
  const order = await page.locator('[data-player-corner] > button:not([hidden])').evaluateAll(nodes => nodes.map(node => (node as HTMLElement).dataset.ziaNetwork !== undefined ? 'zia' : (node as HTMLElement).dataset.gameSettingsButton !== undefined ? 'gear' : 'other'));
  expect(order.indexOf('zia')).toBe(order.indexOf('gear') - 1);
  const box = (await notify.boundingBox())!;
  const stage = (await view.boundingBox())!;
  expect(Math.abs(box.x + box.width / 2 - (stage.x + stage.width / 2))).toBeLessThan(20);
  expect(box.y - stage.y).toBeLessThan(30);
  await page.screenshot({ path: test.info().outputPath('zia-notification.png') });
  // A click opens the phone; she is answered there.
  await notify.click();
  const phone = page.locator('[data-zia-phone]');
  await expect(phone).toBeVisible();
  await expect(notify).toBeHidden();
  await phone.locator('[data-zia-choice="1:0"]').click();
  await expect(phone.locator('.zia-phone-mine')).toHaveText('Oui');
  await expect(phone).toContainText('Merci ! Un souvenir pour toi.');
  await expect(phone.locator('canvas.zia-phone-picture')).toBeVisible();
  await expect(phone.locator('.zia-phone-mood')).toContainText('joyeuse');
  await page.screenshot({ path: test.info().outputPath('zia-telephone.png') });
  // The network is cut: the phone closes and does not open again (answer 481); her words float by
  // the speaker; her question waits, and nothing announces it (TEL-3).
  await expect(wifi).toHaveAttribute('data-level', '0');
  await expect(phone).toBeHidden();
  const bubble = page.locator('[data-zia-bubble]');
  await expect(bubble).toContainText('Coupure : je parle par le haut-parleur.');
  await expect(bubble).toBeVisible();
  await expect(bubble).toHaveCSS('pointer-events', 'none');
  await expect(bubble).toHaveCSS('box-shadow', 'none');
  // ZIA-NOEUDS-5: her face in the bubble, drawn to the player's distance.
  await expect(bubble.locator('.zia-bubble-avatar canvas')).toHaveCount(1);
  expect(Number(await bubble.evaluate(node => getComputedStyle(node).getPropertyValue('--zia-scale')))).toBeGreaterThanOrEqual(0.75);
  // Her beep comes out of that speaker (SO-U7).
  await expect(view).toHaveAttribute('data-sound-cues', /:chime$/);
  // Neither C nor the icon opens the phone without network.
  await view.focus();
  await page.keyboard.press('c');
  await wifi.click();
  await expect(phone).toBeHidden();
  await expect(notify).toBeHidden();
  await expect(wifi).toHaveAttribute('data-unread', '');
  await expect(wifi).toHaveAttribute('data-level', '0');
  await page.screenshot({ path: test.info().outputPath('zia-bulle.png') });
  // The network is back: her question comes with its notification; the speaker's words are not in the phone.
  await expect(wifi).toHaveAttribute('data-level', '3', { timeout: 60_000 });
  await expect(notify).toContainText('Ça va ?');
  await expect(wifi).toHaveAttribute('data-unread', '1');
  await notify.click();
  await expect(phone).toContainText('Ça va ?');
  await expect(phone).toContainText('Merci ! Un souvenir pour toi.');
  await expect(phone).not.toContainText('Coupure : je parle par le haut-parleur.');
});

test('ZIA : le joueur lui écrit au téléphone, elle répond à ses mots-clés (ZA-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'ZIA écoute',
    reactions: [
      { id: 'bonjour', label: 'Bonjour', when: [{ on: 'level-starts' }], rerun: 'ignore', do: [{ do: 'zia', text: 'Écris-moi !' }] },
      { id: 'code', label: 'Code', when: [{ on: 'message', message: 'code-demande' }], rerun: 'ignore', do: [{ do: 'zia', text: 'Tu insistes, hein.' }] },
    ],
    ziaKeywords: { entries: [{ id: 'code', words: ['code', 'mot de passe'], text: 'Cherche sous la lampe.', send: 'code-demande' }], fallback: 'Hein ?' },
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-zia-notify]')).toContainText('Écris-moi !');
  await page.locator('[data-zia-network]').click();
  const phone = page.locator('[data-zia-phone]');
  await expect(phone).toBeVisible();
  const field = phone.getByLabel('Écrire à ZIA');
  await field.fill('Quel est le CODE ?');
  await field.press('Enter');
  await expect(phone.locator('.zia-phone-mine')).toContainText('Quel est le CODE ?');
  await expect(phone).toContainText('Cherche sous la lampe.');
  // The answer also sent its message to the logic.
  await expect(phone).toContainText('Tu insistes, hein.');
  // The game's keys do not drive R-01 while she is written to.
  const before = await canvas.getAttribute('data-robot-position');
  await field.fill('wwww');
  await field.press('Enter');
  await expect(phone).toContainText('Hein ?');
  expect(await canvas.getAttribute('data-robot-position')).toBe(before);
});
