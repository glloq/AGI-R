import { Matrix4, Object3D, PerspectiveCamera, Scene, type BufferGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { entityUses, withoutEntities } from '../src/content/entity-uses';
import { MACHINE_PARTICLES, PARTICLE_LOOKS, particlesOf } from '../src/content/particle-looks';
import { localPoint } from '../src/content/particle-place';
import { PARTICLE_KINDS, PARTICLE_MACHINES, PARTICLE_TEXT, type ParticleJet } from '../src/content/particles';
import { kitAssetIds } from '../src/content/asset-kit';
import type { Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { rotateEntity } from '../src/content/room-edit';
import { usineRoom } from '../src/content/maps/usine';
import { MOST_PARTICLES, ParticleLot, type Emitter } from '../src/rendering/particles/lot';
import { particlePixels, PICTURE_CELLS } from '../src/rendering/particles/picture';
import { RoomParticles, type ParticleView } from '../src/rendering/particles/room';
import type { World } from '../src/runtime/world';
import { direct } from './complexe-kit';

/** An eye on the axis z, looking at the middle of the room. */
const eyeAt = (z: number) => { const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 100); camera.position.set(0, 0.5, z); return camera; };
const box = (id: string, more: object = {}): Entity => ({ id, label: id, position: [0, 1, 0], size: [2, 1, 1], color: '#808080', solid: true, ...more }) as Entity;
const level = direct();
const withBoxes = (...entities: Entity[]): unknown => ({ ...level, entities: [...level.entities, ...entities] });
const button = level.entities.find(entity => entity.id === 'bouton-rouge')!;

describe('particules : données (docs/175)', () => {
  it('se posent sur n’importe quel objet, quatre au plus, et suivent un objet qui existe', () => {
    const jet: ParticleJet = { kind: 'steam', at: [0, 0.5, 0] };
    expect(roomSchema.safeParse(withBoxes(box('bloc', { particles: [jet] }))).success).toBe(true);
    expect(roomSchema.safeParse(withBoxes(box('bloc', { particles: Array(5).fill(jet) }))).success).toBe(false);
    expect(roomSchema.safeParse(withBoxes(box('bloc', { particles: [{ ...jet, when: 'signal', on: 'personne' }] }))).success).toBe(false);
    expect(roomSchema.safeParse(withBoxes(box('bloc', { particles: [{ ...jet, when: 'signal', on: button.id }] }))).success).toBe(true);
  });

  it('chaque machine de la liste a les siennes, dans sa boîte, et le niveau les annonce', () => {
    expect(Object.keys(MACHINE_PARTICLES).sort()).toEqual([...PARTICLE_MACHINES].sort());
    for (const model of PARTICLE_MACHINES) {
      expect(kitAssetIds).toContain(model);
      expect(PARTICLE_TEXT.test(JSON.stringify({ model })), model).toBe(true);
      for (const { at } of MACHINE_PARTICLES[model]) for (const value of at) expect(Math.abs(value), model).toBeLessThanOrEqual(0.51);
    }
    expect(PARTICLE_TEXT.test(JSON.stringify({ model: 'meeting-chair' }))).toBe(false);
    expect(particlesOf({ model: 'cube-press' }).length).toBeGreaterThan(0);
    // Taken away by the author: an empty list.
    expect(particlesOf({ model: 'cube-press', particles: [] })).toEqual([]);
    expect(Object.keys(PARTICLE_LOOKS)).toEqual([...PARTICLE_KINDS]);
  });

  it('un point cliqué revient au même endroit de l’objet tourné', () => {
    expect(localPoint(box('a'), [0.5, 1.5, 0])).toEqual({ at: [0.25, 0.5, 0], to: 'up' });
    const turned = rotateEntity(box('a'), 1);
    // The right end of the box, once turned a quarter, looks to −z.
    expect(localPoint(turned, [0, 1, -1])).toEqual({ at: [0.5, 0, 0], to: 'right' });
    const angle = 30 * Math.PI / 180;
    expect(localPoint(box('a', { angle: 30 }), [Math.cos(angle), 1, -Math.sin(angle)])).toEqual({ at: [0.5, 0, 0], to: 'right' });
  });

  it('perdent l’objet qu’elles suivent quand il est supprimé, et l’auteur est prévenu', () => {
    const room = roomSchema.parse(withBoxes(box('bloc', { particles: [{ kind: 'smoke', at: [0, 0, 0], when: 'signal', on: button.id }] })));
    const ids = new Set([button.id]);
    expect(entityUses(room, ids).some(use => use.text.includes('« bloc »'))).toBe(true);
    const left = withoutEntities(room, ids).entities.find(entity => entity.id === 'bloc')!;
    expect(left.particles).toEqual([{ kind: 'smoke', at: [0, 0, 0], when: 'clip' }]);
  });

  it('celles d’une machine se lisent dans Orchestrer', () => {
    const [press] = builtinBehaviours(usineRoom().entities.filter(entity => entity.model === 'cube-press'), id => id);
    expect(press!.sentences.some(text => text.includes('particules (vapeur)'))).toBe(true);
  });
});

describe('particules : dessin', () => {
  const emitter = (jet: ParticleJet, flow = 1, frame = new Matrix4()): Emitter => ({ id: 'a', jets: [jet], size: [1, 1, 1], frame, flow: () => flow });
  const eye = eyeAt(3);

  it('sortent, finissent leur vie quand on les coupe, puis ne coûtent plus rien', () => {
    const lot = new ParticleLot(new Scene());
    const jet: ParticleJet = { kind: 'steam', at: [0, 0, 0], amount: 10, life: 1 };
    let most = 0;
    for (let t = 0; t < 2; t += 0.05) { lot.update(t, [emitter(jet)], eye); most = Math.max(most, lot.drawn); }
    expect(most).toBeGreaterThan(6);
    expect(most).toBeLessThanOrEqual(10);
    lot.update(2.05, [emitter(jet, 0)], eye);
    expect(lot.drawn).toBeGreaterThan(0);
    for (let t = 2.1; t < 3.3; t += 0.05) lot.update(t, [emitter(jet, 0)], eye);
    expect(lot.drawn).toBe(0);
    expect(lot.update(3.4, [emitter(jet, 0)], eye)).toBe(false);
    lot.dispose();
  });

  it('restent derrière ce qui avance', () => {
    const scene = new Scene();
    const lot = new ParticleLot(scene);
    const jet: ParticleJet = { kind: 'dust', at: [0, 0, 0], amount: 20, life: 2, speed: 0 };
    for (let t = 0; t < 4; t += 0.05) lot.update(t, [emitter(jet, 1, new Matrix4().makeTranslation(t, 0, 0))], eye);
    const { geometry } = scene.getObjectByName('agi-particles') as Mesh<BufferGeometry>;
    const x = [...geometry.getAttribute('position').array].filter((_, k) => k % 3 === 0).slice(0, lot.drawn * 4);
    expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(1);
    lot.dispose();
  });

  it('jamais plus de MOST_PARTICLES, rien de loin, deux dessins au plus', () => {
    const scene = new Scene();
    const lot = new ParticleLot(scene);
    const many = Array.from({ length: 40 }, (_, k): Emitter => ({ ...emitter({ kind: k % 2 ? 'sparks' : 'drops', at: [0, 0, 0], amount: 40 }), id: `e${k}` }));
    lot.update(1, many, eye);
    expect(lot.drawn).toBeGreaterThan(MOST_PARTICLES / 2);
    expect(lot.drawn).toBeLessThanOrEqual(MOST_PARTICLES);
    expect(scene.children).toHaveLength(2);
    lot.update(2, many, eyeAt(60));
    expect(lot.drawn).toBe(0);
    lot.dispose();
  });

  it('hors de la vue ou trop petites, elles ne coûtent rien ; de loin, moins nombreuses et plus grosses', () => {
    const lot = new ParticleLot(new Scene());
    const jet: ParticleJet = { kind: 'steam', at: [0, 0, 0], amount: 20 };
    const seen = (camera: PerspectiveCamera, one = jet) => { let most = 0; for (let t = 10; t < 14; t += 0.1) { lot.update(t, [emitter(one)], camera); most = Math.max(most, lot.drawn); } return most; };
    const near = seen(eyeAt(3)), far = seen(eyeAt(18));
    expect(near).toBeGreaterThan(14);
    expect(far).toBeGreaterThan(2);
    expect(far).toBeLessThan(near / 2);
    const away = eyeAt(3);
    away.rotation.y = Math.PI;
    seen(away);
    expect(lot.drawn).toBe(0);
    expect(lot.update(20, [emitter(jet)], away)).toBe(false);
    seen(eyeAt(18), { ...jet, kind: 'sparks', size: 0.01 });
    expect(lot.drawn).toBe(0);
    lot.dispose();
  });

  it('une seule petite image pour toutes, aux bords nets', () => {
    const { pixels, width, height } = particlePixels();
    expect(pixels.length).toBeLessThanOrEqual(16384);
    for (const [cell, [left, right]] of Object.entries(PICTURE_CELLS)) {
      let full = 0, area = 0;
      for (let y = 0; y < height; y++) for (let x = Math.floor(left * width); x < right * width; x++) { area++; if (pixels[(y * width + x) * 4 + 3]! > 127) full++; }
      expect(full / area, cell).toBeGreaterThan(0.45);
    }
  });

  it('sortent au moment choisi : signal, travail, animation', () => {
    const run = (particles: ParticleJet[], state: { active?: string[]; share?: number; flow?: number }) => {
      const entity = box('bloc', { particles });
      const world = { room: { entities: [entity] }, seconds: 0, active: (id: string) => state.active?.includes(id) ?? false, visible: () => true } as unknown as World;
      const object = new Object3D();
      const view: ParticleView = {
        items: [{ entity, object, flow: state.flow }], camera: eyeAt(4), calm: false,
        work: () => (state.share === undefined ? undefined : { on: true, share: state.share }), seen: () => true,
      };
      const drawing = new RoomParticles(new Scene(), () => undefined);
      for (let t = 0.05; t < 1.5; t += 0.05) { Object.assign(world, { seconds: t }); drawing.update(world, view); }
      const { drawn } = drawing;
      drawing.dispose();
      return drawn > 0;
    };
    const jet: ParticleJet = { kind: 'steam', at: [0, 0, 0] };
    expect(run([jet], {})).toBe(true);
    expect(run([jet], { flow: 0 })).toBe(false);
    expect(run([{ ...jet, when: 'signal', on: 'x' }], {})).toBe(false);
    expect(run([{ ...jet, when: 'signal', on: 'x' }], { active: ['x'] })).toBe(true);
    expect(run([{ ...jet, when: 'clip' }], {})).toBe(false);
    expect(run([{ ...jet, when: 'clip' }], { flow: 1 })).toBe(true);
    expect(run([{ ...jet, when: 'work', during: [0.4, 0.6] }], { share: 0.5 })).toBe(true);
    expect(run([{ ...jet, when: 'work', during: [0.4, 0.6] }], { share: 0.9 })).toBe(false);
  });
});

it('particules : le plus possible s’écrit en moins de 2 ms', () => {
  const lot = new ParticleLot(new Scene());
  const many = Array.from({ length: 10 }, (_, k): Emitter => ({ id: `e${k}`, jets: [{ kind: 'steam', at: [0, 0, 0], amount: 40 }], size: [1, 1, 1], frame: new Matrix4(), flow: () => 1 }));
  const eye = eyeAt(3);
  for (let k = 0; k < 60; k++) lot.update(k / 30, many, eye);
  const start = performance.now();
  for (let k = 60; k < 160; k++) lot.update(k / 30, many, eye);
  const each = (performance.now() - start) / 100;
  console.log(`${MOST_PARTICLES} particules : ${each.toFixed(2)} ms`);
  expect(each).toBeLessThan(2);
  lot.dispose();
});
