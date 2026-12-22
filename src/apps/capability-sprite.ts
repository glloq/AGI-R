import type { CapabilityGlyph } from '../content/capability-catalog';
import { PLAY_PATHS } from './icons-play';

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
  camera: PLAY_PATHS.camera,
  projector: PLAY_PATHS.projector,
  zoom: PLAY_PATHS.zoomIn,
  lamp: '<path d="M3 9.5h6l3.5-3v11L9 14.5H3z"/><path d="M15.5 8.5l5-2M16 12h5M15.5 15.5l5 2"/>',
  floppy: PLAY_PATHS.floppy,
  jump: '<path d="M12 16V5"/><path d="M8 9l4-4 4 4"/><path d="M8 18.5h8"/><path d="M4 21h16"/>',
  boost: '<path d="M4 7l5 5-5 5"/><path d="M11 7l5 5-5 5"/><path d="M18 7v10"/>',
  notebook: '<rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 3v18"/><path d="M12 8h4M12 12h4M12 16h2"/>',
  lock: PLAY_PATHS.lock,
  // Robot modes (ADR 0092): the head sunk into the hull; the neck up; standing on two legs.
  'mode-compact': '<rect x="3" y="15" width="18" height="5" rx="2.5"/><path d="M5 15v-4h14v4"/><path d="M9.5 13h5"/><path d="M12 4v4.5M9.5 6.5L12 9l2.5-2.5"/>',
  'mode-tall': '<rect x="3" y="16" width="18" height="5" rx="2.5"/><path d="M6 16v-3h12v3"/><path d="M12 13V8.5"/><rect x="8.5" y="4" width="7" height="4.5" rx="1"/><path d="M10.5 6.25h3"/>',
  'mode-humanoid': '<rect x="9.5" y="2.5" width="5" height="4" rx="1"/><path d="M12 6.5v2"/><rect x="8" y="8.5" width="8" height="6" rx="1"/><path d="M8 10l-3 4.5M16 10l3 4.5"/><path d="M10 14.5V21M14 14.5V21"/>',
  // RIG-12: two arms reaching forward, their fingers open.
  arms: '<path d="M3 19l3-8h6"/><path d="M9 21l3-7h6"/><circle cx="6" cy="11" r="1"/><path d="M12 11l3-2.5M12 11l3 1M18 14l3-2.5M18 14l3 1.5"/>',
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
