import { Object3D, type BufferAttribute } from 'three';
import { describe, expect, it } from 'vitest';
import type { AnimationClip } from '../src/content/animation/schema';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { EQUIPMENT } from '../src/content/equipment';
import { kitAssets } from '../src/content/kit-catalog';
import { firstPoints, MOBILE_ROBOTS, mobileRobot, travelling } from '../src/content/mobile-robots';
import { createPiece } from '../src/content/pieces';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { routeClip } from '../src/content/route-clips';
import { decorLot34Rigs } from '../src/rendering/kit/assets-decor-34';
import { decorLot37Rigs } from '../src/rendering/kit/assets-decor-37';

// Lot ROBOTS-1 (greg 2026-12-21, docs/133): the kit's AGV, vacuum cleaner, quadruped and drone travel.
type Route = NonNullable<Entity['route']>;
const go = (route: Partial<Route> & Pick<Route, 'points'>): Route => ({ mode: 'cycle', speed: 0.5, dwell: 1, ...route }) as Route;
const keys = (clip: AnimationClip, id: string) => {
  const track = clip.tracks.find(item => item.id === id)!;
  return track.type === 'keys' ? track.keys as { t: number; v: number[] }[] : [];
};

describe('trajet d’un robot mobile', () => {
  it('va-et-vient : une boucle qui se tourne vers chaque point et revient de face', () => {
    const clip = routeClip('r', go({ points: [[2, 0, 0]] }), { model: 'agv' });
    expect(clip.loop).toBe('loop');
    const turns = keys(clip, 'cap');
    // Its front is +z: 90° to go to +x, 270° (−90°) to come back, then as it started.
    expect(turns[0]!.v[1]).toBe(90);
    expect(turns.map(key => ((key.v[1]! % 360) + 360) % 360)).toContain(270);
    expect(((turns.at(-1)!.v[1]! - turns[0]!.v[1]!) % 360) + 0).toBeCloseTo(0);
    const offsets = keys(clip, 'trajet');
    expect(offsets.some(key => key.v[0] === 2)).toBe(true);
    expect(offsets.at(-1)!.v).toEqual([0, 0, 0]);
    expect(offsets.at(-1)!.t).toBeLessThanOrEqual(clip.duration);
    // Times only go up, on both tracks.
    for (const list of [turns, offsets]) list.forEach((key, index) => { if (index) expect(key.t).toBeGreaterThan(list[index - 1]!.t); });
  });

  it('part de la pose de l’objet : déjà tourné vers son but, il ne tourne pas', () => {
    expect(keys(routeClip('r', go({ points: [[2, 0, 0]] }), { model: 'agv', yaw: 1 }), 'cap')[0]!.v[1]).toBe(0);
  });

  it('ne tourne pas pour monter, avance à la vitesse demandée en croisière', () => {
    const clip = routeClip('r', go({ points: [[0, 1, 0]], speed: 1 }), { model: 'drone' });
    expect(keys(clip, 'cap').every(key => key.v[1] === 0)).toBe(true);
    const [, , from, to] = keys(clip, 'trajet');
    expect((to!.v[1]! - from!.v[1]!) / (to!.t - from!.t)).toBeCloseTo(1, 1);
  });

  it('commandé : joué une fois, sans boucle ; les autres objets gardent le trajet des plateformes', () => {
    const signal = go({ points: [[2, 0, 0]], mode: 'signal', on: 'x' });
    const clip = routeClip('r', signal, { model: 'agv' });
    expect([clip.loop, clip.autoplay]).toEqual(['none', false]);
    expect(routeClip('r', signal, { model: 'desk' })).toEqual(routeClip('r', signal));
    // An imported model dressed over it is no robot of the kit any more.
    expect(mobileRobot({ model: 'agv', importedModel: 'autre' })).toBeUndefined();
  });

  it.each(Object.keys(MOBILE_ROBOTS))('%s posé depuis les Outils accepte son premier trajet', model => {
    expect(EQUIPMENT.industry.models.map(item => item.value)).toContain(`kit:${model}`);
    const placed = createPiece({ entities: [] }, `kit:${model}`, 0, 0);
    const robot = mobileRobot(placed)!;
    const moving = { ...travelling(placed), route: go({ points: firstPoints(placed, robot), speed: robot.speed }) } as Entity;
    const shell = createClosedRoom('p', 'P', { width: 8, depth: 8, height: 2.6 });
    const room = roomSchema.parse({ ...shell, entities: [...shell.entities, moving] });
    expect(builtinBehaviours(room.entities, id => id).some(item => item.kind === 'Robot mobile')).toBe(true);
  });
});

describe('pièces mobiles des robots', () => {
  const rigged = (model: string, takesOff = false) => {
    const { size } = kitAssets[model as keyof typeof kitAssets];
    return ({ ...decorLot34Rigs, ...decorLot37Rigs })[model]!({ size: [...size], color: '#888888', home: size[1] / 2, takesOff });
  };
  const picture = (rig: ReturnType<typeof rigged>) => [...(rig.geometry.getAttribute('position') as BufferAttribute).array];

  it.each(Object.keys(MOBILE_ROBOTS))('%s : à l’arrêt rien ne change, en route ses pièces bougent dans la même géométrie', model => {
    const rig = rigged(model, model === 'drone');
    const { size } = kitAssets[model as keyof typeof kitAssets];
    const object = new Object3D();
    object.position.y = size[1] / 2;
    rig.update(object, 0);
    const still = picture(rig);
    expect(rig.update(object, 1)).toBe(false);
    expect(picture(rig)).toEqual(still);
    let changed = false;
    for (let i = 1; i <= 25; i++) {
      object.position.z += 0.02;
      if (model === 'drone') object.position.y += 0.02;
      changed = rig.update(object, 1 + i / 30) || changed;
    }
    expect(changed).toBe(true);
    const moving = picture(rig);
    expect(moving).toHaveLength(still.length);
    expect(moving).not.toEqual(still);
    expect(moving.every(Number.isFinite)).toBe(true);
    // Nothing goes through the floor it stands on.
    if (model !== 'drone') expect(Math.min(...moving.filter((_, index) => index % 3 === 1))).toBeGreaterThan(-size[1] / 2 - 0.02);
    rig.dispose();
  });

  it('un saut de l’objet (rechargement, retouche) ne fait pas tourner ses roues', () => {
    const rig = rigged('agv');
    const object = new Object3D();
    rig.update(object, 0);
    const still = picture(rig);
    object.position.set(3, 0, 3);
    rig.update(object, 0.1);
    expect(picture(rig)).toEqual(still);
  });
});
