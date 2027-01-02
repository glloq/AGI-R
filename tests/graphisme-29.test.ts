// Vitres, secousse, retombée, peinture usée, laser, objets portés, ascenseur (GRAPHISME-29 à 35, docs/257).
import { Group, MeshStandardMaterial, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { floorLineSchema, type FloorLine } from '../src/content/route-schema';
import type { Entity } from '../src/content/room';
import { LiftLights } from '../src/rendering/lift-lights';
import { CHIPS, passagesOf, patchChips } from '../src/rendering/line-chips';
import { PANED, Panes } from '../src/rendering/panes';
import { RobotDust, type Tracks } from '../src/rendering/robot-dust';
import { Sway } from '../src/rendering/sway';
import { visuals } from '../src/rendering/visuals';

const thing = (model: string, position: [number, number, number], size: [number, number, number], more: object = {}) => ({ id: model, label: model, model, color: '#7d95a3', position, size, solid: true, ...more }) as unknown as Entity;
const eye = new PerspectiveCamera();

describe('vitres (GRAPHISME-29)', () => {
  it('sont chargées seulement si le niveau en a, et suivent le battant qui bouge', () => {
    for (const model of PANED) expect(visuals.usedBy({ entities: [thing(model, [0, 1, 0], [1, 2, 0.1])] }), model).toContain('panes');
    const door = thing('glass-door', [3, 1, 0], [1, 2, 0.06]), panes = new Panes([thing('industrial-window', [0, 1, 0], [1, 1, 0.1]), door, thing('desk', [0, 0, 0], [1, 1, 1])], entity => entity === door);
    expect([panes.count, [...panes.leaves.keys()]]).toEqual([2, ['glass-door']]);
    expect(panes.mesh.geometry.getAttribute('position').count).toBe(8);
    // Dans le repère du battant : autour de son centre.
    panes.leaves.get('glass-door')!.geometry.computeBoundingBox();
    expect(panes.leaves.get('glass-door')!.geometry.boundingBox!.max.x).toBeCloseTo(0.44, 2);
    panes.dispose();
  });
});

describe('secousse et retombée (GRAPHISME-30 et 31)', () => {
  const at = (seconds: number, more: Partial<Tracks> = {}): Tracks => ({ at: [0, 0, 0], heading: 0, wheel: 0, onFloor: true, scale: 1, seconds, ...more });
  const knock = (count: number, fierce: boolean) => ({ knock: { count, metal: false, strength: 1, backward: false, fierce } });

  it('fait onduler la vue après un coup fort seulement, et s’arrête', () => {
    const dust = new RobotDust();
    dust.update(at(1, knock(0, false)), eye);
    dust.update(at(2, knock(1, false)), eye);
    expect(dust.ripple(2.05)).toBeUndefined();
    dust.update(at(3, knock(2, true)), eye);
    expect(Math.abs(dust.ripple(3.05)![0])).toBeGreaterThan(0.02);
    expect(dust.ripple(3.6)).toBeUndefined();
  });

  it('lève un rond de poussière quand R-01 retombe d’un saut, pas d’un hoquet', () => {
    const dust = new RobotDust(), flying = () => (dust as unknown as { puffs: { born: number }[] }).puffs.filter(puff => puff.born > 0).length;
    for (const [seconds, air] of [[1, false], [1.1, true], [1.15, false]] as const) dust.update(at(seconds, { air, onFloor: !air }), eye);
    expect(flying()).toBe(0);
    for (const [seconds, air] of [[2, true], [2.5, true], [2.6, false]] as const) dust.update(at(seconds, { air, onFloor: !air }), eye);
    expect(flying()).toBe(8);
  });
});

describe('peinture usée (GRAPHISME-32)', () => {
  const line = (points: [number, number][], more: object = {}) => floorLineSchema.parse({ id: `l${Math.abs(points.flat().join('').length)}`, profile: 'floor-line', points, ...more }) as FloorLine;
  const door = thing('blast-door', [0, 1, 0], [1, 2, 0.1], { mechanism: { type: 'door', travel: [0, 2, 0] } });

  it('s’use devant les portes et sous les passages, pas ailleurs ni sur une ligne neuve', () => {
    expect(passagesOf([line([[-5, 0.5], [5, 0.5]])], [door])).toHaveLength(1);
    expect(passagesOf([line([[-5, 4], [5, 4]])], [door])).toHaveLength(0);
    expect(passagesOf([line([[-5, 0.5], [5, 0.5]], { fresh: true })], [door])).toHaveLength(0);
    expect(passagesOf([line([[-5, 4], [5, 4]]), line([[1, 0], [1, 8]], { style: 'steps', width: 0.6 })], [])).toHaveLength(1);
    expect(passagesOf([line([[-5, 0.5], [5, 0.5]])], Array.from({ length: 30 }, (_, k) => ({ ...door, position: [k / 3 - 5, 1, 0] }) as Entity))).toHaveLength(CHIPS);
  });

  it('ne change pas le matériau sans passage', () => {
    const plain = new MeshStandardMaterial(), key = plain.customProgramCacheKey();
    patchChips(plain, []);
    expect(plain.customProgramCacheKey()).toBe(key);
  });
});

describe('objets portés (GRAPHISME-34)', () => {
  const run = (mass: number) => {
    const sway = new Sway(), object = new Group(), leans: number[] = [];
    for (let k = 0; k <= 240; k++) {
      // Départ, une seconde de route, arrêt net.
      const seconds = k / 60, x = Math.min(1, Math.max(0, seconds - 0.5));
      sway.update('boite', object, [x, 0.3, 0], mass, seconds);
      leans.push(object.rotation.z);
    }
    return { sway, object, leans };
  };

  it('reste en arrière au départ, part en avant à l’arrêt, puis se calme', () => {
    const { leans, object } = run(2);
    expect(leans[36]!).toBeLessThan(-0.01);
    expect(Math.max(...leans.slice(90, 120))).toBeGreaterThan(0.01);
    expect(Math.abs(object.rotation.z)).toBeLessThan(0.002);
    expect(Math.max(...leans.map(Math.abs))).toBeLessThan(0.17);
  });

  it('balance plus loin quand c’est lourd, et se redresse une fois posé', () => {
    const light = Math.max(...run(1).leans.map(Math.abs)), heavy = run(20);
    expect(Math.max(...heavy.leans.map(Math.abs))).toBeGreaterThan(light);
    heavy.object.rotation.z = 0.1;
    heavy.sway.drop('boite', heavy.object);
    expect(heavy.object.rotation.z).toBe(0);
  });
});

describe('cabine d’ascenseur (GRAPHISME-35)', () => {
  const lift = { ...thing('', [0, 0, 0], [2, 0.06, 2]), id: 'plan-lift-1', mechanism: { type: 'elevator' } } as unknown as Entity;
  const wall = { ...thing('', [0, 1.1, -1], [2, 2.2, 0.05]), id: 'p', parent: 'plan-lift-1' } as Entity;

  it('ne montre ses bandes de lumière que pendant le trajet', () => {
    const lights = new LiftLights([lift, wall]), mesh = lights.cabins[0]!.mesh;
    expect(new LiftLights([lift]).cabins).toHaveLength(0);
    let y = 0, seconds = 0;
    const go = (speed: number, pictures: number) => { for (let k = 0; k < pictures; k++) lights.update(seconds += 1 / 30, () => [0, y += speed / 30, 0], true); };
    go(0, 5);
    expect(mesh.visible).toBe(false);
    go(0.5, 30);
    expect([mesh.visible, mesh.position.y > 0.3]).toEqual([true, true]);
    go(0, 60);
    expect([mesh.visible, lights.update(seconds + 1, () => [0, y, 0], true)]).toEqual([false, false]);
  });
});
