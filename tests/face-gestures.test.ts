import { describe, expect, it } from 'vitest';
import { consoleFaces, faceIds } from '../src/content/console-faces';
import { faceGestures, gestureLength, gestureStep, restingFace } from '../src/content/face-gestures';
import { gestureIds, isGesture } from '../src/content/gesture-ids';
import { expressionIds, terminalsSchema, type TerminalProgramInput } from '../src/content/terminals';

import { roomSchema } from '../src/content/room-migrations';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { retiredExpressions } from '../src/content/retired-expressions';
import { consoleScreen, screenKey } from '../src/runtime/console-screen';
import { FaceMotion } from '../src/runtime/face-motion';
import { spontaneousAt, SPONTANEOUS_REST, track } from '../src/runtime/face-track';
import { TerminalSimulator } from '../src/runtime/terminal-sim';
import { consoleRoom } from './fixtures/scenes/console-lab';

const config = consoleRoom().entities.find(entity => entity.id === 'console')!.mechanism as Extract<ReturnType<typeof consoleRoom>['entities'][number]['mechanism'], { type: 'ai-console' }>;
const on = { power: true, disk: null, poweredAt: -10, diskAt: -10 };

describe('gestes du visage (TF-2)', () => {
  it('nomment des visages existants et ont chacun une durée et un nom distinct des expressions', () => {
    expect(new Set(gestureIds)).toEqual(new Set(Object.keys(faceGestures)));
    for (const id of gestureIds) {
      expect(faceGestures[id].steps.length).toBeGreaterThan(0);
      for (const [face, slide, hold] of faceGestures[id].steps) {
        expect(faceIds).toContain(face);
        expect(slide).toBeGreaterThan(0);
        expect(hold).toBeGreaterThanOrEqual(0);
      }
      expect(gestureLength(id)).toBeGreaterThan(0.3);
      expect(isGesture(id)).toBe(true);
    }
    expect(new Set(expressionIds).size).toBe(expressionIds.length);
    for (const face of ['mischief', 'laugh', 'yawn', 'dizzy', 'disgusted', 'bored', 'furious', 'suspicious', 'glitch', 'panic'] as const) expect(consoleFaces[face].label).toBeTruthy();
  });

  it('donnent l’étape en cours et son début, puis la dernière expression', () => {
    const [first, second] = faceGestures['gesture-approach'].steps;
    expect(gestureStep('gesture-approach', 0).step).toBe(first);
    const at = first![1] + first![2] + 0.01;
    expect(gestureStep('gesture-approach', at)).toEqual({ step: second, start: first![1] + first![2] });
    expect(restingFace('gesture-approach')).toBe('friendly');
    expect(restingFace('happy')).toBe('happy');
  });

  it('l’écran nomme le geste du programme, le mouvement le joue puis garde sa dernière expression', () => {
    const view = consoleScreen(config, on, undefined, 5, { face: 'gesture-success', faceAt: 4, speaking: false });
    expect(view.gesture).toEqual({ id: 'gesture-success', at: 4 });
    expect(screenKey(view)).toContain('gesture-success@4');
    const motion = new FaceMotion();
    track(motion, view, 4);
    track(motion, view, 4.5);
    const during = motion.frame(4.5);
    track(motion, view, 4 + gestureLength('gesture-success') + 1);
    const after = motion.frame(4 + gestureLength('gesture-success') + 2);
    expect(during.pose).not.toEqual(after.pose);
    expect(after.pose[5]).toBeCloseTo(0.75); // friendly smile
  });

  it('gestes spontanés : même tirage pour le même temps, jamais juste après une demande du programme', () => {
    const spontaneous = { gestures: ['gesture-yawn', 'gesture-lookaround'] as const, every: 10, after: 0 };
    const played = (from: number) => {
      const out: string[] = [];
      for (let t = from; t < from + 200; t += 0.1) {
        const found = spontaneousAt(spontaneous, t);
        if (found && !out.includes(`${found.id}@${found.at}`)) out.push(`${found.id}@${found.at}`);
      }
      return out;
    };
    const first = played(0);
    expect(first.length).toBeGreaterThan(10);
    expect(played(0)).toEqual(first);
    expect(new Set(first.map(item => item.split('@')[0]))).toEqual(new Set(spontaneous.gestures));
    expect(spontaneousAt({ ...spontaneous, after: 100 }, 101)).toBeUndefined();
    for (const item of first) {
      const at = Number(item.split('@')[1]);
      expect(at).toBeGreaterThanOrEqual(SPONTANEOUS_REST);
    }
  });
});

const entities = [{ id: 'screen', label: 'Écran', mechanism: { type: 'terminal' } }];
const make = (program: Omit<TerminalProgramInput, 'id' | 'entity' | 'label'>) => {
  const parsed = terminalsSchema.parse([{ id: 't', entity: 'screen', label: 'Test', ...program }])[0]!;
  return new TerminalSimulator({ entities, terminals: [parsed] }, parsed, { reactions: false });
};

