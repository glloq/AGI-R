/**
 * Theme colours of AGI-R (greg, 2026-12-21): a suggestion in the Lab's colour picker, never a rule.
 * A colour costs nothing to draw (it lives in the vertices: no material, no draw call); a glowing
 * colour does (one material per colour and per state of an indicator). Hence 32 colours to paint
 * with (theme-colors.ts, Lab only), and six glowing colours that near enough glowing colours are
 * drawn as (kit/scene.ts). This file is in the game: keep it small.
 */

/** The glowing colours of the game: lamps, indicators, buttons that light up. */
export const GLOW_COLORS: readonly { color: string; label: string }[] = [
  { color: '#e1a555', label: 'Ambre' },
  { color: '#ff3424', label: 'Rouge alarme' },
  { color: '#5be36b', label: 'Vert' },
  { color: '#4cd9ff', label: 'Cyan' },
  { color: '#fff1db', label: 'Blanc chaud' },
  { color: '#d4e6ff', label: 'Blanc froid' },
];

/** Distance (0..441 in RGB) under which two glowing colours are seen as the same. */
export const GLOW_SNAP = 48;

const rgb = (hex: string) => {
  const value = Number.parseInt(hex.slice(1, 7), 16);
  return [value >> 16 & 255, value >> 8 & 255, value & 255] as const;
};

/**
 * The glowing colour of the theme a colour is drawn as when it is that close (an amber #e48a3c
 * glows as #e1a555): near-identical lights share one material. Any other colour is kept.
 */
export function snapGlow(color: string) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const [r, g, b] = rgb(color);
  let best = color;
  let distance = GLOW_SNAP + 1e-9;
  for (const glow of GLOW_COLORS) {
    const [gr, gg, gb] = rgb(glow.color);
    const d = Math.hypot(r - gr, g - gg, b - gb);
    if (d < distance) { distance = d; best = glow.color; }
  }
  return best;
}
