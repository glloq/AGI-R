import { describe, expect, it } from 'vitest';
import { at, directValides, drive, settle } from './complexe-kit';
import { slimeRoom } from './essai-slime';
import { roomSchema } from '../src/content/room-migrations';
import { objectActions, reactionSentence, stepText } from '../src/content/reaction-words';
import { openRobotModes, robotModesSchema, startRobotMode } from '../src/content/robot-modes';
import type { Entity } from '../src/content/room';
import type { Reaction } from '../src/content/reactions';
import { World } from '../src/runtime/world';

const block = (id: string, position: [number, number, number], physics?: object): Entity => ({
  id, label: `Pièce ${id}`, position, size: [0.4, 0.4, 0.4], color: '#88aa55', solid: true, mechanism: { type: 'push-block', weight: 2 },
  ...(physics ? { physics } : {}),
} as unknown as Entity);
const marker = (position: [number, number, number]): Entity => ({ id: 'repere', label: 'Repère', position, size: [0.2, 0.02, 0.2], color: '#ffffff', solid: false } as unknown as Entity);
const room = (reactions: object[], entities: Entity[] = [], settings: object = {}) => {
  const base = slimeRoom();
  return roomSchema.parse({ ...base, reactions, settings: { ...base.settings, ...settings }, entities: [...base.entities.filter(entity => !entity.slime), ...entities] });
};
const run = (w: World, seconds: number) => { for (let i = 0; i < seconds * 30; i++) w.step(0, 0, 1 / 30); };
const locked = { robotModes: { allowed: ['compact', 'tall'], locked: ['tall'] } };
const starts = (...steps: object[]) => ({ id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: steps });

describe('Mode du robot verrouillé (ADR 0255)', () => {
  it('le réglage refuse un départ verrouillé, le compact et un mode non autorisé', () => {
    expect(robotModesSchema.safeParse({ allowed: ['compact', 'tall'], locked: ['tall'] }).success).toBe(true);
    for (const wrong of [{ allowed: ['compact', 'tall'], start: 'tall', locked: ['tall'] }, { allowed: ['compact', 'tall'], locked: ['compact'] }, { allowed: ['compact'], locked: ['tall'] }]) {
      expect(robotModesSchema.safeParse(wrong).success).toBe(false);
    }
    expect(openRobotModes({ allowed: ['compact', 'tall'], locked: ['tall'] })).toEqual(['compact']);
    expect(startRobotMode({ allowed: ['compact', 'tall'], locked: ['tall'] })).toBe('compact');
  });

  it('refusé tant qu’une réaction ne l’a pas débloqué, gardé par la sauvegarde', () => {
    const level = room([starts({ do: 'wait', seconds: 1 }, { do: 'robot-mode', mode: 'tall', op: 'unlock' })], [], locked);
    const w = new World(level);
    expect(w.robotModes).toEqual(['compact']);
    expect(w.modeRefusal('tall')).toBe('off');
    expect(w.snapshot().lockedModes).toBeUndefined();
    run(w, 1.2);
    expect(w.robotModes).toEqual(['compact', 'tall']);
    expect(w.apply({ type: 'mode', mode: 'tall' })).toBe(true);
    const again = World.restore(level, w.snapshot())!;
    expect(again.robotModes).toEqual(['compact', 'tall']);
    expect(again.body.mode).toBe('tall');
  });

  it('verrouillé pendant qu’il sert, R-01 se replie', () => {
    const w = new World(room([starts({ do: 'wait', seconds: 1 }, { do: 'robot-mode', mode: 'tall', op: 'lock' })]));
    expect(w.body.mode).toBe('tall');
    run(w, 1.2);
    expect(w.body.mode).toBe('compact');
    expect(World.restore(w.room, w.snapshot())!.robotModes).toEqual(['compact']);
  });

  it('un mode que le niveau n’autorise pas est refusé à l’écriture', () => {
    expect(() => room([starts({ do: 'robot-mode', mode: 'humanoid', op: 'unlock' })])).toThrow();
    expect(() => room([starts({ do: 'robot-mode', mode: 'compact', op: 'lock' })])).toThrow();
  });
});

describe('Remettre un bloc en place (ADR 0255)', () => {
  it('au pied d’un repère, puis chez lui ; la sauvegarde garde l’attente', () => {
    const level = room([
      { id: 'va', label: 'Va', when: [{ on: 'message', message: 'va' }], do: [{ do: 'place-block', entity: 'b', at: 'repere' }] },
      { id: 'rentre', label: 'Rentre', when: [{ on: 'message', message: 'rentre' }], do: [{ do: 'place-block', entity: 'b' }] },
      { id: 'suite', label: 'Suite', when: [{ on: 'level-starts' }], do: [{ do: 'wait', seconds: 1 }, { do: 'send', message: 'va' }, { do: 'wait', seconds: 2 }, { do: 'send', message: 'rentre' }] },
    ], [block('b', [3, 0.2, 3], { gravity: true }), marker([6, 1, 3])]);
    const w = new World(level);
    const b = w.room.entities.find(item => item.id === 'b')!;
    run(w, 1.1);
    expect(w.position(b)[0]).toBeCloseTo(6);
    expect(w.position(b)[1]).toBeGreaterThan(0.3);
    run(w, 1);
    expect(w.position(b)[1]).toBeCloseTo(0.2, 2);
    // R-01 stands on its place: the block waits, then goes.
    w.player.splice(0, 3, 3, 0, 3);
    run(w, 1.2);
    expect(w.position(b)[0]).toBeCloseTo(6);
    expect(w.snapshot().placing).toEqual({ b: '' });
    const again = World.restore(level, w.snapshot())!;
    again.player.splice(0, 3, 9, 0, 3);
    run(again, 0.2);
    expect(again.position(b)).toEqual([3, 0.2, 3]);
    expect(again.snapshot().placing).toBeUndefined();
  });

  it('se lit et se choisit dans Orchestrer', () => {
    const level = room([], [block('b', [3, 0.2, 3]), marker([6, 0.01, 3])], locked);
    const own = objectActions(level, level.entities.find(item => item.id === 'b')!);
    expect(own.map(item => item.label)).toContain('Remettre à sa place');
    expect(stepText(level, { do: 'place-block', entity: 'b', at: 'repere' })).toBe('Remettre « Pièce b » à la place de « Repère »');
    expect(stepText(level, { do: 'robot-mode', mode: 'tall', op: 'unlock' })).toBe('Débloquer la forme « Tank debout »');
    const reaction = { id: 'r', label: 'R', when: [{ on: 'level-starts' }], do: [own[0]!.make()] } as unknown as Reaction;
    expect(reactionSentence(level, reaction)).toContain('Remettre');
  });
});

describe('Complexe : le bouton qui range la caisse', () => {
  it('la caisse poussée revient à sa place, le message est en fête', () => {
    const w = new World(directValides());
    const crate = w.room.entities.find(entity => entity.id === 'caisse')!;
    const first = [...w.position(crate)];
    at(w, 9.45, 1.4);
    drive(w, [[10.3, 1.4]]);
    expect(w.position(crate)[0]).toBeGreaterThan(first[0]! + 0.2);
    at(w, 9.3, 3);
    expect(w.apply({ type: 'interact', entity: 'caisse-rappel' })).toBe(true);
    settle(w, 1);
    expect(w.position(crate)[0]).toBeCloseTo(first[0]!, 2);
    expect(w.announcements().some(item => item.style === 'party')).toBe(true);
  });
});
