import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

/**
 * Writes the two tapered accents of the V5 logo into index.html (docs/32 § 6, C6). They are fixed
 * geometry sampled along the logo's orbit: computing them at start-up cost ~70 ms of main thread
 * (390 calls to getPointAtLength) before the game's code was even requested. The sampling below
 * is the one the boot screen used at run time; rerun this tool only if the orbit changes.
 * Usage: node tools/generate-boot-accents.mjs  (AGI_R_CHROMIUM selects the browser if needed)
 */
const file = new URL('../index.html', import.meta.url);
const html = readFileSync(file, 'utf8');
const orbit = html.match(/<path id="orbitTrace" class="trace" d="([^"]+)"\/>/)?.[1];
if (!orbit) throw new Error('index.html : tracé #orbitTrace introuvable.');
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  const paths = await page.evaluate(d => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const route = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    route.setAttribute('d', d);
    svg.append(route);
    document.body.append(svg);
    const length = route.getTotalLength();
    // One accent between two fractions of the orbit, width following sin(πt)^0.75.
    const accent = (start, end, maxWidth) => {
      const left = [];
      const right = [];
      const count = 64;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const at = (start + (end - start) * t) * length;
        const p = route.getPointAtLength(at);
        const before = route.getPointAtLength(Math.max(0, at - 0.25));
        const after = route.getPointAtLength(Math.min(length, at + 0.25));
        const dx = after.x - before.x;
        const dy = after.y - before.y;
        const l = Math.hypot(dx, dy) || 1;
        const w = maxWidth * 0.5 * Math.pow(Math.sin(Math.PI * t), 0.75);
        left.push(`${(p.x - dy / l * w).toFixed(2)} ${(p.y + dx / l * w).toFixed(2)}`);
        right.push(`${(p.x + dy / l * w).toFixed(2)} ${(p.y - dx / l * w).toFixed(2)}`);
      }
      return `M${[...left, ...right.reverse()].join(' L')} Z`;
    };
    return [accent(0.19, 0.51, 12), accent(0.68, 0.995, 12)];
  }, orbit);
  const arcs = `<g id="orbitArcs" mask="url(#orbitReveal)">${paths.map(d => `<path d="${d}"/>`).join('')}</g>`;
  const next = html.replace(/<g id="orbitArcs" mask="url\(#orbitReveal\)">.*?<\/g>/s, arcs);
  if (next === html && !html.includes(arcs)) throw new Error('index.html : groupe #orbitArcs introuvable.');
  writeFileSync(file, next);
  console.log(`Accents écrits dans index.html (${paths.map(d => d.length).join(' + ')} caractères).`);
} finally {
  await browser.close();
}
