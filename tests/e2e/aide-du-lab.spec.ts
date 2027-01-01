// Aide du Lab (docs/247) : chaque étape éclaire sa zone, dans la pièce vide (la première qu'un
// auteur ouvre) et dans Complexe ; « Aide » joue le chapitre de l'onglet ouvert et ne change rien.
import { expect, test, type Page } from '@playwright/test';
import { LAB_GUIDE } from '../../src/content/lab-guide';
import { atelier, hooks } from './ui';

const guide = (page: Page) => page.locator(hooks.guide.window);
async function openLab(page: Page, scene: string, name = 'construire') {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(`./?page=studio&scene=${scene}&edit=1&atelier=${name}`);
  await expect(page.locator(hooks.tester)).toBeVisible({ timeout: 40_000 });
}

for (const scene of ['vide', 'complexe']) test(`tout le tuto : chaque étape montre sa zone (${scene})`, async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  await openLab(page, scene);
  await page.locator(hooks.open.aide).click();
  await guide(page).locator(hooks.guide.raccourcis).click();
  await guide(page).locator(hooks.guide.toutLeTuto).click();
  for (const chapter of LAB_GUIDE) for (const step of chapter.steps) {
    const name = `${chapter.id}/${step.id}`;
    await expect(guide(page), name).toHaveAttribute('data-step', name);
    await expect(guide(page), name).not.toHaveAttribute('data-waiting', '', { timeout: 25_000 });
    // « soft » : un seul passage nomme toutes les zones perdues.
    await expect.soft(guide(page), `${name} : zone introuvable, corriger src/content/lab-guide.ts`).toHaveAttribute('data-found', String(step.show.length));
    await expect(guide(page).locator('.lab-guide-card'), name).toBeInViewport({ ratio: 1 });
    await guide(page).locator(hooks.guide.suivant).click();
  }
  await expect(guide(page)).toHaveCount(0);
  await expect(atelier(page, 'construire')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-edit-undo]')).toBeDisabled();
});

test('Aide : un outil ouvert par la visite se referme, celui de l’auteur revient', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openLab(page, 'vide');
  await page.locator(hooks.leftTab.outils).click();
  const tile = (key: string) => page.locator(`[data-tool-tile="${key}"]`);
  const visit = async (step: string) => {
    await page.locator(hooks.open.aide).click();
    while (await guide(page).getAttribute('data-step') !== step) await guide(page).locator(hooks.guide.suivant).click();
    await expect(guide(page)).not.toHaveAttribute('data-waiting', '');
  };
  await visit('construire/escaliers');
  await expect(tile('stairs')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(tile('stairs')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-tools-open]')).toBeHidden();
  await tile('doors').click();
  await visit('construire/catalogue');
  await page.keyboard.press('Escape');
  await expect(tile('doors')).toHaveAttribute('aria-pressed', 'true');
  await expect(tile('rooms')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-tools-open]')).toBeVisible();
  await expect(page.locator('[data-edit-undo]')).toBeDisabled();
});

test('Aide : le chapitre de l’onglet ouvert, ses raccourcis, puis tout revient en place', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openLab(page, 'vide', 'orchestrer');
  await expect(atelier(page, 'orchestrer')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  await page.locator(hooks.leftTab.arborescence).click();
  await page.locator(hooks.open.aide).click();
  await expect(guide(page)).toHaveAttribute('data-step', 'orchestrer/cartes');
  await expect(guide(page).locator(hooks.guide.precedent)).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await expect(guide(page)).toHaveAttribute('data-step', 'orchestrer/creer');
  await page.keyboard.press('ArrowLeft');
  for (let step = 0; step < 5; step++) await guide(page).locator(hooks.guide.suivant).click();
  await expect(guide(page)).toHaveAttribute('data-step', 'orchestrer/raccourcis');
  await guide(page).locator(hooks.guide.suivant).click();
  await expect(guide(page)).toHaveCount(0);
  await expect(atelier(page, 'orchestrer')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator(hooks.leftTab.arborescence)).toHaveAttribute('aria-selected', 'true');
  // Échap ferme ; les commandes de R-01 restent à un clic.
  await page.locator(hooks.open.aide).click();
  await page.keyboard.press('Escape');
  await expect(guide(page)).toHaveCount(0);
  await page.locator(hooks.open.aide).click();
  await guide(page).locator(hooks.guide.raccourcis).click();
  await guide(page).locator(hooks.guide.commandes).click();
  await expect(page.locator(hooks.dialog.aide)).toBeVisible();
  await page.locator(hooks.dialog.aide).locator(hooks.fermer).click();
  // Pendant un test : les commandes, pas la visite.
  await page.locator(hooks.tester).click();
  await expect(page.locator(hooks.editer)).toBeVisible({ timeout: 20_000 });
  await page.locator(hooks.open.aide).click();
  await expect(page.locator(hooks.dialog.aide)).toBeVisible();
  await expect(guide(page)).toHaveCount(0);
});

test('Aide d’Animer par étapes : chaque zone existe aussi à la première ouverture', async ({ page }) => {
  await page.addInitScript(() => localStorage.removeItem('agi-r.animation-editor.v2'));
  await openLab(page, 'vide', 'animer');
  await expect(page.locator('[data-anim-pane="steps"]')).toBeVisible({ timeout: 20_000 });
  await page.locator(hooks.open.aide).click();
  const chapter = LAB_GUIDE.find(item => item.id === 'animer')!;
  for (const step of chapter.steps) {
    await expect(guide(page)).toHaveAttribute('data-step', `animer/${step.id}`);
    await expect(guide(page)).not.toHaveAttribute('data-waiting', '', { timeout: 25_000 });
    await expect.soft(guide(page), step.id).toHaveAttribute('data-found', String(step.show.length));
    await guide(page).locator(hooks.guide.suivant).click();
  }
  await guide(page).locator(hooks.guide.suivant).click();
  // The visit never opens the timeline in place of the author.
  await expect(page.locator('[data-anim-pane="steps"]')).toBeVisible();
});
