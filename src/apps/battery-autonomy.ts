import type { RobotModeId } from '../content/robot-modes';
import { batteryFactor, type BatteryConfig, type Posture } from '../runtime/robot-body';

/**
 * What a play asks of the battery each second, on average: rolling 60 % of the time, a quarter of it
 * in boost (whose metres count double, so they do here), lamp lit, one paid action every 10 s.
 * Measured on the simulation; `tests/robot-autonomy.test.ts` plays it again.
 */
const PLAY = { metres: 1.24, radians: 0.5, actions: 0.1 } as const;

/** Minutes a full battery lasts in such a play, in one posture; Infinity when nothing costs. */
export function playMinutes(battery: BatteryConfig, posture: Posture) {
  const perSecond = battery.perMetre * PLAY.metres + battery.perRadian * PLAY.radians + battery.perAction * PLAY.actions +
    battery.lampPerSecond + battery.idlePerSecond;
  return battery.capacity / (perSecond * batteryFactor(battery, posture)) / 60;
}

const FORMS: readonly { mode: RobotModeId; arms: boolean; label: string }[] = [
  { mode: 'compact', arms: false, label: 'replié' },
  { mode: 'tall', arms: false, label: 'en tank debout' },
  { mode: 'humanoid', arms: true, label: 'en humanoïde bras sortis' },
];

/** The robot settings' line: how long a full battery lasts in play, form by form. */
export function autonomyText(battery: BatteryConfig) {
  const minutes = FORMS.map(({ mode, arms, label }) => ({ label, value: playMinutes(battery, { mode, arms, held: false }) }));
  if (minutes.some(({ value }) => !Number.isFinite(value))) return '';
  const shown = (value: number) => (value < 10 ? value.toFixed(1).replace('.', ',') : String(Math.round(value)));
  return `Autonomie en jeu, batterie pleine : environ ${minutes.map(({ label, value }) => `${shown(value)} min ${label}`).join(', ')} (lampe allumée, R-01 roule plus de la moitié du temps, avec des boosts).`;
}
