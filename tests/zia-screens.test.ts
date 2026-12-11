import { describe, expect, it } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { createPiece } from '../src/content/pieces';
import { equipmentOf } from '../src/content/equipment';
import { isZiaScreenModel, ziaCanvasSize, ziaScreenModels, ziaScreenRect } from '../src/content/zia-screens';
import { screenFace } from '../src/content/terminal-screen';
import { animatedZiaScreens, ZIA_ANIMATED, ziaScreenView } from '../src/runtime/zia-screen';
import { consoleRoom } from './fixtures/scenes/console-lab';

const screen = (id: string, position: [number, number, number], extra: Record<string, unknown> = {}) => ({
  id, label: 'Écran', position, size: [0.5, 0.4, 0.2], color: '#2c343a', solid: true, model: 'monitor', zia: { tint: 'amber', gaze: true, react: true }, ...extra,
});

describe('ZIA sur les écrans du kit (lot Z-2, docs/72)', () => {
  it('le schéma v86 accepte ZIA sur un écran du kit, la refuse ailleurs ; une salle v85 passe sans changement', () => {
    const room = consoleRoom();
    const parsed = roomSchema.parse({ ...room, entities: [...room.entities, screen('ecran-zia', [1, 0.2, 1])] });
    expect(parsed.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(86);
    expect(parsed.entities.find(entity => entity.id === 'ecran-zia')!.zia).toEqual({ tint: 'amber', gaze: true, react: true });
    expect(() => roomSchema.parse({ ...room, entities: [...room.entities, screen('bloc', [1, 0.2, 1], { model: 'block' })] })).toThrow(/ZIA ne s’affiche que sur un écran du kit/);
    expect(roomSchema.parse({ ...room, schemaVersion: 85 })).toEqual(roomSchema.parse(room));
  });

  it('chaque écran a sa vitre dans sa boîte, et un canevas à son format', () => {
    for (const model of ziaScreenModels) {
      const size: [number, number, number] = [1, 0.8, 0.2];
      const rect = ziaScreenRect(model, size);
      expect(Math.abs(rect.center[0]) + rect.width / 2).toBeLessThanOrEqual(0.5 + 1e-9);
      expect(Math.abs(rect.center[1]) + rect.height / 2).toBeLessThanOrEqual(0.4 + 1e-9);
      expect(rect.center[2]).toBeLessThanOrEqual(0.1 + 0.005);
    }
    expect(isZiaScreenModel('monitor')).toBe(true);
    expect(isZiaScreenModel('block')).toBe(false);
    expect(ziaCanvasSize({ width: 1.6, height: 0.9 })).toEqual([170, 96]);
    expect(ziaCanvasSize({ width: 0.1, height: 1 })).toEqual([64, 96]);
    expect(ziaCanvasSize({ width: 5, height: 0.5 })).toEqual([256, 96]);
    // The robot's camera frames its glass, not the generic panel.
    expect(screenFace(screen('a', [0, 0.2, 0]) as never).width).toBeCloseTo(ziaScreenRect('monitor', [0.5, 0.4, 0.2]).width);
  });

  it('au repos, elle cligne ; le robot devant à moins de 3 m : elle sourit et le suit des yeux', () => {
    const entity = screen('a', [0, 0.6, 0]) as never;
    expect(ziaScreenView(entity, [0, 0, 5], 1)).toEqual({ mode: 'face', face: 'neutral' });
    expect(ziaScreenView(entity, [0, 0, 5], 4.05).face).toBe('blink');
    const right = ziaScreenView(entity, [1.2, 0, 1.2], 1);
    expect(right.face).toBe('friendly');
    expect(right.gaze![0]).toBeGreaterThan(0);
    const left = ziaScreenView(entity, [-1.2, 0, 1.2], 1);
    expect(left.gaze![0]).toBeLessThan(0);
    // Behind the screen: she does not see it.
    expect(ziaScreenView(entity, [0, 0, -1], 1)).toEqual({ mode: 'face', face: 'neutral' });
    // Both behaviours can be turned off.
    expect(ziaScreenView(screen('b', [0, 0.6, 0], { zia: { tint: 'green', gaze: false, react: false } }) as never, [1.2, 0, 1.2], 1)).toEqual({ mode: 'face', face: 'neutral' });
  });

  it('au plus 3 visages bougent à la fois, les plus proches du robot, à moins de 6 m', () => {
    const items = [0, 1, 2, 3, 4, 7].map(x => ({ entity: { position: [x, 0, 0] as [number, number, number] } }));
    const moving = animatedZiaScreens(items, [0, 0, 0]);
    expect(moving.size).toBe(ZIA_ANIMATED);
    expect([...moving].map(item => item.entity.position[0])).toEqual([0, 1, 2]);
    expect(animatedZiaScreens(items, [20, 0, 0]).size).toBe(0);
  });

  it('le Lab pose un écran de ZIA, et le rail le marque « ZIA »', () => {
    const room = consoleRoom();
    const piece = createPiece(room, 'zia:monitor', 1, 1);
    expect(piece.model).toBe('monitor');
    expect(piece.zia).toEqual({ tint: 'green', gaze: true, react: true });
    const items = equipmentOf({ ...room, entities: [...room.entities, piece] } as never, 'machine');
    expect(items.find(item => item.id === piece.id)?.tags).toEqual(['ZIA · Vert phosphore']);
  });
});

describe('portée de ZIA (lot Z-3)', () => {
  it('un haut-parleur ou un écran de ZIA à moins de 3 m, dans la même pièce et à une hauteur plausible', async () => {
    const { ziaReach, ziaSupports } = await import('../src/runtime/zia-reach');
    const supports = ziaSupports([
      { id: 'hp', label: 'HP', position: [1, 2.4, 0], mechanism: { type: 'speaker', message: 'Bonjour', tones: '', seconds: 4 } },
      { id: 'ambiance', label: 'Ambiance', position: [0, 1, 8], soundPurpose: 'ambience', mechanism: { type: 'speaker', message: 'Décor', tones: '', seconds: 4 } },
      { id: 'ecran', label: 'Écran', position: [-2.5, 1, 0], model: 'monitor', zia: { tint: 'green', gaze: true, react: true } },
      { id: 'moniteur', label: 'Sans ZIA', position: [0, 1, 0], model: 'monitor' },
      { id: 'haut', label: 'Étage', position: [0.5, 4.5, 0], mechanism: { type: 'speaker', message: 'Là-haut', tones: '', seconds: 4 } },
    ] as never);
    expect(supports.map(item => `${item.id}:${item.kind}`)).toEqual(['hp:speaker', 'ambiance:speaker', 'ecran:screen', 'haut:speaker']);
    expect(ziaReach(supports, [0, 0, 0])?.id).toBe('hp');
    expect(ziaReach(supports, [-2, 0, 0])?.id).toBe('ecran');
    expect(ziaReach(supports, [6, 0, 0])).toBeUndefined();
    // Every speaker may carry ZIA, an ambience one too (greg, answer 156).
    expect(ziaReach(supports, [0, 0, 7.5])?.id).toBe('ambiance');
    // Another room of the plan: out of reach, even close.
    const plan = { rooms: [{ id: 'a', x: -3, z: -2, width: 3.5, depth: 4 }, { id: 'b', x: 0.5, z: -2, width: 3, depth: 4 }] };
    expect(ziaReach(supports, [0, 0, 0], plan as never)?.id).toBe('ecran');
    expect(ziaReach(supports, [1.5, 0, 0], plan as never)?.id).toBe('hp');
  });
});
