// Writes the PNG files of src/content/images/library.json from their recipes (visual secrets).
// Usage: node --experimental-strip-types tools/generate-visual-secrets.mjs  (Node 24: no flag needed)
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { encodePng, visualSharePair } from '../src/content/visual-secret.ts';

const folder = new URL('../src/content/images/', import.meta.url);
const library = JSON.parse(readFileSync(new URL('library.json', folder), 'utf8'));
for (const image of library.images) {
  const recipe = image.recipe;
  if (!recipe) continue;
  const pair = visualSharePair(recipe.secret, recipe.kind, recipe.seed, recipe.scale);
  const picture = pair[recipe.part];
  if (picture.width !== image.width || picture.height !== image.height) {
    throw new Error(`${image.id}: ${picture.width}×${picture.height}, manifeste ${image.width}×${image.height}`);
  }
  writeFileSync(new URL(image.file, folder), encodePng(picture, data => deflateSync(data, { level: 9 })));
  console.log(`${image.file} · ${picture.width}×${picture.height}`);
}
