// Sandbox : mécanismes et contrôles.
import { expect, test } from '@playwright/test';
import { approachPrompt, east, editorTool, entityCount, face, faceTowards, fixtureRoom, frameSelection, goTo, openFiles, openRobotSettings, openTestRoom, robotPosition, selectEntity, selectStation, setProfile, settings, stationFrame, turnSteps, untilPlayable, west } from './helpers';
import { hooks } from './ui';

test('cesse de soumettre des images quand la scène est immobile puis reprend au mouvement', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-render-state', 'idle', { timeout: 10_000 });
  await expect(page.locator('[data-hud]')).toContainText('au repos');
  await canvas.focus();
  await page.keyboard.down('d');
  await expect(canvas).toHaveAttribute('data-render-state', 'active');
  await page.keyboard.up('d');
  await expect(canvas).toHaveAttribute('data-render-state', 'idle', { timeout: 10_000 });
});

test('change de scène dans le Lab et observe la transmission d’angle', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/angle'));
  await expect(page.locator('[data-edit-status]')).toContainText('ouverte en édition');
  await expect(page.locator('[data-status]')).toContainText('Manivelle');
  await page.locator('canvas[data-robot-model]').focus();
  await turnSteps(page, 1);
  // v16: the crank sends its step; the mirror turns by its positions (60° per step).
  await expect(page.locator('[data-trace]')).toContainText('crank · cran 2');
  await expect(page.locator('[data-trace]')).toContainText('mirror · 60°');
});

test('ramasse le module et le dépose dans le socle du Lab', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/socket'));
  await expect(page.locator('[data-status]')).toContainText('Module transportable');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-status]')).toContainText('Module transporté');
  await approachPrompt(page, -Math.PI / 8, 'Socle du module');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await expect(page.locator('[data-status]')).not.toContainText('Module transporté');
});

test('arme le compteur et traverse la porte commandée par la plaque', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/plate'));
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Compteur');
  await page.locator('canvas[data-robot-model]').focus();
  for (let press = 0; press < 3; press++) await page.keyboard.press('e');
  await expect(trace).toContainText('enable · actif');
  await page.keyboard.down('w');
  await expect(trace).toContainText('gate · actif');
  // Driven in real time: R-01 leaves the plate after a few simulated seconds, which a slow software
  // renderer (CI) spreads over a longer wall time (8 s were not enough there, 2026-12-22).
  await expect(trace).toContainText('gate · inactif', { timeout: process.env.CI ? 30_000 : 8000 });
  await page.keyboard.up('w');
});

test('mémorise les impulsions A, C, B et déverrouille la porte', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/sequence'));
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Commande B');
  await page.locator('canvas[data-robot-model]').focus();
  for (const [heading, button] of [[west, 'A'], [east, 'C'], [west, 'B']] as const) {
    await approachPrompt(page, heading, `Commande ${button}`);
    await page.keyboard.press('e');
    await expect(trace).toContainText(`button-${button.toLowerCase()} · actif`);
  }
  await expect(trace).toContainText('gate · actif');
});

test('maintient la porte ouverte après l’impulsion puis efface la mémoire', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/memory'));
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Impulsion de réinitialisation');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Impulsion de mémorisation');
  await page.keyboard.press('e');
  await expect(trace).toContainText('gate · actif');
  await expect(trace).toContainText('set · inactif');
  await expect(trace).not.toContainText('gate · inactif');
  await approachPrompt(page, east, 'Impulsion de réinitialisation');
  await page.keyboard.press('e');
  await expect(trace).toContainText('gate · inactif');
});

test('vérifie une somme angulaire, puis un lien direct du Lab repart de ses données', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/alignment'), { start: 'sandbox' });
  // The signal changes of the running room (diagnostic, never shown).
  const trace = page.locator('[data-trace]');
  await expect(trace).not.toContainText('indicator · actif');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Manivelle gauche');
  await turnSteps(page, 1);
  await expect(trace).toContainText('sum · 3');
  await approachPrompt(page, east, 'Manivelle droite');
  await turnSteps(page, 1);
  await expect(trace).toContainText('sum · 4');
  await expect(trace).toContainText('indicator · actif');
  // A catalogue scene starts again from its data when the page is reloaded.
  await selectStation(page, 'complexe');
  await expect(page).toHaveURL(/[?&]page=sandbox&scene=complexe$/);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Complexe');
  await expect(trace).not.toContainText('sum · 4');
  await selectStation(page, 'noir');
  // The location bar keeps the direct link to the scene.
  await expect(page).toHaveURL(/[?&]page=sandbox&scene=noir$/);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Noir');
});

