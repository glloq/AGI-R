import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { PUFFS, RobotDust, SPARKS, type Tracks } from '../src/rendering/robot-dust';

const camera = new PerspectiveCamera();
const stand: Tracks = { at: [0, 0, 0], heading: 0, wheel: 0, onFloor: true, scale: 1, seconds: 0 };
const prints = (dust: RobotDust) => (dust.group.children[0] as unknown as { geometry: { drawRange: { count: number } }; visible: boolean });

/** Drives straight ahead (−z) for `metres`, ten pictures a metre. */
function drive(dust: RobotDust, metres: number, change: Partial<Tracks> = {}) {
  let changed = 0;
  for (let k = 1; k <= metres * 10; k++) changed += Number(dust.update({ ...stand, at: [0, 0, -k / 10], wheel: 1, seconds: 10 + k / 10, ...change }, camera));
  return changed;
}

describe('traces et poussière des chenilles (docs/257)', () => {
  it('laisse des traces en roulant, en nombre borné, et rien à l’arrêt', () => {
    const dust = new RobotDust();
    dust.update(stand, camera);
    expect(dust.update({ ...stand, seconds: 1 }, camera)).toBe(false);
    drive(dust, 2);
    const some = prints(dust).geometry.drawRange.count;
    expect(some).toBeGreaterThan(0);
    drive(dust, 40);
    const most = prints(dust).geometry.drawRange.count;
    expect(most).toBeGreaterThan(some);
    expect(most).toBe(92 * 12);
    // Arrêté, la poussière retombée : plus aucune image demandée.
    const end: Tracks = { ...stand, at: [0, 0, -40], seconds: 60 };
    dust.update(end, camera);
    dust.update({ ...end, seconds: 62 }, camera);
    expect(dust.flying).toBe(0);
    expect(dust.update({ ...end, seconds: 63 }, camera)).toBe(false);
  });

  it('rien sur un tapis, une caisse ou en l’air', () => {
    const dust = new RobotDust();
    expect(drive(dust, 3, { onFloor: false })).toBe(0);
    expect(prints(dust).visible).toBe(false);
  });

  it('ne trace pas de ligne à travers la salle après un saut ou un ascenseur', () => {
    const dust = new RobotDust();
    dust.update(stand, camera);
    dust.update({ ...stand, at: [5, 0, 5] }, camera);
    dust.update({ ...stand, at: [5, 3, 5.1] }, camera);
    expect(prints(dust).visible).toBe(false);
  });

  it('une bouffée au départ et au freinage, jamais plus que prévu, puis plus rien', () => {
    const dust = new RobotDust();
    dust.update(stand, camera);
    dust.update({ ...stand, wheel: 1.2, seconds: 1 }, camera);
    dust.update({ ...stand, wheel: 1.2, seconds: 1.3 }, camera);
    expect(dust.flying).toBe(6);
    for (let k = 0; k < 20; k++) dust.update({ ...stand, wheel: k % 2 ? 1.2 : 0, seconds: 1.4 + k / 100 }, camera);
    expect(dust.flying).toBeLessThanOrEqual(PUFFS);
    dust.update({ ...stand, seconds: 5 }, camera);
    dust.update({ ...stand, seconds: 8 }, camera);
    expect(dust.flying).toBe(0);
    dust.dispose();
  });

  it('des étincelles contre le métal seulement, une fois par choc', () => {
    const dust = new RobotDust();
    const knock = (count: number, metal: boolean) => ({ count, metal, strength: 1, backward: false });
    // Les chocs d'avant son arrivée ne comptent pas.
    dust.update({ ...stand, knock: knock(3, true) }, camera);
    expect(dust.shining).toBe(0);
    dust.update({ ...stand, seconds: 1, knock: knock(4, false) }, camera);
    expect(dust.shining).toBe(0);
    expect(dust.update({ ...stand, seconds: 2, knock: knock(5, true) }, camera)).toBe(true);
    const many = dust.shining;
    expect(many).toBeGreaterThan(6);
    dust.update({ ...stand, seconds: 2.1, knock: knock(5, true) }, camera);
    expect(dust.shining).toBe(many);
    for (let k = 6; k < 20; k++) dust.update({ ...stand, seconds: 2.1 + k / 1000, knock: knock(k, true) }, camera);
    expect(dust.shining).toBeLessThanOrEqual(SPARKS);
    dust.update({ ...stand, seconds: 4, knock: knock(19, true) }, camera);
    expect(dust.update({ ...stand, seconds: 5, knock: knock(19, true) }, camera)).toBe(false);
  });

  it('un souffle tout autour et un petit choc d’image quand R-01 pèse sur le sol', () => {
    const dust = new RobotDust();
    const thump = (count: string, force = 1) => ({ count, force });
    dust.update({ ...stand, thump: thump('a') }, camera);
    expect(dust.jolt(0)).toBe(0);
    dust.update({ ...stand, seconds: 1, thump: thump('b') }, camera);
    dust.update({ ...stand, seconds: 1.2, thump: thump('b') }, camera);
    expect(dust.flying).toBe(12);
    const swings = Array.from({ length: 30 }, (_, k) => dust.jolt(1 + k / 100));
    expect(Math.max(...swings.map(Math.abs))).toBeLessThanOrEqual(0.016);
    expect(swings.some(value => value > 0) && swings.some(value => value < 0)).toBe(true);
    expect(dust.jolt(1.31)).toBe(0);
    // Dans sa capsule ou sur une caisse : rien.
    dust.update({ ...stand, seconds: 5, onFloor: false, thump: thump('c') }, camera);
    expect(dust.jolt(5)).toBe(0);
  });
});
