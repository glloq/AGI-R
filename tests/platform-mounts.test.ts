import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { createPiece, HUMAN_PLATFORM } from '../src/content/pieces';
import { againstWall, deckTop, nearestWall, withCeilingRods } from '../src/content/platform-anchors';
import { buildPrimitive } from '../src/geometry/primitives';
import { PLATFORM_MOUNTS, PLATFORM_TINTS, platformBase, platformChoice } from '../src/geometry/platform';
import { World } from '../src/runtime/world';

const shell = () => createClosedRoom('p', 'P', { width: 6, depth: 6, height: 2.6 });
const platform = (params: Record<string, number>, x = 0, z = 0) => {
  let entity = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) entity = withFormChange(entity, { param: [key, value] });
  return entity;
};
const triangles = (params: Record<string, number>) => buildPrimitive('platform', params).faces.reduce((sum, face) => sum + face.verts.length - 2, 0);

describe('plateformes réglables (lot PF-1, docs/92)', () => {
  it('chaque liaison et couleur : forme légère, plateau toujours à sa hauteur', () => {
    for (let mount = 0; mount < PLATFORM_MOUNTS.length; mount++) for (let tint = 0; tint < PLATFORM_TINTS.length; tint++) for (const scale of [0, 1]) {
      const entity = platform({ w: 2, d: 1.5, h: 0.9, mount, tint, scale, edge: 1 });
      expect(triangles(entity.form!.params), `${mount}/${tint}/${scale}`).toBeLessThan(1200);
      // The floor stays the floor: the deck top 0,9 m over it whatever holds it.
      expect(deckTop(entity)).toBeCloseTo(0.9, 3);
    }
    // Floating: nothing reaches the floor; on legs or as a block, it does.
    expect(platformBase({ h: 0.9, mount: 1 })).toBeCloseTo(0.84, 3);
    expect(platformBase({ h: 0.9, mount: 2 })).toBe(0);
    expect(platformBase({ h: 0.9, mount: 0 })).toBe(0);
    // Old platforms (no new parameter) stay full blocks of the robot's size.
    expect(platformChoice({ h: 0.3 })).toMatchObject({ mount: 'block', tint: 0, scale: 'robot' });
  });

  it('changer la liaison garde le plateau à sa hauteur (le sol ne bouge pas)', () => {
    let entity = platform({ h: 1.2 });
    entity = withFormChange(entity, { param: ['mount', 1] });
    expect(entity.position[1] - entity.size[1] / 2).toBeCloseTo(1.14, 3);
    entity = withFormChange(entity, { param: ['mount', 2] });
    expect(entity.position[1] - entity.size[1] / 2).toBeCloseTo(0, 3);
    expect(deckTop(entity)).toBeCloseTo(1.2, 3);
  });

  it('R-01 passe sous une plateforme volante et bute contre les pieds', () => {
    const floating = { ...platform({ w: 1.2, d: 1.2, h: 0.6, mount: 1 }), id: 'volante' };
    const world = new World(roomSchema.parse({ ...shell(), spawn: [0, 0, -2], entities: [...shell().entities, floating] }));
    world.placeRobot(0, -2, 0);
    for (let i = 0; i < 120; i++) world.step(0, 1, 1 / 30);
    expect(world.player[2]).toBeGreaterThan(1);
    expect(world.player[1]).toBeCloseTo(0, 3);
    const legs = { ...platform({ w: 1.2, d: 1.2, h: 0.6, mount: 2 }), id: 'pieds' };
    const blocked = new World(roomSchema.parse({ ...shell(), spawn: [-0.55, 0, -2], entities: [...shell().entities, legs] }));
    blocked.placeRobot(-0.55, -2, 0);
    for (let i = 0; i < 120; i++) blocked.step(0, 1, 1 / 30);
    expect(blocked.player[2]).toBeLessThan(-0.55);
  });

  it('au mur : tournée et collée au mur le plus proche ; au plafond : tiges jusqu’au plafond', () => {
    const room = shell();
    const entity = platform({ w: 2, d: 1, h: 1, mount: 3 }, 2, 0);
    const wall = nearestWall(room, entity)!;
    expect(wall).toMatchObject({ axis: 0, sign: 1, yaw: 1 });
    const placed = againstWall(room, entity);
    expect(placed.yaw).toBe(1);
    expect(placed.position[0] + placed.size[0] / 2).toBeCloseTo(wall.face, 3);
    expect(deckTop(placed)).toBeCloseTo(1, 3);

    const hung = withCeilingRods(room, platform({ w: 1, d: 1, h: 1, mount: 4 }));
    const ceiling = room.entities.find(item => item.id === 'ceiling')!;
    expect(hung.position[1] + hung.size[1] / 2).toBeCloseTo(ceiling.position[1] - ceiling.size[1] / 2, 2);
    expect(deckTop(hung)).toBeCloseTo(1, 3);
  });

  it('carte « Plateforme humaine » : mezzanine sur pieds, rambarde à 1 m', () => {
    const human = createPiece({ entities: [] }, HUMAN_PLATFORM, 0, 0);
    expect(human.label).toBe('Plateforme humaine');
    expect(platformChoice(human.form!.params)).toMatchObject({ scale: 'human', mount: 'legs', edge: 'rail' });
    expect(deckTop(human)).toBeCloseTo(1.5, 3);
    // Railing 1 m over the deck.
    expect(human.position[1] + human.size[1] / 2).toBeCloseTo(2.5, 2);
    expect(roomSchema.safeParse({ ...shell(), entities: [...shell().entities, human] }).success).toBe(true);
  });
});

describe('Complexe, carte crash test (PF-1)', () => {
  it('le palier de 48 cm est sur pieds, bleu', async () => {
    const { complexeRoom } = await import('../src/content/maps/complexe');
    const landing = complexeRoom().entities.find(entity => entity.id === 'saut-palier')!;
    expect(platformChoice(landing.form!.params)).toMatchObject({ mount: 'legs', tint: 2 });
  });
});
