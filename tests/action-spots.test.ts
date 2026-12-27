import { describe, expect, it } from 'vitest';
import { SMALL_AT, SMALL_BOX, WIDE_BOX } from '../src/content/maps/complexe/parties/99-prise-objets';
import { complexeRoom } from '../src/content/maps/complexe';
import { roomSchema } from '../src/content/room-migrations';
import { withRobotStart } from '../src/apps/robot-settings';
import { actionSpots, MAX_SPOTS, NEAR_RANGE } from '../src/runtime/action-spots';
import { targetPrompt } from '../src/apps/session-hud';
import { World } from '../src/runtime/world';
import { at, settle } from './complexe-kit';

/** Complexe with R-01 free (no straitjacket), set straight on the floor. */
function freed() {
  const room = roomSchema.parse(withRobotStart(complexeRoom(), 'direct'));
  const { trainee: _trainee, ...settings } = room.settings ?? {};
  void _trainee;
  return new World(roomSchema.parse({ ...room, settings }));
}
const spots = (world: World, firstPerson = false) => {
  const targets = world.interactables();
  const { buttons, dots } = actionSpots(world, { targets, target: targets[0], firstPerson });
  return { buttons: buttons.map(spot => `${spot.act}:${spot.entity.id}:${spot.verb}`), dots: dots.map(entity => entity.id) };
};

describe('boutons sur les objets (TACTILE-1)', () => {
  it('« Saisir » sur l’objet devant la pince, bras rangés compris ; un point sur celui d’à côté ; « Poser » une fois en main', () => {
    const world = freed();
    at(world, SMALL_AT[0], SMALL_AT[1] + 0.4, 0);
    settle(world, 0.2);
    expect(world.arms).toBe(false);
    expect(spots(world).buttons).toContain(`grip:${SMALL_BOX}:Saisir`);
    expect(spots(world).dots).toContain(WIDE_BOX);
    // The button brings the arms out, then takes the very thing it is on.
    expect(world.apply({ type: 'arms' })).toBe(true);
    expect(world.apply({ type: 'grip' })).toBe('picked');
    expect(world.heldObject?.id).toBe(SMALL_BOX);
    const held = spots(world).buttons;
    expect(held).toContain(`drop:${SMALL_BOX}:Poser`);
    // MAINS-9: whatever is held turns, with a button each way.
    expect(world.turning?.id).toBe(SMALL_BOX);
    expect(held).toEqual(expect.arrayContaining([`turn-left:${SMALL_BOX}:Tourner à gauche`, `turn-right:${SMALL_BOX}:Tourner à droite`]));
  });

  it('« Appuyer » sur le bouton de la porte rouge à portée, un point quand R-01 en est encore un peu loin, rien plus loin', () => {
    const world = freed();
    const button = world.room.entities.find(entity => entity.id === 'bouton-rouge')!;
    at(world, button.position[0] - 0.45, button.position[2], -Math.PI / 2);
    settle(world, 0.1);
    expect(spots(world).buttons).toContain('use:bouton-rouge:Appuyer');
    // The robot view offers it too: it acts at once, no panel to open.
    expect(spots(world, true).buttons).toContain('use:bouton-rouge:Appuyer');
    at(world, button.position[0] - 1.2, button.position[2], -Math.PI / 2);
    expect(spots(world).buttons.join()).not.toContain('bouton-rouge');
    expect(spots(world).dots).toContain('bouton-rouge');
    at(world, button.position[0] - NEAR_RANGE - 0.5, button.position[2], -Math.PI / 2);
    expect(spots(world).dots).not.toContain('bouton-rouge');
  });

  it('un objet qui se pousse seulement ne montre rien : ni bouton, ni point, ni texte (greg, 2026-12-22)', () => {
    const room = freed().room;
    const block = room.entities.find(entity => entity.id === WIDE_BOX)!;
    const { grippable: _grippable, inspect: _inspect, ...plain } = block;
    void [_grippable, _inspect];
    const pushed = { ...plain, solid: true, mechanism: { type: 'push-block' as const, weight: 5 } };
    const world = new World(roomSchema.parse({ ...room, entities: room.entities.map(entity => entity.id === WIDE_BOX ? pushed : entity) }));
    at(world, block.position[0], block.position[2] + 0.5, 0);
    settle(world, 0.2);
    // E still reaches it, as before.
    const reached = world.interactables().find(entity => entity.id === WIDE_BOX)!;
    expect(reached).toBeDefined();
    const { buttons, dots } = spots(world);
    expect([...buttons, ...dots].join()).not.toContain(WIDE_BOX);
    expect(targetPrompt(world, reached, [reached])).toBe('');
  });

  it('trois boutons d’objet au plus, la cible choisie d’abord', () => {
    const world = freed();
    const list = world.room.entities.filter(entity => entity.mechanism?.type === 'switch').slice(0, 5);
    const target = list[4] ?? list.at(-1)!;
    const { buttons } = actionSpots(world, { targets: list, target, firstPerson: false });
    expect(buttons.filter(spot => spot.act === 'use').length).toBeLessThanOrEqual(MAX_SPOTS);
    expect(buttons[0]!.entity).toBe(target);
  });
});
