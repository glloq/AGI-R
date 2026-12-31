import { expect, test } from '@playwright/test';
// Every read of an element has a timeout: a panel drawn again can take away the element just
// counted, and a read without a timeout would then wait until the end of the test.
import { fixtureRoom, openTestRoom, switchMode } from './helpers';
// Robustesse du volet « Robot » d'Animer (docs/39 § 10.3) : 120 actions au hasard (graine fixe) —
// actions ajoutées, champs, listes, « Dans la vue » puis un clic, destinations et caps pris et glissés
// dans la vue (parfois rendus par Échap), glissers de caméra, Ctrl+Z, Ctrl+Y, temps changé, onglets —
// sans aucune erreur JavaScript. Une action sur un élément disparu entre-temps est passée.
test('Animer : le volet Robot et son trajet résistent à 120 actions au hasard', async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error.stack ?? error)));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text()); });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-left-tab="animations"]').click();
  await page.locator('[data-anim-new-usage="robot"]').click();
  await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true');
  const pane = page.locator('[data-anim-pane="robot"]');
  const list = pane.locator('[data-anim-robot-list]');
  const stage = page.locator('.stage canvas').first();
  let seed = 31;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  page.on('dialog', dialog => void (next() < 0.5 ? dialog.accept() : dialog.dismiss()));
  const log: string[] = [];
  let marks = 0;
  for (let step = 0; step < 120; step++) {
    const roll = next();
    try {
      if (!await pane.isVisible()) {
        log.push('(volet Robot rouvert)');
        await page.locator('[data-anim-tab="robot"]').click({ timeout: 2000 });
      }
      const box = (await stage.boundingBox())!;
      if (roll < 0.2) {
        // An action at a time of the clip.
        const kinds = ['goto', 'goto', 'turn', 'turn', 'look', 'lamp', 'jump', 'react', 'head'];
        const kind = kinds[Math.floor(next() * kinds.length)]!;
        const time = String(Math.round(next() * 40) / 10);
        log.push(`add ${kind} à ${time}`);
        await page.locator('[data-anim-time]').fill(time, { timeout: 2000 });
        await page.locator('[data-anim-time]').press('Enter', { timeout: 2000 });
        await page.locator(`[data-anim-robot-add="${kind}"]`).click({ timeout: 2000 });
      } else if (roll < 0.36) {
        const buttons = list.locator('button:not([disabled])');
        const count = await buttons.count();
        if (!count) continue;
        const target = buttons.nth(Math.floor(next() * count));
        const name = (await target.getAttribute('title', { timeout: 2000 })) ?? (await target.textContent({ timeout: 2000 }));
        log.push(`click ${name?.slice(0, 50)}`);
        await target.click({ timeout: 2000 });
        // « Dans la vue » armed: most often a click in the view follows, else Échap.
        if (/Puis un clic/.test(name ?? '')) {
          if (next() < 0.75) await page.mouse.click(box.x + box.width * (0.1 + next() * 0.8), box.y + box.height * (0.1 + next() * 0.8));
          else await page.keyboard.press('Escape');
        }
      } else if (roll < 0.48) {
        const fields = list.locator('input[type="number"]:not([disabled]), select:not([disabled])');
        const count = await fields.count();
        if (!count) continue;
        const field = fields.nth(Math.floor(next() * count));
        const key = await field.getAttribute('data-key', { timeout: 2000 });
        if ((await field.evaluate(item => item.tagName, undefined, { timeout: 2000 })) === 'SELECT') {
          const options = await field.locator('option').evaluateAll(items => items.map(item => (item as HTMLOptionElement).value));
          const value = options[Math.floor(next() * options.length)]!;
          log.push(`select ${key} ${value}`);
          await field.selectOption(value, { timeout: 2000 });
        } else {
          const value = String(Math.round((next() * 20 - 8) * 100) / 100);
          log.push(`type ${key} ${value}`);
          await field.fill(value, { timeout: 2000 });
          await field.press(next() < 0.8 ? 'Enter' : 'Tab', { timeout: 2000 });
        }
      } else if (roll < 0.78) {
        // A mark of the route: found by hovering the view (synthetic moves), then dragged.
        const found = await page.evaluate(({ x, y, w, h, seed }) => {
          const target = document.querySelector('.stage canvas')!;
          let s = seed;
          const rand = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
          for (let i = 0; i < 1500; i++) {
            const px = x + w * (0.05 + rand() * 0.9);
            const py = y + h * (0.05 + rand() * 0.9);
            target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: px, clientY: py, buttons: 0 }));
            if (document.querySelector<HTMLElement>('[data-anim-robot-list]')?.dataset.animRobotHover !== undefined) return { x: px, y: py };
          }
          return undefined;
        }, { x: box.x, y: box.y, w: box.width, h: box.height, seed: Math.floor(next() * 1e9) });
        if (!found) { log.push('(aucune marque sous le pointeur)'); continue; }
        marks++;
        log.push(`drag mark at ${Math.round(found.x)},${Math.round(found.y)}`);
        await page.mouse.move(found.x, found.y);
        await page.mouse.down();
        if (next() < 0.3) await page.keyboard.down('Control');
        await page.mouse.move(found.x + (next() - 0.5) * 300, found.y + (next() - 0.5) * 200, { steps: 4 });
        if (next() < 0.25) await page.keyboard.press('Escape');
        await page.mouse.up();
        await page.keyboard.up('Control');
      } else if (roll < 0.86) {
        log.push('view drag');
        const x = box.x + box.width * (0.2 + next() * 0.6);
        const y = box.y + box.height * (0.2 + next() * 0.6);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + (next() - 0.5) * 200, y + (next() - 0.5) * 120, { steps: 4 });
        await page.mouse.up();
      } else if (roll < 0.94) {
        const key = ['Control+z', 'Control+y', 'Escape'][Math.floor(next() * 3)]!;
        log.push(`key ${key}`);
        await stage.focus().catch(() => undefined);
        await page.keyboard.press(key);
      } else {
        const tab = ['timeline', 'robot', 'robot', 'diagnostic'][Math.floor(next() * 4)]!;
        log.push(`tab ${tab}`);
        await page.locator(`[data-anim-tab="${tab}"]`).click({ timeout: 2000 });
      }
    } catch (error) {
      log.push(`(skip: ${(error as Error).message.split('\n')[0]?.slice(0, 80)})`);
    }
    if (errors.length) break;
  }
  expect(errors, `dernières actions :\n${log.slice(-12).join('\n')}`).toEqual([]);
  // The route was really reached (a seed that never finds a mark would test nothing).
  expect(marks, log.join('\n')).toBeGreaterThan(5);
});
