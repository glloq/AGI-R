// VOIX-1 (docs/109, greg 2026-12-19) : les IA disent leurs messages avec les phonèmes de COMPOUI,
// chacune dans sa voix ; l'onglet ZIA règle la voix de l'IA choisie sous la Distribution.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

const veilleuse = async () => {
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
};

test('onglet ZIA : la voix de Roux se règle, s’essaie et revient à sa base', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, { ...await veilleuse(), title: 'Voix' }, { atelier: 'terminaux' });
  const bar = page.locator('[data-cast-bar]');
  await expect(bar).toBeVisible({ timeout: 20_000 });
  await bar.locator('[data-cast-who="roux"]').click();
  const panel = page.locator('[data-cast-extras] [data-voice-panel]');
  await panel.locator(':scope > summary').click();
  await expect(panel.locator(':scope > summary')).toHaveText('Voix de Roux');
  await expect(panel.locator('[data-voice-base]')).toHaveValue('smiley');
  // Ses curseurs partent de sa base (débit ×2 : les 3,35 de la voix claire ralentis, VOIX-4).
  await expect(panel.locator('[data-voice-knob="rate"]')).toHaveValue('2');
  await panel.locator('[data-voice-base]').selectOption('ronds');
  await panel.locator('[data-voice-knob="melody"]').fill('2');
  await panel.locator('[data-voice-knob="melody"]').dispatchEvent('change');
  // Une autre IA puis Roux : ses réglages restent.
  await bar.locator('[data-cast-who="zia"]').click();
  await expect(panel.locator(':scope > summary')).toHaveText('Voix de ZIA');
  await expect(panel.locator('[data-voice-base]')).toHaveValue('zia');
  await bar.locator('[data-cast-who="roux"]').click();
  await expect(panel.locator('[data-voice-base]')).toHaveValue('ronds');
  await expect(panel.locator('[data-voice-knob="melody"]')).toHaveValue('2');
  await expect(panel.locator('[data-voice-knob="melody"]')).toHaveAttribute('data-own', 'true');
  await panel.locator('[data-voice-listen]').click();
  await expect(panel).toHaveAttribute('data-voice-played', '1');
  await page.screenshot({ path: test.info().outputPath('voix-roux.png') });
  await panel.locator('[data-voice-reset]').click();
  await expect(panel.locator('[data-voice-base]')).toHaveValue('smiley');
  await expect(panel.locator('[data-voice-knob="melody"]')).toHaveAttribute('data-own', 'false');
});

test('en jeu : ZIA dit son message, une IA muette reste écrite', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const fixture = await veilleuse();
  const room = {
    ...fixture, title: 'Voix en jeu',
    settings: { ...fixture.settings, voices: { gris: { mute: true } } },
    reactions: [
      { id: 'bonjour', label: 'Bonjour', when: [{ on: 'level-starts' }], rerun: 'ignore',
        do: [{ do: 'zia', text: 'Bonjour R-01.' }, { do: 'wait', seconds: 1 }, { do: 'zia', who: 'gris', text: 'Je reste muette.' }, { do: 'wait', seconds: 1 }, { do: 'zia', who: 'bleu', text: 'Moi je parle.' }] },
    ],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-zia-notify]')).toContainText('Bonjour R-01.');
  await expect(view).toHaveAttribute('data-zia-spoken', '1:zia', { timeout: 15_000 });
  await expect(page.locator('[data-zia-notify]')).toContainText('Moi je parle.', { timeout: 15_000 });
  // Gris est muette : le message suivant dit est celui de Bleu.
  await expect(view).toHaveAttribute('data-zia-spoken', '2:bleu', { timeout: 15_000 });
});