test('utilise un indice puis valide une réponse de terminal', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/terminal'));
  await expect(page.locator('[data-status]')).toContainText('Terminal de test');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: 'Terminal de test' });
  await dialog.getByText('Indice', { exact: true }).click();
  await expect(dialog).toContainText('commence par');
  const answer = dialog.getByLabel('Réponse');
  await answer.fill('faux');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Réponse incorrecte.');
  await answer.fill('  RÉTROACTION  ');
  await answer.press('Enter');
  await expect(dialog.getByRole('status')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  // The notebook (N) kept the question, the unfolded hint and the accepted answer.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('m');
  const notebook = page.getByRole('dialog', { name: 'Carnet du robot' });
  await expect(notebook).toContainText('commence par');
  await expect(notebook).toContainText('Réponse acceptée : RÉTROACTION');
  await page.keyboard.press('Escape');
  await expect(notebook).toBeHidden();
});

test('mémorise la sortie retardée du minuteur jusqu’au reset de la bascule', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/relay'));
  const trace = page.locator('[data-trace]');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Commande de minuterie');
  await page.keyboard.press('e');
  await expect(trace).toContainText('timer · actif', { timeout: 6500 });
  await expect(trace).toContainText('gate · actif');
  await page.keyboard.press('e');
  await expect(trace).toContainText('timer · inactif');
  await expect(trace).not.toContainText('gate · inactif');
  await approachPrompt(page, east, 'Impulsion de réinitialisation');
  await page.keyboard.press('e');
  await expect(trace).toContainText('gate · inactif');
});

test('transporte deux modules et ouvre la porte avec les deux socles', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/inventory'));
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Module bleu');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Module ambre');
  await page.keyboard.press('e');
  await approachPrompt(page, east, 'Module bleu');
  await page.keyboard.press('e');
  await expect(status).toContainText('2 modules transportés');
  await approachPrompt(page, -Math.PI / 10, 'Socle bleu');
  await page.keyboard.press('e');
  await expect(trace).toContainText('blue-socket · actif');
  await expect(trace).not.toContainText('gate · actif');
  await approachPrompt(page, west, 'Socle ambre');
  await page.keyboard.press('e');
  await expect(trace).toContainText('gate · actif');
});

test('maintient le robot face à la balise pour déverrouiller la porte', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/facing'));
  const trace = page.locator('[data-trace]');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.down('w');
  await expect(trace).toContainText('target · actif');
  await page.keyboard.up('w');
  await expect(trace).toContainText('gate · actif');
  await page.keyboard.down('d');
  await expect(trace).toContainText('target · inactif');
  await page.keyboard.up('d');
  await expect(trace).not.toContainText('gate · inactif');
});

test('ouvre la page autonome d’articulation', async ({ page }) => {
  await page.goto('./robot/r01-v4-1-preview.html');
  await expect(page).toHaveURL(/\/AGI-R\/robot\/r01-v4-1-preview\.html$/);
  await expect(page).toHaveTitle('AGI-R — Atelier R-01');
  await expect(page.locator('canvas').first()).toBeVisible();
});

test('pousse le bloc sur la plaque et conserve la porte ouverte en contournant le bloc', async ({ page }) => {
  // Paused clock: the push stops at the tick the plate turns on, whatever the load of the runner.
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-05T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/weight'));
  await untilPlayable(page);
  // Within reach of E, though nothing on the screen names a thing that is only pushed (docs/142).
  const view = page.locator('canvas[data-robot-model]');
  const trace = page.locator('[data-trace]');
  await page.clock.runFor(300);
  await expect(view).toHaveAttribute('data-target', 'weight-1-cargo');
  await expect(page.locator('[data-status]')).not.toContainText('Bloc poussable');
  await view.focus();
  // One press of E: one step of 5 cm (ADR 0086), the block stays within reach.
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await expect(view).toHaveAttribute('data-target', 'weight-1-cargo');
  // Driving into it pushes it onto the plate (34 cm: about 0.75 s of pushing).
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 8000 && !(await trace.textContent())?.includes('gate · actif'); elapsed += 50) await page.clock.runFor(50);
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(300);
  await expect(trace).toContainText('gate · actif');
  await face(page, west, true);
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 4000 && (await view.getAttribute('data-target')) === 'weight-1-cargo'; elapsed += 100) await page.clock.runFor(100);
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(300);
  await expect(view).not.toHaveAttribute('data-target', 'weight-1-cargo');
  await expect(trace).not.toContainText('gate · inactif');
});

test('règle le levier sur le cran qui aligne la transmission', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/transmission'));
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Levier à trois crans');
  await page.locator('canvas[data-robot-model]').focus();
  await turnSteps(page, 1);
  await expect(trace).toContainText('transmission-1-lever · cran 2');
  await expect(trace).toContainText('transmission-1-door · actif');
  await turnSteps(page, 1);
  await expect(trace).toContainText('transmission-1-door · inactif');
});

