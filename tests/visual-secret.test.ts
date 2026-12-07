import { readFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { bundledImages } from '../src/content/image-library';
import { insertPrefab } from '../src/content/prefabs';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import { checkSecret, decodePng, encodePng, secretContrast, secretMask, superimpose, visualSharePair, type Picture } from '../src/content/visual-secret';
import { frameThrow, photographedImages, snapProjection, SNAP } from '../src/runtime/photo-match';
import { World } from '../src/runtime/world';
import { autoLevels } from '../src/rendering/robot-photo';

type Vec3 = [number, number, number];

const mean = (picture: Picture) => picture.pixels.reduce((sum, value) => sum + value, 0) / picture.pixels.length / 255;

it('cache le secret dans chaque image et le révèle par superposition (partage aléatoire)', () => {
  const { a, b, cellsAcross } = visualSharePair('4', 'share', 'test');
  expect(cellsAcross).toBe(14);
  // Each image alone: the secret cells look exactly like the others (half black).
  for (const alone of [a, b]) {
    const contrast = secretContrast('4', alone);
    expect(contrast.secret).toBeCloseTo(0.5, 5);
    expect(contrast.background).toBeCloseTo(0.5, 5);
  }
  const stacked = secretContrast('4', superimpose(a, b));
  expect(stacked.secret).toBe(0);
  expect(stacked.background).toBeCloseTo(0.5, 5);
  // Deterministic, and the seed changes the noise.
  expect(visualSharePair('4', 'share', 'test').a.pixels).toEqual(a.pixels);
  expect(visualSharePair('4', 'share', 'autre').a.pixels).not.toEqual(a.pixels);
});

it('révèle le secret avec deux trames de moiré alignées', () => {
  const { a, b } = visualSharePair('7', 'moire', 'test', 4);
  expect(mean(a)).toBeCloseTo(0.5, 5);
  expect(mean(b)).toBeCloseTo(0.5, 5);
  const stacked = secretContrast('7', superimpose(a, b));
  expect(stacked.secret).toBe(0);
  expect(stacked.background).toBeCloseTo(0.5, 5);
});

it('dessine les secrets de 1 à 4 caractères et refuse le reste', () => {
  expect(checkSecret(' r1 ')).toBe('R1');
  expect(secretMask('R1')).toMatchObject({ columns: 13, rows: 9 });
  expect(() => checkSecret('')).toThrow(/vide/);
  expect(() => checkSecret('ABCDE')).toThrow(/4 caractères/);
  expect(() => checkSecret('é')).toThrow(/non pris en charge/);
});

it('encode et relit une image PNG en niveaux de gris', () => {
  const { a } = visualSharePair('9', 'share', 'png', 3);
  const bytes = encodePng(a, data => deflateSync(data));
  expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  expect(decodePng(bytes, data => inflateSync(data))).toEqual(a);
});

it('livre des images conformes à leur recette et au manifeste', () => {
  expect(bundledImages.length).toBeGreaterThanOrEqual(4);
  for (const image of bundledImages) {
    const decoded = decodePng(readFileSync(new URL(`../src/content/images/${image.file}`, import.meta.url)), data => inflateSync(data));
    expect([decoded.width, decoded.height]).toEqual([image.width, image.height]);
    if (!image.recipe) continue;
    const { secret, kind, seed, scale, part } = image.recipe;
    expect(decoded.pixels).toEqual(visualSharePair(secret, kind, seed, scale)[part].pixels);
  }
});

it('valide les images des salles et migre les trames codées des lecteurs (v4 → v5)', () => {
  const room = createClosedRoom('images', 'Images', { width: 4, depth: 4, height: 2.4 });
  const decal = (texture: string, match?: unknown) => ({
    id: 'poster', label: 'Image', position: [0, 1, -1.9], size: [0.4, 0.5, 0.01], color: '#ffffff', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'texture', texture, ...(match ? { match } : {}) },
  });
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, decal('img-share-4-b', { image: 'img-share-4-a' })] }).success).toBe(true);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, decal('img-inconnue')] }).success).toBe(false);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, decal('img-share-4-a', { image: 'img-share-4-a' })] }).success).toBe(false);
  const legacy = {
    ...room, schemaVersion: 4, entities: [...room.entities, {
      id: 'reader', label: 'Lecteur', position: [0, 0.4, 0], size: [0.2, 0.8, 0.2], color: '#e7a25d', solid: true,
      mechanism: { type: 'photo-reader', code: 'panel', cipher: { glyph: '4', target: 0.39, tolerance: 0.03 } },
    }],
  };
  const migrated = roomSchema.parse(legacy);
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.entities.find(entity => entity.id === 'reader')?.mechanism).toEqual({ type: 'photo-reader', code: 'panel' });
  expect((migrateRoom(legacy) as { entities: unknown[] }).entities).toHaveLength(legacy.entities.length);
});

