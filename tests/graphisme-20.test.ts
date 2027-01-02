// Chenilles mouillées, éraflures, papiers, gouttes et câbles (GRAPHISME-20 à 24, docs/257).
import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3, type BufferAttribute } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Entity } from '../src/content/room';
import { Breeze } from '../src/rendering/breeze';
import { FloorStrokes } from '../src/rendering/floor-strokes';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { Papers, SHEETS } from '../src/rendering/papers';
import { Puddles } from '../src/rendering/puddles';
import { puddleAt, RobotDust, type Tracks } from '../src/rendering/robot-dust';
import { Scrapes } from '../src/rendering/scrapes';
import { visuals } from '../src/rendering/visuals';

const thing = (id: string, model: string, position: [number, number, number], size: [number, number, number], more: object = {}) => ({ id, label: id, model, color: '#7d95a3', position, size, solid: false, ...more }) as unknown as Entity;
const puddle = (more: object = {}) => thing('flaque', 'puddle', [0, 0.005, -1], [1, 0.01, 0.8], more);
const camera = (x = 0, y = 1.2, z = 3) => {
  const eye = new PerspectiveCamera(60, 1, 0.1, 50);
  eye.position.set(x, y, z);
  eye.updateMatrixWorld();
  return eye;
};
const drive = (dust: RobotDust, metres: number) => {
  for (let k = 0; k <= metres * 50; k++) dust.update({ at: [0, 0, -k / 50], heading: 0, wheel: 1, onFloor: true, scale: 1, seconds: k / 50 } satisfies Tracks, camera());
};
const wet = (dust: RobotDust) => (dust as unknown as { wet: FloorStrokes }).wet;

describe('chenilles mouillées (GRAPHISME-20)', () => {
  it('reconnaît la flaque, tournée ou non, et seulement à sa hauteur', () => {
    const turned = puddle({ angle: 90 });
    expect(puddleAt([puddle()], 0.3, 0, -1)).toBeDefined();
    expect(puddleAt([puddle()], 0, 0, -0.65)).toBeUndefined();
    expect(puddleAt([turned], 0, 0, -0.67)).toBeDefined();
    expect(puddleAt([puddle()], 0, 3, -1)).toBeUndefined();
  });

  it('mouille le sol après la flaque, sèche, puis ne redemande plus d’image', () => {
    const dry = new RobotDust(), dust = new RobotDust([puddle()]);
    drive(dry, 3);
    drive(dust, 3);
    expect(wet(dry).count).toBe(0);
    expect(wet(dust).count).toBeGreaterThan(20);
    const end: Tracks = { at: [0, 0, -3], heading: 0, wheel: 0, onFloor: true, scale: 1, seconds: 40 };
    dust.update(end, camera());
    expect(wet(dust).count).toBe(0);
    dust.update({ ...end, seconds: 41 }, camera());
    expect(dust.update({ ...end, seconds: 42 }, camera())).toBe(false);
  });

  it('l’huile reste plus longtemps que l’eau', () => {
    const dust = new RobotDust([puddle({ liquid: 'oil' })]);
    drive(dust, 3);
    dust.update({ at: [0, 0, -3], heading: 0, wheel: 0, onFloor: true, scale: 1, seconds: 25 }, camera());
    expect(wet(dust).count).toBeGreaterThan(0);
  });
});

describe('éraflures des caisses poussées (GRAPHISME-21)', () => {
  const crate = () => {
    const object = new Group();
    object.position.set(0, 0.25, 0);
    return { entity: thing('caisse', 'crate', [0, 0.25, 0], [0.5, 0.5, 0.5]), object };
  };

  it('rien tant que la caisse n’a pas bougé, des traits derrière elle, puis plus rien', () => {
    const scrapes = new Scrapes(), item = crate();
    for (let k = 0; k < 20; k++) scrapes.update([item], 0, k / 10);
    expect(scrapes.count).toBe(0);
    for (let k = 1; k <= 20; k++) {
      item.object.position.x = k * 0.05;
      scrapes.update([item], 0, 2 + k / 10);
    }
    scrapes.update([item], 0, 5);
    expect(scrapes.count).toBeGreaterThan(30);
    expect(scrapes.update([item], 0, 5.1)).toBe(false);
    scrapes.update([item], 0, 60);
    expect(scrapes.count).toBe(0);
  });

  it('ne raye ni quand la caisse est portée, ni quand elle change de place d’un coup', () => {
    const scrapes = new Scrapes(), item = crate();
    scrapes.update([item], 0, 0);
    item.object.position.set(0.2, 0.8, 0);
    scrapes.update([item], 0, 1);
    item.object.position.set(3, 0.25, 0);
    scrapes.update([item], 0, 2);
    expect(scrapes.count).toBe(0);
  });
});

