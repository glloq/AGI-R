import { describe, expect, it } from 'vitest';
import { collisionBodies } from '../src/content/collision-bodies';
import { collisionTiers, tierOfBoxes } from '../src/content/collision-tiers';
import type { Entity } from '../src/content/room';

const box = (id: string, extra: Partial<Entity> = {}) => ({ id, label: id, position: [0, 0.5, 0], size: [1, 1, 1], color: '#808080', solid: true, ...extra }) as Entity;

describe('vue des collisions : couleur selon le nombre de boîtes testées', () => {
  it('range les objets par coût de collision', () => {
    expect([1, 2, 4, 5, 12, 13].map(tierOfBoxes)).toEqual(['one', 'few', 'few', 'many', 'many', 'heavy']);
  });

  it('compte les boîtes de chaque objet, ce que le robot traverse et ce qui n’a pas de collision', () => {
    const colliders = Array.from({ length: 6 }, (_, k) => ({ min: [k / 6, 0, 0], max: [(k + 1) / 6, 1, 1] }));
    const entities = [
      box('bloc'),
      box('etagere', { colliders } as Partial<Entity>),
      box('rideau', { mesh: { robot: false } } as Partial<Entity>),
      box('affiche', { solid: false }),
      box('zone', { solid: false, mechanism: { type: 'zone' } } as Partial<Entity>),
    ];
    const { tiers, boxes, counts } = collisionTiers(collisionBodies(entities), entities);
    expect(boxes.get('etagere')).toBe(6);
    expect(Object.fromEntries(tiers)).toEqual({ bloc: 'one', etagere: 'many', rideau: 'pass', affiche: 'none' });
    expect(counts).toEqual({ one: 1, few: 0, many: 1, heavy: 0, pass: 1, none: 1 });
  });

  it('un objet tourné librement compte ses tranches', () => {
    const turned = box('table', { angle: 30, size: [2, 1, 1] } as Partial<Entity>);
    const { boxes, tiers } = collisionTiers(collisionBodies([turned]), [turned]);
    expect(boxes.get('table')).toBeGreaterThan(1);
    expect(tiers.get('table')).not.toBe('one');
  });
});
