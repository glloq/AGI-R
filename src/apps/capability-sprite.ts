import type { CapabilityGlyph } from '../content/capability-catalog';
import { iconPaths } from './icons';

/**
 * One SVG sprite for every capability glyph (ADR 0087): written once into the page, each icon of
 * the HUD or of the level settings is a `<use>` of it. Strokes follow `currentColor`, so the
 * state colour (and the phosphor glow) comes from CSS alone.
 */
export const CAPABILITY_SPRITE_ID = 'agir-capability-sprite';
const NS = 'http://www.w3.org/2000/svg';

/** 24 × 24 stroked drawings; the interface icons are reused where they already exist. */
const glyphs: Readonly<Record<CapabilityGlyph, string>> = {
  gripper: '<path d="M12 3v4"/><path d="M7 7h10"/><path d="M8 7l-3 5.5L8.5 18"/><path d="M16 7l3 5.5-3.5 5.5"/><path d="M10 18h.01M14 18h.01"/>',
  laser: '<rect x="3" y="9" width="7" height="6" rx="1"/><path d="M10 12h2"/><path d="M14 12h7" stroke-dasharray="2 1.6"/><path d="M17 8.5l2.5-2M17 15.5l2.5 2"/>',
  camera: iconPaths('camera'),
  projector: iconPaths('projector'),
  zoom: iconPaths('zoomIn'),
  lamp: '<path d="M3 9.5h6l3.5-3v11L9 14.5H3z"/><path d="M15.5 8.5l5-2M16 12h5M15.5 15.5l5 2"/>',
  floppy: iconPaths('floppy'),
  transform: '<rect x="3" y="3" width="8" height="8" rx="1"/><circle cx="17" cy="17" r="4"/><path d="M14 5h2.5A2.5 2.5 0 0 1 19 7.5V10"/><path d="M17 8.5l2 2 2-2"/><path d="M10 19H7.5A2.5 2.5 0 0 1 5 16.5V14"/><path d="M7 15.5l-2-2-2 2"/>',
  jump: '<path d="M12 16V5"/><path d="M8 9l4-4 4 4"/><path d="M8 18.5h8"/><path d="M4 21h16"/>',
  notebook: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 3v18"/><path d="M12 8h4M12 12h4M12 16h2"/>',
  lock: iconPaths('lock'),
};

const symbolId = (glyph: CapabilityGlyph) => `agir-cap-${glyph}`;

/** Writes the sprite into the page once (idempotent); later calls find it. */
export function ensureCapabilitySprite(doc: Document = document) {
  if (doc.getElementById(CAPABILITY_SPRITE_ID)) return;
  const sprite = doc.createElementNS(NS, 'svg');
  sprite.id = CAPABILITY_SPRITE_ID;
  sprite.setAttribute('aria-hidden', 'true');
  sprite.setAttribute('focusable', 'false');
  sprite.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden');
  sprite.innerHTML = Object.entries(glyphs).map(([glyph, inner]) =>
    `<symbol id="${symbolId(glyph as CapabilityGlyph)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</symbol>`).join('');
  doc.body.append(sprite);
}

/** One glyph of the sprite, hidden from screen readers (the item carries the name). */
export function capabilityGlyph(glyph: CapabilityGlyph, className: string, size = 30): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(NS, 'use');
  use.setAttribute('href', `#${symbolId(glyph)}`);
  svg.append(use);
  return svg;
}
