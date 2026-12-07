import { expect, test } from '@playwright/test';
// Every read of an element has a timeout: a panel drawn again can take away the element just
// counted, and a read without a timeout would then wait until the end of the test.
// Robustesse de l'atelier Meshs (docs/53) : 120 actions au hasard (graine fixe) — primitives, boutons
// de la barre, des modes, de l'inspecteur et de l'arborescence, champs, listes, clics et glissers dans
// la vue, curseurs du panneau (frise et courbes d'un clip), raccourcis — sans aucune erreur JavaScript. Une action sur un élément disparu est passée ;
// l'atelier refermé par un bouton est rouvert. Ni export, ni import, ni publication.
test('Meshs : l’atelier résiste à 120 actions au hasard', async ({ page }) => {
  test.setTimeout(240_000);
  const start = 21;
  await page.setViewportSize({ width: 1366, height: 768 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error.stack ?? error)));
  page.on('console', message => { if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) errors.push(message.text()); });
  let seed = start;
  const next = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  page.on('dialog', dialog => void (next() < 0.5 ? dialog.accept() : dialog.dismiss()));
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const dock = page.locator('[data-mesh-dock]');
  const view = page.locator('[data-mesh-view]');
  const log: string[] = [];
  const closed: string[] = [];
  const keys = ['Tab', 'a', 'l', 'e', 'i', 'g', 'r', 's', 'x', 'y', 'z', 'f', 'p', 'Delete', 'Control+z', 'Control+y', 'Control+d', 'Control+r', 'Control+b', 'Control+i', 'Escape', 'h', 'j', 'k', 'c', 'm', '1', '2', '3', 'Enter'];
  for (let step = 0; step < 120; step++) {
    const roll = next();
    if (!await view.isVisible()) {
      log.push(`(atelier fermé après : ${log[log.length - 1]})`);
      closed.push(log[log.length - 2] ?? '');
      if (!await page.getByRole('group', { name: 'Ateliers' }).isVisible()) await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click().catch(() => undefined);
      await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click().catch(() => undefined);
      if (!await view.isVisible()) { log.push('(impossible de rouvrir)'); break; }
    }
    try {
      if (roll < 0.08) {
        const items = dock.locator('[data-mesh-primitive]');
        const item = items.nth(Math.floor(next() * await items.count()));
        log.push(`add ${await item.getAttribute('data-mesh-primitive', { timeout: 2000 })}`);
        await item.dblclick({ timeout: 2000 });
      } else if (roll < 0.5) {
        const buttons = dock.locator('button:visible:not([disabled]), summary:visible');
        const count = await buttons.count();
        if (!count) continue;
        const target = buttons.nth(Math.floor(next() * count));
        const name = (await target.getAttribute('data-mesh-action', { timeout: 2000 })) ?? (await target.getAttribute('title', { timeout: 2000 })) ?? (await target.textContent({ timeout: 2000 }));
        // Never leave the page: no download or file dialogs.
        if (/Exporter|Importer|Télécharger|Ouvrir un fichier|Publier|Revenir à/i.test(name ?? '')) continue;
        log.push(`click ${name?.slice(0, 60)}`);
        await target.click({ timeout: 2000 });
      } else if (roll < 0.62) {
        const fields = dock.locator('input[type="number"]:visible:not([disabled]), input[type="range"]:visible:not([disabled]), input[type="text"]:visible:not([disabled])');
        const count = await fields.count();
        if (!count) continue;
        const field = fields.nth(Math.floor(next() * count));
        const type = await field.getAttribute('type', { timeout: 2000 });
        const value = type === 'text' ? ['Bloc', '', 'Pièce mobile', 'x'.repeat(60)][Math.floor(next() * 4)]! : String(Math.round((next() * 6 - 2) * 100) / 100);
        log.push(`type ${(await field.getAttribute('data-mesh-tool', { timeout: 2000 })) ?? (await field.getAttribute('aria-label', { timeout: 2000 }))} ${value}`);
        await field.fill(type === 'range' ? String(Math.round(next() * 100) - 50) : value, { timeout: 2000 });
        if (type !== 'range') await field.press(next() < 0.7 ? 'Enter' : 'Tab', { timeout: 2000 });
      } else if (roll < 0.7) {
        const selects = dock.locator('select:visible:not([disabled])');
        const count = await selects.count();
        if (!count) continue;
        const select = selects.nth(Math.floor(next() * count));
        const options = await select.locator('option').evaluateAll(items => items.map(item => (item as HTMLOptionElement).value));
        const value = options[Math.floor(next() * options.length)]!;
        log.push(`select ${await select.getAttribute('aria-label', { timeout: 2000 })} ${value}`);
        await select.selectOption(value, { timeout: 2000 });
      } else if (roll < 0.86) {
        const box = (await view.boundingBox())!;
        const x = box.x + box.width * (0.2 + next() * 0.6);
        const y = box.y + box.height * (0.2 + next() * 0.6);
        const modifier = next() < 0.2 ? 'Shift' : next() < 0.1 ? 'Alt' : undefined;
        if (next() < 0.6) {
          log.push(`view click ${modifier ?? ''}`);
          if (modifier) await page.keyboard.down(modifier);
          await page.mouse.click(x, y);
          if (modifier) await page.keyboard.up(modifier);
        } else {
          log.push('view drag');
          await page.mouse.move(x, y);
          await page.mouse.down({ button: next() < 0.8 ? 'left' : 'right' });
          await page.mouse.move(x + (next() - 0.5) * 200, y + (next() - 0.5) * 200, { steps: 5 });
          await page.mouse.up({ button: 'left' }).catch(() => undefined);
          await page.mouse.up({ button: 'right' }).catch(() => undefined);
        }
      } else if (roll < 0.93) {
        // Sliders of the dock: a clip's strip and its keys, the points of its curves — dragged
        // (sometimes given back by Échap) or moved by their keys.
        const sliders = dock.locator('[role="slider"]:visible');
        const count = await sliders.count();
        if (!count) continue;
        const slider = sliders.nth(Math.floor(next() * count));
        const name = (await slider.getAttribute('aria-label', { timeout: 2000 }))?.slice(0, 50);
        await slider.scrollIntoViewIfNeeded({ timeout: 2000 });
        if (next() < 0.5) {
          const box = (await slider.boundingBox({ timeout: 2000 }))!;
          log.push(`slider drag ${name}`);
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
          await page.mouse.down();
          await page.mouse.move(box.x + box.width / 2 + (next() - 0.5) * 120, box.y + box.height / 2 + (next() - 0.5) * 80, { steps: 4 });
          if (next() < 0.25) await page.keyboard.press('Escape');
          await page.mouse.up();
        } else {
          const key = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Control+ArrowUp', 'Shift+ArrowRight', 'Home', 'End', 'Enter', 'Delete', 'Control+z'][Math.floor(next() * 11)]!;
          log.push(`slider key ${key} ${name}`);
          await slider.focus({ timeout: 2000 });
          await page.keyboard.press(key);
        }
      } else {
        const key = keys[Math.floor(next() * keys.length)]!;
        log.push(`key ${key}`);
        await view.focus().catch(() => undefined);
        await page.keyboard.press(key);
      }
    } catch (error) {
      log.push(`(skip: ${(error as Error).message.split('\n')[0]?.slice(0, 80)})`);
    }
    if (errors.length) break;
  }
  expect(errors, `dernières actions :\n${log.slice(-12).join('\n')}`).toEqual([]);
});
