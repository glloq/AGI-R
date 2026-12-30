import { actionSeconds, onlyStarter, timeAfter } from '../../content/animation/robot-after';
import { frontOf } from '../../content/animation/robot-start';
import { pickHit, hitHorizontal } from '../../runtime/editor-pick';
import { aimToward } from '../../runtime/head-sight';
import { AIM } from '../../runtime/robot-body';
import { addItem, addTrack, deleteItems, itemAt, replaceItem, trackId, updateTrack } from '../../content/animation/edit';
import type { MoodId } from '../../runtime/robot-mood';
import { ANIMATION_LIMITS, type AnimationClip, type AnimationTrack, type RobotAction } from '../../content/animation/schema';
import { button, el, hint } from '../dom';
import { icon } from '../icons';
import { iconButton, keepFocus, numberInput, selectField, tidy } from './fields';
import { ROBOT_HINTS, ROBOT_LABELS, actionFields, actionSummary, defaultAction } from './robot-actions';
import type { Panel, Workbench } from './workbench';
import { mountGestures, type GesturePanel } from './gesture-pane';
import { ports } from '../../content/room';
import { routeMarks, type RouteMark } from './guides';

type RobotTrack = Extract<AnimationTrack, { type: 'robot' }>;
/** The actions a click in the view can set: a destination, a look, the object actioned. */
type PickKind = 'goto' | 'look' | 'interact';
/** Actions made for one scene (the straitjacket, the turntable). */
const OF_HIS_BODY: ReadonlySet<RobotAction['do']> = new Set(['look', 'head', 'lamp', 'react', 'gesture', 'arms']);
const RARE: ReadonlySet<RobotAction['do']> = new Set(['straitjacket', 'jacket-tug', 'jacket-take', 'jacket-drop', 'carried']);
const LOCKS = [['none', 'Libres'], ['move', 'Déplacement et actions verrouillés'], ['all', 'Tout verrouillé (caméra comprise)']] as const;

/**
 * Pane « Robot » of the dock (docs/39 § 10.3): everything R-01 does in the open animation, in
 * order, each action with its settings beside it. One click adds an action at the play head;
 * the robot track is made when the animation has none. The data are the robot track's: the
 * timeline and the inspector show the same actions.
 */
