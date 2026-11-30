import { expect, test, type Page } from '@playwright/test';

const east = -Math.PI / 2;
const west = Math.PI / 2;

async function face(page: Page, heading: number, paused = false) {
  const canvas = page.locator('canvas[data-robot-model]');
  const error = async () => {
    const angle = Number(await canvas.getAttribute('data-robot-heading')) - heading;
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  };
  const initial = await error();
  if (Math.abs(initial) < 0.17) return;
  const direction = Math.sign(initial);
  // Physical AZERTY Q (rotate left) is KeyA on the US layout used by Playwright.
  const key = direction > 0 ? 'd' : 'KeyA';
  await page.keyboard.down(key);
  try {
    // Allow for the chassis to keep turning briefly after key release.
    await expect.poll(async () => {
      if (paused) await page.clock.runFor(33);
      return direction * await error();
    }, { intervals: [20], timeout: 3500 }).toBeLessThan(0.16);
  } finally {
    await page.keyboard.up(key);
  }
  if (paused) await page.clock.runFor(233);
  else await page.waitForTimeout(233);
}

async function approachPrompt(page: Page, heading: number, prompt: string) {
  await face(page, heading);
  await page.keyboard.down('w');
  try {
    await expect(page.locator('[data-status]')).toContainText(prompt);
  } finally {
    await page.keyboard.up('w');
  }
}


test('joue la liaison et passe de Lab à Player avec un seul canvas', async ({ page }) => {
  await page.goto('./#/lab');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(page.locator('[data-hud]')).toContainText(/\d+ appels/);
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, 'Interrupteur');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  await page.getByRole('button', { name: 'Réinitialiser la scène' }).click();
  await expect(page.locator('[data-trace]')).toBeEmpty();
  await page.goto('./#/play');
  await expect(canvas).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  await page.reload();
  await expect(canvas).toBeVisible();
});

test('valide la scène Studio et fournit des mesures exportables', async ({ page }, testInfo) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const data = page.getByLabel('Salle JSON v2');
  await data.fill('{"schemaVersion":3}');
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page.locator('[data-result]')).toContainText('schemaVersion');
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await page.goto('./#/benchmark');
  await expect(page.locator('[data-metrics]')).toContainText(/"fps": \d/);
  await expect(page.locator('[data-metrics]')).toContainText(/"firstPlayableMs": \d/);
  await expect(page.locator('[data-metrics]')).toContainText('"peakReservedBytes"');
  await expect(page.locator('[data-metrics]')).toContainText('"delayP95"');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter JSON' }).click();
  const measurement = await download;
  expect(measurement.suggestedFilename()).toBe('agi-r-mesures.json');
  await measurement.saveAs(testInfo.outputPath('agi-r-mesures.json'));
  const csv = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter CSV' }).click();
  expect((await csv).suggestedFilename()).toBe('agi-r-mesures.csv');
});

test('explique explicitement l’absence de WebGL 2', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return type === 'webgl2' ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto('./#/play');
  await expect(page.getByRole('alert')).toContainText('WebGL 2 est requis');
});

test('exporte et réimporte le GLB sans écraser les liaisons JSON', async ({ page }, testInfo) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const room = page.getByLabel('Salle JSON v2');
  const before = await room.inputValue();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter GLB' }).click();
  const source = testInfo.outputPath('reference.glb');
  await (await pending).saveAs(source);
  const blender = process.env.AGI_R_BLENDER;
  let model = source;
  if (blender) {
    const { execFileSync } = await import('node:child_process');
    model = testInfo.outputPath('blender.glb');
    execFileSync(blender, [
      '--background', '--python-exit-code', '1',
      '--python', 'tools/blender/roundtrip.py', '--', source, model,
    ], { timeout: 20_000 });
  }
  // Pass the bytes directly: Playwright drops files whose output path contains accented characters.
  const { readFileSync } = await import('node:fs');
  await page.getByLabel('Importer un GLB').setInputFiles({
    name: 'reference.glb', mimeType: 'model/gltf-binary', buffer: readFileSync(model),
  });
  await expect(page.locator('[data-model]')).toContainText('11 racines identifiées');
  await expect(room).toHaveValue(before);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(room).toHaveCount(0);
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, -Math.PI / 4, 'Interrupteur');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await page.getByRole('link', { name: 'Retour au Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Éditeur de salle' })).toBeVisible();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.locator('[data-model]')).toContainText('Modèle GLB restauré');
  await expect(room).toHaveValue(before);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  const reexport = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter GLB' }).click();
  expect((await reexport).suggestedFilename()).toBe('reference.glb');
});

test('exporte le pack de kit low poly, le réimporte et l’utilise pour jouer la salle', async ({ page }, testInfo) => {
  await page.goto('./?page=studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le pack de kit GLB' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('agi-r-kit-v1.glb');
  const source = testInfo.outputPath('kit.glb');
  await download.saveAs(source);
  let pack = source;
  const blender = process.env.AGI_R_BLENDER;
  if (blender) {
    const { execFileSync } = await import('node:child_process');
    pack = testInfo.outputPath('kit-blender.glb');
    execFileSync(blender, [
      '--background', '--python-exit-code', '1',
      '--python', 'tools/blender/kit_roundtrip.py', '--', source, pack,
    ], { timeout: 60_000 });
  }
  const { readFileSync } = await import('node:fs');
  await page.getByLabel('Importer un pack de kit GLB').setInputFiles({
    name: 'kit.glb', mimeType: 'model/gltf-binary', buffer: readFileSync(pack),
  });
  await expect(page.locator('[data-kit]')).toContainText(/Pack de kit chargé · \d+ assets remplacés/);
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await expect(canvas).toHaveAttribute('data-draw-calls', /\d+/);
  await page.getByRole('link', { name: 'Retour au Studio' }).click();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.locator('[data-kit]')).toContainText('Pack de kit restauré');
});

