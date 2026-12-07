import { expect, test } from 'vitest';
import { checkTexture, sniffImage, textureId, textureLabel } from '../src/content/texture-import';
import { roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);

test('le type d’image vient des octets, jamais du nom ni du type déclaré', () => {
  expect(sniffImage(png)).toBe('png');
  expect(sniffImage(jpeg)).toBe('jpeg');
  expect(sniffImage(webp)).toBe('webp');
  expect(sniffImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeUndefined();
  expect(sniffImage(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeUndefined();
});

test('l’identifiant est stable, dérivé du contenu et accepté par le schéma', async () => {
  const id = await textureId(png);
  expect(id).toMatch(/^tex-[0-9a-f]{16}$/);
  expect(await textureId(png)).toBe(id);
  expect(await textureId(jpeg)).not.toBe(id);
  const shell = createClosedRoom('t', 'T', { width: 3, depth: 3, height: 2.4 });
  const walls = shell.entities.map(entity => entity.id === 'north' ? { ...entity, surface: { material: id } } : entity);
  expect(roomSchema.safeParse({ ...shell, entities: walls }).success).toBe(true);
  const unknown = shell.entities.map(entity => entity.id === 'north' ? { ...entity, surface: { material: 'tex-xyz' } } : entity);
  expect(roomSchema.safeParse({ ...shell, entities: unknown }).success).toBe(false);
});

test('les limites protègent les anciens PC et les libellés restent propres', () => {
  expect(checkTexture(png, 512, 256)).toBe('png');
  expect(() => checkTexture(png, 4096, 256)).toThrow(/2048/);
  expect(() => checkTexture(png, 0, 0)).toThrow(/illisible/);
  expect(() => checkTexture(new Uint8Array([1, 2, 3]), 8, 8)).toThrow(/PNG, JPEG ou WebP/);
  expect(() => checkTexture(new Uint8Array(8 * 1024 * 1024 + 1), 8, 8)).toThrow(/8 Mio/);
  expect(textureLabel('C:\\images\\mur\u0007 rouille.PNG')).toBe('mur rouille');
  expect(textureLabel('.png')).toBe('Texture');
});