test('pivote progressivement sur place en vue robot puis stabilise le cap', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-30T12:00:01Z'));
  // Noir: R-01 free on the floor, heading 0 (Complexe starts it in its capsule, CX-1).
  await page.goto('./?scene=noir#/lab');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(100);
  await page.keyboard.press('KeyQ');
  await page.clock.runFor(100);
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  const heading = async () => Number(await canvas.getAttribute('data-robot-heading'));
  await page.keyboard.down('d');
  await page.clock.runFor(100);
  const start = await heading();
  expect(start).toBeLessThan(0);
  expect(start).toBeGreaterThan(-0.12);
  await page.clock.runFor(400);
  const turning = await heading();
  expect(turning).toBeLessThan(-0.35);
  await page.keyboard.up('d');
  await page.clock.runFor(300);
  const settled = await heading();
  expect(settled).toBeLessThan(turning);
  await page.keyboard.down('s');
  await page.clock.runFor(300);
  await page.keyboard.up('s');
  expect(await heading()).toBe(settled);
});

test('pilote les chenilles indépendamment de la caméra et braque en roulant', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-30T12:00:01Z'));
  await page.goto('./?scene=noir#/lab');
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.clock.runFor(100);
  const position = async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number);
  const heading = async () => Number(await canvas.getAttribute('data-robot-heading'));
  const start = await position();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 100, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 270, box.y + 100);
  await page.mouse.up();

  await page.keyboard.down('ArrowUp');
  await page.clock.runFor(350);
  await page.keyboard.up('ArrowUp');
  await page.clock.runFor(300);
  const straight = await position();
  expect(straight[0]).toBe(start[0]);
  expect(straight[2]).toBeLessThan(start[2]!);
  expect(await heading()).toBe(0);

  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(250);
  expect(await heading()).toBeLessThan(0);
  expect(await position()).toEqual(straight);
  await page.keyboard.down('ArrowUp');
  await page.clock.runFor(250);
  const forward = await position();
  expect(forward[0]).toBeGreaterThan(straight[0]!);
  expect(forward[2]).toBeLessThan(straight[2]!);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(400);

  await page.keyboard.press('KeyQ');
  const beforeReverse = await position();
  const headingBeforeReverse = await heading();
  await page.keyboard.down('s');
  await page.keyboard.down('d');
  await page.clock.runFor(200);
  await page.keyboard.up('s');
  await page.keyboard.up('d');
  expect(await heading()).toBeLessThan(headingBeforeReverse);
  expect((await position())[0]).toBeLessThan(beforeReverse[0]!);
});

test('ouvre AGI-R Studio et va-et-vient avec le plan 2D sur la même salle', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/socket'));
  // No site header above the Studio: the page starts with the Studio itself.
  await expect(page.locator('body > header')).toHaveCount(0);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(page.locator('.studio-brand')).toHaveText('AGI-R Lab');
  // The 2D plan (« Charger ») opens the room being played and brings it back into the 3D editor.
  const loading = await openFiles(page, 'Charger');
  await loading.locator('[data-load-more] summary').click();
  await loading.getByRole('button', { name: 'Plan 2D et fichiers' }).click();
  await expect(page.getByRole('heading', { name: 'Plan 2D et fichiers', level: 1 })).toBeVisible();
  // « socket » is a station of the « Objets, modules et console » room.
  await expect(page.locator('#room-data')).toHaveValue(/presentation-objects/);
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const json = JSON.parse(await page.locator('#room-data').inputValue());
  json.title = 'Socle modifié en 2D';
  await page.locator('#room-data').fill(JSON.stringify(json));
  await page.getByRole('button', { name: 'Revenir au Studio 3D' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Socle modifié en 2D');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await expect(page.locator('[data-studio]')).toHaveAttribute('data-mode', 'edit');
});

test('ouvre la salle en cours dans le plan 2D depuis « Charger »', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/timed'), { start: 'sandbox' });
  await untilPlayable(page);
  const loading = await openFiles(page, 'Charger');
  await loading.locator('[data-load-more] summary').click();
  await loading.getByRole('button', { name: 'Plan 2D et fichiers' }).click();
  await expect(page.getByRole('heading', { name: 'Plan 2D et fichiers', level: 1 })).toBeVisible();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.getByLabel('Salle JSON v4')).toHaveValue(/"timed-button"/);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
});

test('n’applique que la dernière scène choisie quand les chargements se chevauchent', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  const select = page.getByLabel('Scène', { exact: true });
  await select.evaluate((element: HTMLSelectElement) => {
    for (const key of ['noir', 'complexe', 'noir', 'complexe']) {
      element.value = key;
      element.dispatchEvent(new Event('change'));
    }
  });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Complexe');
  await expect(page).toHaveURL(/scene=complexe$/);
  await page.waitForTimeout(500);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Complexe');
});