test('active le pack de kit pour le Sandbox après le premier rendu puis le désactive', async ({ page }) => {
  await page.goto('./?page=studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.locator('[data-kit-active]')).toContainText('Aucun pack actif');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le pack de kit GLB' }).click();
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(await (await pending).path());
  await page.getByLabel('Importer un pack de kit GLB').setInputFiles({ name: 'atelier-kit.glb', mimeType: 'model/gltf-binary', buffer: bytes });
  await expect(page.locator('[data-kit]')).toContainText('Pack de kit chargé');
  await page.getByRole('button', { name: 'Activer ce pack dans le Sandbox et le Player' }).click();
  await expect(page.locator('[data-kit-active]')).toContainText('Pack actif dans le jeu : atelier-kit.glb');
  await page.goto('./?page=sandbox&scene=switch');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-kit-pack', /^[1-9]\d*$/);
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, 'Interrupteur');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await page.goto('./?page=studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Désactiver le pack actif' }).click();
  await expect(page.locator('[data-kit-active]')).toContainText('Aucun pack actif');
  await page.goto('./?page=sandbox&scene=switch');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-render-state', /idle|active/);
  await expect(page.locator('canvas[data-robot-model]')).not.toHaveAttribute('data-kit-pack', /.*/);
});

test('ajoute un décor low poly depuis le Studio et choisit son modèle', async ({ page }) => {
  await page.goto('./?page=studio');
  await page.getByLabel('Élément').selectOption('kit:barrel');
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const editor = page.getByLabel('Salle JSON v2');
  await expect(editor).toHaveValue(/"model": "barrel"/);
  await page.getByLabel('Entité', { exact: true }).selectOption('barrel-1');
  await page.getByLabel('Modèle low poly').selectOption('cable-reel');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(editor).toHaveValue(/"model": "cable-reel"/);
});

test('rejoue à l’identique les actions du Sandbox et exporte l’état', async ({ page }) => {
  await page.goto('./?page=sandbox&scene=switch');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toBeVisible();
  await canvas.focus();
  await approachPrompt(page, -Math.PI / 4, 'Interrupteur');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await page.keyboard.down('d');
  await page.waitForTimeout(300);
  await page.keyboard.up('d');
  await page.getByRole('button', { name: 'Vérifier le rejeu' }).click();
  await expect(page.locator('[data-replay-result]')).toContainText(/Rejeu identique · \d+ ticks/);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter l’état et le rejeu' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('agi-r-replay-switch.json');
  const { readFile } = await import('node:fs/promises');
  const data = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(data).toMatchObject({ version: 1, room: 'reference', scene: 'switch', truncated: false });
  expect(data.entries.some((entry: { actions?: { type: string }[] }) => entry.actions?.some(action => action.type === 'interact'))).toBe(true);
  expect(data.final.outputs.control).toBe(true);
});

test('affiche la progression de la campagne du Player', async ({ page }) => {
  await page.goto('./#/play');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(page.locator('[data-progress]')).toContainText('Salle 1/6');
  await expect(page.locator('[data-completion]')).toBeHidden();
});

test('cesse de soumettre des images quand la scène est immobile puis reprend au mouvement', async ({ page }) => {
  await page.goto('./?page=sandbox&scene=switch');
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
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('angle');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Manivelle et miroir');
  await expect(page.locator('[data-status]')).toContainText('Manivelle');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('crank · 0.52 rad');
  await expect(page.locator('[data-trace]')).toContainText('mirror · 1.05 rad');
});

test('ramasse le module et le dépose dans le socle du Lab', async ({ page }) => {
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('socket');
  await expect(page.locator('[data-status]')).toContainText('Module transportable');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-status]')).toContainText('Module transporté');
  await approachPrompt(page, -Math.PI / 8, 'Socle du module');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await expect(page.locator('[data-status]')).not.toContainText('Module transporté');
});

test('vise le détecteur avec un miroir même en profil économique', async ({ page }) => {
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('optics');
  await page.locator('[data-profile]').selectOption('eco');
  await expect(page.locator('[data-status]')).toContainText('Manivelle');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('receiver · inactif');
});

test('ouvre le modèle temporisé dans Studio et inspecte les ports utilisés', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByLabel('Exemple', { exact: true }).selectOption('timed');
  await page.getByRole('button', { name: 'Remplacer le JSON par l’exemple' }).click();
  await expect(page.getByLabel('Salle JSON v2')).toHaveValue(/"timed-button"/);
  await page.getByText('Catalogue des mécanismes et ports', { exact: true }).click();
  await expect(page.locator('[data-catalog]')).toContainText('and · entrées a (boolean), b (boolean)');
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page.locator('[data-result]')).toContainText('Salle validée');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await approachPrompt(page, west, 'armement');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('enable · actif');
  await approachPrompt(page, east, 'Bouton temporisé');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate · actif');
  await expect(page.locator('[data-trace]')).toContainText('gate · inactif', { timeout: 8000 });
});

test('arme le compteur et traverse la porte commandée par la plaque', async ({ page }) => {
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('plate');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Compteur');
  await page.locator('canvas[data-robot-model]').focus();
  for (let press = 0; press < 3; press++) await page.keyboard.press('e');
  await expect(trace).toContainText('enable · actif');
  await page.keyboard.down('w');
  await expect(trace).toContainText('gate · actif');
  await expect(trace).toContainText('gate · inactif', { timeout: 8000 });
  await page.keyboard.up('w');
});

