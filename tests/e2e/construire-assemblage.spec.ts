// Lot OU-3 (réponses 305, 309, 310 et 311) : un assemblage du catalogue garde son groupe une fois posé.
// Un clic dans la vue choisit tout l'assemblage, un double-clic une pièce seule ; l'inspecteur
// montre l'action de chaque pièce qui bouge, avec sa course et sa durée pour cet objet.
import { expect, test } from '@playwright/test';
import { editorTool, selectEntity } from './helpers';

test('assemblage : clic = tout l’assemblage, curseur de durée, double-clic = une pièce', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('group', { name: 'Parties du catalogue' }).getByRole('button', { name: 'Assemblages' }).click();
  await left.locator('[data-catalog-section="assemblies/portes"] > summary').click();
  await left.locator('[data-catalog-item="prefab:door-office"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.5 } });
  await selectEntity(page, 'door-office-1-door');
  const anchor = async () => {
    let previous = '';
    await expect.poll(async () => {
      const now = await canvas.getAttribute('data-edit-anchor') ?? '';
      const stable = now === previous && /^\d+,\d+$/.test(now);
      previous = now;
      return stable;
    }, { intervals: [700], timeout: 15_000 }).toBe(true);
    return previous.split(',').map(Number) as [number, number];
  };
  const [x, y] = await anchor();
  // From the scene tree, one piece: no « Assemblage ».
  const panel = page.locator('[data-assembly-panel]');
  await expect(canvas).toHaveAttribute('data-edit-group', '1');
  await expect(panel).toBeHidden();
  await selectEntity(page, '');
  // A click in the view: the whole assembly.
  await editorTool(page, 'Sélection');
  await page.mouse.click(x, y);
  await expect(canvas).toHaveAttribute('data-edit-group', /^([3-9]|\d\d)$/);
  await expect(panel).toBeVisible();
  await expect(panel.locator('.assembly-title')).toHaveText('Assemblage « Porte battante de bureau »');
  const seconds = panel.locator('[data-assembly-slider="door-office-1-door:seconds"]');
  await expect(seconds).toHaveValue('0.8');
  // A swing door has no course, only its duration; set for this door, the whole assembly stays chosen.
  await expect(panel.locator('[data-assembly-slider="door-office-1-door:course"]')).toHaveCount(0);
  await seconds.fill('1.5');
  await expect(panel.locator('[data-assembly-slider="door-office-1-door:seconds"]')).toHaveValue('1.5');
  await expect(canvas).toHaveAttribute('data-edit-group', /^([3-9]|\d\d)$/);
  await expect(panel.locator('[data-assembly-meshes="door-office-1-door"]')).toBeVisible();
  // « Essayer » (lot OU-3b): the door drawn half open in the view, the level unchanged.
  const trial = panel.locator('[data-assembly-trial="door-office-1-door"]');
  await trial.fill('0.5');
  await expect(canvas).toHaveAttribute('data-edit-trial', 'door-office-1-door:0.50');
  await expect(panel.locator('.assembly-trial output')).toHaveText('50 %');
  await trial.fill('0');
  await expect(canvas).toHaveAttribute('data-edit-trial', '');
  await trial.fill('1');
  await expect(canvas).toHaveAttribute('data-edit-trial', 'door-office-1-door:1.00');
  // A double-click: one piece alone.
  await page.mouse.click(x, y);
  await page.mouse.click(x, y);
  await expect(canvas).toHaveAttribute('data-edit-group', '1');
  await expect(panel).toBeHidden();
  // Another choice puts the door back in its place.
  await expect(canvas).toHaveAttribute('data-edit-trial', '');
  // The duration was kept, for this door only: chosen again, the assembly shows it.
  await selectEntity(page, '');
  await page.waitForTimeout(600);
  await page.mouse.click(x, y);
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-assembly-slider="door-office-1-door:seconds"]')).toHaveValue('1.5');
  // A piece of the list chooses it alone.
  await panel.locator('[data-assembly-member="door-office-1-door"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'door-office-1-door');
  await expect(canvas).toHaveAttribute('data-edit-group', '1');
});
