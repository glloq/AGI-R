import { describe, expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { createFormPiece, withFormChange } from '../src/content/forms';
import { rampFor, rampsOf, steepnessOf, withLinkedRamps, withRampShape, withSlope } from '../src/content/platform-ramps';
import { World } from '../src/runtime/world';

const shell = () => createClosedRoom('p', 'P', { width: 8, depth: 8, height: 2.6 });
const platform = (params: Record<string, number>, x = 0, z = 0) => {
  let entity = createFormPiece({ entities: [] }, 'platform', x, z);
  for (const [key, value] of Object.entries(params)) entity = withFormChange(entity, { param: [key, value] });
  return { ...entity, id: 'deck' };
};

describe('rampes liées aux plateformes (lot PF-4, docs/92)', () => {
  it('une rampe côté nord monte du sol au plateau, valide, et R-01 y monte', () => {
    const deck = platform({ w: 1.2, d: 1.2, h: 0.6 }, 0, 1.5);
    const ramp = rampFor({ entities: [deck] }, deck, 'north');
    expect(ramp).toMatchObject({ shape: 'ramp', slope: '+z', parent: 'deck', solid: false });
    expect(ramp.size[1]).toBeCloseTo(0.6, 3);
    expect(ramp.size[2]).toBeCloseTo(2.4, 3);
    expect(ramp.position[2] + ramp.size[2] / 2).toBeCloseTo(deck.position[2] - deck.size[2] / 2, 3);
    const room = roomSchema.parse({ ...shell(), spawn: [0, 0, -2.6], entities: [...shell().entities, deck, ramp] });
    const world = new World(room);
    world.placeRobot(0, -2.6, 0);
    for (let i = 0; i < 200 && world.player[2] < 1.5; i++) world.step(0, 1, 1 / 30);
    expect(world.player[1]).toBeCloseTo(0.6, 2);
  });

  it('la rampe suit la hauteur de sa plateforme, garde sa pente et son côté', () => {
    const deck = platform({ w: 1.2, d: 1.2, h: 0.6 }, 0, 0);
    const east = rampFor({ entities: [deck] }, deck, 'east', 0.15);
    const room = roomSchema.parse({ ...shell(), entities: [...shell().entities, deck, east] });
    const raised = { ...room, entities: room.entities.map(item => item.id === 'deck' ? withFormChange(item, { param: ['h', 0.3] }) : item) };
    const fitted = withLinkedRamps(raised, 'deck');
    const ramp = rampsOf(fitted, 'deck')[0]!;
    expect(ramp.size[1]).toBeCloseTo(0.3, 3);
    expect(steepnessOf(ramp)).toBeCloseTo(0.15, 3);
    expect(ramp.position[0] - ramp.size[0] / 2).toBeCloseTo(0.6, 3);
    expect(roomSchema.safeParse(fitted).success).toBe(true);
  });

  it('fiche : pente, largeur, sens ; jamais plus raide que 30 %', () => {
    const deck = platform({ h: 0.6 });
    const ramp = rampFor({ entities: [deck] }, deck, 'south');
    const steep = withRampShape(ramp, { steepness: 0.5 });
    expect(steepnessOf(steep)).toBeCloseTo(0.3, 3);
    const wide = withRampShape(ramp, { width: 1.5 });
    expect(wide.size[0]).toBeCloseTo(1.5, 3);
    const turned = withSlope(ramp, '+x');
    expect(turned.size[0]).toBeCloseTo(ramp.size[2], 3);
  });
});

describe('rampe qui s’accroche (réponse 727)', () => {
  it('une rampe libre posée contre une plateforme prend sa hauteur et la suit', async () => {
    const { platformAtTop, hooked } = await import('../src/content/platform-ramps');
    const deck = platform({ w: 1.2, d: 1.2, h: 0.48 }, 0, 0);
    const free = { id: 'r', label: 'Rampe', position: [0, 0.15, -1.32], size: [0.8, 0.3, 1.2], color: '#8a9aa3', solid: false, shape: 'ramp', slope: '+z' } as const;
    const lean = platformAtTop({ entities: [deck, free as never] }, free as never)!;
    expect(lean).toMatchObject({ side: 'north' });
    const ramp = hooked(free as never, lean.platform, lean.side);
    expect(ramp.parent).toBe('deck');
    expect(ramp.size[1]).toBeCloseTo(0.48, 3);
    expect(ramp.position[2] + ramp.size[2] / 2).toBeCloseTo(-0.6, 3);
  });
});
