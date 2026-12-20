import { describe, expect, it } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { CALL_ZONE, UNBOX_AT, UNBOX_CLIP, UNBOX_SPOT, ARM_WEST, ARM_EAST } from '../src/content/maps/complexe/parties/80-sortie-de-boite';
import { reactionSentence } from '../src/content/reaction-words';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { consoleRoom } from './fixtures/scenes/console-lab';
import { at, direct, settle } from './complexe-kit';

// Complexe, lot SORTIE-1 (greg's note 44, docs/123): R-01 starts a trainee; the workshop's robots
// take its straitjacket off in a cinematic, a clip of « Animer » played by a reaction of « Orchestrer ».
describe('Complexe, la sortie de boîte (SORTIE-1)', () => {
  it('R-01 démarre stagiaire, la pince refusée ; la réaction et son clip sont visibles dans Orchestrer', () => {
    const room = complexeRoom();
    expect(room.settings?.trainee).toBe(true);
    expect(room.settings?.capabilities?.gripper).toBe('start');
    const clip = room.animations!.clips.find(item => item.id === UNBOX_CLIP)!;
    expect(clip.cinematic?.lock).toBe('all');
    expect(clip.tracks.find(track => track.type === 'robot' && track.actions.some(action => action.do === 'straitjacket' && !action.on && action.t === UNBOX_AT))).toBeDefined();
    for (const id of [ARM_WEST, ARM_EAST]) expect(clip.tracks.some(track => track.type === 'keys' && track.targets.includes(id))).toBe(true);
    const reaction = room.reactions!.find(item => item.when.some(when => when.on === 'turns-on' && when.entity === CALL_ZONE))!;
    expect(reaction.once).toBe(true);
    expect(reaction.do.map(step => step.do)).toEqual(['play', 'wait-clip', 'say']);
    expect(reactionSentence(room, reaction)).toContain('Sortie de boîte');
    // Neither robot of the workshop blocks R-01 (the walks of the tests cross the hall).
    for (const id of [ARM_WEST, ARM_EAST]) expect(room.entities.find(entity => entity.id === id)!.solid).toBe(false);
  });

  it('joué : dans la zone, le clip se joue, la camisole tombe quand les bras tirent et la pince revient', () => {
    const world = new World(direct());
    expect(world.straitjacket).toBe(true);
    expect(world.can('gripper')).toBe(false);
    at(world, UNBOX_SPOT[0], UNBOX_SPOT[1]);
    settle(world, 0.2);
    expect(world.animation!.status(UNBOX_CLIP)).toBe('playing');
    expect(world.animation!.cinematic?.lock).toBe('all');
    // Still worn just before the arms pull it, gone just after.
    settle(world, UNBOX_AT - 0.4);
    expect(world.straitjacket).toBe(true);
    settle(world, 0.4);
    expect(world.straitjacket).toBe(false);
    expect(world.can('gripper')).toBe(true);
    // A game saved now finds R-01 freed again.
    const saved = world.snapshot();
    expect(saved.straitjacket).toBe(false);
    const again = World.restore(direct(), JSON.parse(JSON.stringify(saved)))!;
    expect(again).toBeDefined();
    expect(again.straitjacket).toBe(false);
    expect(again.can('gripper')).toBe(true);
  });
});

describe('Action « Camisole du stagiaire » (SORTIE-1)', () => {
  const trainee = () => roomSchema.parse({ ...consoleRoom(), settings: { ...consoleRoom().settings, trainee: true } });

  it('une réaction retire puis remet la camisole ; sans stagiaire elle ne change rien à la pince', () => {
    const base = trainee();
    const room = roomSchema.parse({
      ...base,
      reactions: [{ id: 'liberer', label: 'Libérer', when: [{ on: 'level-starts' }], do: [{ do: 'robot', action: { do: 'straitjacket', on: false } }, { do: 'wait', seconds: 1 }, { do: 'robot', action: { do: 'straitjacket', on: true } }] }],
    });
    const world = new World(room);
    expect(world.straitjacket).toBe(true);
    settle(world, 0.3);
    expect(world.straitjacket).toBe(false);
    expect(world.can('gripper')).toBe(true);
    settle(world, 1.2);
    expect(world.straitjacket).toBe(true);
    expect(world.can('gripper')).toBe(false);
    // A level without trainee: the gripper as before, the snapshot says nothing.
    const free = new World(consoleRoom());
    expect(free.straitjacket).toBe(false);
    expect(free.can('gripper')).toBe(true);
    expect(free.snapshot().straitjacket).toBeUndefined();
  });
});