test('oriente la caméra sur trois axes sans jamais sortir de la pièce', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-orbit-distance', /\d/);
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 150, { steps: 6 });
  await page.mouse.up();
  await expect(canvas).toHaveAttribute('data-orbit-pitch', /^1\.\d\d$/);
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 200);
  await expect.poll(async () => Number(await canvas.getAttribute('data-orbit-distance'))).toBeGreaterThan(0.5);
  const far = Number(await canvas.getAttribute('data-orbit-distance'));
  expect(far).toBeLessThan(4.6);
  for (let i = 0; i < 3; i++) await page.mouse.wheel(0, -200);
  await expect.poll(async () => Number(await canvas.getAttribute('data-orbit-distance'))).toBeLessThan(far);
});

test('monte la rampe au clavier puis passe tête baissée sous le linteau', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/terrain'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  // Coordinates of the original « terrain » setup, now a station of its presentation room.
  const at = await stationFrame(page, [0, 2.2]);
  const height = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]);
  await goTo(page, ...at(1.6, 1.9));
  await goTo(page, ...at(1.6, 0));
  expect(await height()).toBeCloseTo(0.3, 2);
  await goTo(page, ...at(-1.5, 0.35));
  expect(await height()).toBe(0);
  await goTo(page, ...at(-1.5, 0.05));
  await page.keyboard.down('w');
  await page.clock.runFor(1500);
  await page.keyboard.up('w');
  expect((await robotPosition(page)).z).toBeGreaterThan(at(0, -0.5)[1]);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('b');
    await page.clock.runFor(50);
  }
  await page.clock.runFor(200);
  await expect(canvas).toHaveAttribute('data-head-height', '-0.10');
  await goTo(page, ...at(-1.5, -1.5));
});

test('monte sur l’ascenseur automatique et actionne l’interrupteur de la mezzanine', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/elevators'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  // Coordinates of the original « elevators » setup, now a station of its presentation room.
  const at = await stationFrame(page, [0, 2.2]);
  const height = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]);
  await goTo(page, ...at(1.8, 0.4));
  await goTo(page, ...at(1.8, -1.05));
  await page.clock.runFor(3000);
  expect(await height()).toBeCloseTo(0.9, 2);
  // Its floor panel while R-01 rides it (ESC-3): here at the top, gone once off the cabin.
  const panel = page.locator('div.lift-panel');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-lift-stop="1"]')).toHaveAttribute('data-state', 'here');
  await goTo(page, ...at(1.8, -2.05));
  await expect(panel).toBeHidden();
  await goTo(page, ...at(0.1, -2.05));
  await face(page, Math.atan2(0.1, 0.55), true);
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur de la mezzanine');
  await page.keyboard.press('e');
  await page.clock.runFor(600);
  await expect(page.locator('[data-trace]')).toContainText('top-switch · actif');
  expect(await height()).toBeCloseTo(0.9, 2);
});

test('allume le plafonnier puis éclaire le capteur du coin sombre avec la lampe du robot', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/lighting'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  // Coordinates of the original « lighting » setup, now a station of its presentation room.
  const at = await stationFrame(page, [0.8, 2.2]);
  await expect(canvas).toHaveAttribute('data-lights-culled', /^\d+$/);
  const trace = page.locator('[data-trace]');
  await goTo(page, ...at(1.8, 1.85));
  await face(page, 0, true);
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur du plafonnier');
  await page.keyboard.press('e');
  await page.clock.runFor(600);
  await expect(trace).toContainText('ceiling-light · actif');
  await goTo(page, ...at(-1.3, -1.3));
  await face(page, Math.PI / 4, true);
  await page.keyboard.press('f');
  await page.clock.runFor(600);
  await expect(trace).toContainText('dark-sensor · actif');
  await page.keyboard.press('f');
  await page.clock.runFor(600);
  await expect(trace).toContainText('dark-sensor · inactif');
});

test('révèle la flèche sous le plafonnier et l’œil sous la lampe du robot, même en profil économique', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await setProfile(page, 'eco');
  await canvas.focus();
  // Coordinates of the original « materials » setup, now a station of its presentation room.
  const at = await stationFrame(page, [0, 1.6]);
  const trace = page.locator('[data-trace]');
  await goTo(page, ...at(-1.9, 1.75));
  await face(page, 0, true);
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur du plafonnier');
  await page.keyboard.press('e');
  await page.clock.runFor(600);
  await expect(trace).toContainText('lamp-mark · actif');
  await goTo(page, ...at(0, -0.5));
  await face(page, 0, true);
  await page.keyboard.press('f');
  await page.clock.runFor(600);
  await expect(trace).toContainText('uv-mark · actif');
});