function lab() {
  return new World(insertPrefab(
    { ...createClosedRoom('secret', 'Secret', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'cipher', [0, 0, 0],
  ));
}

/** A pinhole camera looking along `forward` (horizontal), photo frame = centred 4:3, 80 % of the height. */
function camera(eye: Vec3, heading: number, fov = 52) {
  const forward: Vec3 = [-Math.sin(heading), 0, -Math.cos(heading)];
  const right: Vec3 = [Math.cos(heading), 0, -Math.sin(heading)];
  const tan = Math.tan(fov * Math.PI / 360);
  const frame = 0.8; // share of the view height
  return (point: Vec3): [number, number] | undefined => {
    const d = point.map((value, k) => value - eye[k]!) as Vec3;
    const depth = d[0] * forward[0] + d[2] * forward[2];
    if (depth <= 0) return undefined;
    const x = (d[0] * right[0] + d[2] * right[2]) / depth / tan; // -aspect..aspect
    const y = d[1] / depth / tan; // -1..1
    return [0.5 + x / (2 * frame * 4 / 3), 0.5 - y / (2 * frame)];
  };
}

it('repère l’image A dans la photo puis cale la projection sur l’écran B à distance égale', () => {
  const world = lab();
  const eye: Vec3 = [0, 0.34, 0.8];
  const images = photographedImages(world, eye, camera(eye, 0));
  expect(images.map(image => image.image)).toEqual(['img-share-4-a']);
  const [x0, y0, x1, y1] = images[0]!.rect;
  expect(x0).toBeGreaterThan(0.3);
  expect(x1).toBeLessThan(0.7);
  // A hangs a little above the eye: its centre is in the upper half of the photo.
  expect((y0 + y1) / 2).toBeLessThan(0.5);
  // B (image of the screen) is not in the frame: it is to the east.
  const shotThrow = frameThrow(52, 0.8 * 4 / 3, 1);
  const photo = { aspect: 4 / 3, throwRatio: shotThrow, images };
  expect(y0).toBeGreaterThan(0);
  // Facing east at the spawn (1.8 m from B, the photo was taken at 2 m): held on the screen.
  const east: Vec3 = [1, 0, 0];
  const snap = snapProjection(world, photo, eye, east);
  expect(snap?.entity).toBe('cipher-1-image-b');
  expect(snap!.distance).toBeCloseTo(1.8 - 0.002, 2);
  // Too far off (aimed 25° away) or at the wrong size (half the throw): no auto-alignment.
  expect(snapProjection(world, photo, eye, [Math.cos(0.45), 0, Math.sin(0.45)])).toBeUndefined();
  expect(snapProjection(world, { ...photo, throwRatio: shotThrow / 2 }, eye, east)).toBeUndefined();
  // A projection already held stays held a little further (no flicker at the edge).
  const aside: Vec3 = [Math.cos(0.13), 0, Math.sin(0.13)];
  expect(snapProjection(world, photo, eye, aside)).toBeUndefined();
  expect(snapProjection(world, photo, eye, aside, 'cipher-1-image-b')?.entity).toBe('cipher-1-image-b');
  expect(SNAP.offset[1]).toBeGreaterThan(SNAP.offset[0]);
});

it('ne voit pas une image masquée ni une image vue de dos', () => {
  const room = lab().room;
  const blocked = new World({ ...room, entities: [...room.entities, {
    id: 'screen', label: 'Écran opaque', size: [0.6, 0.7, 0.05], position: [0, 0.35, 0], solid: true, color: '#000000',
  }] });
  const eye: Vec3 = [0, 0.34, 0.8];
  expect(photographedImages(blocked, eye, camera(eye, 0))).toEqual([]);
  const behind: Vec3 = [0, 0.34, -1.7];
  expect(photographedImages(lab(), behind, camera(behind, Math.PI))).toEqual([]);
});

it('ouvre la porte quand le chiffre révélé est saisi au terminal', () => {
  const world = lab();
  expect(world.active('cipher-1-door')).toBe(false);
  world.player[0] = -0.45;
  world.player[2] = 0.45;
  world.heading = 0;
  expect(world.submitAnswer('cipher-1-terminal', '7')).toBe('incorrect');
  expect(world.submitAnswer('cipher-1-terminal', '4')).toBe('accepted');
  expect(world.active('cipher-1-door')).toBe(true);
});

it('l’exposition automatique étire les gris d’une photo sombre jusqu’au noir et au blanc', () => {
  const pixels = new Uint8ClampedArray(400);
  for (let i = 0; i < 100; i++) pixels.set(i % 2 ? [90, 90, 90, 255] : [40, 40, 40, 255], i * 4);
  expect(autoLevels(pixels)).toBe(true);
  expect(pixels[0]).toBe(0);
  expect(pixels[4]).toBe(255);
  const flat = new Uint8ClampedArray(400).fill(128);
  expect(autoLevels(flat)).toBe(false);
});
