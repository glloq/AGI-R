// Jeu prêt à héberger (docs/184, ADR 0256) : le .zip exporté se joue dans un dossier quelconque d'un autre site, dans une page, par la ligne à coller.
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import { extname } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { readZip } from '../../src/content/zip';
import { openFiles } from './helpers';

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };

/** A site with nothing but the unpacked game in some folders, and pages; what it could not find is kept. */
async function site(answer: (path: string) => Uint8Array | string | undefined) {
  const missing: string[] = [];
  const server: Server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url!, 'http://x').pathname);
    const body = answer(path.endsWith('/') ? `${path}index.html` : path);
    if (body === undefined && !path.endsWith('favicon.ico')) missing.push(path);
    response.writeHead(body === undefined ? 404 : 200, { 'Content-Type': TYPES[extname(path)] ?? (path.endsWith('/') ? TYPES['.html']! : 'application/octet-stream') });
    response.end(body);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return { port: (server.address() as { port: number }).port, missing, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }) };
}

/** « Assembler le jeu » on a scene of the Lab: the ZIP ready to host, and the line for an address. */
async function exportScene(page: Page, scene: string, address: string) {
  await page.goto(`./studio/?page=studio&scene=${scene}`);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await (await openFiles(page, 'Exporter')).locator('[data-open-campaign]').click();
  const dialog = page.locator('[data-campaign-dialog]');
  await expect(dialog.locator('[data-campaign-host]')).toBeDisabled();
  await dialog.locator('[data-campaign-add-current]').click();
  await dialog.locator('[data-campaign-address]').fill(address);
  const pending = page.waitForEvent('download');
  await dialog.locator('[data-campaign-host]').click();
  const zip = new Uint8Array(readFileSync((await (await pending).path())!));
  await expect(dialog.locator('[data-campaign-status]')).toContainText('de moteur');
  return { files: readZip(zip), line: await dialog.locator('[data-campaign-line]').inputValue(), dialog };
}

test('le jeu exporté se joue dans la page d’un autre site, avec la ligne copiée', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  let files = new Map<string, Uint8Array>();
  let line = '';
  const game = await site(path => (path.startsWith('/un/dossier/') ? files.get(path.slice('/un/dossier/'.length)) : undefined));
  const host = await site(path => (path === '/index.html' ? `<!doctype html><body style="margin:0;height:3000px"><h1>Mon site</h1><div>${line}</div></body>` : undefined));
  try {
    const exported = await exportScene(page, 'n1', `http://127.0.0.1:${game.port}/un/dossier`);
    await exported.dialog.locator('[data-campaign-copy]').click();
    await expect(exported.dialog.locator('[data-campaign-status]')).toHaveText('Ligne copiée.');
    line = await page.evaluate(() => navigator.clipboard.readText());
    expect(line).toBe(exported.line);
    files = exported.files;
    // The notice to AIs, at the root and in game/, as in every export; nothing this room does not use.
    expect([...files.keys()]).toEqual(expect.arrayContaining(['AI_README.md', 'game/AI_README.md', 'LISEZ-MOI.txt', 'game/campaign.json']));
    expect([...files.keys()].filter(name => /poster-.*\.webp|arcade|mini-game-modal.*js|slime|agi-r-bras/.test(name))).toEqual([]);

    // `localhost` and `127.0.0.1` are two sites for a browser.
    await page.goto(`http://localhost:${host.port}/`);
    const frame = page.frameLocator('iframe');
    await expect(frame.locator('#neural-boot')).toBeVisible();
    await page.locator('iframe').click();
    await page.keyboard.down('KeyW');
    await expect(frame.locator('#neural-boot')).toHaveCount(0, { timeout: 60_000 });
    await page.keyboard.up('KeyW');
    const canvas = frame.locator('canvas[data-robot-model]');
    await expect(canvas).toHaveAttribute('data-held', 'false');
    await expect(frame.locator('[data-checkpoint]')).toHaveText(/Progression|Nouvelle/);
    // The game's keys never scroll the page around it.
    const scrolled = await page.evaluate(() => scrollY);
    for (const key of ['ArrowDown', 'Space', 'ArrowUp', 'PageDown', 'End']) await page.keyboard.press(key);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    // Its saves are named after its folder: another game of the same site keeps its own.
    const inside = page.frames().find(item => item.url().includes('/un/dossier/'))!;
    expect(await inside.evaluate(async () => (await indexedDB.databases()).map(database => database.name))).toContain('jeu:/un/dossier/:agi-r');
    expect(game.missing).toEqual([]);
  } finally {
    await Promise.all([game.close(), host.close()]);
  }
});

test('Complexe exportée emporte tout ce qu’elle demande', async ({ page }) => {
  let files = new Map<string, Uint8Array>();
  const game = await site(path => files.get(path.slice(1)));
  try {
    files = (await exportScene(page, 'complexe', '')).files;
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(`http://127.0.0.1:${game.port}/`);
    await expect(page.locator('#neural-boot')).toBeVisible();
    await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
    await page.keyboard.down('KeyW');
    await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 90_000 });
    await page.keyboard.up('KeyW');
    await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'false');
    await page.waitForTimeout(3000);
    expect(game.missing).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await game.close();
  }
});
