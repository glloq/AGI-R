import { describe, expect, test } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { POSTER_SMALL, poster, posters, posterUrl } from '../src/content/poster-library';
import { posterWebpUrl } from '../src/content/poster-webp';
import { isPictureId, POSTER_ID } from '../src/content/surface-materials';

/** Affiches du jeu (docs/59 § 7 ter) : WebP réduits, liste fidèle aux fichiers. */
const folder = new URL('../src/content/images/', import.meta.url);

/** Width and height written in a WebP header (VP8, VP8L or VP8X). */
function webpSize(bytes: Buffer): [number, number] {
  expect(bytes.toString('ascii', 0, 4)).toBe('RIFF');
  expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
  const chunk = bytes.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return [1 + bytes.readUIntLE(24, 3), 1 + bytes.readUIntLE(27, 3)];
  if (chunk === 'VP8L') { const bits = bytes.readUInt32LE(21); return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1]; }
  return [bytes.readUInt16LE(26) & 0x3fff, bytes.readUInt16LE(28) & 0x3fff];
}

describe('affiches du jeu', () => {
  test('chaque affiche a son fichier WebP, à la taille annoncée, 512 px au plus et légère', () => {
    expect(posters.length).toBeGreaterThanOrEqual(60);
    let total = 0;
    for (const item of posters) {
      const bytes = readFileSync(new URL(item.file, folder));
      expect(webpSize(bytes), item.id).toEqual([item.width, item.height]);
      expect(Math.max(item.width, item.height)).toBeLessThanOrEqual(512);
      expect(bytes.byteLength, item.id).toBeLessThan(120 * 1024);
      total += bytes.byteLength;
      expect(POSTER_ID.test(item.id) && isPictureId(item.id)).toBe(true);
    }
    expect(total).toBeLessThan(3 * 1024 * 1024);
    expect(poster('img-poster-agir-logique')?.label).toBe('Affiche AGI-R « logique »');
  });

  test('chaque affiche a sa petite copie pour les murs, à la taille annoncée (sinon : tools/optimize-posters.py --petites)', () => {
    expect(readdirSync(new URL('small/', folder)).sort()).toEqual(posters.map(item => item.file).sort());
    expect(readdirSync(new URL('small-avif/', folder)).sort()).toEqual(posters.map(item => item.file.replace('.webp', '.avif')).sort());
    for (const { id, file } of posters) {
      const copy = poster(id, true)!;
      const bytes = readFileSync(new URL(`small/${file}`, folder));
      expect(webpSize(bytes), id).toEqual([copy.width, copy.height]);
      expect(Math.max(copy.width, copy.height)).toBe(POSTER_SMALL);
      expect(bytes.byteLength, id).toBeLessThan(40 * 1024);
      expect(posterWebpUrl(id)).toContain('small/');
      // The one browsers of today download: AVIF, same size, always lighter.
      const avif = readFileSync(new URL(`small-avif/${file.replace('.webp', '.avif')}`, folder));
      expect(avif.toString('ascii', 4, 12), id).toBe('ftypavif');
      const size = avif.indexOf('ispe') + 8;
      expect([avif.readUInt32BE(size), avif.readUInt32BE(size + 4)], id).toEqual([copy.width, copy.height]);
      expect(avif.byteLength, id).toBeLessThan(bytes.byteLength);
      expect(posterUrl(id, true)).toContain('small-avif');
    }
  });

  test('aucun fichier d’affiche hors de la liste, plus de PNG lourd dans le dossier', () => {
    const files = readdirSync(folder);
    expect(files.filter(file => file.startsWith('poster-')).sort()).toEqual(posters.map(item => item.file).sort());
    expect(files.filter(file => file.endsWith('.png') && file.includes(' '))).toEqual([]);
  });
});
