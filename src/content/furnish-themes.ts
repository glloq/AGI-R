import { archives } from './furnish/archives';
import { breakRoom } from './furnish/break-room';
import { changingRoom } from './furnish/changing-room';
import { infirmary } from './furnish/infirmary';
import { laboratory } from './furnish/laboratory';
import { meetingRoom } from './furnish/meeting-room';
import { office } from './furnish/office';
import { robotics } from './furnish/robotics';
import { storage } from './furnish/storage';
import { technicalRoom } from './furnish/technical-room';
import { washroom } from './furnish/washroom';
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
  meeting: meetingRoom,
  laboratory,
  robotics,
  infirmary,
  archives,
  washroom,
} as const satisfies Readonly<Record<string, FurnishTheme>>;

export type FurnishThemeId = keyof typeof FURNISH_THEMES;