test('édite la salle dans la vue 3D : sélection, glisser sur la grille, quart de tour, ajout annulé, puis joue la version éditée', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.editer).click();
  const panel = page.locator('[data-sandbox-editor]');
  await expect(panel).toBeVisible();
  const editCanvas = page.locator('canvas[data-robot-model]');
  // « materials » is a station of a presentation room: its ids are scoped.
  await selectEntity(page, 'materials-1-crate');
  await expect(editCanvas).toHaveAttribute('data-edit-selection', 'materials-1-crate');
  await frameSelection(page);
  await editCanvas.scrollIntoViewIfNeeded();
  // The anchor is refreshed every half second: wait until it reflects the centred camera.
  let previous = '';
  await expect.poll(async () => {
    const now = await editCanvas.getAttribute('data-edit-anchor') ?? '';
    const stable = now === previous && /^\d+,\d+$/.test(now);
    previous = now;
    return stable;
  }, { intervals: [700], timeout: 15_000 }).toBe(true);
  const [x, y] = (await editCanvas.getAttribute('data-edit-anchor'))!.split(',').map(Number) as [number, number];
  // The crate is already selected: with « Déplacer », pressing on it drags it on the horizontal grid (5 cm).
  await editorTool(page, 'Déplacer');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 4 });
  await page.mouse.move(x + 90, y + 10, { steps: 4 });
  await page.mouse.up();
  const crateX = panel.getByLabel('X (m)');
  await expect(crateX).not.toHaveValue('-1.6');
  const moved = Number(await crateX.inputValue());
  expect(Math.abs(moved / 0.05 - Math.round(moved / 0.05))).toBeLessThan(1e-6);
  await expect(panel.getByLabel('Largeur')).toHaveValue('0.9');
  // A quarter turn: Maj+R (q. 841) turns by the rotation step of the bar over the view (10° by default).
  await page.locator('.editor-topbar').getByLabel('Rotation').selectOption('90');
  await editCanvas.focus();
  await page.keyboard.press('Shift+R');
  await expect(panel.getByLabel('Largeur')).toHaveValue('0.6');
  await expect(panel.getByLabel('Profondeur')).toHaveValue('0.9');
  // Adding is the catalogue's job (left): a click adds the element at the centre of the view.
  const search = page.getByLabel('Rechercher', { exact: true });
  // Sections are folded (docs/engine/31): the search opens the one holding the block.
  await search.fill('Bloc');
  await page.locator('[data-catalog-item="block"]').click();
  await expect(editCanvas).toHaveAttribute('data-edit-selection', 'block-1');
  await editCanvas.focus();
  await page.keyboard.press('Control+z');
  expect(await entityCount(page, 'block-1')).toBe(0);
  // Three pieces and a wire, undone and redone, all from the 3D editor.
  for (const [kind, name] of [['switch', 'Interrupteur'], ['door', 'Porte verticale'], ['lamp', 'Voyant']] as const) {
    await search.fill(name);
    await page.locator(`[data-catalog-item="${kind}"]`).click();
    await expect(editCanvas).toHaveAttribute('data-edit-selection', `${kind}-1`);
  }
  // « Connexions » shows the wiring of the selection only, by name (docs/34 § 5.5).
  await selectEntity(page, 'switch-1');
  await panel.locator('[data-connections]').getByLabel(/^Relier la sortie/).selectOption('door-1/in');
  const wire = panel.locator('[data-connections] [data-connection-target="door-1"]');
  await expect(wire).toContainText('Porte');
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(wire).toHaveCount(0);
  await page.getByRole('button', { name: 'Rétablir', exact: true }).click();
  await expect(wire).toContainText('Porte');
  // The door shows the same link from its side.
  await selectEntity(page, 'door-1');
  await expect(panel.locator('[data-connections] [data-connection-input="in"]')).toContainText('Interrupteur');
  await page.locator(hooks.tester).click();
  await expect(panel).toBeHidden();
  await expect(page.locator('.editor-topbar')).toBeHidden();
  await page.locator(hooks.editer).click();
  await selectEntity(page, 'materials-1-crate');
  await expect(panel.getByLabel('X (m)')).toHaveValue(String(moved));
  await expect(panel.getByLabel('Largeur')).toHaveValue('0.6');
  await selectEntity(page, 'switch-1');
  await expect(panel.locator('[data-connections] [data-connection-target="door-1"]')).toBeVisible();
});

