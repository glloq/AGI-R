import type { Room } from '../../content/room';
import { animationDemand, type AnimationDemand } from '../../rendering/animation/demand';
import { spoken } from './fields';

type Level = 'none' | 'low' | 'medium' | 'high';
/** The classes of the ready-made behaviours (presets.ts), applied to the whole level. */
const levelOf = (pictures: number): Level => (pictures === 0 ? 'none' : pictures < 5 ? 'low' : pictures <= 13 ? 'medium' : 'high');
const names: Record<Level, string> = { none: 'au repos', low: 'économe', medium: 'modéré', high: 'continu' };

/**
 * The cost of the level left alone, always in sight: pictures its animations ask of the view per
 * second once it has started, measured by playing the document without displaying it
 * (rendering/animation/demand.ts). Measured again a moment after the document changes.
 */
export function mountBudget(node: HTMLButtonElement, room: () => Room | undefined, open: () => void) {
  let measured: Room['animations'] | undefined;
  let entities: Room['entities'] | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  node.onclick = open;

  function show(demand: AnimationDemand | undefined, clips: number) {
    node.hidden = !demand;
    if (!demand) return;
    const level = levelOf(demand.rest);
    node.dataset.cost = level;
    node.dataset.rest = demand.rest.toFixed(1);
    node.dataset.start = demand.start.toFixed(1);
    node.textContent = demand.rest === 0 ? 'Niveau au repos' : `Niveau : ${spoken(Math.round(demand.rest * 10) / 10)} images/s (${names[level]})`;
    node.title = [
      `Images que les animations du niveau (${clips}) demandent à la vue, sur 20 par seconde au plus.`,
      `Au départ : ${spoken(Math.round(demand.start * 10) / 10)} par seconde.`,
      demand.rest === 0 ? `Après ${demand.settled} s : plus aucune, la vue est au repos.` : `Une fois les mouvements ponctuels finis (${demand.settled} s) : ${spoken(Math.round(demand.rest * 10) / 10)} par seconde, en continu (${demand.playing} en lecture).`,
      'Les animations qui attendent un signal ne comptent pas tant qu’elles ne jouent pas.',
      'Mesuré en rejouant le niveau sans l’afficher. Clic : ouvrir le diagnostic.',
    ].join('\n');
  }

  function measure() {
    timer = undefined;
    const current = room();
    const clips = current?.animations?.clips.length ?? 0;
    if (!current || !clips) return show(undefined, 0);
    try {
      show(animationDemand(current), clips);
    } catch {
      // A document the world refuses has no cost to show; the editor reports what is wrong with it.
      show(undefined, 0);
    }
  }

  return {
    /** To call whenever the panel is drawn: measures again only when animations or entities changed. */
    refresh() {
      const current = room();
      if (current?.animations === measured && current?.entities === entities) return;
      measured = current?.animations;
      entities = current?.entities;
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(measure, 300);
    },
    dispose() {
      if (timer !== undefined) clearTimeout(timer);
    },
  };
}
