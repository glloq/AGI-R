import { describe, expect, it } from 'vitest';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { ARM, BIN, CALL_ZONE, DROP_AT, TAKE_AT, TUG_AT, TURNTABLE, UNBOX_CLIP, UNBOX_HEADING, UNBOX_SPOT } from './fixtures/maps/complexe-valides/80-sortie-de-boite';
import { reactionSentence } from '../src/content/reaction-words';
import { roomSchema } from '../src/content/room-migrations';
import { World } from '../src/runtime/world';
import { consoleRoom } from './fixtures/scenes/console-lab';
import { at, directValides, settle } from './complexe-kit';

// Complexe, lots SORTIE-1/3 (greg's note 44 and his scene, docs/123): R-01 starts a trainee; on the
// turntable of the unboxing station, the workshop arm takes its straitjacket off in a cinematic, a
// clip of « Animer » played by a reaction of « Orchestrer ».
describe('Complexe, la sortie de boîte (SORTIE-3)', () => {
  it('R-01 démarre stagiaire, la pince refusée ; la réaction et son clip sont visibles dans Orchestrer', () => {
    const room = complexeValidesRoom();
    expect(room.settings?.trainee).toBe(true);
    expect(room.settings?.capabilities?.gripper).toBe('start');
    const clip = room.animations!.clips.find(item => item.id === UNBOX_CLIP)!;
    expect(clip.cinematic?.lock).toBe('all');
    const r01 = clip.tracks.find(track => track.type === 'robot')!;
    expect(r01.type === 'robot' && r01.actions.map(action => action.do)).toEqual(['carried', 'jacket-tug', 'react', 'jacket-take', 'jacket-drop', 'react']);
    // The arm's joints and fingers are curves of « Animer », the turntable lifts and turns.
    const parts = clip.tracks.filter(track => track.type === 'keys' && track.targets.includes(ARM)).map(track => track.type === 'keys' ? track.part : '');
    expect(parts).toEqual(['base', 'epaule', 'coude', 'poignet', 'pince-gauche', 'pince-droite']);
    expect(clip.tracks.filter(track => track.type === 'keys' && track.targets.includes(TURNTABLE)).map(track => track.type === 'keys' && track.property)).toEqual(['motion.offset', 'transform.rotation']);
    expect(room.entities.find(entity => entity.id === ARM)!.importedModel).toBeDefined();
    expect(room.entities.find(entity => entity.id === BIN)!.model).toBe('robot-parts-bin');
    const reaction = room.reactions!.find(item => item.when.some(when => when.on === 'turns-on' && when.entity === CALL_ZONE))!;
    expect(reaction.once).toBe(true);
    expect(reaction.do.map(step => step.do)).toEqual(['play', 'wait-clip', 'say']);
    expect(reactionSentence(room, reaction)).toContain('Sortie de boîte');
    // The turntable carries R-01 (solid); the arm reaches over without blocking it.
    expect(room.entities.find(entity => entity.id === TURNTABLE)!.solid).toBe(true);
    expect(room.entities.find(entity => entity.id === ARM)!.solid).toBe(false);
  });

  it('joué : sur le plateau, R-01 est levé et tourné dos au bras, le 1er essai rate, le 2e prend la camisole, elle est jetée', () => {
    const world = new World(directValides());
    expect(world.straitjacket).toBe(true);
    expect(world.can('gripper')).toBe(false);
    at(world, UNBOX_SPOT[0], UNBOX_SPOT[1]);
    settle(world, 0.2);
    expect(world.animation!.status(UNBOX_CLIP)).toBe('playing');
    expect(world.animation!.cinematic?.lock).toBe('all');
    // Lifted and turned with the turntable: its back to the arm, still on the turntable.
    settle(world, 3.6);
    expect(Math.abs(Math.atan2(Math.sin(world.heading - UNBOX_HEADING * Math.PI / 180), Math.cos(world.heading - UNBOX_HEADING * Math.PI / 180)))).toBeLessThan(0.02);
    expect(world.player[1]).toBeGreaterThan(0.12);
    expect(Math.hypot(world.player[0] - UNBOX_SPOT[0], world.player[2] - UNBOX_SPOT[1])).toBeLessThan(0.3);
    // The first try only pulls it (still worn), the second takes it, then it is let go.
    settle(world, TUG_AT - 3.8 + 0.1);
    expect(world.jacketGesture?.mode).toBe('tug');
    expect(world.straitjacket).toBe(true);
    settle(world, TAKE_AT - TUG_AT);
    expect(world.jacketGesture).toMatchObject({ mode: 'take', entity: ARM, part: 'poignet' });
    expect(world.straitjacket).toBe(false);
    expect(world.can('gripper')).toBe(true);
    settle(world, DROP_AT - TAKE_AT);
    expect(world.jacketGesture?.mode).toBe('drop');
    // A game saved now finds R-01 freed again.
    const saved = world.snapshot();
    expect(saved.straitjacket).toBe(false);
    const again = World.restore(directValides(), JSON.parse(JSON.stringify(saved)))!;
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