test('démo Bureaux : caméra proche, montée par la planche jusqu’à l’interrupteur hors de portée du sol', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  expect(Number(await canvas.getAttribute('data-orbit-distance'))).toBeLessThanOrEqual(1.1);
  // Through the door of office 1 (self-opening), to the foot of the plank leaning on the desk.
  await goTo(page, -6, 0);
  await goTo(page, -6, -1.4);
  await goTo(page, -6.5, -1.3);
  await face(page, 0, true);
  const height = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]);
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < 6000 && await height() < 0.74; elapsed += 100) await page.clock.runFor(100);
    await page.clock.runFor(800);
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(400);
  expect(await height()).toBeCloseTo(0.75, 2);
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur de la salle de réunion');
  await page.keyboard.press('e');
  await page.clock.runFor(600);
  await expect(page.locator('[data-trace]')).toContainText('interrupteur · actif');
});

test('console AGI-R : allumer, insérer la disquette d’accès, voir la réaction et ouvrir la niche', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/console'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  // Coordinates of the original « console » setup, now a station of its presentation room.
  const at = await stationFrame(page, [0, 1.2]);
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(canvas).toHaveAttribute('data-console-screens', /^off/);
  await goTo(page, ...at(-1.2, 0.75));
  await face(page, 0, true);
  await expect(status).toContainText('E · Disquette « Accès porte »');
  await page.keyboard.press('e');
  await page.clock.runFor(300);
  await goTo(page, ...at(-0.6, -1.25));
  await face(page, 0, true);
  await expect(status).toContainText('E · Console AGI-R');
  // E opens the console panel: its screen, power and the floppies carried, by name.
  await page.keyboard.press('e');
  const panel = page.getByRole('dialog', { name: 'Console AGI-R' });
  await expect(panel.getByRole('button', { name: 'Insérer « Accès porte »' })).toBeDisabled();
  await panel.getByRole('button', { name: 'Allumer' }).click();
  await page.clock.runFor(500);
  await expect(canvas).toHaveAttribute('data-console-screens', /^boot/);
  await page.clock.runFor(2000);
  await expect(canvas).toHaveAttribute('data-console-screens', /^face\|friendly/);
  await panel.getByRole('button', { name: 'Insérer « Accès porte »' }).click();
  await page.clock.runFor(1500);
  await expect(trace).toContainText('console · actif');
  await expect(canvas).toHaveAttribute('data-console-screens', /^disk\|happy\|Accès porte/);
  await expect(panel).toContainText('Niche déverrouillée.');
  await expect(panel.getByRole('button', { name: 'Éjecter « Accès porte »' })).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
});

test('salle des hauteurs : monte l’escalier au clavier jusqu’à la mezzanine à 1,2 m', async ({ page }) => {
  // Keyboard driving on the frozen clock: slow CI runners need more wall time, not more ticks.
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/hauteurs'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  const height = async () => Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]);
  await goTo(page, -4.1, 3.4);
  await goTo(page, -4.1, 0.4);
  expect(await height()).toBeCloseTo(1.2, 2);
  await goTo(page, -5.4, -1.0);
  await face(page, 0, true);
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur de la mezzanine');
  await page.keyboard.press('e');
  await page.clock.runFor(600);
  await expect(page.locator('[data-trace]')).toContainText('under-light · actif');
});

/** WCAG contrast ratio of the photo pixels inside each clue frame it reports: mark against background. */
async function clueContrast(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]')!;
    const boxes = JSON.parse(canvas.dataset.photoClues ?? '[]') as { id: string; box: [number, number, number, number] }[];
    const image = document.querySelector<HTMLImageElement>('img.robot-thumbnail')!;
    await image.decode();
    const sheet = document.createElement('canvas');
    sheet.width = image.naturalWidth;
    sheet.height = image.naturalHeight;
    const context = sheet.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return boxes.map(({ id, box }) => {
      // A tenth of the frame is left out on each side: the edges mix in the wall around it.
      const [u0, v0, u1, v1] = box;
      const inset = (a: number, b: number) => [a + (b - a) * 0.1, b - (b - a) * 0.1];
      const [x0, x1] = inset(u0 * sheet.width, u1 * sheet.width).map(Math.round);
      const [y0, y1] = inset(v0 * sheet.height, v1 * sheet.height).map(Math.round);
      const width = Math.max(1, x1! - x0!);
      const height = Math.max(1, y1! - y0!);
      const pixels = context.getImageData(x0!, y0!, width, height).data;
      const luminance: number[] = [];
      for (let i = 0; i < pixels.length; i += 4) {
        luminance.push(0.2126 * linear(pixels[i]! / 255) + 0.7152 * linear(pixels[i + 1]! / 255) + 0.0722 * linear(pixels[i + 2]! / 255));
      }
      luminance.sort((a, b) => a - b);
      const at = (q: number) => luminance[Math.min(luminance.length - 1, Math.floor(luminance.length * q))]!;
      // The mark against its background, as a WCAG contrast ratio (L1 + 0.05) / (L2 + 0.05): the
      // brightest (or darkest) 2 % against the median. Thin glyphs cover little of their frame, and
      // a dark room keeps luminances low: a ratio reads « 42 » in orange on black as it looks.
      const ratio = (high: number, low: number) => (high + 0.05) / (low + 0.05);
      const contrast = Math.max(ratio(at(0.98), at(0.5)), ratio(at(0.5), at(0.02)));
      return { id, pixels: luminance.length, contrast: Number(contrast.toFixed(2)) };
    });
  });
}