test('importe une salle JSON validée et exporte le schéma pour l’éditeur', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  const editor = page.getByLabel('Salle JSON v2');
  const initial = await editor.inputValue();
  const file = page.getByLabel('Importer une salle JSON');
  await file.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.locator('[data-result]')).toContainText('schemaVersion');
  await expect(editor).toHaveValue(initial);
  const next = JSON.parse(initial);
  next.title = 'Exemple local';
  const json = JSON.stringify(next);
  await file.setInputFiles({ name: 'room.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(editor).toHaveValue(json);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le schéma JSON' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('agi-r-room-v2.schema.json');
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const schema = JSON.parse(Buffer.concat(chunks).toString());
  expect(schema.properties.links).toBeDefined();
  expect(schema.properties.schemaVersion.const).toBe(2);
});

test('mémorise les impulsions A, C, B et déverrouille la porte', async ({ page }) => {
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('sequence');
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
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('memory');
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

/** Holds forward on the paused clock until the status shows `prompt`. */
async function driveUntil(page: Page, prompt: string, limit = 4000) {
  const status = page.locator('[data-status]');
  await page.keyboard.down('w');
  try {
    for (let elapsed = 0; elapsed < limit && !(await status.textContent())?.includes(prompt); elapsed += 100) {
      await page.clock.runFor(100);
    }
  } finally {
    await page.keyboard.up('w');
  }
  await page.clock.runFor(400);
  await expect(status).toContainText(prompt);
}

async function robotPosition(page: Page) {
  const [x, , z] = (await page.locator('canvas[data-robot-model]').getAttribute('data-robot-position'))!.split(',').map(Number);
  return { x: x!, z: z! };
}

/**
 * Turns towards a floor point and drives there on the paused clock (waypoint navigation). Each
 * leg stops at the closest approach, then the robot re-aims: small heading errors never add up.
 */
async function goTo(page: Page, x: number, z: number, limit = 6000) {
  const distance = async () => {
    const here = await robotPosition(page);
    return Math.hypot(x - here.x, z - here.z);
  };
  for (let leg = 0; leg < 4 && await distance() > 0.15; leg++) {
    const start = await robotPosition(page);
    await face(page, Math.atan2(-(x - start.x), -(z - start.z)), true);
    let best = await distance();
    await page.keyboard.down('w');
    try {
      for (let elapsed = 0; elapsed < limit; elapsed += 50) {
        await page.clock.runFor(50);
        const now = await distance();
        if (now < 0.1 || now > best + 0.02) break;
        best = Math.min(best, now);
      }
    } finally {
      await page.keyboard.up('w');
    }
    await page.clock.runFor(400);
  }
  expect(await distance(), `waypoint ${x}, ${z}`).toBeLessThan(0.3);
}

async function faceTowards(page: Page, x: number, z: number, prompt?: string) {
  const here = await robotPosition(page);
  await face(page, Math.atan2(-(x - here.x), -(z - here.z)), true);
  if (prompt) await expect(page.locator('[data-status]')).toContainText(`E · ${prompt}`);
}

test('termine la campagne au clavier jusqu’au message final', async ({ page }) => {
  test.setTimeout(240_000);
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  const title = page.getByRole('heading', { level: 1 });
  const arrive = async (room: string) => {
    await expect(title).toHaveText(room);
    await page.clock.runFor(300);
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    await canvas.focus();
  };
  await canvas.focus();
  await page.clock.runFor(300);
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // Atelier → annexe → salle des relais.
  await goTo(page, 1.075, 0.85);
  await faceTowards(page, 1.075, 0.325, 'Interrupteur');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0, 0.2);
  await goTo(page, 0, -1.35);
  await page.keyboard.press('e');
  await arrive('Annexe de liaison');
  await goTo(page, 0, -1.0);
  await page.keyboard.press('e');
  await arrive('Salle des relais');
  await goTo(page, -2.2, 1.05);
  await faceTowards(page, -2.2, 0.6, 'Relais gauche');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 2.2, 1.05);
  await faceTowards(page, 2.2, 0.6, 'Relais droit');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0, 0.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Baie optique');
  // Baie optique : trois crans de manivelle orientent le rayon rouge vers le détecteur.
  await goTo(page, 1.4, 1.35);
  await faceTowards(page, 1.4, 0.9, 'Manivelle du miroir');
  for (let press = 0; press < 3; press++) {
    await page.keyboard.press('e');
    await page.clock.runFor(100);
  }
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0.35, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Chambre forte');
  // Chambre forte : code observé dans la salle des relais, puis module à rapporter sur le socle.
  await goTo(page, 1.3, 1.4);
  await faceTowards(page, 1.3, 0.9, 'Terminal d’accès');
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: 'Terminal d’accès' });
  await dialog.getByLabel('Réponse').fill('3');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await canvas.focus();
  await page.clock.runFor(100);
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0.35, -1.5);
  await goTo(page, 1.6, -1.55);
  await faceTowards(page, 1.6, -2.0, 'Module du cœur');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await expect(page.locator('[data-status]')).toContainText('Module transporté');
  await goTo(page, 0.35, -1.5);
  await goTo(page, 0.35, 0.2);
  await goTo(page, -1.5, 1.4);
  await faceTowards(page, -1.5, 0.9, 'Socle du module');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0.35, 0.2);
  await goTo(page, 0, -1.75);
  await faceTowards(page, 0, -2.2);
  await page.keyboard.press('e');
  await arrive('Cœur du complexe');
  // Cœur : pousser le bloc de lest deux fois sur la plaque, puis répondre à la console finale.
  await goTo(page, 0, 1.45);
  await faceTowards(page, 0, 1.0, 'Bloc de lest');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0, 1.2);
  await faceTowards(page, 0, 0.75, 'Bloc de lest');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await goTo(page, 0.5, 0.6);
  await goTo(page, 0.35, -1.55);
  await faceTowards(page, 0, -2.0, 'Console de l’IA');
  await page.keyboard.press('e');
  const console = page.getByRole('dialog', { name: 'Console de l’IA' });
  await console.getByLabel('Réponse').fill('agir');
  await console.getByRole('button', { name: 'Valider' }).click();
  await expect(console.locator('[data-answer-result]')).toHaveText('Réponse acceptée.');
  await console.getByRole('button', { name: 'Fermer' }).click();
  await page.clock.runFor(700);
  await expect(page.locator('[data-completion]')).toContainText('Complexe R-01 terminé');
});

