// Lot JOINTS-1 (greg, 2026-12-27 ; docs/201 § 7) : un robot, un bras et une machine du kit ont leurs
// curseurs dans « Animer », sans copie faite dans Meshs ; la pose se voit tout de suite.
import { expect, test } from '@playwright/test';
import { openTestRoom, fixtureRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('bras orange, gros bras et presse : leurs curseurs dans Animer', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/switch');
  const machines = [
    { id: 'orange', label: 'Bras orange', position: [-1, 0.6, -1.2], size: [0.6, 1.2, 0.5], color: '#e07b24', solid: true, model: 'robot-arm', slider: 'tourelle', count: 6 },
    { id: 'gros', label: 'Gros bras', position: [1, 0.8, -1.2], size: [0.7, 1.6, 0.7], color: '#5b8bb0', solid: true, model: 'stacker-arm', slider: 'bras', count: 4 },
    { id: 'presse', label: 'Presse', position: [3.2, 1.15, -1.2], size: [1.4, 2.3, 1.4], color: '#5b8bb0', solid: true, model: 'cube-press', slider: 'verin', count: 5 },
  ];
  await openTestRoom(page, { ...room, entities: [...room.entities as object[], ...machines.map(({ slider: _slider, count: _count, ...entity }) => { void _slider; void _count; return entity; })] }, { atelier: 'animer' });
  const canvas = page.locator('canvas[data-robot-model]');
  // One animation of the level holds the keys of the three.
  await page.locator('[data-anim-new]').click();
  for (const { id, label, slider, count } of machines) {
    await page.locator('[data-left-tab="tree"]').click();
    await page.locator('[data-tree-filter]').fill(label);
    await page.locator(`[data-tree-item="${id}"]`).first().click();
    const joints = page.locator(`[data-anim-joints="${id}"]`);
    await expect(joints.locator('[data-anim-joint]')).toHaveCount(count);
    const before = await canvas.screenshot();
    await joints.locator(`[data-anim-joint="${slider}"]`).fill('0.1');
    await expect.poll(async () => (await canvas.screenshot()).equals(before)).toBe(false);
    await expect(joints.locator(`[data-anim-joint-key="${slider}"]`)).toHaveClass(/is-keyed/);
    if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/machine-${id}.png` });
  }
});
