/**
 * The battery of R-01 is its life bar (greg, 2026-12-31): what a hit of a slime's cannons, or the
 * touch of a hunter, takes from it, in percent of a full one. Empty, the play ends as with any empty battery.
 */
/** A shot takes 5 % and a touch 2 % (greg, 2027-01-01). `deadly`, the former « Ultra hard core », is now a shot like any other. */
export const LASER_DAMAGE = 5;
interface Cannons { readonly laser?: string | undefined; readonly damage?: number | undefined }
export const laserDamage = ({ laser, damage }: Cannons) => damage ?? (laser === undefined ? 0 : LASER_DAMAGE);
/** Each time a hunter touches R-01: 40 % of its own shot (greg: from a quarter to a half), without cannons of the usual one. */
export const touchDamage = ({ grab, ...cannons }: Cannons & { readonly grab?: number | undefined }) =>
  grab ?? Math.round((cannons.laser ? laserDamage(cannons) : LASER_DAMAGE) * 0.4);
const words = (lost: number) => (lost ? `${String(Math.round(lost * 10) / 10).replace('.', ',')} % de batterie` : undefined);
/** « 25 % de batterie »; undefined when a hit takes nothing. */
export const damageWords = (cannons: Cannons) => words(laserDamage(cannons));
export const touchWords = (slime: Parameters<typeof touchDamage>[0] & { readonly temper: string }) => (slime.temper === 'hunter' ? words(touchDamage(slime)) : undefined);
