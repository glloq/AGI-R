import { PerspectiveCamera } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { livingFaces, LivingMachines, TICK } from '../src/rendering/living-machines';

const rack = { id: 'baie', label: 'Baie', model: 'server-rack', color: '#3a4148', position: [0, 1, 0], size: [0.6, 2, 0.7], solid: true } as unknown as Entity;
const facing = (z: number) => {
  const camera = new PerspectiveCamera(60, 1, 0.1, 50);
  camera.position.set(0, 1, z);
  camera.updateMatrixWorld();
  return camera;
};
const tick = (machines: LivingMachines) => machines.mesh.material.uniforms.agiTick!.value as number;

describe('machines vivantes du décor (docs/257)', () => {
  beforeAll(() => loadKitAssets(['server-rack', 'monitor', 'desk', 'ups-unit', 'tape-drive', 'control-console', 'robot-controller']));

  it('retrouve les voyants et les écrans dans le dessin même de la machine', () => {
    const faces = (asset: 'server-rack' | 'monitor' | 'desk', screens: boolean) => {
      const { body, light } = buildKitAsset(asset, { size: [0.6, 0.5, 0.2], color: '#3a4148' }, true);
      return livingFaces([body, light], screens);
    };
    expect(faces('server-rack', false).filter(face => !face.screen).length).toBeGreaterThanOrEqual(8);
    expect(faces('monitor', true).filter(face => face.screen)).toHaveLength(1);
    expect(faces('desk', true)).toHaveLength(0);
  });

  it('ne touche ni les objets du jeu (une lampe, un indice) ni les autres meubles', () => {
    const lamp = { ...rack, mechanism: { type: 'lamp' } } as unknown as Entity;
    expect(new LivingMachines([lamp, { ...rack, model: 'desk' } as Entity]).count).toBe(0);
    expect(new LivingMachines([rack]).count).toBe(1);
  });

  it('change deux fois par seconde au plus, seulement quand une machine est à l’image', () => {
    const machines = new LivingMachines([rack]);
    machines.update(10, facing(3), true, false);
    expect(machines.inSight).toBe(true);
    const before = tick(machines);
    machines.update(10 + TICK * 0.9, facing(3), true, false);
    expect(tick(machines)).toBe(before);
    machines.update(10 + TICK, facing(3), true, false);
    expect(tick(machines)).toBe(before + 1);
    // Derrière la caméra, ou loin : la pièce reste au repos.
    machines.update(11, facing(-3), true, false);
    expect(machines.inSight).toBe(false);
    machines.update(11, facing(30), true, false);
    expect(machines.inSight).toBe(false);
  });

  it('éteint en Éco, figé avec les animations réduites', () => {
    const machines = new LivingMachines([rack]);
    machines.update(3, facing(3), false, false);
    expect([machines.mesh.visible, machines.inSight]).toEqual([false, false]);
    machines.update(3, facing(3), true, false);
    const before = tick(machines);
    machines.update(9, facing(3), true, true);
    expect([machines.mesh.visible, machines.inSight, tick(machines)]).toEqual([true, false, before]);
    machines.dispose();
  });

  it('s’affole quand une IA parle, passe au rouge quand le réseau tombe, puis se calme (GRAPHISME-28)', () => {
    const machines = new LivingMachines([rack]), stir = (at: number, said: number, network: number, calm = false) => {
      machines.update(at, facing(3), true, calm, { said, network });
      return machines.mesh.material.uniforms.agiStir!.value as number;
    };
    // Un niveau sans réseau dès l'entrée n'alarme personne.
    expect([stir(1, 5, 0), machines.pace]).toEqual([0, 1 / TICK]);
    expect([stir(2, 5, 3), stir(3, 6, 3), machines.pace > 2]).toEqual([0, 1, true]);
    expect([stir(7, 6, 3), stir(8, 6, 0), stir(9, 6, 0)]).toEqual([0, 2, 2]);
    expect([stir(9.5, 6, 2), stir(10, 6, 0), stir(20, 6, 0)]).toEqual([0, 2, 0]);
    expect(stir(21, 7, 0, true)).toBe(0);
  });
});
