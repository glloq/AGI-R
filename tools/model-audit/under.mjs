/** node tools/model-audit/under.mjs [out.json]: the kit objects R-01 could drive under (see under.ts). */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const server = await createServer({ configFile: false, root: resolve(here, '../..'), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', define: { __AGI_R_COMMIT__: '"audit"' } });
let rows;
try {
  const module = await server.ssrLoadModule('/tools/model-audit/under.ts');
  rows = await module.scan();
  for (const row of rows) row.after = module.freeUnder(row.boxes, row.size);
} finally {
  await server.close();
}
const out = process.argv[2];
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
for (const row of rows.filter(row => row.freeInner > 0.45).sort((a, b) => b.freeInner - a.freeInner)) {
  console.log(`${row.id.padEnd(24)} ${row.label.padEnd(34)} libre ${(row.freeInner * 100).toFixed(0).padStart(3)} %  dessous ${row.underside.toFixed(2)} m  ${row.low.length} pièces basses  ${row.boxes.length} boîtes, reste libre ${(row.after * 100).toFixed(0)} % ${row.colliders ? `(${row.colliders} boîtes déjà)` : ''}`);
}