test('onglet ZIA : un mot deviné de la phrase d’essai passe dans la prononciation du niveau (VOIX-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, { ...await veilleuse(), title: 'Lexique' }, { atelier: 'terminaux' });
  const bar = page.locator('[data-cast-bar]');
  await expect(bar).toBeVisible({ timeout: 20_000 });
  const panel = page.locator('[data-cast-extras] [data-voice-panel]');
  await panel.locator(':scope > summary').first().click();
  await panel.locator('[data-voice-sample]').fill('Bonjour Zorglub, touche C.');
  const lexicon = panel.locator('[data-voice-lexicon]');
  await lexicon.locator('summary').click();
  await lexicon.locator('[data-voice-guessed] button', { hasText: 'zorglub' }).click();
  await expect(lexicon.locator('[data-lexicon-word]')).toHaveValue('zorglub');
  await lexicon.locator('[data-lexicon-say]').fill('zorglube');
  await lexicon.locator('[data-lexicon-add]').click();
  await expect(lexicon.locator('[data-lexicon-entry="zorglub"]')).toBeVisible();
  await expect(lexicon.locator('summary')).toHaveText('Prononciation du niveau (1)');
  await expect(lexicon.locator('[data-voice-guessed] button', { hasText: 'zorglub' })).toHaveCount(0);
  await panel.locator('[data-voice-mood]').selectOption('sleepy');
  await panel.locator('[data-voice-listen]').click();
  await expect(panel).toHaveAttribute('data-voice-played', '1');
  await page.screenshot({ path: test.info().outputPath('voix-lexique.png') });
});

test('COMPLEXE-5 : ZIA réglée « par le haut-parleur » parle à côté de lui malgré le réseau, et rien n’en reste au téléphone (TEL-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'ZIA au haut-parleur',
    settings: { ...fixture.settings, voices: { zia: { speaker: true } } },
    entities: [...fixture.entities,
      { id: 'hp-zia', label: 'Haut-parleur', position: [0.3, 0.9, 0.8], size: [0.3, 0.2, 0.2], color: '#3a3f44', solid: false, mechanism: { type: 'speaker', message: 'Bip.', tones: '', seconds: 2 } }],
    reactions: [{ id: 'bonjour', label: 'Bonjour', when: [{ on: 'level-starts' }], rerun: 'ignore',
      do: [{ do: 'zia', text: 'Je parle d’ici.' }, { do: 'wait', seconds: 1 }, { do: 'zia', text: 'Tu réponds ?', choices: [{ label: 'Oui', send: 'oui' }] }] }],
  };
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('[data-zia-bubble]')).toContainText('Je parle d’ici.');
  // Her question opens the phone (TEL-2), without what she said aloud (TEL-3).
  await expect(page.locator('[data-zia-phone]')).toContainText('Tu réponds ?', { timeout: 15_000 });
  await expect(page.locator('[data-zia-phone]')).not.toContainText('Je parle d’ici.');
});

test('« Parle d’abord par les haut-parleurs » suit l’IA choisie et survit à « Voix de base », comme l’ouverture du téléphone', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=terminaux');
  // RESEAU-1 (docs/213): where she speaks is set with the network and the speakers, no longer in her voice.
  await page.locator('[data-term-tab="places"]').click();
  const aloud = page.locator('[data-voice-speaker]');
  await expect(aloud).toBeChecked();
  const panel = page.locator('[data-voice-panel]');
  await panel.locator(':scope > summary').click();
  await panel.locator('[data-voice-reset]').click();
  await expect(aloud).toBeChecked();
  // TEL-2: her questions open the phone, unless unticked; the base voice keeps the choice.
  const opens = panel.locator('[data-voice-phone]');
  await expect(opens).toBeChecked();
  await opens.uncheck();
  await panel.locator('[data-voice-reset]').click();
  await expect(opens).not.toBeChecked();
  await expect(aloud).toBeChecked();
  await page.locator('[data-cast-who="bleu"]').click();
  await expect(aloud).not.toBeChecked();
  await expect(opens).toBeChecked();
  await aloud.check();
  await expect(aloud).toBeChecked();
});
