/**
 * Windows of the floor plan (lot FENETRES-1, docs/259, ADR 0336): what an author chooses. A window is an
 * opening of a wall with a sill (`floorPlan.doors[]`, kind `window`): it shows the room behind, or a
 * painted view when nothing is there. Drawn by `rendering/windows/lot.ts`.
 */

/** What a window is made of. */
export const WINDOW_LOOKS = ['plain', 'panes', 'bay', 'band', 'porthole', 'bars', 'blinds', 'frosted'] as const;
export type WindowLook = (typeof WINDOW_LOOKS)[number];

/** What is seen through a window with nothing behind it. */
export const WINDOW_VIEWS = ['day', 'dusk', 'night', 'wall', 'fog', 'dark'] as const;
export type WindowView = (typeof WINDOW_VIEWS)[number];

export const DEFAULT_WINDOW: WindowLook = 'plain';
export const DEFAULT_VIEW: WindowView = 'day';

/** Each look: its name, and the size and sill (m) a new one is given. `opaque`: it lets the light through, not the sight. */
export const WINDOW_LOOK_SPECS: Record<WindowLook, { readonly label: string; readonly hint: string; readonly width: number; readonly height: number; readonly sill: number; readonly frame: 'painted' | 'dark' | 'metal' | 'wood'; readonly opaque?: true }> = {
  plain: { label: 'Simple', hint: 'Deux vantaux vitrés', width: 1.2, height: 1.1, sill: 0.9, frame: 'painted' },
  panes: { label: 'Atelier', hint: 'Petits carreaux, cadre de métal', width: 1.6, height: 1.3, sill: 0.9, frame: 'dark' },
  bay: { label: 'Baie vitrée', hint: 'Une grande vitre presque au sol', width: 2.4, height: 2, sill: 0.15, frame: 'metal' },
  band: { label: 'Bandeau', hint: 'Longue et basse : un poste d’observation', width: 3, height: 0.8, sill: 1, frame: 'metal' },
  porthole: { label: 'Hublot', hint: 'Ronde, boulonnée', width: 0.7, height: 0.7, sill: 1.1, frame: 'metal' },
  bars: { label: 'Barreaux', hint: 'Sans vitre : tout passe, sauf R-01', width: 0.9, height: 0.8, sill: 1.2, frame: 'dark' },
  blinds: { label: 'Stores', hint: 'On ne voit qu’entre les lames', width: 1.4, height: 1.2, sill: 0.9, frame: 'painted' },
  frosted: { label: 'Verre dépoli', hint: 'La lumière passe, pas la vue', width: 1.2, height: 1.1, sill: 0.9, frame: 'painted', opaque: true },
};

/**
 * Each view: its name, and the light it sheds in a dark room (`light`, as the ambience of a room: 1 is
 * that of the level). The picture itself is in the shader of the lot, by its place in `WINDOW_VIEWS`.
 */
export const WINDOW_VIEW_SPECS: Record<WindowView, { readonly label: string; readonly light: readonly [number, number, number] }> = {
  day: { label: 'Jour', light: [0.9, 0.97, 1.05] },
  dusk: { label: 'Crépuscule', light: [0.85, 0.52, 0.34] },
  night: { label: 'Nuit', light: [0.2, 0.26, 0.42] },
  wall: { label: 'Mur d’en face', light: [0.3, 0.28, 0.27] },
  fog: { label: 'Brouillard', light: [0.55, 0.6, 0.62] },
  dark: { label: 'Noir', light: [0, 0, 0] },
};

/** Limits of a sill (m). */
export const SILL = { min: 0, max: 7, default: 0.9 } as const;

type WindowDoor = { readonly kind?: string | undefined; readonly sill?: number | undefined; readonly pane?: WindowLook | undefined };
/** Whether an opening of the plan is a window: nobody goes through it. */
export const isWindow = (door: { readonly kind?: string | undefined }) => door.kind === 'window';
/** Height of the foot of an opening over its floor (m): 0 but for a window. */
export const sillOf = (door: WindowDoor) => (isWindow(door) ? door.sill ?? SILL.default : 0);
export const windowLook = (door: WindowDoor): WindowLook => door.pane ?? DEFAULT_WINDOW;
/** Whether a window hides what is behind it. */
export const hidesBehind = (door: WindowDoor) => Boolean(WINDOW_LOOK_SPECS[windowLook(door)].opaque);

/** The colour of a light once through a tinted glass (the level's own colour text, `#rrggbb`). */
export function throughGlass(light: readonly [number, number, number], tint: string | undefined): [number, number, number] {
  if (!tint) return [...light];
  const linear = [1, 3, 5].map(at => (parseInt(tint.slice(at, at + 2), 16) / 255) ** 2.2);
  const most = Math.max(...linear, 0.01);
  // A coloured glass keeps its strongest colour: it tints, it does not put out.
  return light.map((part, k) => part * (0.15 + 0.85 * linear[k]! / most)) as [number, number, number];
}
