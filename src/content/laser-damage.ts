/**
 * The battery of R-01 is its life bar (greg, 2026-12-31): what a hit of a slime's cannons, or the
 * touch of a hunter, takes from it, in percent of a full one. Empty, the play ends as with any empty battery.
 */
export const LASER_DAMAGE = { stun: 10, deadly: 25 } as const;
interface Cannons { readonly laser?: string | undefined; readonly damage?: number | undefined }
export const laserDamage = ({ laser, damage }: Cannons) => damage ?? (laser === undefined ? 0 : laser === 'deadly' ? LASER_DAMAGE.deadly : LASER_DAMAGE.stun);
/** Each time a hunter touches R-01; it then steps back and leaves it a second. */
export const TOUCH_DAMAGE = 10;
const words = (lost: number) => (lost ? `${String(Math.round(lost * 10) / 10).replace('.', ',')} % de batterie` : undefined);
/** « 25 % de batterie »; undefined when a hit takes nothing. */
export const damageWords = (cannons: Cannons) => words(laserDamage(cannons));
export const touchWords = ({ temper, grab }: { readonly temper: string; readonly grab?: number | undefined }) => (temper === 'hunter' ? words(grab ?? TOUCH_DAMAGE) : undefined);
