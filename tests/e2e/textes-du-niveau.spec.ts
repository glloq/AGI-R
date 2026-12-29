// docs/231: « Réglages du niveau › Textes » : tout lire, corriger sur place, remplacer, ouvrir la source.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('les textes du niveau : corriger, garder une valeur, remplacer, ouvrir le nœud et revenir', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const room = fixtureRoom('salles/reactions') as { title: string; entities: Record<string, unknown>[]; reactions: Record<string, unknown>[]; memories: { id: string; label: string }[]; spawn: number[] } & Record<string, unknown>;
  const memory = room.memories.find(item => item.id === 'presses')!;
  const [x, , z] = room.spawn as [number, number, number];
  room.entities.push({ id: 'affiche-textes', label: 'Affiche du quai', solid: false, color: '#1d2b33', position: [x, 0.6, z - 1.2], size: [0.8, 0.4, 0.02],
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'Cartons a trier', frame: 'none', clue: false, reveal: 'always' } });
  room.reactions = [...room.reactions, { id: 'compte', label: 'Dire le compte', when: [{ on: 'level-starts' }], do: [{ do: 'say', text: 'Il rest {presses} cartons a trier', seconds: 4 }] }];
  room.dialogues = [{ id: 'accueil', label: 'Accueil', who: 'bleu', nodes: [
    { kind: 'start', id: 'depart', at: [0, 0], next: 'bonjour' },
    { kind: 'say', id: 'bonjour', at: [240, 0], channel: 'notify', text: 'Bonjour, il y a {presses} colis a trier.', next: 'question' },
    { kind: 'choice', id: 'question', at: [480, 0], text: 'Tu viens ?', choices: [{ label: 'Oui' }] },
  ] }];
  await openTestRoom(page, room, { edit: true });

  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.textes).click();
  const at = (words: string) => dialog.locator('.texts-row', { hasText: words });
  const message = dialog.locator('[data-text^="reactions."]').filter({ has: page.locator('.insert-value') }).last().locator('textarea');

  // La valeur se lit par le nom de sa mémoire, et reste la même une fois le texte corrigé.
  await expect(message).toHaveValue(`Il rest {${memory.label}} cartons a trier`);
  await message.fill(`Il reste {${memory.label}} cartons a trier`);
  await message.press('Enter');
  await expect(dialog.locator('.level-message')).toContainText('texte corrigé');

  // Un texte trop long reste dans son champ, avec la raison ; Échap le rend.
  const answer = at('Réponse 1 du joueur').locator('textarea');
  await answer.fill('x'.repeat(41));
  await answer.press('Tab');
  await expect(at('Réponse 1 du joueur').locator('.texts-fault')).toContainText('40 au plus');
  await answer.focus();
  await answer.press('Escape');
  await expect(answer).toHaveValue('Oui');
  await expect(dialog).toBeVisible();

  // Remplacer partout, en une étape.
  await dialog.locator('[data-texts-search]').fill('a trier');
  await expect(dialog.locator('.texts-row')).toHaveCount(3);
  await dialog.locator('[data-texts-by]').fill('à trier');
  await expect(dialog.locator('[data-texts-replace]')).toHaveText('Remplacer (3)');
  await dialog.locator('[data-texts-replace]').click();
  await expect(message).toHaveValue(`Il reste {${memory.label}} cartons à trier`);
  await expect(dialog.locator('.texts-row')).toHaveCount(3);
  await expect(dialog.locator('[data-texts-replace]')).toBeDisabled();

  // Un texte mène à son nœud ; la liste attend, au même endroit.
  await dialog.locator('[data-texts-node="bonjour"]').click();
  await expect(dialog).toBeHidden();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });
  await expect(page.locator('[data-term-settings] textarea').first()).toHaveValue(/colis à trier/);
  await page.locator('[data-term-texts]').click();
  await expect(dialog.locator('[data-texts-who]')).toHaveValue('bleu');
  await expect(dialog.locator('.texts-row')).toHaveCount(2);

  // L'affiche : « Ouvrir » la choisit dans Construire.
  await dialog.locator('[data-texts-who]').selectOption('');
  await dialog.locator('[data-texts-kind="sign"]').click();
  await dialog.locator('[data-texts-open="object:affiche-textes"]').click();
  await expect(page.locator('[data-decal-text]')).toHaveValue('Cartons à trier');
});
