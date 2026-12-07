import { pickHit, hitHorizontal } from '../../runtime/editor-pick';
import { addItem, addTrack, deleteItems, itemAt, replaceItem, trackId, updateTrack } from '../../content/animation/edit';
import type { MoodId } from '../../runtime/robot-mood';
import { ANIMATION_LIMITS, type AnimationClip, type AnimationTrack, type RobotAction } from '../../content/animation/schema';
import { button, el, hint } from '../dom';
import { icon } from '../icons';
import { iconButton, keepFocus, numberInput, selectField, tidy } from './fields';
import { ROBOT_HINTS, ROBOT_LABELS, actionFields, actionSummary, defaultAction } from './robot-actions';
import type { Panel, Workbench } from './workbench';
import { mountGestures } from './gesture-pane';

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;
const LOCKS = [['none', 'Libres'], ['move', 'Déplacement et actions verrouillés'], ['all', 'Tout verrouillé (caméra comprise)']] as const;

/**
 * Pane « Robot » of the dock (docs/39 § 10.3): everything R-01 does in the open animation, in
 * order, each action with its settings beside it. One click adds an action at the play head;
 * the robot track is made when the animation has none. The data are the robot track's: the
 * timeline and the inspector show the same actions.
 */
export function mountRobot(root: HTMLElement, bench: Workbench): Panel & { rest(): void; perform(gesture: string): void; react(mood: MoodId): void } {
  const gestures = mountGestures(bench);
  const robotTrack = (clip: AnimationClip | undefined) => clip?.tracks.find((track): track is RobotTrack => track.type === 'robot');
  const round = (value: number) => Math.round(value * 100) / 100;

  function add(kind: RobotAction['do']) {
    const clip = bench.clip();
    if (!clip) return;
    const t = bench.time();
    const made = defaultAction(bench, kind, t);
    if (typeof made === 'string') return bench.report(made);
    const track = robotTrack(clip);
    if (track) {
      if (track.locked) return bench.report('La piste « Robot » est verrouillée.');
      if (track.actions.length >= 32 && itemAt(track, t) < 0) return bench.report('Une piste « Robot » a au plus 32 actions.');
      const next = addItem(track, made);
      if (bench.changeClip(current => updateTrack(current, track.id, () => next), `« ${ROBOT_LABELS[kind]} » ajoutée à ${tidy(t)} s.`)) bench.select(new Map([[track.id, new Set([itemAt(next, t)])]]), track.id);
      return;
    }
    if (clip.tracks.length >= ANIMATION_LIMITS.tracks) return bench.report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`);
    const id = trackId(clip, 'robot');
    const fresh: RobotTrack = { id, type: 'robot', enabled: true, actions: [made] };
    if (bench.changeClip(current => addTrack(current, fresh), `Piste « Robot » créée : « ${ROBOT_LABELS[kind]} » à ${tidy(t)} s.`)) bench.select(new Map([[id, new Set([0])]]), id);
  }

  /** « Dans la vue » armed for one « Aller à » action: the next click in the view is its destination. */
  let placing: { track: string; index: number; stop(): void } | undefined;

  /**
   * « Dans la vue » (docs/39 § 10.3): the next click in the view sets the destination of this
   * « Aller à » — the floor under the pointer, or the foot of the object there (walls and ceilings
   * cut away by the camera are passed through). One undo step. Échap or the button again: cancelled.
   */
  function place(track: RobotTrack, index: number) {
    const again = placing?.track === track.id && placing.index === index;
    placing?.stop();
    if (again) { bench.report('Dans la vue : annulé.'); bench.refresh(); return; }
    const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const down = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : undefined;
      if (event.button !== 0 || !(target instanceof HTMLCanvasElement) || !target.closest('.stage')) return;
      swallow(event);
      // The click that ends this press must not select an object in the view either.
      window.addEventListener('pointerup', swallow, { capture: true, once: true });
      window.addEventListener('click', swallow, { capture: true, once: true });
      placing?.stop();
      const session = bench.session();
      const { origin, direction } = session.edit.ray(event.clientX, event.clientY);
      const ray = [origin, direction].map(v => [v[0]!, v[1]!, v[2]!] as const);
      const cut = session.edit.cutaway;
      const floor = bench.room()?.spawn[1] ?? 0;
      const point = pickHit({ entities: session.world.room.entities.filter(item => !cut.has(item.id)) }, ray[0]!, ray[1]!)?.point ?? hitHorizontal(ray[0]!, ray[1]!, floor);
      // Read again: the track may have changed since the button was pressed.
      const current = robotTrack(bench.clip());
      const action = current?.id === track.id ? current.actions[index] : undefined;
      if (!point) bench.report('Dans la vue : rien sous le pointeur.');
      else if (!current || action?.do !== 'goto') bench.report('Dans la vue : cette action « Aller à » n’existe plus.');
      else if (current.locked) bench.report('La piste « Robot » est verrouillée.');
      else {
        const next: RobotAction = { ...action, to: [round(point[0]!), round(point[2]!)] };
        bench.changeClip(clip => updateTrack(clip, track.id, item => replaceItem(item, index, next)), `Destination : X ${next.to[0]} · Z ${next.to[1]} m.`);
      }
      bench.refresh();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      swallow(event);
      placing?.stop();
      bench.report('Dans la vue : annulé.');
      bench.refresh();
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('keydown', keydown, { capture: true });
    placing = {
      track: track.id, index,
      stop: () => {
        window.removeEventListener('pointerdown', down, { capture: true });
        window.removeEventListener('keydown', keydown, { capture: true });
        placing = undefined;
      },
    };
    bench.report('Dans la vue : cliquez l’endroit où R-01 doit aller (Échap : annuler).');
    bench.refresh();
  }

  function palette(clip: AnimationClip) {
    const box = el('div', { className: 'anim-robot-palette' });
    box.append(el('h3', { className: 'anim-heading' }, `Ajouter à ${tidy(bench.time())} s`));
    const list = el('div', { className: 'anim-robot-kinds' });
    for (const [kind, label] of Object.entries(ROBOT_LABELS) as [RobotAction['do'], string][]) {
      const control = button(label, () => add(kind), ROBOT_HINTS[kind]);
      control.dataset.animRobotAdd = kind;
      list.append(control);
    }
    box.append(list);
    // A robot that acts alone usually needs the player's hands off the controls meanwhile. Such a
    // clip cannot be skipped (its end state depends on the game): never `skippable` here.
    const lock = clip.cinematic?.lock ?? 'none';
    box.append(selectField('robot.lock', 'Commandes du joueur', lock, LOCKS, value => bench.changeClip(current => {
      if (value === 'none') { const rest = { ...current }; delete rest.cinematic; return rest; }
      return { ...current, cinematic: { lock: value, skippable: false } };
    }), 'Ce que le joueur peut encore faire pendant que l’animation joue.'));
    return box;
  }

  function row(clip: AnimationClip, track: RobotTrack, index: number) {
    const action = track.actions[index]!;
    const locked = track.locked === true;
    const chosen = bench.selection().get(track.id)?.has(index) === true;
    const line = el('div', { className: `anim-robot-row${chosen ? ' is-chosen' : ''}` });
    line.dataset.animRobotRow = String(index);
    line.dataset.do = action.do;
    line.title = `${ROBOT_LABELS[action.do]} : ${actionSummary(bench, action)}`;
    const when = numberInput(`robot.${index}.t`, action.t, { min: 0, max: clip.duration, step: 0.05, disabled: locked }, t => {
      const moved = { ...action, t: Math.max(0, Math.min(clip.duration, t)) };
      bench.changeClip(current => updateTrack(current, track.id, item => replaceItem(item, index, moved)));
    });
    when.title = 'Instant de l’action, en secondes de l’animation';
    const fields = el('div', { className: 'anim-robot-fields' });
    actionFields(bench, fields, track, index, locked, `robot.${index}`);
    if (action.do === 'goto' && !locked) {
      const to = (point: readonly number[] | undefined, what: string) => {
        if (!point) return bench.report(what);
        const next: RobotAction = { ...action, to: [round(point[0]!), round(point[2]!)] };
        bench.changeClip(current => updateTrack(current, track.id, item => replaceItem(item, index, next)), `Destination : X ${next.to[0]} · Z ${next.to[1]} m.`);
      };
      const centre = button('Centre de la vue', () => to(bench.session().edit.focusPoint, 'La vue n’a pas de point visé.'), 'La destination devient le point du sol que la vue regarde.');
      centre.dataset.animRobotHere = '';
      const chosenObject = button('Objet sélectionné', () => to(bench.selected()[0]?.position, 'Sélectionnez d’abord un objet dans la vue.'), 'La destination devient la place de l’objet sélectionné (le robot s’arrête devant s’il est solide).');
      const inView = button('Dans la vue', () => place(track, index), 'Puis un clic dans la vue : la destination devient le point du sol sous le pointeur (Échap : annuler).');
      inView.dataset.animRobotPick = String(index);
      inView.setAttribute('aria-pressed', String(placing?.track === track.id && placing.index === index));
      fields.append(el('div', { className: 'anim-row' }, inView, centre, chosenObject));
    }
    // The last action takes its track with it: said in the status line, undone by Ctrl+Z, no question asked.
    const last = track.actions.length === 1;
    const trash = iconButton(icon('trash'), 'Supprimer cette action', () => {
      if (bench.changeClip(current => deleteItems(current, new Map([[track.id, new Set([index])]])), last ? 'Dernière action supprimée : la piste « Robot » est partie avec elle (Ctrl+Z pour revenir).' : 'Action supprimée (Ctrl+Z pour revenir).')) bench.select(new Map());
    }, { disabled: locked, ...(last ? { title: 'Supprimer cette action : c’est la dernière, la piste « Robot » part avec elle (Ctrl+Z pour revenir)' } : {}) });
    line.append(
      el('label', { className: 'anim-robot-time', title: when.title }, when, el('span', {}, 's')),
      fields,
      el('div', { className: 'anim-robot-tools' },
        iconButton(icon('play'), 'Aller à cet instant', () => { bench.select(new Map([[track.id, new Set([index])]]), track.id); bench.seek(action.t); }),
        trash),
    );
    return line;
  }

  return {
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        const room = bench.room();
        if (!room) return;
        const clip = bench.clip();
        if (!clip) {
          const create = button('Nouvelle animation du robot', () => bench.createClip('robot'), 'Une animation avec sa piste « Robot », prête à recevoir des actions.');
          create.dataset.animRobotNew = '';
          create.classList.add('primary');
          root.append(el('div', { className: 'anim-robot-empty' }, hint('Aucune animation ouverte. Une animation du robot enchaîne ce que fait R-01 : aller à un point, regarder, réagir, actionner un objet.'), create));
          gestures.render(root);
          return;
        }
        const track = robotTrack(clip);
        const list = el('div', { className: 'anim-robot-list' });
        list.dataset.animRobotList = '';
        if (!track) list.append(hint(`« ${clip.label} » ne fait encore rien faire au robot. Choisissez une action à gauche : elle se place à la tête de lecture.`));
        else {
          list.append(el('h3', { className: 'anim-heading' }, `${track.actions.length} action(s) dans « ${clip.label} », dans l’ordre`));
          for (let index = 0; index < track.actions.length; index++) list.append(row(clip, track, index));
          list.append(hint('Le robot utilise ses vraies capacités : il roule, tourne et saute comme en jeu. Dans l’aperçu, un robot de substitution va droit à ses points ; « Tester » montre le vrai trajet.'));
        }
        root.append(palette(clip), list);
        gestures.render(root);
      });
    },
    rest: () => { placing?.stop(); gestures.rest(); },
    perform: gesture => gestures.perform(gesture),
    react: mood => gestures.react(mood),
  };
}
