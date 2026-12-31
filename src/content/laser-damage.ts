/**
 * The battery of R-01 is its life bar (greg, 2026-12-31): what a hit of a slime's cannons takes from
 * it, in percent of a full one. Empty, the play ends as with any empty battery.
 */
export const LASER_DAMAGE = { stun: 10, deadly: 25 } as const;
interface Cannons { readonly laser?: string | undefined; readonly damage?: number | undefined }
export const laserDamage = ({ laser, damage }: Cannons) => damage ?? (laser === undefined ? 0 : laser === 'deadly' ? LASER_DAMAGE.deadly : LASER_DAMAGE.stun);
/** « 25 % de batterie »; undefined when a hit takes nothing. */
export const damageWords = (cannons: Cannons) => { const lost = laserDamage(cannons); return lost ? `${String(Math.round(lost * 10) / 10).replace('.', ',')} % de batterie` : undefined; };