export function mountRobot(root: HTMLElement, bench: Workbench): Panel & { readonly gestures: GesturePanel; rest(): void; perform(gesture: string): void; react(mood: MoodId): void } {
  const gestures = mountGestures(bench);
  let rareOpen = false;
  const robotTrack = (clip: AnimationClip | undefined) => clip?.tracks.find((track): track is RobotTrack => track.type === 'robot');
  const round = (value: number) => Math.round(value * 100) / 100;

  /** The animations an action was chosen for: their first reaction is then the author's own. */
  const begun = new Set<string>();
  /** Where the next action goes: in place of the starter reaction, else after the actions already there, never over one (docs/190). */
  function nextTime(clip: AnimationClip) {
    const track = robotTrack(clip);
    if (!track || (bench.time() === 0 && !begun.has(clip.id) && onlyStarter(track))) return bench.time();
    return timeAfter(track, bench.time(), bench.animations().gestures);
  }

  function add(kind: RobotAction['do']) {
    const clip = bench.clip();
    if (!clip) return;
    const track = robotTrack(clip);
    const t = nextTime(clip);
    if (t > ANIMATION_LIMITS.duration) return bench.report('Plus de place après la dernière action : déplacez la tête de lecture.');
    const made = defaultAction(bench, kind, t);
    if (typeof made === 'string') return bench.report(made);
    if (track) {
      if (track.locked) return bench.report('La piste « Robot » est verrouillée.');
      if (track.actions.length >= 32 && itemAt(track, t) < 0) return bench.report('Une piste « Robot » a au plus 32 actions.');
      const next = addItem(track, made);
      const longer = Math.max(clip.duration, t + actionSeconds(made, bench.animations().gestures));
      if (bench.changeClip(current => ({ ...updateTrack(current, track.id, () => next), duration: Math.min(ANIMATION_LIMITS.duration, round(longer)) }), `« ${ROBOT_LABELS[kind]} » ajoutée à ${tidy(t)} s.`)) {
        begun.add(clip.id);
        if (t !== bench.time()) bench.seek(t);
        bench.select(new Map([[track.id, new Set([itemAt(next, t)])]]), track.id);
      }
      return;
    }
    if (clip.tracks.length >= ANIMATION_LIMITS.tracks) return bench.report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes.`);
    const id = trackId(clip, 'robot');
    const fresh: RobotTrack = { id, type: 'robot', enabled: true, actions: [made] };
    if (bench.changeClip(current => addTrack(current, fresh), `Piste « Robot » créée : « ${ROBOT_LABELS[kind]} » à ${tidy(t)} s.`)) bench.select(new Map([[id, new Set([0])]]), id);
  }

  /** « Dans la vue » (an « Aller à ») or « Viser » (a « Regarder ») armed: the next click in the view sets it. */
  let placing: { track: string; index: number; kind: PickKind; stop(): void } | undefined;
  const TOOL_NAMES = { goto: 'Dans la vue', look: 'Viser', interact: 'Dans la vue' } as const;

  /**
   * « Dans la vue » and « Viser » (docs/39 § 10.3): the next click in the view sets this action from
   * the point under the pointer — the floor, or the object there (walls and ceilings cut away by the
   * camera are passed through). For an « Aller à », that point is its destination; for a
   * « Regarder », R-01's head turns towards it from where the robot stands then on its route (yaw
   * and pitch within the neck's travel, said when out of reach), and until the click its line of
   * sight follows the pointer (nothing written). One undo step. Échap or the button again: cancelled.
   */
  function place(track: RobotTrack, index: number, kind: PickKind) {
    const again = placing?.track === track.id && placing.index === index;
    placing?.stop();
    const name = TOOL_NAMES[kind];
    if (again) { bench.report(`${name} : annulé.`); bench.refresh(); return; }
    const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const onStage = (event: PointerEvent) => event.target instanceof HTMLCanvasElement && !!event.target.closest('.stage');
    /** The point under the pointer: an object (not cut away), else the floor. */
    const hitAt = (x: number, y: number) => {
      const session = bench.session();
      const { origin, direction } = session.edit.ray(x, y);
      const ray = [origin, direction].map(v => [v[0]!, v[1]!, v[2]!] as const);
      const cut = session.edit.cutaway;
      const floor = bench.room()?.spawn[1] ?? 0;
      const hit = pickHit({ entities: session.world.room.entities.filter(item => !cut.has(item.id)) }, ray[0]!, ray[1]!);
      return { entity: hit?.entity, point: hit?.point ?? hitHorizontal(ray[0]!, ray[1]!, floor) };
    };
    const pointAt = (x: number, y: number) => hitAt(x, y).point;
    /** The look that faces a point from where R-01 stands at this action (degrees, and whether it is out of reach). */
    const lookAt = (point: readonly number[]) => {
      const current = robotTrack(bench.clip());
      const { position: start, heading } = bench.robotStart();
      const mark = current && bench.room() ? routeMarks(start, current, undefined, heading, bench.room()?.robotScale).find(item => item.index === index) : undefined;
      if (!start || mark?.kind !== 'look') return undefined;
      const [yaw, pitch] = aimToward([mark.at[0], start[1], mark.at[1]], mark.heading * Math.PI / 180, mark.head, point, bench.room()?.robotScale);
      const degrees = (radians: number, bound: number) => Math.max(-bound, Math.min(bound, Math.round(radians * 180 / Math.PI)));
      const aim: [number, number] = [degrees(yaw, AIM.yaw * 180 / Math.PI), degrees(pitch, AIM.pitch * 180 / Math.PI)];
      return { aim, clamped: Math.abs(yaw) > AIM.yaw + 1e-9 || Math.abs(pitch) > AIM.pitch + 1e-9 };
    };
    let shown = '';
    const hover = (event: PointerEvent) => {
      if (kind !== 'look' || event.buttons !== 0 || !onStage(event)) return;
      const point = pointAt(event.clientX, event.clientY);
      const look = point && lookAt(point);
      if (!look || look.aim.join() === shown) return;
      shown = look.aim.join();
      bench.draftRoute({ index, aim: look.aim });
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || !onStage(event)) return;
      swallow(event);
      // The click that ends this press must not select an object in the view either.
      window.addEventListener('pointerup', swallow, { capture: true, once: true });
      window.addEventListener('click', swallow, { capture: true, once: true });
      placing?.stop();
      const { point, entity } = hitAt(event.clientX, event.clientY);
      // Read again: the track may have changed since the button was pressed.
      const current = robotTrack(bench.clip());
      const action = current?.id === track.id ? current.actions[index] : undefined;
      if (!point) bench.report(`${name} : rien sous le pointeur.`);
      else if (!current || action?.do !== kind) bench.report(`${name} : cette action « ${ROBOT_LABELS[kind]} » n’existe plus.`);
      else if (current.locked) bench.report('La piste « Robot » est verrouillée.');
      else if (action.do === 'goto') {
        const next: RobotAction = { ...action, to: [round(point[0]!), round(point[2]!)] };
        bench.changeClip(clip => updateTrack(clip, track.id, item => replaceItem(item, index, next)), `Destination : X ${next.to[0]} · Z ${next.to[1]} m.`);
      } else if (action.do === 'interact') {
        // The object under the pointer, if R-01 can action it (as the player with E).
        const usable = entity?.mechanism && ports[entity.mechanism.type].interactive ? bench.entity(entity.id) : undefined;
        if (!usable) bench.report(entity ? `« ${bench.entityLabel(entity.id)} » ne s’actionne pas : choisissez un bouton, un levier, un interrupteur…` : 'Dans la vue : cliquez un objet qui s’actionne.');
        else {
          const next: RobotAction = { ...action, entity: usable.id };
          bench.changeClip(clip => updateTrack(clip, track.id, item => replaceItem(item, index, next)), `R-01 actionnera « ${usable.label} ».`);
        }
      } else if (action.do === 'look') {
        const look = lookAt(point);
        if (look) {
          const next: RobotAction = { ...action, yaw: look.aim[0], pitch: look.aim[1] };
          bench.changeClip(clip => updateTrack(clip, track.id, item => replaceItem(item, index, next)),
            `R-01 regarde ce point : tête tournée de ${look.aim[0]}°, levée de ${look.aim[1]}°${look.clamped ? ' (au bout de sa course : le point est hors de portée)' : ''}.`);
        }
      }
      bench.refresh();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      swallow(event);
      placing?.stop();
      bench.report(`${name} : annulé.`);
      bench.refresh();
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointermove', hover, { capture: true });
    window.addEventListener('keydown', keydown, { capture: true });
    placing = {
      track: track.id, index, kind,
      stop: () => {
        window.removeEventListener('pointerdown', down, { capture: true });
        window.removeEventListener('pointermove', hover, { capture: true });
        window.removeEventListener('keydown', keydown, { capture: true });
        if (kind === 'look') bench.draftRoute(undefined);
        placing = undefined;
      },
    };
    bench.report(kind === 'goto' ? 'Dans la vue : cliquez l’endroit où R-01 doit aller (Échap : annuler).' : kind === 'interact' ? 'Dans la vue : cliquez l’objet que R-01 doit actionner (Échap : annuler).' : 'Viser : cliquez ce que R-01 doit regarder ; sa ligne de visée suit le pointeur (Échap : annuler).');
    bench.refresh();
  }

  /**
   * The route dragged in the view (docs/39 § 10.3): while the pane is shown, a press on the post or
   * the cross of an « Aller à » destination drags it over the floor; a press on the tip of a « Se
   * tourner » arrow turns it (by 5°, Ctrl: 1°). The route follows the pointer (nothing written), the
   * release writes (one undo step), Échap gives it back. A press elsewhere moves the camera as
   * usual. Removed when the pane is left.
   */
  let dragging: (() => void) | undefined;
  function dragDestinations() {
    if (dragging) return;
    const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const onStage = (event: PointerEvent) => event.target instanceof HTMLCanvasElement && !!event.target.closest('.stage');
    /**
     * The mark under the pointer, within 12 px on the screen: the post or the cross of an « Aller à »
     * destination, or the tip of a « Se tourner » arrow.
     */
    const markAt = (x: number, y: number) => {
      const track = robotTrack(bench.clip());
      const { position: start, heading } = bench.robotStart();
      if (!track || !bench.room() || !track.enabled || track.locked || !bench.aid('paths')) return undefined;
      const edit = bench.session().edit;
      const project = edit.project;
      // A mark behind the camera would project mirrored onto the screen: not taken.
      const { position: eye, target } = edit.cameraPose;
      const forward = [target[0]! - eye[0]!, target[1]! - eye[1]!, target[2]! - eye[2]!];
      const ahead = ([px, pz]: readonly [number, number]) => (px - eye[0]!) * forward[0]! + (0.03 - eye[1]!) * forward[1]! + (pz - eye[2]!) * forward[2]! > 0;
      /** Screen distance from the pointer to a segment between two room points. */
      const near = (a: readonly [number, number, number], b: readonly [number, number, number]) => {
        const p = project(a);
        const q = project(b);
        const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
        const along = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(x - p[0] - dx * along, y - p[1] - dy * along);
      };
      let best: RouteMark | undefined;
      let distance = 12;
      for (const mark of routeMarks(start, track, undefined, heading, bench.room()?.robotScale)) {
        if (mark.kind === 'look' || mark.kind === 'interact') continue;
        const spot = mark.kind === 'goto' ? mark.at : mark.tip;
        if (!ahead(spot)) continue;
        const d = mark.kind === 'goto' ? near([spot[0], 0.03, spot[1]], [spot[0], 0.45, spot[1]]) : near([spot[0], 0.03, spot[1]], [spot[0], 0.03, spot[1]]);
        // An arrow's tip wins a tie: it often stands on the destination it turns at.
        if (d < distance || (d === distance && mark.kind === 'turn')) { distance = d; best = mark; }
      }
      return best && { track, mark: best };
    };
    /** The floor point under the pointer (the plane the route is drawn on). */
    const floorAt = (x: number, y: number) => {
      const { origin, direction } = bench.session().edit.ray(x, y);
      const point = hitHorizontal([origin[0]!, origin[1]!, origin[2]!], [direction[0]!, direction[1]!, direction[2]!], 0.03);
      return point ? [round(point[0]!), round(point[2]!)] as [number, number] : undefined;
    };
    let drag: { track: string; mark: RouteMark; to?: [number, number]; heading?: number } | undefined;
    const hover = (value: number | undefined) => {
      const list = root.querySelector<HTMLElement>('[data-anim-robot-list]');
      if (!list) return;
      if (value === undefined) delete list.dataset.animRobotHover; else list.dataset.animRobotHover = String(value);
    };
    const end = () => { drag = undefined; delete root.dataset.animRobotDragging; bench.draftRoute(undefined); };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || placing || !onStage(event)) return;
      const found = markAt(event.clientX, event.clientY);
      if (!found) return;
      swallow(event);
      window.addEventListener('click', swallow, { capture: true, once: true });
      drag = { track: found.track.id, mark: found.mark };
      root.dataset.animRobotDragging = String(found.mark.index);
    };
    const move = (event: PointerEvent) => {
      if (!drag) {
        if (event.buttons === 0 && onStage(event)) hover(markAt(event.clientX, event.clientY)?.mark.index);
        return;
      }
      swallow(event);
      const to = floorAt(event.clientX, event.clientY);
      if (!to) return;
      if (drag.mark.kind === 'goto') {
        drag.to = to;
        bench.draftRoute({ index: drag.mark.index, to });
        return;
      }
      // The heading that faces the pointer from where the robot stands: by 5° (Ctrl: by 1°).
      const [x, z] = drag.mark.at;
      if (Math.hypot(to[0] - x, to[1] - z) < 0.05) return;
      const step = event.ctrlKey || event.metaKey ? 1 : 5;
      const degrees = Math.round(Math.atan2(-(to[0] - x), -(to[1] - z)) * 180 / Math.PI / step) * step;
      drag.heading = degrees === -180 ? 180 : degrees;
      bench.draftRoute({ index: drag.mark.index, heading: drag.heading });
    };
    const up = (event: PointerEvent) => {
      if (!drag) return;
      swallow(event);
      const { track: id, mark: { index }, to, heading } = drag;
      end();
      const track = robotTrack(bench.clip());
      const action = track?.id === id ? track.actions[index] : undefined;
      let next: RobotAction | undefined;
      let message = '';
      if (action?.do === 'goto' && to && (to[0] !== action.to[0] || to[1] !== action.to[1])) {
        next = { ...action, to };
        message = `Destination : X ${to[0]} · Z ${to[1]} m.`;
      } else if (action?.do === 'turn' && heading !== undefined && heading !== action.heading) {
        next = { ...action, heading };
        message = `Cap : ${heading}°.`;
      }
      if (next && bench.changeClip(clip => updateTrack(clip, id, item => replaceItem(item, index, next)), message)) bench.select(new Map([[id, new Set([index])]]), id);
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !drag) return;
      swallow(event);
      end();
      bench.report('Trajet : rien changé.');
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

  /** In a narrow panel the gestures are below the actions: one click goes to either (FINITION-9). */
  function jump() {
    const to = (selector: string) => () => root.querySelector(selector)?.scrollIntoView({ block: 'start' });
    const actions = button('Actions', to('.anim-robot-palette'), 'Ce que R-01 fait dans l’animation ouverte');
    const own = button(`Gestes de R-01 (${bench.animations().gestures?.length ?? 0})`, to('.anim-gestures'), 'Composer un geste : tête, bras, mains, jambes');
    actions.dataset.animRobotJump = 'actions';
    own.dataset.animRobotJump = 'gestures';
    return el('div', { className: 'anim-robot-jump', role: 'group' }, actions, own);
  }

  function palette(clip: AnimationClip) {
    const box = el('div', { className: 'anim-robot-palette' });
    box.append(el('h3', { className: 'anim-heading' }, `Ajouter à ${tidy(nextTime(clip))} s`));
    const list = el('div', { className: 'anim-robot-kinds' });
    // FINITION-9: what serves one scene only waits, folded, under what every level uses.
    const rare = el('details', { className: 'anim-more' });
    rare.dataset.animRobotRare = '';
    rare.open = rareOpen;
    rare.ontoggle = () => { rareOpen = rare.open; };
    const rareList = el('div', { className: 'anim-robot-kinds' });
    rare.append(el('summary', { title: 'Camisole de R-01, plateau tournant' }, 'Actions plus rares'), rareList);
    for (const [kind, label] of Object.entries(ROBOT_LABELS) as [RobotAction['do'], string][]) {
      const control = button(label, () => add(kind), ROBOT_HINTS[kind]);
      control.dataset.animRobotAdd = kind;
      // « Personnages »: what takes him somewhere, or acts on the level, is set in « Animer ».
      if (bench.robotVisit && !OF_HIS_BODY.has(kind)) continue;
      (RARE.has(kind) ? rareList : list).append(control);
    }
    box.append(list, ...(bench.robotVisit ? [] : [rare]));
    // A robot that acts alone usually needs the player's hands off the controls meanwhile. Such a
    // clip cannot be skipped (its end state depends on the game): never `skippable` here.
    const lock = clip.cinematic?.lock ?? 'none';
    box.append(selectField('robot.lock', 'Commandes du joueur', lock, LOCKS, value => bench.changeClip(current => {
      if (value === 'none') { const rest = { ...current }; delete rest.cinematic; return rest; }
      return { ...current, cinematic: { lock: value, skippable: false } };
    }), 'Ce que le joueur peut encore faire pendant que l’animation joue.'));
    box.append(startBox(clip));
    return box;
  }

  /**
   * « Départ supposé » (docs/39 § 10.3): where R-01 is when this animation starts, for the route in
   * the view and the checks of the diagnostic; the game starts it from wherever R-01 is. The room's
   * start until the author sets it (one step each).
   */
  function startBox(clip: AnimationClip) {
    const start = bench.robotStart();
    const wrap = el('div', { className: 'anim-robot-start' });
    wrap.dataset.animRobotStart = start.assumed ? 'clip' : 'room';
    const set = (at: readonly [number, number], heading: number, text: string) => bench.changeClip(current => ({ ...current, robotFrom: { at: [round(at[0]), round(at[1])], heading: Math.round(heading) } }), text);
    const [x, , z] = start.position;
    const fieldX = numberInput('robot.from.x', x, { min: -100, max: 100, step: 0.05 }, value => set([value, z], start.heading, `Départ supposé : X ${tidy(round(value))} · Z ${tidy(z)} m.`));
    const fieldZ = numberInput('robot.from.z', z, { min: -100, max: 100, step: 0.05 }, value => set([x, value], start.heading, `Départ supposé : X ${tidy(x)} · Z ${tidy(round(value))} m.`));
    const fieldHeading = numberInput('robot.from.heading', start.heading, { min: -360, max: 360, step: 5 }, value => set([x, z], value, `Départ supposé : cap ${Math.round(value)}°.`));
    fieldHeading.title = 'Cap de R-01 au départ (0° : vers −Z ; 90° : vers −X), comme « Se tourner »';
    const centre = button('Point visé', () => {
      const point = bench.session().edit.focusPoint;
      if (!point) return bench.report('La vue n’a pas de point visé.');
      set([point[0]!, point[2]!], start.heading, `Départ supposé : X ${tidy(round(point[0]!))} · Z ${tidy(round(point[2]!))} m (centre de la vue).`);
    }, 'R-01 part du point du sol au centre de la vue.');
    centre.dataset.animRobotFrom = 'view';
    // In front of the object, on the side of the room's start, facing it: where R-01 stands to press a button.
    const object = button('Devant l’objet', () => {
      const chosen = bench.selected()[0];
      const room = bench.room();
      if (!chosen || !room) return bench.report('Sélectionnez d’abord un objet dans la vue.');
      const { at, heading: facing } = frontOf(chosen, room.spawn);
      set(at, facing, `Départ supposé : devant « ${chosen.label} », tourné vers lui.`);
    }, 'R-01 part devant l’objet sélectionné (du côté du départ du niveau), tourné vers lui : là où il se tient pour actionner un bouton.');
    object.dataset.animRobotFrom = 'object';
    const reset = button('Celui du niveau', () => bench.changeClip(current => { const rest = { ...current }; delete rest.robotFrom; return rest; }, 'Départ supposé : le départ du niveau.'),
      'R-01 part du point de départ du niveau, cap 0°, comme au lancement du niveau.');
    reset.dataset.animRobotFrom = 'room';
    reset.disabled = !start.assumed;
    wrap.append(
      el('h3', { className: 'anim-heading' }, 'Départ supposé'),
      el('div', { className: 'anim-row' }, el('label', {}, 'X ', fieldX), el('label', {}, 'Z ', fieldZ), el('label', {}, 'Cap ', fieldHeading)),
      el('div', { className: 'anim-row' }, centre, object, reset),
    );
    // Started by a signal, never at the level's start: R-01 may well be elsewhere.
    if (!start.assumed && !clip.autoplay) wrap.append(hint('Cette animation n’est pas lancée au départ du niveau : R-01 sera peut-être ailleurs. Le trajet et les remarques partent du départ du niveau tant que vous ne réglez pas ce départ.'));
    else wrap.append(hint('Pour le trajet dessiné et les remarques du diagnostic seulement : en jeu, R-01 part d’où il se trouve.'));
    return wrap;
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
      const inView = button('Dans la vue', () => place(track, index, 'goto'), 'Puis un clic dans la vue : la destination devient le point du sol sous le pointeur (Échap : annuler).');
      inView.dataset.animRobotPick = String(index);
      inView.setAttribute('aria-pressed', String(placing?.track === track.id && placing.index === index));
      fields.append(el('div', { className: 'anim-row' }, inView, centre, chosenObject));
    }
    if (action.do === 'interact' && !locked) {
      const pick = button('Dans la vue', () => place(track, index, 'interact'), 'Puis un clic dans la vue sur l’objet que R-01 doit actionner (Échap : annuler).');
      pick.dataset.animRobotObject = String(index);
      pick.setAttribute('aria-pressed', String(placing?.track === track.id && placing.index === index));
      fields.append(el('div', { className: 'anim-row' }, pick));
    }
    if (action.do === 'look' && !locked) {
      const aim = button('Viser', () => place(track, index, 'look'), 'Puis un clic dans la vue : R-01 tourne la tête vers ce point, depuis l’endroit où il se tient sur son trajet (Échap : annuler).');
      aim.dataset.animRobotAim = String(index);
      aim.setAttribute('aria-pressed', String(placing?.track === track.id && placing.index === index));
      fields.append(el('div', { className: 'anim-row' }, aim));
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
    gestures,
    render() {
      dragDestinations();
      keepFocus(root, () => {
        root.replaceChildren();
        const room = bench.room();
        if (!room) return;
        const clip = bench.clip();
        // « Personnages », a gesture of its body: its own pane, nothing of an animation.
        if (!clip && bench.robotVisit) return gestures.render(root);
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
          list.append(bench.robotVisit ? hint('Ici, son corps seul. Pour le faire aller quelque part ou agir sur le niveau : « Animer ».') : hint('Le robot utilise ses vraies capacités : il roule, tourne et saute comme en jeu. Dans l’aperçu, un robot de substitution va droit à ses points ; « Tester » montre le vrai trajet.'));
        }
        root.append(jump(), palette(clip), list);
        gestures.render(root);
      });
    },
    rest: () => { placing?.stop(); dragging?.(); gestures.rest(); },
    perform: gesture => gestures.perform(gesture),
    react: mood => gestures.react(mood),
  };
}