test('joue au clavier de l’atelier jusqu’à la baie optique en ouvrant la porte des relais', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  const title = page.getByRole('heading', { level: 1 });
  await canvas.focus();
  await face(page, -Math.PI / 4, true);
  await driveUntil(page, 'Interrupteur');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await face(page, west, true);
  await page.keyboard.down('w');
  await page.clock.runFor(720);
  await page.keyboard.up('w');
  await face(page, 0, true);
  await driveUntil(page, 'Vers l’annexe');
  await page.keyboard.press('e');
  await expect(title).toHaveText('Annexe de liaison');
  await face(page, 0, true);
  await driveUntil(page, 'Vers la salle des relais');
  await page.keyboard.press('e');
  await expect(title).toHaveText('Salle des relais');
  await expect(page.locator('[data-progress]')).toContainText('Salle 3/6');
  await face(page, Math.atan2(2.2, 0.9), true);
  await driveUntil(page, 'Relais gauche');
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await face(page, Math.atan2(-3.65, 0.6), true);
  await driveUntil(page, 'Relais droit', 6000);
  await page.keyboard.press('e');
  await page.clock.runFor(100);
  await face(page, Math.atan2(1.15, 2.05), true);
  await driveUntil(page, 'Vers la baie optique', 6000);
  await page.keyboard.press('e');
  await expect(title).toHaveText('Baie optique');
  await page.clock.runFor(600);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
});

test('visite l’annexe du Player et retraverse la porte déjà ouverte', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  await canvas.focus();
  await face(page, -Math.PI / 4, true);
  await page.keyboard.down('w');
  await page.clock.runFor(1120);
  await expect(status).toContainText('Interrupteur');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await face(page, west, true);
  await page.keyboard.down('w');
  await page.clock.runFor(720);
  await page.keyboard.up('w');
  await face(page, 0, true);
  await page.keyboard.down('w');
  await page.clock.runFor(1700);
  await expect(status).toContainText('Vers l’annexe');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annexe de liaison');
  await expect(canvas).toHaveCount(1);
  await page.clock.runFor(100);
  await expect(status).toContainText('Retour vers l’atelier');
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  await page.reload();
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Annexe de liaison');
  await canvas.focus();
  await page.clock.runFor(100);
  await expect(status).toContainText('Retour vers l’atelier');
  await page.keyboard.press('e');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Atelier de référence');
  await page.keyboard.down('w');
  await page.clock.runFor(700);
  await expect(status).toContainText('Vers l’annexe');
  await page.keyboard.up('w');
});

test('ouvre un lien direct du Lab et vérifie une somme angulaire avant et après reset', async ({ page }) => {
  await page.goto('./?page=sandbox&scene=alignment');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Somme de deux manivelles');
  await expect(page.locator('[data-guide]')).toContainText('1,57 rad');
  await page.getByText('Signaux en direct', { exact: true }).click();
  const lamp = page.getByRole('row').filter({ hasText: 'Voyant d’alignement' });
  const sum = page.getByRole('row').filter({ hasText: 'Somme angulaire' });
  await expect(lamp).toContainText('inactif');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Manivelle gauche');
  await page.keyboard.press('e');
  await expect(sum).toContainText('0.79 rad');
  await approachPrompt(page, east, 'Manivelle droite');
  await page.keyboard.press('e');
  await expect(sum).toContainText('1.57 rad');
  await expect(lamp.getByRole('cell').last()).toHaveText('actif');
  await page.getByRole('button', { name: 'Réinitialiser la scène' }).click();
  await expect(sum).toContainText('0.00 rad');
  await expect(lamp.getByRole('cell').last()).toHaveText('inactif');
  await page.getByLabel('Scène', { exact: true }).selectOption('memory');
  await expect(page.getByRole('link', { name: 'Lien direct vers la scène' })).toHaveAttribute('href', './?page=sandbox&scene=memory');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mémoire et réinitialisation');
});

test('utilise un indice puis valide une réponse de terminal', async ({ page }) => {
  await page.goto('./#/lab?scene=terminal');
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
});

test('lève l’obturateur pour activer le détecteur', async ({ page }) => {
  await page.goto('./#/lab?scene=shutter');
  const trace = page.locator('[data-trace]');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Alimentation du projecteur');
  await page.keyboard.press('e');
  await expect(trace).toContainText('power · actif');
  await expect(trace).not.toContainText('receiver · actif');
  await approachPrompt(page, east, 'Manivelle de l’obturateur');
  await page.keyboard.press('e');
  await expect(trace).toContainText('receiver · actif');
});

