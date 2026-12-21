/** The 32 theme colours of the Lab's colour picker (greg, 2026-12-21); glowing ones: theme-palette.ts. */

/** Seven hues and the greys (columns), four tones each (rows: dark, middle, light, washed). */
export const THEME_TONES = ['Sombre', 'Moyen', 'Clair', 'Délavé'] as const;
export const THEME_HUES = [
  { label: 'Gris', tones: ['#2c343a', '#5f6b75', '#a9b3b8', '#e8eef0'] },
  { label: 'Rouge', tones: ['#5e1d18', '#c0392b', '#e0675a', '#dcb8b2'] },
  { label: 'Orange', tones: ['#6e3a1c', '#dd8050', '#e8a878', '#ead3c0'] },
  { label: 'Jaune', tones: ['#8a6d1f', '#e2b13c', '#f2d478', '#ebe3c6'] },
  { label: 'Vert', tones: ['#1f4a26', '#3f8f4a', '#7cc27f', '#c6dac5'] },
  { label: 'Vert ZIA', tones: ['#1d5a48', '#3fae86', '#75d9af', '#c8e9dc'] },
  { label: 'Bleu', tones: ['#1d3a5a', '#2a6f97', '#7fb4e0', '#c5d5e0'] },
  { label: 'Brun', tones: ['#3d2b1c', '#8a6440', '#b89270', '#d9d4c7'] },
] as const;

/** The 32 colours, row by row (each row: the eight columns in one tone), with a name each. */
export const THEME_COLORS: readonly { color: string; label: string }[] = THEME_TONES.flatMap((tone, row) =>
  THEME_HUES.map(hue => ({ color: hue.tones[row]!, label: `${hue.label} · ${tone.toLowerCase()}` })));
