// Les mots du Lab, vérifiés une seule fois (lot TESTS-5, docs/114, ADR 0186). Les autres scénarios
// visent les boutons par leurs repères `data-*` (tests/e2e/ui.ts) : renommer un bouton change une
// ligne ici, pas une dizaine de fichiers. Ce test garde aussi ce que lit un lecteur d'écran.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('les boutons du Lab portent les mots que lit l’auteur, et leurs repères stables', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/terminals'), { edit: true });
  await expect(page.locator(hooks.ateliers)).toHaveAccessibleName('Ateliers');
  for (const [key, name] of Object.entries({ construire: 'Construire', animer: 'Animer', personnages: 'Personnages', orchestrer: 'Orchestrer', zia: 'ZIA', meshs: 'Meshs', sons: 'Sons' })) {
    await expect(page.locator(hooks.atelier[key as keyof typeof hooks.atelier])).toContainText(name);
  }
  for (const [key, name] of Object.entries({ charger: 'Charger', exporter: 'Exporter', nouvelleScene: 'Nouveau niveau', plan: 'Plan', reglagesNiveau: 'Réglages du niveau', aide: 'Aide', reglagesLab: 'Réglages du Lab' })) {
    await expect(page.locator(hooks.open[key as keyof typeof hooks.open])).toHaveAccessibleName(name);
  }
  // In edit mode the toggle offers « Tester »; in play it offers « Éditer ».
  await expect(page.locator(hooks.tester)).toContainText('Tester');
  for (const [key, name] of Object.entries({ outils: 'Outils', catalogue: 'Catalogue', arborescence: 'Arborescence' })) {
    await expect(page.locator(hooks.leftTab[key as keyof typeof hooks.leftTab])).toHaveText(name);
  }

  await page.locator(hooks.open.exporter).click();
  const exporting = page.locator(hooks.dialog.exporter);
  await expect(exporting).toHaveAccessibleName('Exporter');
  await expect(exporting.locator(hooks.exportNiveau)).toHaveText('Exporter le niveau');
  await expect(exporting.locator(hooks.exportJeu)).toHaveText('Exporter pour le jeu');
  await expect(exporting.locator(hooks.fermer)).toHaveText('Fermer');
  await exporting.locator(hooks.fermer).click();

  await page.locator(hooks.open.nouvelleScene).click();
  const fresh = page.locator(hooks.dialog.nouvelleScene);
  await expect(fresh).toHaveAccessibleName('Nouveau niveau');
  await expect(fresh.locator(hooks.creerEtEditer)).toHaveText('Créer et éditer');
  await fresh.locator('[data-new-room-close]').click();

  await page.locator(hooks.open.reglagesNiveau).click();
  await expect(page.locator(hooks.dialog.reglagesNiveau)).toHaveAccessibleName(/^Réglages du niveau/);
  for (const [key, name] of Object.entries({ general: 'Général', ambiance: 'Ambiance', objectifs: 'Objectifs', chargement: 'Chargement', moteur: 'Moteur & performances', statistiques: 'Statistiques', verification: /^Vérification/ })) {
    await expect(page.locator(hooks.levelTab[key as keyof typeof hooks.levelTab])).toHaveText(name);
  }
  await page.locator('[data-level-close]').click();

  await page.locator(hooks.open.plan).click();
  await expect(page.locator(hooks.dialog.plan)).toHaveAccessibleName('Plan d’étage');
  await page.keyboard.press('Escape');

  await page.locator(hooks.atelier.sons).click();
  await expect(page.locator(hooks.sons.dock)).toHaveAccessibleName('Sons');
  for (const [key, name] of Object.entries({ sources: 'Sources', bibliotheque: 'Bibliothèque', creation: 'Création', robot: 'Robot' })) {
    await expect(page.locator(hooks.sons.left).locator(hooks.sons.tab[key as keyof typeof hooks.sons.tab])).toHaveText(name);
  }
  await page.locator(hooks.atelier.construire).click();

  await page.locator(hooks.tester).click();
  await expect(page.locator(hooks.editer)).toContainText('Éditer');
  await expect(page.locator(hooks.open.controlesTest)).toHaveAccessibleName('Contrôles du test');
});
