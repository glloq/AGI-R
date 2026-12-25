import { describe, expect, it } from 'vitest';
import { LiveRun } from '../src/apps/animation-editor/live-run';
import { usineRoom } from '../src/content/maps/usine';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const usine = roomSchema.parse(usineRoom()) as Room;
const out = (run: LiveRun) => run.world.parts!.parts.filter(part => part.state !== 'waiting').length;
const seconds = (run: LiveRun, count: number) => { for (let i = 0; i < count * 30; i++) run.tick(); };

describe('« Voir tourner » d’Animer (FINITION-5)', () => {
  it('tient la commande qui met la ligne en marche, jamais l’arrêt d’urgence, et la ligne avance', () => {
    const run = new LiveRun(usine);
    const stands = [...run.world.player];
    expect([...run.controls]).toEqual([['marche', true]]);
    seconds(run, 20);
    expect(out(run)).toBeGreaterThan(3);
    // R-01 reste où le niveau le pose.
    expect(run.world.player).toEqual(stands);
    // Lâchée, les tapis s'arrêtent.
    run.press('marche', false);
    seconds(run, 3);
    const belt = usine.entities.find(entity => entity.mechanism?.type === 'conveyor')!.id;
    const travel = run.world.beltTravel(belt);
    seconds(run, 2);
    expect(run.world.beltTravel(belt)).toBeCloseTo(travel);
  });

  it('continue au même instant quand un réglage change, à toute vitesse', () => {
    const run = new LiveRun(usine);
    run.speed = 2;
    seconds(run, 5);
    expect(run.seconds).toBeCloseTo(10, 1);
    const pieces = out(run);
    run.follow({ ...usine, entities: usine.entities.map(entity => entity.mechanism?.type === 'part-arm' ? { ...entity, mechanism: { ...entity.mechanism, seconds: 7 } } : entity) });
    expect(run.seconds).toBeCloseTo(10, 1);
    expect(out(run)).toBe(pieces);
    expect(run.world.active('marche')).toBe(true);
  });
});
