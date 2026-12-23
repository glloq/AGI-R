import { describe, expect, it } from 'vitest';
import { usineRoom } from '../src/content/maps/usine';
import { cycleClipId, motionCycle, motionCycles, withPhase } from '../src/content/motion-cycle';
import { nodeJumps } from '../src/content/logic-links';
import { routeClip } from '../src/content/route-clips';
import { roomSchema } from '../src/content/room-migrations';

const usine = roomSchema.parse(usineRoom());
const find = (label: string) => usine.entities.find(entity => entity.label === label)!;
const truck = find('Camion autonome');

describe('the cycles of what moves by itself (LOGIQUE-1)', () => {
  it('has one for each arrival, machine, arm and route', () => {
    const moving = usine.entities.filter(entity => entity.route || ['part-source', 'part-station', 'part-arm'].includes(entity.mechanism?.type ?? ''));
    expect(motionCycles(usine).map(cycle => cycle.entity)).toEqual(moving.map(entity => entity.id));
  });
  it('lasts what the engine plays', () => {
    for (const entity of usine.entities) {
      const cycle = motionCycle(usine, entity);
      if (entity.route) expect(cycle!.seconds, entity.label).toBeCloseTo(routeClip(entity.id, entity.route, entity).duration, 1);
      if (entity.mechanism?.type === 'part-arm') expect(cycle!.seconds).toBeCloseTo(entity.mechanism.seconds, 5);
    }
  });
  it('names what the truck waits for', () => {
    const gate = truck.route!.legs!.find(leg => leg.on)!.on;
    expect(motionCycle(usine, truck)!.phases.map(phase => phase.until?.entity)).toContain(gate);
  });
  it('sets one step in the own field of the object, and stays a valid level', () => {
    const slower = withPhase(truck, { of: 'speed', leg: 1 }, 0.6);
    expect(slower.route!.legs![1]!.speed).toBe(0.6);
    expect(slower.route!.legs![0]!.on).toBe(truck.route!.legs![0]!.on);
    expect(motionCycle(usine, slower)!.seconds).toBeGreaterThan(motionCycle(usine, truck)!.seconds);
    const wash = withPhase(find('Lavage'), { of: 'seconds' }, 3);
    expect(motionCycle(usine, wash)!.seconds).toBe(3);
    expect(roomSchema.safeParse({ ...usine, entities: usine.entities.map(entity => entity.id === truck.id ? slower : entity.id === wash.id ? wash : entity) }).success).toBe(true);
  });
  it('is one click away from its node', () => {
    const jumps = JSON.stringify(nodeJumps(usine, { system: 'object', entity: truck.id }));
    expect(jumps).toContain(cycleClipId(truck.id));
  });
  it('is nothing for an object that stays still', () => expect(motionCycle(usine, find('Emplacement de palette'))).toBeUndefined());
});