describe('réactions du visage d’un programme (TF-2)', () => {
  it('joue la réaction d’un événement quand la réponse n’en donne pas, et note l’instant', () => {
    const sim = make({ mode: 'command', faceReactions: { connect: 'gesture-approach', unknown: 'gesture-failure', disconnect: 'gesture-leave' },
      commands: [{ id: 'ok', name: 'ok', responses: [{ id: 'r', text: ['bien'], face: 'gesture-success' }] }] });
    sim.act({ do: 'connect' });
    expect(sim.engine.face).toBe('gesture-approach');
    sim.act({ do: 'wait', seconds: 2 });
    sim.act({ do: 'type', text: 'zut' });
    expect(sim.engine.face).toBe('gesture-failure');
    expect(sim.engine.faceAt).toBeGreaterThanOrEqual(2);
    expect(sim.engine.faceAt).toBeLessThan(2.2);
    sim.act({ do: 'type', text: 'ok' });
    expect(sim.engine.face).toBe('gesture-success');
    sim.act({ do: 'disconnect' });
    expect(sim.engine.face).toBe('gesture-leave');
  });

  it('refuse un geste inconnu ou des gestes spontanés vides ; une salle v81 passe à la version courante sans changement', () => {
    expect(() => terminalsSchema.parse([{ id: 't', entity: 'screen', label: 'T', faceReactions: { connect: 'gesture-dance' } }])).toThrow();
    expect(() => terminalsSchema.parse([{ id: 't', entity: 'screen', label: 'T', spontaneous: { gestures: [] } }])).toThrow();
    const parsed = terminalsSchema.parse([{ id: 't', entity: 'screen', label: 'T', spontaneous: { gestures: ['gesture-yawn'] } }])[0]!;
    expect(parsed.spontaneous).toEqual({ gestures: ['gesture-yawn'], every: 15 });
    const upgraded = roomSchema.parse({ ...consoleRoom(), schemaVersion: 81 });
    expect(upgraded.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(upgraded).toEqual(roomSchema.parse({ ...consoleRoom(), schemaVersion: 85 }));
  });

  it('tri TF-4 : 41 visages et 27 gestes ; une salle v84 voit ses expressions retirées remplacées', () => {
    expect(faceIds).toHaveLength(41);
    expect(gestureIds).toHaveLength(27);
    for (const [old, now] of Object.entries(retiredExpressions)) {
      expect(expressionIds).not.toContain(old);
      expect(expressionIds).toContain(now);
    }
    for (const gesture of Object.values(faceGestures)) for (const [face] of gesture.steps) expect(faceIds).toContain(face);
    const room = consoleRoom();
    const consoleEntity = room.entities.find(entity => entity.id === 'console')!;
    const old = {
      ...room, schemaVersion: 84,
      entities: room.entities.map(entity => entity === consoleEntity
        ? { ...entity, mechanism: { ...entity.mechanism, faces: ['friendly', 'worried', 'concerned', 'processing', 'relaxed'], idle: 'relaxed' } }
        : entity),
      terminals: [{ id: 't', entity: 'console', label: 'T', idleFace: 'excited', faceReactions: { connect: 'gesture-smug', message: 'upset' },
        spontaneous: { gestures: ['gesture-yawn', 'gesture-exhausted', 'gesture-doubleblink'] } }]
    };
    const upgraded = roomSchema.parse(old);
    const mechanism = upgraded.entities.find(entity => entity.id === 'console')!.mechanism as { faces: string[]; idle: string };
    expect(mechanism.faces).toEqual(['friendly', 'concerned', 'loading', 'content']);
    expect(mechanism.idle).toBe('content');
    const terminal = upgraded.terminals![0]!;
    expect(terminal.idleFace).toBe('laugh');
    expect(terminal.faceReactions).toEqual({ connect: 'gesture-flirt', message: 'angry' });
    expect(terminal.spontaneous!.gestures).toEqual(['gesture-yawn', 'gesture-lookaround']);
    expect(upgraded.entities.find(entity => entity.id === 'console')!.label).toBe(consoleEntity.label);
  });

  it('une sauvegarde qui montre une expression retirée se recharge avec son remplaçant', () => {
    const sim = make({ mode: 'command', commands: [{ id: 'ok', name: 'ok', responses: [{ id: 'r', text: ['bien'], face: 'happy' }] }] });
    sim.act({ do: 'connect' });
    sim.act({ do: 'type', text: 'ok' });
    const saved = sim.engine.snapshot();
    const old = { ...saved, face: 'worried', lines: saved.lines.map(line => ({ ...line, face: 'gesture-crash' })) };
    expect(sim.engine.restore(old)).toBe(true);
    expect(sim.engine.face).toBe('concerned');
    expect(sim.engine.snapshot().lines.every(line => line.face === 'gesture-glitch')).toBe(true);
  });
});
