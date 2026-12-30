import { breakRoom } from './furnish/break-room';
import { changingRoom } from './furnish/changing-room';
import { office } from './furnish/office';
import { storage } from './furnish/storage';
import { technicalRoom } from './furnish/technical-room';
import { workshop } from './furnish/workshop';
import type { FurnishTheme } from './furnish/unit';

export type { FurnishTheme, FurnishUnit, UnitPart } from './furnish/unit';
/** The themes of « Meubler » (docs/241), in the order of their buttons: one file each in `furnish/`. */
export const FURNISH_THEMES = {
  office,
  break: breakRoom,
  storage,
  changing: changingRoom,
  workshop,
  technical: technicalRoom,
} as const satisfies Readonly<Record<string, FurnishTheme>>;

export type FurnishThemeId = keyof typeof FURNISH_THEMES;
