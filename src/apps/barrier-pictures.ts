import type { Barrier, Glow } from '../content/route-schema';

/**
 * Small drawings of the barrier and glow styles (lot TR-8, docs/67): what the author picks in the
 * catalogue and in the « Tracés » window. Plain SVG (Studio only): nothing is rendered.
 */
const svg = (body: string) => `<svg class="style-picture" viewBox="0 0 56 34" width="56" height="34" aria-hidden="true">${body}</svg>`;
const GROUND = '<path d="M2 31h52" stroke="#3d535e" stroke-width="2"/>';
const WALL = '<rect x="2" y="2" width="52" height="29" fill="#263842"/>';
const posts = (c: string, top = 6) => `<path d="M6 ${top}V31M28 ${top}V31M50 ${top}V31" stroke="${c}" stroke-width="2.6"/>`;
const rail = (c: string, y: number, w = 2.4) => `<path d="M5 ${y}H51" stroke="${c}" stroke-width="${w}"/>`;

/** `picture`: the material of a low wall (lot MURET-2), laid over its colour. */
export function barrierPicture(kind: Barrier['kind'], style: Barrier['style'], c: string, picture?: string): string {
  if (kind === 'bumper') return svg(`${WALL}${GROUND}<rect x="4" y="17" width="48" height="6" rx="1.5" fill="${c}"/><path d="M8 20h40" stroke="#111" stroke-width="1" opacity=".45"/>`);
  if (kind === 'paint') {
    // A band on a wall: plain, dashed, hazard stripes or arrows.
    const band = style === 'dashes' ? `<path d="M4 16h48" stroke="${c}" stroke-width="5" stroke-dasharray="8 5"/>`
      : style === 'hazard' ? `<rect x="4" y="13" width="48" height="6" fill="${c}"/><path d="M4 13h48" stroke="#111" stroke-width="6" stroke-dasharray="5 5" transform="translate(0 3)"/>`
        : style === 'arrows' ? `<path d="M6 14h9v-3l6 5-6 5v-3H6zM28 14h9v-3l6 5-6 5v-3h-9z" fill="${c}"/>`
          : `<rect x="4" y="13" width="48" height="6" fill="${c}"/>`;
    return svg(`${WALL}${band}`);
  }
  if (kind === 'plinth') return svg(`${WALL}${GROUND}<rect x="4" y="26" width="48" height="4" fill="${c}"/>`);
  if (kind === 'low-wall') return svg(`${GROUND}<path d="M4 12l6-4h42l-6 4z" fill="${c}" opacity=".7"/><rect x="4" y="12" width="42" height="18" fill="${c}"/>${picture ? `<image href="${picture}" x="4" y="12" width="42" height="18" preserveAspectRatio="xMidYMid slice"/>` : ''}<path d="M46 12l6-4v18l-6 4z" fill="${c}" opacity=".45"/>`);
  if (kind === 'handrail') {
    const square = style === 'square';
    const one = (y: number) => square ? `<rect x="4" y="${y - 2}" width="48" height="4" fill="${c}"/>` : rail(c, y, 3);
    return svg(`${WALL}${GROUND}${one(12)}${style === 'double' ? one(20) : ''}<path d="M12 12v3M44 12v3" stroke="${c}" stroke-width="2"/>`);
  }
  if (kind === 'cord') {
    const metal = '#c9d1d6';
    const sag = (y: number, w: number, col: string) => `<path d="M6 ${y}Q17 ${y + 6} 28 ${y}Q39 ${y + 6} 50 ${y}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
    const rope = style === 'belt' ? `<path d="M6 9H50" stroke="${c}" stroke-width="3.4"/>`
      : style === 'chain' ? sag(9, 2.6, metal).replace('/>', ' stroke-dasharray="3 1.5"/>')
        : sag(9, 2, c) + (style === 'double' ? sag(17, 2, c) : '');
    return svg(`${GROUND}${posts(metal, 7)}<path d="M3 31h6M25 31h6M47 31h6" stroke="${metal}" stroke-width="2"/>${rope}`);
  }
  // Railings.
  const top = rail(c, 6, 3);
  switch (style) {
    case 'tube': return svg(`${GROUND}${posts(c)}${top}`);
    case 'bars': return svg(`${GROUND}${posts(c)}${top}${rail(c, 28, 1.6)}<path d="${Array.from({ length: 11 }, (_, i) => `M${10 + i * 4} 6V28`).join('')}" stroke="${c}" stroke-width="1.1"/>`);
    case 'panel': return svg(`${GROUND}<rect x="6" y="9" width="44" height="18" fill="${c}" opacity=".8"/><g fill="#101c25">${Array.from({ length: 24 }, (_, i) => `<circle cx="${10 + (i % 8) * 5.4}" cy="${12 + Math.floor(i / 8) * 6}" r="1.1"/>`).join('')}</g>${posts(c)}${top}`);
    case 'cables': return svg(`${GROUND}${posts(c)}${top}${rail(c, 13, 0.9)}${rail(c, 19, 0.9)}${rail(c, 25, 0.9)}`);
    case 'glass': return svg(`${GROUND}<rect x="6" y="9" width="44" height="21" fill="#9cc6d2" opacity=".75"/><path d="M12 12l6-3M36 22l8-5" stroke="#fff" stroke-width="1" opacity=".7"/>${posts(c)}${top}`);
    case 'frame': return svg(`${GROUND}<rect x="6" y="8" width="44" height="20" fill="#9cc6d2" opacity=".75"/><rect x="5" y="27" width="46" height="3" fill="${c}"/><path d="M12 11l6-3" stroke="#fff" stroke-width="1" opacity=".7"/>${posts(c)}${top}`);
    case 'mesh': return svg(`${GROUND}<path d="${Array.from({ length: 9 }, (_, i) => `M${6 + i * 5.5} 9L${12 + i * 5.5} 28M${12 + i * 5.5} 9L${6 + i * 5.5} 28`).join('')}" stroke="${c}" stroke-width=".8" opacity=".85"/>${posts(c)}${top}${rail(c, 28, 1.6)}`);
    case 'planks': return svg(`${GROUND}${posts(c)}<rect x="5" y="9" width="46" height="5" fill="#8a6440"/><rect x="5" y="16" width="46" height="5" fill="#8a6440"/><rect x="5" y="23" width="46" height="5" fill="#8a6440"/>${top}`);
    default: return svg(`${GROUND}${posts(c)}${top}${rail(c, 18, 2)}`);
  }
}

export function glowPicture(kind: Glow['kind'], c: string, alongWall = false, shape?: 'circle' | 'door' | 'room'): string {
  if (shape) {
    const path = { circle: 'M18 17a10 10 0 1 0 20 0a10 10 0 1 0-20 0', door: 'M19 30V8H37V30', room: 'M4 6L14 11H42L52 6' }[shape];
    return svg(`${WALL}${GROUND}${shape === 'door' ? '<rect x="22" y="11" width="12" height="19" fill="#5d6b73"/>' : ''}<path d="${path}" fill="none" stroke="${c}" stroke-width="7" opacity=".22"/><path d="${path}" fill="none" stroke="${c}" stroke-width="2.4"/>`);
  }
  const base = alongWall ? `${WALL}${GROUND}` : `<rect x="2" y="2" width="52" height="30" rx="3" fill="#0f1a20"/>${GROUND}`;
  const y = alongWall ? 14 : 26;
  if (kind === 'strip') return svg(`${base}<path d="M4 ${y}H52" stroke="${c}" stroke-width="7" opacity=".22"/><path d="M4 ${y}H52" stroke="${c}" stroke-width="2.6"/>`);
  return svg(`${base}<g fill="${c}">${[8, 20, 32, 44].map(x => `<circle cx="${x}" cy="${y}" r="5" opacity=".2"/><circle cx="${x}" cy="${y}" r="2"/>`).join('')}</g>`);
}
