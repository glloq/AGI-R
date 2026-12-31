// docs/246 § second passage : une longue liste de modèles attend derrière le choix fait, qui reste lisible ;
// un clic la montre, et elle reste ouverte pendant qu'on essaie.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';
import { openChoice } from './ui';

test('porte du plan : le modèle porté se lit, les autres s’ouvrent d’un clic, sans lien interne du plan', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  await selectEntity(page, 'plan-door-porte-reunion');
  const fold = page.locator('[data-choice-fold="door"]');
  await expect(fold.locator('summary')).toHaveText('Modèle · Panneau lisse');
  await expect(fold.locator('[data-door-look="plain"]')).toBeHidden();
  // An opening has all its settings in its sheet: no empty « Pièce » frame above it.
  await expect(page.locator('[data-plan-element]')).toHaveCount(0);
  // Another tab is looked through for its models: they come at once, and stay while trying them.
  await page.locator('[data-inspector-door-picker] [data-door-family="swing"]').click();
  await fold.locator('[data-door-look="wood"]').click();
  await expect(fold.locator('summary')).toHaveText('Modèle · Bois à panneaux');
  await expect(fold.locator('[data-door-look="wood"]')).toBeVisible();
  // Two leaves: the plan moves them together, « Liens » does not list the second one.
  await page.locator('[data-inspector-door-picker] [data-door-motion="swing2"]').click();
  await expect(page.locator('[data-inspector-door-picker] [data-door-motion="swing2"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-connections]')).not.toContainText('vantail');
});

test('affichage : visibilité et indice repliés, leur état écrit à côté', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  const base = fixtureRoom('salles/conduit') as { title: string; entities: object[] };
  await openTestRoom(page, { ...base, entities: [...base.entities,
    { id: 'mot', label: 'Mot essai', position: [0, 1, 1], size: [0.6, 0.3, 0.01], color: '#eeeeee', solid: false, mechanism: { type: 'decal', facing: '+z', content: 'text', text: 'SORTIE', clue: false, reveal: 'always', frame: 'none' } },
  ] }, { atelier: 'construire' });
  await selectEntity(page, 'mot');
  const behaviour = page.locator('[data-decal-behaviour]'), state = page.locator('[data-decal-behaviour-summary]');
  await expect(state).toHaveText('· toujours visible');
  await expect(page.locator('[data-decal-reveal]')).toBeHidden();
  await behaviour.locator('summary').click();
  await page.locator('[data-decal-reveal]').selectOption('robot-lamp');
  await expect(state).toHaveText('· sous la lampe du robot');
  await page.locator('[data-decal-clue]').check();
  await expect(state).toHaveText('· sous la lampe du robot, indice');
});

test('CLERK : les gestes choisis restent en vue, les autres moments attendent dessous', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  const base = fixtureRoom('salles/switch') as { title: string; entities: object[] };
  await openTestRoom(page, { ...base, entities: [...base.entities,
    { id: 'clerk', label: 'CLERK', position: [0, 1.115, -1.5], size: [2.66, 2.23, 1.82], color: '#e9ad20', solid: true, model: 'clerk-station', mechanism: { type: 'clerk', range: 1.6 } },
  ] }, { atelier: 'construire' });
  await selectEntity(page, 'clerk');
  const gestures = page.locator('[data-puppet-gestures]');
  await expect(gestures.locator('[data-choice-fold="moments"] > summary')).toHaveText('Choisir un geste · 8 à sa façon');
  await openChoice(gestures, 'moments');
  await gestures.locator('[data-puppet-moment="denied"]').selectOption('g:shrug');
  await expect(gestures.locator('[data-choice-fold="moments"] > summary')).toHaveText('Autres moments · 7 à sa façon');
  await expect(gestures.locator('[data-choice-fold] [data-puppet-moment="denied"]')).toHaveCount(0);
  await expect(gestures.locator('[data-puppet-moment="denied"]')).toBeVisible();
});
