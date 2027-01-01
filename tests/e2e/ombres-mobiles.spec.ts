// L'ombre au sol de ce qui bouge le suit (greg, 2026-12-30, docs/244) : un personnage en jeu, un objet qu'on glisse dans le Lab.
import { expect, test } from '@playwright/test';
import { editorTool, fixtureRoom, frameSelection, openTestRoom, selectEntity } from './helpers';

const SHELL = ['floor', 'ceiling', 'west', 'east', 'north', 'south'];
const THINGS = [
  { id: 'slime', label: 'Slime', shape: 'box', position: [-1.6, 0.25, -1], size: [0.5, 0.5, 0.5], color: '#ef1b17', solid: true, slime: { temper: 'curious', sight: 6 } },
  { id: 'casier', label: 'Casier', position: [1.4, 0.45, 0.2], size: [0.5, 0.9, 0.5], color: '#aa8855', solid: true },
];

function room() {
  const base = fixtureRoom('salles/grip') as ReturnType<typeof fixtureRoom> & { entities: { id: string }[]; lighting: object };
  const shell = base.entities.filter(item => SHELL.includes(item.id)).map(item => (item.id === 'floor' ? { ...item, surface: { material: 'concrete', tint: '#d8d8d8' } } : item));
  return { ...base, spawn: [0, 0, 1.6], spawnHeading: 0, links: [], lighting: { ...base.lighting, ambient: 2 }, entities: [...shell, ...THINGS] };
}

test('en jeu, le slime emporte son ombre ; le casier garde la sienne avec le décor', async ({ page }) => {
  await openTestRoom(page, room());
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-contact-moving', '1');
});

test('dans le Lab, l’ombre suit l’objet qu’on glisse et rejoint les autres une fois posé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, room(), { edit: true, atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-contact-moving', '0');
  const still = Number(await canvas.getAttribute('data-contact-shadows'));
  await selectEntity(page, 'casier');
  await frameSelection(page);
  await editorTool(page, 'Déplacer');
  // The red arrow, found by hovering round the middle of the view.
  const view = (await canvas.boundingBox())!;
  let grip: [number, number] | undefined;
  for (let radius = 30; radius <= 200 && !grip; radius += 15) for (let angle = 0; angle < 360 && !grip; angle += 10) {
    const at: [number, number] = [view.x + view.width / 2 + radius * Math.cos(angle * Math.PI / 180), view.y + view.height / 2 + radius * Math.sin(angle * Math.PI / 180)];
    await page.mouse.move(...at);
    if (await canvas.getAttribute('data-edit-gizmo') === 'move:x') grip = at;
  }
  expect(grip).toBeDefined();
  await page.mouse.down();
  await page.mouse.move(grip![0] + 150, grip![1] + 80, { steps: 8 });
  await expect(canvas).toHaveAttribute('data-contact-moving', '1');
  await expect.poll(async () => Number(await canvas.getAttribute('data-contact-shadows'))).toBeLessThan(still);
  if (process.env.SHOT) { await page.waitForTimeout(300); await canvas.screenshot({ path: process.env.SHOT }); }
  await page.mouse.up();
  await expect(canvas).toHaveAttribute('data-contact-moving', '0');
  await expect(canvas).toHaveAttribute('data-contact-shadows', String(still));
});
