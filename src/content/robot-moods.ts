import * as z from 'zod/mini';
import { animationMoods } from './animation/schema';

/** The reactions of R-01 an author may replace with a gesture of the level (docs/238 § 4), wherever the game plays them. */
export const ownMoods = [...animationMoods, 'notice', 'dark', 'wake', 'dizzy', 'glance', 'look-player', 'sigh', 'tap', 'perched'] as const;
export type OwnMood = typeof ownMoods[number];
/** What it only does on its two legs, to pass the time (docs/245). */
export const standingOnly = ['stretch', 'hands', 'scratch', 'squats', 'legs'] as const;
export type StandingMoodId = OwnMood | typeof standingOnly[number];
const gestureId = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
export const robotMoodsSchema = z.partialRecord(z.enum(ownMoods), gestureId);
/** The same for the humanoid alone: it comes before the version of all its shapes. */
export const standingMoodsSchema = z.partialRecord(z.enum([...ownMoods, ...standingOnly]), gestureId);
/** The gesture of the level played for `mood`, on its two legs or not; none: what R-01 does by itself. */
export const moodGesture = (settings: { readonly robotMoods?: Partial<Record<OwnMood, string>> | undefined; readonly robotMoodsStanding?: Partial<Record<StandingMoodId, string>> | undefined } | undefined, mood: string, standing: boolean) =>
  (standing ? settings?.robotMoodsStanding?.[mood as StandingMoodId] : undefined) ?? settings?.robotMoods?.[mood as OwnMood];
