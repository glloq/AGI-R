import { expect, test } from 'vitest';
import { GLOW_COLORS, snapGlow } from '../src/content/theme-palette';
import { THEME_COLORS } from '../src/content/theme-colors';
import { KitLibrary } from '../src/rendering/kit/scene';

test('la palette du thème : 32 couleurs distinctes et 6 couleurs lumineuses', () => {
  expect(THEME_COLORS).toHaveLength(32);
  expect(new Set(THEME_COLORS.map(item => item.color)).size).toBe(32);
  expect(GLOW_COLORS).toHaveLength(6);
  for (const { color } of [...THEME_COLORS, ...GLOW_COLORS]) expect(color).toMatch(/^#[0-9a-f]{6}$/);
});

test('une couleur lumineuse proche d’une couleur du thème est dessinée comme elle, les autres restent', () => {
  expect(snapGlow('#e48a3c')).toBe('#e1a555');
  expect(snapGlow('#d8a45f')).toBe('#e1a555');
  expect(snapGlow('#ff3424')).toBe('#ff3424');
  expect(snapGlow('#8040c0')).toBe('#8040c0');
  expect(snapGlow('rouge')).toBe('rouge');
});

test('trois ambres presque pareils ne font qu’un matériau de voyant', () => {
  const kit = new KitLibrary();
  const a = kit.stateMaterial('#e1a555', 'idle');
  expect(kit.stateMaterial('#E48A3C', 'idle')).toBe(a);
  expect(kit.stateMaterial('#d8a45f', 'idle')).toBe(a);
  expect(kit.stateMaterial('#3a8fd8', 'idle')).not.toBe(a);
});
