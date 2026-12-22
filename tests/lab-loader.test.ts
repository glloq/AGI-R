import { expect, test } from 'vitest';
import { announcedTime, labPart, showsAtOnce } from '../src/loading/lab-loader';

test('fenêtre de chargement : tout de suite si la durée est inconnue ou sensible, jamais pour un chargement connu court', () => {
  expect(showsAtOnce(undefined)).toBe(true);
  expect(showsAtOnce(120)).toBe(false);
  expect(showsAtOnce(900)).toBe(true);
});

test('fenêtre de chargement : le temps n’est annoncé qu’à partir de 2 s', () => {
  expect(announcedTime(undefined)).toBeUndefined();
  expect(announcedTime(1500)).toBeUndefined();
  expect(announcedTime(4200)).toBe('environ 4 s');
});

test('une partie du Lab se charge aussi sans la fenêtre (pages sans écran de chargement)', async () => {
  await expect(labPart('Atelier', Promise.resolve(3))).resolves.toBe(3);
  await expect(labPart('Atelier', Promise.reject(new Error('réseau')))).rejects.toThrow('réseau');
});
