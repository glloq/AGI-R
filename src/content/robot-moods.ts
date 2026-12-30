import * as z from 'zod/mini';
import { animationMoods } from './animation/schema';

/** The reactions of R-01 an author may replace with a gesture of the level (docs/238 § 4), wherever the game plays them. */
export const ownMoods = [...animationMoods, 'notice', 'dark', 'wake', 'dizzy', 'glance', 'look-player', 'sigh', 'tap', 'perched'] as const;
export type OwnMood = typeof ownMoods[number];
export const robotMoodsSchema = z.partialRecord(z.enum(ownMoods), z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/)));
