/*
 * MJ-10 (docs/86 § 9): ready-made looks for the mini-game window, set in one click from the Lab
 * sheet (frame type and the three colours; the window size stays). Lab only.
 */
import type { MiniGameWindow } from '../content/mini-games';

export interface MiniGameTheme {
  readonly id: string;
  readonly label: string;
  readonly look: Required<Pick<MiniGameWindow, 'frame' | 'background' | 'frameColor' | 'accent'>>;
}

export const MINI_GAME_THEMES: readonly MiniGameTheme[] = [
  { id: 'console', label: 'Console bleue', look: { frame: 'console', background: '#10181d', frameColor: '#1c2b34', accent: '#4fb3e8' } },
  { id: 'neon', label: 'Arcade néon', look: { frame: 'arcade', background: '#07060f', frameColor: '#1b1030', accent: '#ff8a1f' } },
  { id: 'terminal', label: 'Terminal vert', look: { frame: 'console', background: '#041008', frameColor: '#0d2214', accent: '#3ddc6a' } },
  { id: 'amber', label: 'Ambre', look: { frame: 'plain', background: '#140d04', frameColor: '#2a1a08', accent: '#ffb000' } },
  { id: 'tablet', label: 'Tablette claire', look: { frame: 'tablet', background: '#f4efe4', frameColor: '#2b2f36', accent: '#2f7de1' } },
];

/** The theme a window matches exactly, if any (to show it as chosen). */
export function themeOf(look: MiniGameTheme['look']) {
  return MINI_GAME_THEMES.find(theme => (Object.keys(theme.look) as (keyof MiniGameTheme['look'])[]).every(key => theme.look[key].toLowerCase() === look[key].toLowerCase()));
}