test('mémorise la sortie retardée du minuteur jusqu’au reset de la bascule', async ({ page }) => {
  await page.goto('./#/lab?scene=relay');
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
  await page.goto('./#/lab?scene=inventory');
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
  await page.goto('./#/lab?scene=facing');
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

test('charge le R-01 de 38 cm dans le Player et réutilise le GLB dans le Lab', async ({ page }) => {
  let requests = 0;
  page.on('request', request => {
    if (request.url().endsWith('/r01-v4-1.glb')) requests++;
  });
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  await expect(canvas).toHaveAttribute('data-robot-size', /^[\d.]+,0\.380,[\d.]+$/);
  await page.goto('./#/lab');
  await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  await expect(canvas).toHaveCount(1);
  expect(requests).toBe(1);
});

test('conserve la scène jouable si le GLB du robot est indisponible', async ({ page }) => {
  await page.route('**/r01-v4-1.glb', route => route.abort());
  await page.goto('./#/lab');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-model', 'fallback');
  await expect(page.locator('[data-hud]')).toContainText('FPS');
});

test('ouvre la page autonome d’articulation', async ({ page }) => {
  await page.goto('./robot/r01-v4-1-preview.html');
  await expect(page).toHaveURL(/\/AGI-R\/robot\/r01-v4-1-preview\.html$/);
  await expect(page).toHaveTitle('AGI-R — Atelier R-01');
  await expect(page.locator('canvas').first()).toBeVisible();
});

test('construit et joue une salle fermée depuis les formulaires du Studio', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  const editor = page.getByLabel('Salle JSON v2');
  await expect(editor).toHaveValue(/"ceiling"/);
  const piece = page.getByLabel('Élément', { exact: true });
  const add = page.getByRole('button', { name: 'Ajouter un élément' });
  await piece.selectOption('switch');
  await add.click();
  await page.getByLabel('Entité', { exact: true }).selectOption('switch-1');
  await page.getByLabel('X (m)', { exact: true }).fill('-0.25');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(editor).toHaveValue(/-0.25/);
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(editor).not.toHaveValue(/-0.25/);
  await page.getByRole('button', { name: 'Rétablir' }).click();
  await expect(editor).toHaveValue(/-0.25/);
  await piece.selectOption('door');
  await add.click();
  await page.getByLabel('Source', { exact: true }).selectOption('switch-1');
  await page.getByLabel('Destination', { exact: true }).selectOption('door-1/in');
  await page.getByRole('button', { name: 'Relier les signaux' }).click();
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await expect(page).toHaveURL(/page=studio-test$/);
  await page.locator('canvas[data-robot-model]').focus();
  await expect(page.locator('[data-status]')).toContainText('Interrupteur');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('door-1 · actif');
});

test('insère une porte avec console imbriquée et teste son câblage sans édition JSON', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  await page.getByLabel('Prefab', { exact: true }).selectOption('gate');
  await page.getByRole('button', { name: 'Insérer le prefab câblé ou décoratif' }).click();
  const editor = page.getByLabel('Salle JSON v2');
  await expect(editor).toHaveValue(/gate-1-console-switch/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(editor).not.toHaveValue(/gate-1-console-switch/);
  await page.getByRole('button', { name: 'Rétablir', exact: true }).click();
  await page.getByRole('button', { name: 'Jouer ici' }).click();
  await page.locator('canvas[data-robot-model]').focus();
  await expect(page.locator('[data-status]')).toContainText('Interrupteur de console');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('gate-1-console-lamp · actif');
  await expect(page.locator('[data-trace]')).toContainText('gate-1-door · actif');
});

test('pousse le bloc sur la plaque et conserve la porte ouverte en contournant le bloc', async ({ page }) => {
  await page.goto('./#/lab?scene=weight');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Bloc poussable');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(status).not.toContainText('Bloc poussable');
  await page.keyboard.down('w');
  await expect(status).toContainText('Bloc poussable');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(trace).toContainText('gate · actif');
  await face(page, west);
  await page.keyboard.down('w');
  await expect(status).not.toContainText('Bloc poussable');
  await page.keyboard.up('w');
  await expect(trace).not.toContainText('gate · inactif');
});

test('modifie le seuil du prefab de poids depuis Studio', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  await page.getByLabel('Prefab', { exact: true }).selectOption('weighted-gate');
  await page.getByRole('button', { name: 'Insérer le prefab câblé ou décoratif' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('weighted-gate-1-plate');
  await page.getByLabel('Seuil de la plaque').fill('3');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(page.getByLabel('Salle JSON v2')).toHaveValue(/"threshold": 3/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(page.getByLabel('Seuil de la plaque')).toHaveValue('2');
});

test('insère et retire un filtre coloré, même en profil économique', async ({ page }) => {
  await page.goto('./#/lab?scene=filter');
  await page.locator('[data-profile]').selectOption('eco');
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Filtre rouge');
  await canvas.focus();
  await page.keyboard.press('e');
  await page.keyboard.down('w');
  await expect(status).toContainText('Support du filtre');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(trace).toContainText('filter-1-indicator · actif');
  await page.keyboard.press('e');
  await expect(trace).toContainText('filter-1-indicator · inactif');
});

test('règle le spectre d’un détecteur du banc optique depuis Studio', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  await page.getByLabel('Prefab', { exact: true }).selectOption('filter');
  await page.getByRole('button', { name: 'Insérer le prefab câblé ou décoratif' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('filter-1-receiver');
  const spectrum = page.getByLabel('Spectre lumineux', { exact: true });
  await expect(spectrum).toHaveValue('red');
  await spectrum.selectOption('blue');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(page.getByLabel('Salle JSON v2')).toHaveValue(/"spectrum": "blue"/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(spectrum).toHaveValue('red');
});

test('incline le miroir et éclaire le détecteur en hauteur en profil économique', async ({ page }) => {
  await page.goto('./#/lab?scene=vertical-light');
  await page.locator('[data-profile]').selectOption('eco');
  await expect(page.locator('[data-status]')).toContainText('Manivelle d’inclinaison');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  const trace = page.locator('[data-trace]');
  await expect(trace).toContainText('receiver · actif');
  await page.keyboard.press('e');
  await expect(trace).toContainText('receiver · inactif');
});

test('cadre depuis le R-01, prend une vraie photo et la projette sur une surface', async ({ page }) => {
  const gpuErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader/i.test(message.text())) gpuErrors.push(message.text());
  });
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.putImageData;
    Object.defineProperty(CanvasRenderingContext2D.prototype, 'putImageData', {
      value: function (this: CanvasRenderingContext2D, image: ImageData, ...args: unknown[]) {
        Reflect.apply(draw, this, [image, ...args]);
        const pixels = image.data;
        const distinct = new Set<number>();
        for (let i = 0; i < pixels.length; i += 256) {
          distinct.add(pixels[i]! * 65536 + pixels[i + 1]! * 256 + pixels[i + 2]!);
        }
        document.documentElement.dataset.photoPixels = String(distinct.size > 8);
      },
    });
  });
  await page.goto('./#/lab');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('+');
  await expect(canvas).toHaveAttribute('data-view-zoom', '49');
  await canvas.dispatchEvent('keydown', { key: '&' });
  await expect(canvas).toHaveAttribute('data-head-height', '0.02');
  await canvas.dispatchEvent('keydown', { key: 'é' });
  await expect(canvas).toHaveAttribute('data-head-height', '0.00');
  await canvas.dispatchEvent('keydown', { key: '"' });
  await expect(canvas).toHaveAttribute('data-head-yaw', '-0.12');
  await canvas.dispatchEvent('keydown', { key: "'" });
  await expect(canvas).toHaveAttribute('data-head-yaw', '0.00');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await expect(page.locator('html')).toHaveAttribute('data-photo-pixels', 'true');
  await expect(page.getByRole('img', { name: 'Dernière photo du robot' })).toBeVisible();
  // Text overlays (HUD cadence, status) change between frames and are not part of the projection.
  const overlays = { mask: [page.locator('[data-hud]'), page.locator('[data-status]')] };
  const baseline = await canvas.screenshot(overlays);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  const lit = await canvas.screenshot(overlays);
  const pixels = await page.evaluate(async ([before, after]) => {
    async function decode(base64: string) {
      const response = await fetch(`data:image/png;base64,${base64}`);
      const image = await createImageBitmap(await response.blob());
      const buffer = new OffscreenCanvas(image.width, image.height);
      const context = buffer.getContext('2d')!;
      context.drawImage(image, 0, 0);
      image.close();
      return context.getImageData(0, 0, buffer.width, buffer.height).data;
    }
    const [unlit, projected] = await Promise.all([decode(before!), decode(after!)]);
    let brighter = 0;
    let darker = 0;
    for (let i = 0; i < unlit.length; i += 4) {
      const delta = projected[i]! + projected[i + 1]! + projected[i + 2]!
        - unlit[i]! - unlit[i + 1]! - unlit[i + 2]!;
      if (delta > 12) brighter++;
      if (delta < -12) darker++;
    }
    return { brighter, darker };
  }, [baseline.toString('base64'), lit.toString('base64')]);
  expect(pixels.brighter).toBeGreaterThan(100);
  expect(pixels.darker).toBeLessThan(pixels.brighter / 10);
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'off');
  expect(gpuErrors).toEqual([]);
});

