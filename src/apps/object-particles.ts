import { particlesOf, usualParticles } from '../content/particle-looks';
import type { ParticleJet, ParticleWhen } from '../content/particles';
import { ports, type Entity, type Room } from '../content/room';
import { localPoint } from '../content/particle-place';
import { particlesSheet, particlesSummary } from './particles-panel';

/** A machine of a production line holds a piece while it works. */
const LINE = new Set(['part-station']);
const RUNS = new Set(['conveyor', 'part-source', 'part-arm', 'part-station']);

/** « Particules » in the inspector of « Construire » (docs/175): any object of the level, the walls and the floors too. */
export function mountObjectParticles(box: HTMLDetailsElement, host: {
  room(): Room | undefined;
  commit(room: Room, id: string): boolean;
  /** Asks for a point of the view, given back in the room. */
  pick?(done: (point: readonly [number, number, number], entity: Entity) => void): void;
  /** The object whose particles are played in the view. */
  play(id: string | undefined, jets?: readonly ParticleJet[]): void;
}) {
  const body = box.querySelector<HTMLElement>('[data-particles-body]')!;
  const summary = box.querySelector<HTMLElement>('[data-particles-summary]')!;
  let shownFor: string | undefined;

  return function show(entity: Entity | undefined) {
    const room = host.room();
    const usable = room && entity && !entity.backstage;
    box.hidden = !usable;
    host.play(usable && particlesOf(entity).length ? entity.id : undefined, usable ? particlesOf(entity) : undefined);
    if (!usable) {
      body.replaceChildren();
      summary.textContent = '';
      shownFor = undefined;
      return;
    }
    const jets = particlesOf(entity), usual = usualParticles(entity);
    summary.textContent = particlesSummary(jets, entity.particles === undefined && jets.length > 0);
    // Folded for an object without particles, open for one that has some, each time it is selected.
    if (shownFor !== entity.id) box.toggleAttribute('open', entity.particles !== undefined && entity.particles.length > 0);
    shownFor = entity.id;
    const save = (particles: readonly ParticleJet[] | undefined) => {
      const now = host.room();
      if (!now) return;
      host.commit({ ...now, entities: now.entities.map(item => {
        if (item.id !== entity.id) return item;
        const next = { ...item, particles: particles as ParticleJet[] | undefined };
        // No list and none of the kit: nothing to write.
        if (!particles || (!particles.length && !usual.length)) delete next.particles;
        return next;
      }) }, entity.id);
    };
    const type = entity.mechanism?.type;
    const whens: ParticleWhen[] = ['always', ...(type && (RUNS.has(type) || ports[type]) ? ['work' as const] : []), 'signal', 'clip'];
    body.replaceChildren(particlesSheet({
      jets, usual: entity.particles === undefined && jets.length > 0, whens,
      works: type && RUNS.has(type) ? 'Pendant qu’elle travaille' : 'Tant qu’il est actif', shares: type !== undefined && LINE.has(type),
      sources: room.entities.filter(item => item.id !== entity.id && item.mechanism && ports[item.mechanism.type].output === 'boolean' && !item.backstage).map(({ id, label }) => ({ id, label })),
      spot: [0, 0.5, 0],
      ...(usual.length && entity.particles !== undefined ? { restore: () => save(undefined) } : {}),
      write(next, live) {
        // A slider being dragged only changes the view; the level when it is let go.
        if (live) host.play(entity.id, next);
        else save(next);
      },
      ...(host.pick ? { pick: {
        label: 'Choisir l’endroit dans la vue', title: 'Puis cliquez l’endroit de l’objet d’où elles sortent',
        run: rank => host.pick!((point, target) => {
          if (target.id !== entity.id) return;
          const now = particlesOf(target);
          if (now[rank]) save(now.map((jet, k) => (k === rank ? { ...jet, ...localPoint(target, point) } : jet)));
        }),
      } } : {}),
    }));
  };
}
