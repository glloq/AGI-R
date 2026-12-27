import { expect, it } from 'vitest';
import { builtinBehaviours } from '../src/content/builtin-logic';
import { complexeValidesPlan } from './fixtures/maps/complexe-valides-plan';
import { CONFETTI_BUTTON, CONFETTI_CHAIR, leakingWall } from './fixtures/maps/complexe-valides/99-zz-particules';
import { ROBOTS } from './fixtures/maps/complexe-valides/99-robots-mobiles';
import { LASER_TARGET } from './fixtures/maps/complexe-valides/99-tir-laser';
import { WAVING_ARM } from './fixtures/maps/complexe-valides/93-bras-anime';
import { applyFloorPlan } from '../src/content/floor-plan';
import { directValides } from './complexe-kit';

// Complexe, particules sur n'importe quel objet (docs/175).
const room = directValides();
const names = new Map(room.entities.map(entity => [entity.id, entity.label]));

it('Complexe : un mur, un robot, une cible, une chaise et un bras laissent sortir des particules, chacun à son moment', () => {
  const wall = leakingWall(room)!;
  expect(wall.particles).toEqual([expect.objectContaining({ kind: 'steam', to: 'back' })]);
  const when = Object.fromEntries(room.entities.filter(entity => entity.particles).map(entity => [entity.id, entity.particles![0]!.when ?? 'always']));
  expect(when).toEqual({ [wall.id]: 'always', [ROBOTS.vacuum]: 'always', [LASER_TARGET]: 'work', [CONFETTI_CHAIR]: 'signal', [WAVING_ARM]: 'clip' });
});

it('Complexe : Orchestrer dit quand elles sortent, sans rien cacher', () => {
  const lines = builtinBehaviours(room.entities, id => names.get(id) ?? id);
  const chair = lines.find(line => line.entity === CONFETTI_CHAIR)!;
  expect(chair.sentences).toEqual([`Tant que « ${names.get(CONFETTI_BUTTON)} » est actif : laisse sortir des particules (confettis)`]);
  expect(chair.follows).toEqual([CONFETTI_BUTTON]);
});

it('Complexe : le mur garde ses particules quand le plan est refait', () => {
  expect(leakingWall(applyFloorPlan(room, complexeValidesPlan()))!.particles).toEqual(leakingWall(room)!.particles);
});
