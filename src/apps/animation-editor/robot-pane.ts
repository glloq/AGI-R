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

  /**
   * Destinations dragged in the view (docs/39 § 10.3): while the pane is shown, a press on the post
   * or the cross of an « Aller à » destination drags it over the floor; the route follows the
   * pointer (nothing written), the release writes it (one undo step), Échap gives it back. A press
   * elsewhere moves the camera as usual. Removed when the pane is left.
   */
  let dragging: (() => void) | undefined;
  function dragDestinations() {
    if (dragging) return;
    const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const onStage = (event: PointerEvent) => event.target instanceof HTMLCanvasElement && !!event.target.closest('.stage');
    /** The « Aller à » whose post or cross is under the pointer (within 12 px on the screen). */
    const destinationAt = (x: number, y: number) => {
      const track = robotTrack(bench.clip());
      if (!track || !track.enabled || track.locked || !bench.aid('paths')) return undefined;
      const edit = bench.session().edit;
      const project = edit.project;
      // A destination behind the camera would project mirrored onto the screen: not taken.
      const { position: eye, target } = edit.cameraPose;
      const forward = [target[0]! - eye[0]!, target[1]! - eye[1]!, target[2]! - eye[2]!];
      const ahead = (x: number, z: number) => (x - eye[0]!) * forward[0]! + (0.03 - eye[1]!) * forward[1]! + (z - eye[2]!) * forward[2]! > 0;
      let best: number | undefined;
      let distance = 12;
      track.actions.forEach((action, index) => {
        if (action.do !== 'goto' || !ahead(action.to[0], action.to[1])) return;
        const foot = project([action.to[0], 0.03, action.to[1]]);
        const top = project([action.to[0], 0.45, action.to[1]]);
        // Distance to the post, from its foot to its top.
        const [dx, dy] = [top[0] - foot[0], top[1] - foot[1]];
        const along = Math.max(0, Math.min(1, ((x - foot[0]) * dx + (y - foot[1]) * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(x - foot[0] - dx * along, y - foot[1] - dy * along);
        if (d <= distance) { distance = d; best = index; }
      });
      return best === undefined ? undefined : { track, index: best };
    };
    /** The floor point under the pointer (the plane the route is drawn on). */
    const floorAt = (x: number, y: number) => {
      const { origin, direction } = bench.session().edit.ray(x, y);
      const point = hitHorizontal([origin[0]!, origin[1]!, origin[2]!], [direction[0]!, direction[1]!, direction[2]!], 0.03);
      return point ? [round(point[0]!), round(point[2]!)] as [number, number] : undefined;
    };
    let drag: { track: string; index: number; to?: [number, number] } | undefined;
    const hover = (value: number | undefined) => {
      const list = root.querySelector<HTMLElement>('[data-anim-robot-list]');
      if (!list) return;
      if (value === undefined) delete list.dataset.animRobotHover; else list.dataset.animRobotHover = String(value);
    };
    const end = () => { drag = undefined; delete root.dataset.animRobotDragging; bench.draftRoute(undefined); };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || placing || !onStage(event)) return;
      const found = destinationAt(event.clientX, event.clientY);
      if (!found) return;
      swallow(event);
      window.addEventListener('click', swallow, { capture: true, once: true });
      drag = { track: found.track.id, index: found.index };
      root.dataset.animRobotDragging = String(found.index);
    };
    const move = (event: PointerEvent) => {
      if (!drag) {
        if (event.buttons === 0 && onStage(event)) hover(destinationAt(event.clientX, event.clientY)?.index);
        return;
      }
      swallow(event);
      const to = floorAt(event.clientX, event.clientY);
      if (!to) return;
      drag.to = to;
      bench.draftRoute({ index: drag.index, to });
    };
    const up = (event: PointerEvent) => {
      if (!drag) return;
      swallow(event);
      const { track: id, index, to } = drag;
      end();
      const track = robotTrack(bench.clip());
      const action = track?.id === id ? track.actions[index] : undefined;
      if (!to || action?.do !== 'goto' || (to[0] === action.to[0] && to[1] === action.to[1])) return;
      const next: RobotAction = { ...action, to };
      if (bench.changeClip(clip => updateTrack(clip, id, item => replaceItem(item, index, next)), `Destination : X ${to[0]} · Z ${to[1]} m.`)) bench.select(new Map([[id, new Set([index])]]), id);
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !drag) return;
      swallow(event);
      end();
      bench.report('Destination : rien changé.');
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointermove', move, { capture: true });
    window.addEventListener('pointerup', up, { capture: true });
    window.addEventListener('keydown', keydown, { capture: true });
    dragging = () => {
      window.removeEventListener('pointerdown', down, { capture: true });
      window.removeEventListener('pointermove', move, { capture: true });
      window.removeEventListener('pointerup', up, { capture: true });
      window.removeEventListener('keydown', keydown, { capture: true });
      if (drag) end();
      hover(undefined);
      dragging = undefined;
    };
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
      dragDestinations();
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
    rest: () => { placing?.stop(); dragging?.(); gestures.rest(); },
    perform: gesture => gestures.perform(gesture),
    react: mood => gestures.react(mood),
  };
}
