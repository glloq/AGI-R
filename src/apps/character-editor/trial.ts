import type { Entity, Room } from '../../content/room';
import type { AnimationEditor } from '../animation-editor';
import { watchView } from '../character-watch-view';
import { button, el, hint } from '../dom';
import { Stage, TRIAL_SECONDS, trialLabel, trialsOf, type TrialId } from './stage';

/** « Essayer » (docs/238 § 2): the trial running in the view, and what it says at the right. */
export interface TrialHost {
  room(): Room | undefined;
  animation(): AnimationEditor | undefined;
  /** R-01 seen beside the character, or the character alone. */
  sight(robot: boolean): void;
  render(): void;
  /** The level itself is tested, what this character does told beside it. */
  follow(entity: Entity): void;
  /** Opens a movement, an animation, a reaction it names. */
  open(kind: 'move' | 'clip' | 'mood' | 'reaction', id: string): void;
}

export function trialPanel(host: TrialHost) {
  let now: { readonly stage: Stage; readonly entity: Entity; readonly id: TrialId; readonly mode: string | undefined } | undefined;
  let failed: string | undefined;
  let drawn = -1;
  let ticks = 0;
  const view = watchView((kind, id) => host.open(kind === 'plays' || kind === 'refuses' ? 'reaction' : kind, id));

  function start(entity: Entity, room: Room, mode: string | undefined, id: TrialId) {
    const animation = host.animation();
    if (!animation) return;
    failed = undefined;
    let stage: Stage;
    try { stage = new Stage({ room, entity, mode, trial: id }); } catch (error) { failed = `L’essai ne peut pas se jouer : ${error instanceof Error ? error.message : String(error)}`; return host.render(); }
    const travels = entity.slime !== undefined || entity.courier !== undefined, [x, y, z] = entity.position;
    const reach = Math.hypot(stage.far[0] - x, stage.far[1] - z);
    animation.stage(stage, () => { now = undefined; host.sight(false); animation.reframe(); host.render(); }, { at: [(x + stage.near[0]) / 2, y, (z + stage.near[1]) / 2], wide: Math.max(2.2, Math.min(5.5, reach + entity.size[1])) });
    now = { stage, entity, id, mode };
    drawn = -1;
    ticks = 0;
    stage.told = over => {
      if (travels && !over) { const at = stage.world.slimes?.actor(entity.id)?.at ?? stage.world.position(entity); animation.look([(at[0]! + stage.world.player[0]) / 2, at[1]!, (at[2]! + stage.world.player[2]) / 2]); }
      if (over || stage.watch.revision !== drawn || ++ticks % 8 === 0) draw();
    };
    host.sight(true);
    host.render();
    draw();
  }
  function draw() {
    if (!now) return;
    const { stage } = now;
    drawn = stage.watch.revision;
    view.draw(stage.watch, { silence: stage.silence, state: stage.over ? `Essai fini au bout de ${TRIAL_SECONDS} s.` : undefined });
  }

  return {
    get on() { return now !== undefined || failed !== undefined; },
    stop: () => { failed = undefined; host.animation()?.stage(undefined); now = undefined; },
    start,
    /** The buttons under the view. */
    line(entity: Entity, room: Room, mode: string | undefined): HTMLElement {
      const box = el('div', { className: 'char-trials', role: 'group' }, el('strong', {}, 'Essayer'));
      box.setAttribute('aria-label', 'Essayer ici, sans lancer le niveau');
      box.dataset.characterTrials = '';
      for (const { id, label, title } of trialsOf(entity, mode)) {
        const item = button(label, () => start(entity, room, mode, id), `${title}, ici, sans lancer le niveau`);
        item.dataset.characterTrial = id;
        item.setAttribute('aria-pressed', String(now?.id === id && now.entity.id === entity.id));
        box.append(item);
      }
      const follow = button('Dans le niveau…', () => host.follow(entity), 'Lance le niveau et montre à côté ce que fait ce personnage, ce qu’il voit et ce qui le retient');
      follow.dataset.characterFollow = '';
      box.append(follow);
      return box;
    },
    sheet(): HTMLElement[] {
      const box = el('section', { className: 'char-trial' });
      box.dataset.characterTrialSheet = now?.id ?? '';
      const quit = button('Fermer l’essai', () => { failed = undefined; host.animation()?.stage(undefined); host.render(); }, 'Revenir à ses mouvements');
      quit.dataset.characterTrialEnd = '';
      if (!now) return [hint(failed ?? ''), quit];
      const { entity, id, mode } = now;
      const again = button('Recommencer', () => { const room = host.room(), one = room?.entities.find(item => item.id === entity.id); if (room && one) start(one, room, mode, id); }, 'Le même essai, depuis le début');
      again.className = 'primary';
      again.dataset.characterTrialAgain = '';
      box.append(el('h2', {}, `Essai : ${trialLabel(id)}${mode === undefined ? '' : `, « ${mode} »`}`), view.now, view.sees, el('div', { className: 'char-open-actions' }, again, quit), el('h3', {}, 'Ce qui s’est passé'), view.log, view.quiet, view.waits);
      return [box];
    },
  };
}