test('lisibilité mesurée : œil, flèche au sol et code au plafond restent contrastés sur la photo, en économique comme en normal', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  // CI only: the photo is sometimes never taken (the simulation stops). The page errors and the
  // boot message go into the failure message to tell a throwing draw from a lost context.
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') pageErrors.push(message.text()); });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  const at = await stationFrame(page, [0, 1.6]);
  const trace = page.locator('[data-trace]');
  // Ceiling light on (the arrow on the floor appears), robot lamp on (the eye on the north wall).
  await goTo(page, ...at(-1.9, 1.75));
  await face(page, 0, true);
  await expect(page.locator('[data-status]')).toContainText('E · Interrupteur du plafonnier');
  await page.keyboard.press('e');
  await page.clock.runFor(600);
  await expect(trace).toContainText('lamp-mark · actif');
  await page.keyboard.press('f');
  await page.clock.runFor(300);
  /** Robot view (gaze raised by dragging `lookUp` pixels), photo, then the contrast of every clue frame. */
  const photograph = async (lookUp = 0) => {
    await page.keyboard.press('KeyQ');
    await page.clock.runFor(600);
    if (lookUp) {
      const box = (await canvas.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - lookUp, { steps: 8 });
      await page.mouse.up();
      await page.clock.runFor(600);
    }
    const photos = Number(await canvas.getAttribute('data-photos') ?? 0);
    let state = `avant : ${await page.locator('[data-status]').textContent()}`;
    // The photo is taken in real time (the clock runs, R-01 stands still), then the clock pauses
    // again: on the CI browser, advancing the paused clock across the capture frame never returned.
    // Slow runners draw a frame every few hundred milliseconds: the photo may take a while.
    await page.clock.resume();
    await page.keyboard.press('e');
    const taken = async () => Number(await canvas.getAttribute('data-photos')) > photos;
    const describe = async () => `${await page.locator('[data-status]').textContent()} · photos ${await canvas.getAttribute('data-photos')} · tics ${await canvas.getAttribute('data-simulation-ticks')} · page ${await page.evaluate(() => document.visibilityState)}`;
    const ticks = Number(await canvas.getAttribute('data-simulation-ticks'));
    await expect.poll(async () => {
      state = await describe();
      return await taken() || Number(await canvas.getAttribute('data-simulation-ticks')) > ticks + 30;
    }, { timeout: 15_000 }).toBe(true).catch(() => undefined);
    if (!await taken() && Number(await canvas.getAttribute('data-simulation-ticks')) <= ticks + 30) {
      // CI only: the resumed clock sometimes stays frozen (ticks do not move, no page error). The
      // test then drives the clock itself, a frame at a time, until the photo is taken.
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
      for (let step = 0; step < 100 && !await taken(); step++) await page.clock.runFor(100);
      if (!await taken()) await page.clock.resume();
    }
    await expect.poll(async () => {
      state = await describe();
      return taken();
    }, { timeout: 30_000, message: 'photo prise' }).toBe(true).catch(async (error: unknown) => {
      const boot = await page.locator('[data-boot-message]').textContent({ timeout: 2000 }).catch(() => '');
      throw new Error(`${(error as Error).message}\n${shooting} · état : ${state} · démarrage : ${boot} · erreurs : ${pageErrors.join(' | ') || 'aucune'}`);
    });
    // 3 s ahead of the page's clock: still in the future when the call lands, even on a slow
    // runner (R-01 stands still meanwhile).
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 3000));
    const clues = await clueContrast(page);
    await page.keyboard.press('KeyQ');
    await page.clock.runFor(300);
    return clues;
  };
  let shooting = '';
  const measured: Record<string, Record<string, number>> = { eco: {}, normal: {} };
  // Eye: 0.9 m from the north wall, in the lamp beam. Arrow: 1.1 m ahead on the floor. Ceiling
  // code: 2.4 m up, 1.15 m ahead, the gaze raised by about 1.07 rad (0.007 rad per pixel dragged).
  const shots = [
    { clue: 'uv-mark', place: at(0, -0.5), towards: at(0, -2.5), lookUp: 0 },
    { clue: 'lamp-mark', place: at(0, 0.55), towards: at(0, -0.6), lookUp: 0 },
    { clue: 'ceiling-code', place: at(0.9, 0.6), towards: at(1.2, 1.7), lookUp: 155 },
  ] as const;
  // Both profiles photograph each clue from the same pose: the comparison between profiles then
  // measures the profile, not the framing (R-01 stops within 0.3 m and 0.16 rad of a target).
  for (const { clue, place, towards, lookUp } of shots) {
    await canvas.focus();
    await goTo(page, ...place);
    await faceTowards(page, ...towards);
    for (const profile of ['eco', 'normal'] as const) {
      shooting = `${profile} : ${clue}`;
      await setProfile(page, profile);
      await canvas.focus();
      const found = (await photograph(lookUp)).find(item => item.id.endsWith(clue));
      if (process.env.AGI_R_SAVE_PHOTOS) {
        const data = await page.locator('img.robot-thumbnail').getAttribute('src');
        const { writeFileSync } = await import('node:fs');
        writeFileSync(`${process.env.AGI_R_SAVE_PHOTOS}/${profile}-${clue}.jpg`, Buffer.from(data!.split(',')[1]!, 'base64'));
        console.log('box', profile, clue, await canvas.getAttribute('data-photo-clues'));
      }
      expect(found, `${profile} : ${clue} est dans la photo`).toBeDefined();
      expect(found!.pixels, `${profile} : ${clue}`).toBeGreaterThan(100);
      measured[profile]![clue] = found!.contrast;
    }
  }
  console.log('clue-contrast', JSON.stringify(measured));
  for (const { clue } of shots) {
    // WCAG asks 3:1 for large text and graphics: every clue must reach it in both profiles.
    for (const profile of ['eco', 'normal'] as const) expect(measured[profile]![clue], `${profile} : contraste de ${clue}`).toBeGreaterThan(3);
    // The economy profile never takes a clue away (AGENTS): at least 80 % of the normal contrast.
    expect(measured.eco![clue]!, clue).toBeGreaterThan(measured.normal![clue]! * 0.8);
  }
});

