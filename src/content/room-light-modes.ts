import type { FloorPlan } from './room';

export type RoomLightMode = NonNullable<FloorPlan['rooms'][number]['light']>;
type LampLook = NonNullable<FloorPlan['lamps'][number]['look']>;
/**
 * Light modes of a room (EX-1): what its lamps look like and what its ambience becomes. `lamp`:
 * the look of its generated lamps (absent: its theme's); `color` and `intensity`: its lamps' light
 * (absent: its theme's); `tint`: the ambience inside the room, times this colour (the fill suns
 * carry the ambience, ADR 0137: a lamp alone would not tint a room). `dark`: no lamp at all.
 * Apart from the plan's data: the game's renderer reads the tints without the themes.
 */
export const ROOM_LIGHT_MODES: Record<RoomLightMode, { readonly label: string; readonly lamp?: LampLook; readonly color?: string; readonly intensity?: number; readonly tint: readonly [number, number, number]; readonly dark?: true }> = {
  cold: { label: 'Néons froids', lamp: 'tubes', color: '#d4e6ff', intensity: 1.6, tint: [0.82, 0.92, 1.12] },
  warm: { label: 'Lumière chaude', lamp: 'globe', color: '#ffc98a', intensity: 1.2, tint: [1.08, 0.86, 0.62] },
  emergency: { label: 'Secours (rouge)', lamp: 'cage', color: '#ff3424', intensity: 1.4, tint: [0.42, 0.07, 0.06] },
  dim: { label: 'Pénombre', intensity: 0.6, tint: [0.4, 0.42, 0.48] },
  dark: { label: 'Noir complet', tint: [0.03, 0.03, 0.04], dark: true },
};
