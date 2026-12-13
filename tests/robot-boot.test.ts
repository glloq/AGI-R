// Démarrage de R-01 en sortie de capsule (CX-2, RB-1) : les lignes d'amorçage, mi-sérieuses.
import { expect, it } from 'vitest';
import { bootLines } from '../src/apps/robot-boot-sequence';

it('les lignes d’amorçage : BIOS, USER BOOT, LINK QUALITY du réseau de ZIA, une ou deux blagues, OPTICS en dernier', () => {
  const lines = bootLines('NOK, coupé', () => 0);
  expect(lines[0]![0]).toContain('ZINDUSTRIES BIOS');
  expect(lines.find(([label]) => label === 'USER BOOT')?.[1]).toBe('OK');
  expect(lines.find(([label]) => label === 'LINK QUALITY')?.[1]).toBe('NOK, coupé');
  expect(lines.at(-1)).toEqual(['OPTICS', 'allumage']);
  expect(lines).toHaveLength(6);
  const two = bootLines('OK', () => 0.9);
  expect(two).toHaveLength(7);
  expect(two[4]![0]).not.toBe(two[5]![0]);
});
