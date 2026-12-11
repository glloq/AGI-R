// Lot OU-3 (réponses 309 et 310): the pieces of a catalogue assembly keep their group once placed,
// and the inspector sets the action of each moving piece for that object only.
import { describe, expect, it } from 'vitest';
import { actionSliders, assemblyLabel, withAction } from '../src/apps/assembly-panel';
import { insertPrefab } from '../src/content/prefabs';
import type { Mechanism } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';

const empty = () => createClosedRoom('studio-room', 'Atelier', { width: 10, depth: 10, height: 2.6 });

describe('assemblages du catalogue', () => {
  it('chaque pose marque ses pièces, enfants compris, de son assemblage', () => {
    let room = insertPrefab(empty(), 'door-office', [0, 0, 0]);
    room = insertPrefab(room, 'door-office', [3, 0, 0]);
    room = insertPrefab(room, 'gate', [-3, 0, 0]);
    const of = (instance: string) => room.entities.filter(item => item.assembly === instance).map(item => item.id);
    expect(of('door-office-1').length).toBeGreaterThan(2);
    expect(of('door-office-1').every(id => id.startsWith('door-office-1-'))).toBe(true);
    expect(of('door-office-2').every(id => id.startsWith('door-office-2-'))).toBe(true);
    // The console of the gate is a child prefab: same assembly as the gate.
    expect(room.entities.filter(item => item.id.startsWith('gate-1-')).every(item => item.assembly === 'gate-1')).toBe(true);
    expect(assemblyLabel('door-office-2')).toBe('Porte battante de bureau');
  });

  it('les curseurs règlent course et durée sans changer la direction', () => {
    const sliding: Mechanism = { type: 'door', travel: [0, 0, 0.8], blocksLight: false } as unknown as Mechanism;
    expect(actionSliders(sliding).map(slider => slider.key)).toEqual(['course', 'seconds']);
    const longer = withAction(sliding, 'course', 1.2) as Extract<Mechanism, { type: 'door' }>;
    expect(longer.travel).toEqual([0, 0, 1.2]);
    expect((withAction(sliding, 'seconds', 1.5) as { seconds: number }).seconds).toBe(1.5);
    const lift = { type: 'elevator', mode: 'signal', travel: 1, speed: 0.5, dwell: 1.5 } as Mechanism;
    expect(actionSliders(lift).map(slider => [slider.key, slider.value])).toEqual([['course', 1], ['speed', 0.5]]);
    expect((withAction(lift, 'course', 2.5) as { travel: number }).travel).toBe(2.5);
    expect(actionSliders({ type: 'switch' } as Mechanism)).toEqual([]);
  });
});