test('ouvre la porte avec une photo de l’indice projetée sur le lecteur', async ({ page }) => {
  await page.goto('./#/lab?scene=photo-lock');
  await page.locator('[data-profile]').selectOption('eco');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await face(page, east);
  await page.keyboard.press('p');
  await expect(page.locator('[data-trace]')).toContainText('photo-lock-1-door · actif');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  await page.keyboard.press('p');
  await expect(page.locator('[data-trace]')).not.toContainText('photo-lock-1-door · inactif');
});

test('compose deux grilles sur la photo et conserve le cap en reculant', async ({ page }) => {
  await page.goto('./#/lab?scene=moire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-status]')).toContainText('Molette de grille');
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('moire-1-crank · 0.39 rad');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await face(page, east);
  const headingBeforeReverse = await canvas.getAttribute('data-robot-heading');
  await page.keyboard.down('s');
  await page.waitForTimeout(130);
  await page.keyboard.up('s');
  await expect(canvas).toHaveAttribute('data-robot-heading', headingBeforeReverse!);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection-mode', 'moire');
  await expect(page.locator('[data-trace]')).toContainText('moire-1-door · actif');
});

test('superpose la photo et la trame du lecteur puis saisit le chiffre au terminal', async ({ page }) => {
  await page.goto('./#/lab?scene=cipher');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-status]')).toContainText('Molette des trames');
  await canvas.focus();
  await page.keyboard.press('e');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await face(page, east);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection-mode', 'cipher');
  const trace = page.locator('[data-trace]');
  await expect(trace).toContainText('cipher-1-reader · actif');
  await expect(trace).not.toContainText('cipher-1-door · actif');
  await page.keyboard.press('p');
  await approachPrompt(page, Math.PI / 5, 'Terminal du chiffre');
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: 'Terminal du chiffre' });
  await dialog.getByLabel('Réponse').fill('4');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await expect(trace).toContainText('cipher-1-door · actif');
});