test('sons : l’interrupteur et la porte se font entendre, plus rien une fois les sons coupés', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, /E · Interrupteur$/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  // Cues follow the signals: the switch clicks, the door slides open (count:last cue).
  await expect(canvas).toHaveAttribute('data-sound-cues', /^[2-9]\d*:/);
  const before = await canvas.getAttribute('data-sound-cues');
  await settings(page, dialog => dialog.getByLabel(/Sons \(commandes/).uncheck());
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · inactif');
  await page.waitForTimeout(300);
  await expect(canvas).toHaveAttribute('data-sound-cues', before!);
  // The choice is remembered by the browser.
  expect(await page.evaluate(() => localStorage.getItem('agi-r-sound'))).toBe('off');
});

test('démo Hangar, terrain accidenté : chenille basse dans le dévers, châssis presque droit, saut à la barre espace', async ({ page }) => {
  test.setTimeout(process.env.CI ? 300_000 : 120_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await openTestRoom(page, fixtureRoom('salles/hangar'));
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  // The jump waits for its floppy in the demo: the robot's settings (inspector) install it from the start.
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await page.locator(hooks.editer).click();
  const robot = await openRobotSettings(page);
  await robot.locator('[data-robot-group="capabilities"] > summary').click();
  await robot.locator('[data-level-capabilities]').getByLabel(/^Saut/).selectOption('start');
  await page.locator(hooks.tester).click();
  await expect(robot).toBeHidden();
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return canvas.getAttribute('data-robot-position');
  }).toMatch(/,/);
  await canvas.focus();
  const suspension = async () => (await canvas.getAttribute('data-suspension'))!.split(',').map(Number) as [number, number, number, number];
  // Flat floor: both tracks at rest.
  await page.clock.runFor(600);
  const [left0, right0] = await suspension();
  expect(Math.abs(left0 - right0)).toBeLessThan(0.005);
  // Along the camber (rising east), facing north: the left track runs lower.
  await goTo(page, -1.6, 1.4);
  await goTo(page, -1.6, -0.2);
  await goTo(page, -1.0, -0.2);
  await face(page, 0, true);
  await page.clock.runFor(800);
  const [left, right, roll] = await suspension();
  expect(right - left).toBeGreaterThan(0.05);
  expect(roll).toBeGreaterThan(0);
  expect(roll).toBeLessThan(0.12);
  // Back on the floor: Space hops 8 cm.
  await goTo(page, -2.0, 2.6);
  await page.keyboard.press('Space');
  let highest = 0;
  for (let i = 0; i < 10; i++) {
    await page.clock.runFor(33);
    highest = Math.max(highest, Number((await canvas.getAttribute('data-robot-position'))!.split(',')[1]));
  }
  expect(highest).toBeGreaterThan(0.05);
  await page.clock.runFor(600);
  await expect(canvas).toHaveAttribute('data-robot-position', /^[-\d.]+,0\.000,/);
});
