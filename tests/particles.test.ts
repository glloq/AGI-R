import { Matrix4, MeshBasicMaterial, Object3D, PerspectiveCamera, Scene, Vector3, type BufferGeometry, type Mesh } from 'three';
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
import { RoomParticles, type ParticleView } from '../src/rendering/particles/room';
import type { World } from '../src/runtime/world';
import { direct } from './complexe-kit';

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
  const eye = new Vector3(0, 1, 3);

  it('sortent, finissent leur vie quand on les coupe, puis ne coûtent plus rien', () => {
    const lot = new ParticleLot(new Scene(), new MeshBasicMaterial());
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
    const lot = new ParticleLot(scene, new MeshBasicMaterial());
    const jet: ParticleJet = { kind: 'dust', at: [0, 0, 0], amount: 20, life: 2, speed: 0 };
    for (let t = 0; t < 4; t += 0.05) lot.update(t, [emitter(jet, 1, new Matrix4().makeTranslation(t, 0, 0))], eye);
    const { geometry } = scene.getObjectByName('agi-particles') as Mesh<BufferGeometry>;
    const x = [...geometry.getAttribute('position').array].filter((_, k) => k % 3 === 0).slice(0, lot.drawn * 12);
    expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(1);
    lot.dispose();
  });

  it('jamais plus de MOST_PARTICLES, rien de loin, deux dessins au plus', () => {
    const scene = new Scene();
    const lot = new ParticleLot(scene, new MeshBasicMaterial());
    const many = Array.from({ length: 40 }, (_, k): Emitter => ({ ...emitter({ kind: k % 2 ? 'sparks' : 'drops', at: [0, 0, 0], amount: 40 }), id: `e${k}` }));
    lot.update(1, many, eye);
    expect(lot.drawn).toBeGreaterThan(MOST_PARTICLES / 2);
    expect(lot.drawn).toBeLessThanOrEqual(MOST_PARTICLES);
    expect(scene.children).toHaveLength(2);
    lot.update(2, many, new Vector3(0, 0, 60));
    expect(lot.drawn).toBe(0);
    lot.dispose();
  });

  it('sortent au moment choisi : signal, travail, animation', () => {
    const run = (particles: ParticleJet[], state: { active?: string[]; share?: number; flow?: number }) => {
      const entity = box('bloc', { particles });
      const world = { room: { entities: [entity] }, seconds: 0, active: (id: string) => state.active?.includes(id) ?? false, visible: () => true } as unknown as World;
      const object = new Object3D();
      const view: ParticleView = {
        items: [{ entity, object, flow: state.flow }], camera: new PerspectiveCamera(), calm: false,
        work: () => (state.share === undefined ? undefined : { on: true, share: state.share }), seen: () => true,
      };
      const drawing = new RoomParticles(new Scene(), new MeshBasicMaterial(), () => undefined);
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

it('particules : les 400 s’écrivent en moins de 4 ms', () => {
  const lot = new ParticleLot(new Scene(), new MeshBasicMaterial());
  const many = Array.from({ length: 10 }, (_, k): Emitter => ({ id: `e${k}`, jets: [{ kind: 'steam', at: [0, 0, 0], amount: 40 }], size: [1, 1, 1], frame: new Matrix4(), flow: () => 1 }));
  const eye = new Vector3();
  for (let k = 0; k < 60; k++) lot.update(k / 30, many, eye);
  const start = performance.now();
  for (let k = 60; k < 160; k++) lot.update(k / 30, many, eye);
  const each = (performance.now() - start) / 100;
  console.log(`400 particules : ${each.toFixed(2)} ms`);
  expect(each).toBeLessThan(4);
  lot.dispose();
});