describe('papiers qui s’envolent (GRAPHISME-22)', () => {
  beforeAll(() => loadKitAssets(['scattered-papers']));
  const pile = (size: [number, number, number] = [0.8, 0.04, 0.6]) => {
    const { body } = buildKitAsset('scattered-papers', { size, color: '#f4f4f0' }), geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(body.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(body.normals, 3));
    const object = new Group(), mesh = new Mesh(geometry, new MeshBasicMaterial());
    object.position.set(0, 0.02, 0);
    object.add(mesh);
    return { object, mesh };
  };

  it.each([[[0.8, 0.04, 0.6]], [[1.4, 0.04, 1]], [[0.5, 0.06, 0.5]]] as [[number, number, number]][])('compte les feuilles comme le modèle du kit (%j) : chacune est plate et petite', size => {
    const { mesh } = pile(size), points = mesh.geometry.getAttribute('position');
    let first = SHEETS.kept * 6;
    for (const quads of SHEETS.quads) {
      const xs: number[] = [], ys: number[] = [];
      for (let k = first; k < first + quads * 6; k++) {
        xs.push(points.getX(k));
        ys.push(points.getY(k));
      }
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(0.45);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.004);
      first += quads * 6;
    }
    expect(points.count).toBe(SHEETS.corners);
  });

  it('s’envolent quand R-01 passe vite, retombent, et rien ne bouge s’il passe lentement', () => {
    const papers = new Papers(), { object, mesh } = pile();
    papers.take(object);
    const before = [...mesh.geometry.getAttribute('position').array];
    const pass = (wheel: number, from: number) => { let moved = 0; for (let k = 0; k < 200; k++) moved += Number(papers.update(from + k / 50, { at: [0, 0, 1 - k / 50], heading: 0, wheel, scale: 1, onFloor: true }, () => 1)); return moved; };
    expect(pass(0.3, 0)).toBe(0);
    expect([...mesh.geometry.getAttribute('position').array]).toEqual(before);
    expect(pass(1.3, 10)).toBeGreaterThan(10);
    expect(papers.flying).toBe(0);
    const after = mesh.geometry.getAttribute('position') as BufferAttribute;
    expect([...after.array]).not.toEqual(before);
    for (let k = 0; k < after.count; k++) expect(after.getY(k)).toBeLessThan(0.05);
  });
});

describe('gouttes du plafond (GRAPHISME-23)', () => {
  const ceiling = { id: 'plafond', structure: 'ceiling', position: [0, 2.75, 0], size: [6, 0.1, 6] } as unknown as Entity;
  const fall = (more: object = {}, on = true, entities: readonly Entity[] = [ceiling]) => {
    const puddles = new Puddles(true, entities), mesh = puddles.build(puddle(more)), eye = camera();
    let drops = 0, rings = 0, drawn = 0;
    for (let k = 0; k < 500; k++) {
      drawn += Number(puddles.update(k / 50, eye, on));
      if (puddles.drops!.visible) drops++;
      if (mesh.geometry.getAttribute('agiDrop').getZ(0) > 0) rings++;
    }
    return { drops, rings, drawn };
  };

  it('une goutte tombe, des ronds s’étendent, et entre deux la pièce est au repos', () => {
    const { drops, rings, drawn } = fall();
    expect(drops).toBeGreaterThan(20);
    expect(rings).toBeGreaterThan(40);
    expect(drawn).toBeLessThan(400);
  });

  it('rien sans plafond, dans l’huile, si l’auteur le refuse, en Éco, ni derrière un mur', () => {
    for (const none of [fall({}, true, []), fall({ liquid: 'oil' }), fall({ drips: 'off' }), fall({}, false)]) expect(none).toEqual({ drops: 0, rings: 0, drawn: 0 });
    const puddles = new Puddles(true, [ceiling]);
    puddles.build(puddle());
    for (let k = 0; k < 300; k++) expect(puddles.update(k / 50, camera(), true, () => false)).toBe(false);
    expect(new Puddles(true).drops).toBeUndefined();
  });
});

describe('câbles suspendus (GRAPHISME-24)', () => {
  const cables = () => {
    const entity = thing('cables', 'hanging-cables', [0, 2, 0], [0.6, 0.8, 0.3]), object = new Group();
    object.position.set(0, 2, 0);
    object.userData.agiRest = object.quaternion.clone();
    return { entity, object };
  };
  const foot = (object: Group) => new Vector3(0, -0.4, 0).applyMatrix4(object.matrix), top = (object: Group) => new Vector3(0, 0.4, 0).applyMatrix4(object.matrix);

  it('se balancent un peu sans grille, la plaque au plafond ne bouge pas', () => {
    const item = cables(), breeze = new Breeze([item.entity], () => true);
    breeze.update(2, camera(), [item], true);
    expect(foot(item.object).distanceTo(new Vector3(0, 1.6, 0))).toBeGreaterThan(0.002);
    expect(top(item.object).distanceTo(new Vector3(0, 2.4, 0))).toBeLessThan(1e-9);
    breeze.update(3, camera(), [item], false);
    expect(foot(item.object).y).toBeCloseTo(1.6);
  });

  it('plus fort quand R-01 les touche, puis se calment', () => {
    const item = cables(), breeze = new Breeze([item.entity], () => true);
    const robot = { at: [0, 0, 0] as const, top: 1.7, radius: 0.2, heading: 0, speed: 1 };
    breeze.update(2, camera(), [item], true, robot);
    breeze.update(2.3, camera(), [item], true);
    expect(breeze.swinging).toBe(true);
    expect(foot(item.object).z).toBeLessThan(-0.08);
    breeze.update(9, camera(), [item], true);
    expect(breeze.swinging).toBe(false);
  });
});

it('un niveau ne charge que ce dont il se sert', () => {
  const uses = (entity: object) => visuals.usedBy({ entities: [entity] });
  expect(uses({ model: 'scattered-papers' })).toContain('papers');
  expect(uses({ model: 'hanging-cables' })).toContain('breeze');
  expect(uses({ mechanism: { type: 'push-block' } })).toContain('scrapes');
  expect(uses({ model: 'desk' })).not.toEqual(expect.arrayContaining(['papers']));
});
