import { describe, expect, it } from 'vitest';
import * as T from 'three';
import type { Room } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import { routeIssues } from '../src/content/route-schema';
import { levelIssues } from '../src/content/level-checks';
import { buildFloorLines, disposeFloorLines, SIGNAL_GLOW } from '../src/rendering/floor-lines';
import { ACTIVE_GLOW } from '../src/content/light-language';

const rules = { BASE_FLOOR: 0, STEP_HEIGHT: 0.07, isSlope: () => false, stairSteps: () => [], surfaceUnder: () => undefined } as unknown as Parameters<typeof buildFloorLines>[2];
const cable = (id: string, signal?: string) => ({ id, profile: 'cable', radius: 0.02, points: [[0, 0.02, 0, 3], [0, 0.02, -2, 3]], ...(signal ? { signal } : {}) });

describe('câbles de signal (lot T3b)', () => {
  it('au plus 8 par salle', () => {
    const nine = Array.from({ length: 9 }, (_, index) => ({ ...cable(`s-${index}`, 'bouton'), points: [[index, 0.02, 0, 3], [index, 0.02, -2, 3]] }));
    expect(routeIssues(nine).map(issue => issue.index)).toEqual([8]);
  });

  it('un maillage et un matériau chacun, éteints, puis allumés avec leur objet', () => {
    const canvas = { dataset: {} as Record<string, string> } as unknown as HTMLElement;
    const lines = buildFloorLines([cable('nu'), cable('signal-1', 'bouton'), cable('signal-2', 'autre')] as never, [], rules, undefined, canvas)!;
    expect(lines.meshes.map(mesh => mesh.name)).toEqual(['tubes', 'tubes:signal:signal-1', 'tubes:signal:signal-2']);
    const glow = (index: number) => (lines.meshes[index]!.material as T.MeshStandardMaterial);
    expect(glow(1).emissive.getHexString()).toBe(new T.Color(SIGNAL_GLOW).getHexString());
    expect(glow(1).emissiveIntensity).toBe(0);
    expect(lines.light(id => (id === 'bouton' ? ACTIVE_GLOW : 0))).toBe(true);
    expect(glow(1).emissiveIntensity).toBe(ACTIVE_GLOW);
    expect(glow(2).emissiveIntensity).toBe(0);
    expect(canvas.dataset.signalCables).toBe('signal-1');
    // Nothing changed: no frame to draw.
    expect(lines.light(id => (id === 'bouton' ? ACTIVE_GLOW : 0))).toBe(false);
    disposeFloorLines(lines);
  });

  it('une source absente est une erreur de la vérification', () => {
    const room = { ...createClosedRoom('signal', 'Signal', { width: 4, depth: 4, height: 2.4 }), routes: [cable('signal-1', 'fantome')] } as unknown as Room;
    expect(levelIssues(room).filter(issue => issue.text.includes('fantome'))).toEqual([expect.objectContaining({ severity: 'error' })]);
  });
});