test('édite le matériau, duplique et supprime un élément depuis l’atelier Studio', async ({ page }) => {
  await page.goto('./#/studio');
  await expect(page.locator('.studio-map canvas[data-plan]')).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await expect(page.locator('[data-studio-advanced]')).not.toHaveAttribute('open');
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('west');
  await expect(page.getByLabel('Finition')).toHaveValue('industrial-wall');
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('block-1');
  await page.getByLabel('Largeur de l’objet').fill('0.4');
  await page.getByLabel('Finition').selectOption('industrial-wall');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await page.getByRole('button', { name: 'Dupliquer', exact: true }).click();
  await expect(page.getByLabel('Entité', { exact: true })).toHaveValue('block-1-copy-1');
  await expect(page.getByLabel('Largeur de l’objet')).toHaveValue('0.4');
  await expect(page.getByLabel('Finition')).toHaveValue('industrial-wall');
  await page.getByRole('button', { name: 'Supprimer', exact: true }).click();
  await expect(page.getByLabel('Entité', { exact: true }).locator('option[value="block-1-copy-1"]')).toHaveCount(0);
});

test('règle le levier sur le cran qui aligne la transmission', async ({ page }) => {
  await page.goto('./#/lab?scene=transmission');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Levier à trois crans');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(trace).toContainText('transmission-1-gear · 0.20 rad');
  await expect(trace).toContainText('transmission-1-door · actif');
  await page.keyboard.press('e');
  await expect(trace).toContainText('transmission-1-door · inactif');
});

test('pivote progressivement sur place en vue robot puis stabilise le cap', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-30T12:00:01Z'));
  await page.goto('./#/lab');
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

test('déplace un objet sur le plan avec la grille, annule le glissé et déplace au clavier', async ({ page }) => {
  await page.goto('./#/studio');
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  await page.getByRole('button', { name: 'Ajouter un élément' }).click();
  const plan = page.locator('canvas[data-plan]');
  await plan.scrollIntoViewIfNeeded();
  const box = (await plan.boundingBox())!;
  const scale = 296 / 4.3;
  const x = box.x + (320 + 0.6 * scale) * box.width / 640;
  const y = box.y + (160 - 0.6 * scale) * box.height / 320;
  const dx = scale * box.width / 640;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * 0.63, y, { steps: 5 });
  await page.mouse.up();
  const position = page.getByLabel('X (m)', { exact: true });
  await expect(page.getByLabel('Entité', { exact: true })).toHaveValue('block-1');
  await expect(position).toHaveValue('1.25');
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(position).toHaveValue('0.6');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx * 0.63, y, { steps: 5 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(position).toHaveValue('0.6');
  await plan.press('ArrowRight');
  await expect(position).toHaveValue('0.85');
});

test('saisit, oriente et pose un miroir avec la pince du R-01', async ({ page }) => {
  await page.goto('./#/lab?scene=grip');
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await canvas.focus();
  await page.keyboard.press('g');
  await expect(status).toContainText('Pince : Miroir mobile (0°)');
  for (let step = 0; step < 3; step++) await page.keyboard.press('t');
  await expect(status).toContainText('Miroir mobile (45°)');
  await expect(trace).not.toContainText('grip-receiver · actif');
  await page.keyboard.press('g');
  await expect(status).toContainText('Objet posé');
  await expect(trace).toContainText('grip-receiver · actif');
});

test('pilote les chenilles indépendamment de la caméra et braque en roulant', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-30T12:00:01Z'));
  await page.goto('./#/lab');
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

test('ouvre le Sandbox et le Studio depuis les deux accès publics', async ({ page }) => {
  await page.goto('./');
  const navigation = page.getByRole('navigation', { name: 'Modes' });
  await expect(navigation.getByRole('link')).toHaveCount(2);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await navigation.getByRole('link', { name: 'Studio de création' }).click();
  await expect(page.getByRole('heading', { name: 'Éditeur de salle' })).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
  await navigation.getByRole('link', { name: 'Prototype Sandbox' }).click();
  await expect(page).toHaveURL(/\?page=sandbox$/);
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
});

test('affiche le démarrage avant le moteur et joue en économique pendant le transfert du GLB', async ({ page }) => {
  let resumeImport!: () => void;
  let resumeModel!: () => void;
  const runtime = new Promise<void>(resolve => { resumeImport = resolve; });
  const model = new Promise<void>(resolve => { resumeModel = resolve; });
  await page.route(/\/assets\/lab-[^/]+\.js$/, async route => {
    await runtime;
    await route.continue();
  });
  await page.route('**/r01-v4-1.glb', async route => {
    await model;
    await route.continue();
  });
  try {
    const requestedRuntime = page.waitForRequest(/\/assets\/lab-[^/]+\.js$/);
    await page.goto('./?page=sandbox&scene=optics', { waitUntil: 'commit' });
    await requestedRuntime;
    const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
    await expect(boot).toContainText('Chargement du moteur');
    await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
    await boot.getByRole('combobox', { name: 'Chargement', exact: true }).selectOption('eco');
    resumeImport();
    const canvas = page.locator('canvas[data-robot-model]');
    await expect(canvas).toHaveAttribute('data-loading-mode', 'eco');
    await expect(boot).toBeHidden();
    await expect(page.locator('[data-profile]')).toHaveValue('normal');
    await expect(canvas).toHaveAttribute('data-robot-model', 'loading');
    await canvas.focus();
    await page.keyboard.press('e');
    await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
    resumeModel();
    await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  } finally {
    resumeImport();
    resumeModel();
  }
});

test('affiche la récupération WebGL et reprend après restauration du contexte', async ({ page }) => {
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'r01-v4-1');
  const boot = page.getByRole('region', { name: 'Démarrage du R-01' });
  await canvas.evaluate(element => {
    const extension = (element as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('Extension de test WebGL indisponible.');
    Reflect.set(window, 'agiRestoreContext', () => extension.restoreContext());
    extension.loseContext();
  });
  await expect(boot).toContainText('Contexte WebGL perdu');
  await page.evaluate(() => Reflect.get(window, 'agiRestoreContext')());
  await expect(boot).toBeHidden();
  await canvas.focus();
  await page.keyboard.down('d');
  await expect.poll(async () => Number(await canvas.getAttribute('data-robot-heading'))).toBeLessThan(-0.1);
  await page.keyboard.up('d');
});

test('joue avec le modèle léger sans télécharger le GLB et garde les signaux optiques', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('agi-r-robot-detail-v1', 'light'));
  let requests = 0;
  page.on('request', request => {
    if (request.url().endsWith('/r01-v4-1.glb')) requests++;
  });
  await page.goto('./?page=sandbox&scene=optics');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'fallback');
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  expect(requests).toBe(0);
});

