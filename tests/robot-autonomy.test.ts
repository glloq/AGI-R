import { describe, expect, it } from 'vitest';
import { autonomyText, playMinutes } from '../src/apps/battery-autonomy';
import { CAPSULE_BATTERY } from '../src/content/capsule';
import { complexeRoom } from '../src/content/maps/complexe';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { niveau2Room } from '../src/content/maps/niveau-2';
import { n1Room } from '../src/content/maps/une-piece';
import type { RobotModeId } from '../src/content/robot-modes';
import { createClosedRoom } from '../src/content/room-builder';
import type { BatteryConfig } from '../src/runtime/robot-body';
import { World } from '../src/runtime/world';

// greg, 2026-12-25: 15 min as a humanoid with its hands, its lamp and boosts; two to three times that with the head raised.
const TICK = 1 / 30;

/** Minutes a full battery lasts, from 5 min played: 12 s of rolling out of 20, 3 of them in boost, a paid action every 10 s. */
function played(battery: BatteryConfig, mode: RobotModeId, arms: boolean) {
  const base = createClosedRoom('autonomie', 'Autonomie', { width: 12, depth: 12, height: 3 });
  const world = new World({ ...base, spawn: [0, 0, 0], battery: { ...battery, capacity: 100000, startPercent: 100 },
    settings: { ...base.settings, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: mode } } });
  expect(world.apply({ type: 'lamp' })).toBeTruthy();
  if (arms) expect(world.apply({ type: 'arms' })).toBeTruthy();
  const before = world.body.charge!;
  const seconds = 300;
  for (let i = 0; i < seconds / TICK; i++) {
    const time = (i * TICK) % 20;
    const rolling = time < 12;
    world.drive(rolling ? 1 : 0, rolling ? 0.5 : 0, TICK, time < 3);
    if (i % 300 === 299) world.body.spend(battery.perAction, world.posture);
  }
  return battery.capacity / ((before - world.body.charge!) / seconds) / 60;
}

describe('autonomie de R-01', () => {
  it('au moins 15 min en humanoïde avec mains, lampe et boosts ; 2 à 3 fois plus tête levée, encore plus replié', () => {
    const humanoid = played(CAPSULE_BATTERY, 'humanoid', true);
    const tall = played(CAPSULE_BATTERY, 'tall', false);
    const compact = played(CAPSULE_BATTERY, 'compact', false);
    expect(humanoid).toBeGreaterThanOrEqual(15);
    expect(tall / humanoid).toBeGreaterThanOrEqual(2);
    expect(tall / humanoid).toBeLessThanOrEqual(3);
    expect(compact).toBeGreaterThan(tall);
    // The robot settings announce what the simulation gives.
    for (const [minutes, mode, arms] of [[humanoid, 'humanoid', true], [tall, 'tall', false], [compact, 'compact', false]] as const) {
      expect(Math.abs(playMinutes(CAPSULE_BATTERY, { mode, arms, held: false }) / minutes - 1), mode).toBeLessThan(0.1);
    }
  });

  it('les cartes du jeu ont toutes cette batterie', () => {
    for (const room of [complexeRoom(), n1Room(), niveau1Room(), niveau2Room()]) expect(room.battery).toMatchObject(CAPSULE_BATTERY);
  });

  it('la ligne des réglages du robot, vide quand rien ne coûte', () => {
    expect(autonomyText(CAPSULE_BATTERY)).toMatch(/\d+ min replié, \d+ min en tank debout, \d+ min en humanoïde bras sortis/);
    expect(autonomyText({ capacity: 10, perMetre: 0, perRadian: 0, lampPerSecond: 0, perAction: 0, idlePerSecond: 0 })).toBe('');
  });
});
