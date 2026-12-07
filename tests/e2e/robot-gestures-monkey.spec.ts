import { expect, test } from '@playwright/test';
// Every read of an element has a timeout: a panel drawn again can take away the element just
// counted, and a read without a timeout would then wait until the end of the test.
import { switchMode } from './helpers';
// Robustesse du panneau « Gestes de R-01 » (docs/36 § 12) : 120 actions au hasard (graine fixe) —
// boutons, curseurs, listes, champs, points des courbes (glissés, flèches), clics dans la vue (Viser),
// Ctrl+Z, Échap — sans aucune erreur
// JavaScript. Une action sur un élément disparu entre-temps est passée.
test('Animer : le panneau des gestes résiste à 120 actions au hasard', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error.stack ?? error)));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text()); });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await switchMode(page);
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-anim-tab="robot"]').click();
  const section = page.locator('[data-anim-gestures]');
  let seed = 11;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  page.on('dialog', dialog => void (next() < 0.5 ? dialog.accept() : dialog.dismiss()));
  const log: string[] = [];
  for (let step = 0; step < 120; step++) {
    const roll = next();
    try {
      if (roll < 0.45) {
        const buttons = section.locator('button:not([disabled]), [data-anim-gesture-mark]');
        const count = await buttons.count();
        if (!count) continue;
        const target = buttons.nth(Math.floor(next() * count));
        log.push(`click ${(await target.getAttribute('title', { timeout: 2000 })) ?? (await target.textContent({ timeout: 2000 }))}`);
        await target.click({ timeout: 2000 });
      } else if (roll < 0.62) {
        const sliders = section.locator('input[type="range"]:not([disabled])');
        const count = await sliders.count();
        if (!count) continue;
        const slider = sliders.nth(Math.floor(next() * count));
        const [min, max] = [Number(await slider.getAttribute('min', { timeout: 2000 })), Number(await slider.getAttribute('max', { timeout: 2000 }))];
        const value = String(Math.round((min + next() * (max - min)) * 100) / 100);
        log.push(`slide ${await slider.getAttribute('data-key', { timeout: 2000 })} ${value}`);
        await slider.fill(value, { timeout: 2000 });
      } else if (roll < 0.72) {
        const selects = section.locator('select:not([disabled])');
        const count = await selects.count();
        if (!count) continue;
        const select = selects.nth(Math.floor(next() * count));
        const options = await select.locator('option').evaluateAll(items => items.map(item => (item as HTMLOptionElement).value));
        const value = options[Math.floor(next() * options.length)]!;
        log.push(`select ${await select.getAttribute('data-key', { timeout: 2000 })} ${value}`);
        await select.selectOption(value, { timeout: 2000 });
      } else if (roll < 0.8) {
        const fields = section.locator('input[type="number"]:not([disabled]), input[type="text"]:not([disabled])');
        const count = await fields.count();
        if (!count) continue;
        const field = fields.nth(Math.floor(next() * count));
        const value = (await field.getAttribute('type', { timeout: 2000 })) === 'number' ? String(Math.round((next() * 14 - 2) * 100) / 100) : ['Salut', '', 'Regarde à gauche'][Math.floor(next() * 3)]!;
        log.push(`type ${await field.getAttribute('data-key', { timeout: 2000 })} ${value}`);
        await field.fill(value, { timeout: 2000 });
        await field.press('Enter', { timeout: 2000 });
      } else if (roll < 0.95) {
        // A key's point on the curves (docs/36 § 12.7): dragged up or down (sometimes given back
        // by Échap), or stepped with the arrows.
        const dots = section.locator('[data-anim-curve-dot]');
        const count = await dots.count();
        if (!count) continue;
        const dot = dots.nth(Math.floor(next() * count));
        const name = await dot.getAttribute('data-anim-curve-dot', { timeout: 2000 });
        if (next() < 0.6) {
          await dot.scrollIntoViewIfNeeded({ timeout: 2000 });
          const box = (await dot.boundingBox({ timeout: 2000 }))!;
          const dy = Math.round((next() - 0.5) * 120);
          const cancel = next() < 0.2;
          log.push(`curve drag ${name} ${dy}${cancel ? ' escape' : ''}`);
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + dy, { steps: 4 });
          if (cancel) await page.keyboard.press('Escape');
          await page.mouse.up();
        } else {
          const key = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Control+ArrowUp'][Math.floor(next() * 5)]!;
          log.push(`curve key ${name} ${key}`);
          await dot.focus({ timeout: 2000 });
          await page.keyboard.press(key);
        }
      } else if (roll < 0.97) {
        const canvas = page.locator('canvas[data-robot-model]');
        const box = (await canvas.boundingBox())!;
        log.push('view click');
        await page.mouse.click(box.x + box.width * next(), box.y + box.height * next());
      } else {
        log.push(next() < 0.5 ? 'undo' : 'escape');
        await page.keyboard.press(log[log.length - 1] === 'undo' ? 'Control+z' : 'Escape');
      }
    } catch (error) {
      log.push(`(skip: ${(error as Error).message.split('\n')[0]})`);
    }
    if (errors.length) break;
  }
  expect(errors, `dernières actions :\n${log.slice(-12).join('\n')}`).toEqual([]);
});