test('annule le téléchargement du robot quand la scène suivante utilise le modèle léger', async ({ page }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const asset = '**/r01-v4-1.glb';
  await page.route(asset, async route => {
    await gate;
    await route.abort().catch(() => undefined);
  });
  const requested = page.waitForRequest(request => request.url().endsWith('/r01-v4-1.glb'));
  try {
    await page.goto('./?page=sandbox');
    await requested;
    await page.getByText('Réglages de chargement', { exact: true }).click();
    await page.getByLabel('Modèle du robot à la prochaine scène').selectOption('light');
    await page.getByLabel('Scène', { exact: true }).selectOption('optics');
    const canvas = page.locator('canvas[data-robot-model]');
    await expect(canvas).toHaveCount(1);
    await expect(canvas).toHaveAttribute('data-robot-model', 'fallback');
    await expect(page.locator('[data-load-details]')).toContainText('0 en cours');
    await canvas.focus();
    await page.keyboard.press('e');
    await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  } finally {
    release();
  }
});

test('valide une scène par les signaux et l’observation puis exporte la couverture', async ({ page }) => {
  await page.goto('./?page=sandbox&scene=optics');
  await page.locator('[data-profile]').selectOption('eco');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await canvas.focus();
  await page.keyboard.press('e');
  const checks = page.locator('[data-objectives]');
  await checks.locator('summary').click();
  await expect(checks.locator('[data-check-status]')).toContainText('2/3 étapes observées');
  await page.getByLabel('Rechercher une scène').fill('reflexion');
  const matrix = checks.locator('[data-check-matrix]');
  await expect(matrix.getByRole('button', { name: 'Réflexion et détecteur' })).toBeVisible();
  await expect(matrix.getByRole('button', { name: 'Module et socle' })).toHaveCount(0);
  await page.getByLabel('Famille de qualification').selectOption('logic');
  await expect(matrix.getByRole('button')).toHaveCount(0);
  await page.getByLabel('Famille de qualification').selectOption('');
  await page.getByLabel('Rechercher une scène').fill('');

  await canvas.focus();
  await page.keyboard.press('e');
  await expect(checks.locator('[data-check-status]')).toContainText('À vérifier · 3/3');
  await page.getByLabel('Contrôle visuel confirmé').check();
  await expect(checks.locator('[data-check-count]')).toHaveText('1/24 scènes validées');
  await page.getByLabel('Échec signalé', { exact: true }).check();
  await expect(checks.locator('[data-check-count]')).toHaveText('0/24 scènes validées');
  await page.getByLabel('Échec signalé', { exact: true }).uncheck();
  await page.getByLabel('Observation ou écart').fill('Rayon lisible en mode économique.');
  await page.getByRole('button', { name: 'Réinitialiser la scène' }).click();
  await expect(checks.locator('[data-check-status]')).toContainText('0/3');
  await page.getByLabel('Scène', { exact: true }).selectOption('switch');
  await expect(checks.locator('[data-check-status]')).toContainText('0/3');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le rapport JSON' }).click();
  const report = await pending;
  expect(report.suggestedFilename()).toBe('agi-r-validation-sandbox.json');
  const { readFile } = await import('node:fs/promises');
  const data = JSON.parse(await readFile(await report.path(), 'utf8'));
  expect(data.scenes).toHaveLength(24);
  expect(data.scenes.find((entry: { scene: string }) => entry.scene === 'optics')).toMatchObject({
    status: 'passed', manualConfirmed: true, note: 'Rayon lisible en mode économique.',
    profiles: ['normal', 'eco'],
  });
});

test('avance exactement un tick en pause puis ouvre la salle initiale dans Studio', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-30T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-30T12:00:01Z'));
  await page.goto('./?page=sandbox&scene=timed');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.waitFor();
  await page.clock.runFor(300);
  await page.getByRole('button', { name: 'Pause simulation' }).click();
  await page.clock.runFor(100);
  const ticks = Number(await canvas.getAttribute('data-simulation-ticks'));
  expect(ticks).toBeGreaterThan(0);
  await page.clock.runFor(1700);
  await expect(canvas).toHaveAttribute('data-simulation-ticks', String(ticks));
  await page.getByRole('button', { name: 'Avancer d’un tick' }).click();
  await page.clock.runFor(100);
  await expect(canvas).toHaveAttribute('data-simulation-ticks', String(ticks + 1));
  await page.getByRole('button', { name: 'Reprendre la simulation' }).click();
  await page.clock.runFor(120);
  const after = Number(await canvas.getAttribute('data-simulation-ticks'));
  expect(after).toBeGreaterThan(ticks + 1);
  expect(after).toBeLessThan(ticks + 7);
  await page.getByRole('button', { name: 'Ouvrir la scène dans Studio' }).click();
  await expect(page.getByRole('heading', { name: 'Éditeur de salle' })).toBeVisible();
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await expect(page.getByLabel('Salle JSON v2')).toHaveValue(/"timed-button"/);
  await expect(page.locator('canvas[data-robot-model]')).toHaveCount(0);
});
