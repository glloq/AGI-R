// Lot Z-11 (greg 2026-12-12) : le jeu se souvient des parties du joueur sur sa machine ; la logique
// lit la fin de la partie précédente et ZIA s'adapte ; une partie est comptée à chaque ouverture.
import { expect, test } from '@playwright/test';
import { openTestRoom } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

test('mémoire du joueur : ZIA se souvient d’une batterie vide, la partie est comptée sur sa machine', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const room = {
    ...fixture, title: 'ZIA se souvient',
    reactions: [
      { id: 'bonjour', label: 'Bonjour', when: [{ on: 'level-starts' }], rerun: 'ignore',
        do: [{ do: 'if', if: { mode: 'all', terms: [{ lastEnding: 'battery', is: true }] },
          then: [{ do: 'zia', text: 'Batterie vide la dernière fois !' }],
          else: [{ do: 'zia', text: 'Première visite ?' }] }] },
    ],
  };
  const key = `agi-r.player-history.${fixture.id}`;
  await page.addInitScript(([name, value]) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(name!, value!); sessionStorage.setItem('seeded', '1'); } },
    [key, JSON.stringify({ plays: 2, battery: 1, ending: 'battery', lastFalls: 1 })]);
  await openTestRoom(page, room, { start: 'sandbox' });
  await expect(page.locator('[data-zia-notify]')).toContainText('Batterie vide la dernière fois !');
  const stored = JSON.parse(await page.evaluate(name => localStorage.getItem(name) ?? '{}', key));
  expect(stored).toMatchObject({ plays: 3, battery: 1, ending: 'quit' });
});
