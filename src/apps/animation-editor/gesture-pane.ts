import { gestureFromLibrary, type GestureRecord } from '../../content/animation/gesture-library';
import { deleteKeptGesture, listKeptGestures, storeGesture } from '../../loading/gesture-store';
import { GESTURE_LIMITS, GESTURE_VOLUME, gestureChannels, gestureDuration, type GestureChannelId, type GestureKey, type RobotGesture } from '../../content/animation/gesture';
import { addGesture, copyArm, dragPose, duplicateGesture, gestureForm, gestureTemplates, gestureUses, insertGestureKey, keyPose, mirrorGesture, mirrorLabel, retimeGesture, setKeyChannel, updateGesture, withPose, type PosePart } from '../../content/animation/gesture-edit';
import { animationCues } from '../../content/animation/cues';
import { pickHit, hitHorizontal } from '../../runtime/editor-pick';
import { aimToward } from '../../runtime/head-sight';
import type { RobotModeId } from '../../content/robot-modes';
import { robotDimensions } from '../../runtime/robot';
import { gestureCurves, gesturePose, gestureSounds } from '../../runtime/robot-gesture';
import { MOOD_DURATIONS, moodPose, type MoodId } from '../../runtime/robot-mood';
import { CurveFocus, curveGraph, type GraphPoint } from '../curve-graph';
import { button, el, hint } from '../dom';
import { GESTURE_PREFS_KEY, KeptPrefs } from '../kept-prefs';
import { download } from '../layout';
import { exportLibrary } from '../../content/animation/edit';
import { importAnimationFile } from './library-import';
import { icon } from '../icons';
import { iconButton, numberInput, selectInput, textField, tidy } from './fields';
import { moodGesture, moodSide, standingOnly } from '../../content/robot-moods';
import { standingPose, standingSeconds } from '../../runtime/standing-moods';
import type { Workbench } from './workbench';

/**
 * « Gestes » of the pane « Robot » (docs/36 § 12): the author's gestures of R-01, made of key
 * poses of its own joints — head, neck, hull, tracks, arms, hands, legs. A slider shows its pose on the robot in the
 * view at once; releasing it writes the key (one undo step). « Jouer » plays the gesture on the
 * robot at the view's rate (20 images a second), with the sounds of its keys, then shows the chosen
 * key again. The gestures
 * belong to the room: animations (action « Geste ») and reactions play them.
 *
 * Tools of an animator (docs/36 § 12.7): a time slider shows the pose between the keys; a gesture
 * is duplicated, mirrored left to right, made faster or slower as a whole; a key's pose is copied,
 * pasted on another key, or put back at rest. Each change is one undo step.
 */
export interface GesturePanel {
  /** Appends the section to `root` (called by the pane on each render). */
  render(root: HTMLElement): void;
  /** Puts R-01 back at rest in the view (the pane is left, the atelier closed). */
  rest(): void;
  /** Plays a gesture of the room on R-01 (asked by the previewed animation), then rest. */
  perform(id: string): void;
  /** Plays one of R-01's moods (« Réagir » of the previewed animation, docs/36 § 12.8), then rest. */
  react(mood: MoodId): void;
  /** « Personnages »: the shape of R-01 looked at (« Ses formes »), at rest too, until the pane is left; none: the level's, or what a gesture needs. */
  stand(shape: RobotModeId | undefined): void;
  /** « Personnages »: the gesture and the key shown (none: R-01 at rest), and those shown now. */
  open(id: string | undefined, key?: number): void;
  readonly at: { readonly id: string | undefined; readonly key: number };
  /** Plays any gesture once, in the level or not, then shows the key chosen again. */
  demo(gesture: RobotGesture): void;
  /** The shape a gesture is seen in, and R-01 put in a pose of it: for the pictures of its steps. */
  shapeOf(gesture: RobotGesture): RobotModeId;
  picture(gesture: RobotGesture, seconds: number): void;
  /** The part of R-01 under the pointer; undefined: beside it, or « Poser » has the view. */
  partAt(x: number, y: number): PosePart | undefined;
  /** A pose being set by a slider: shown, not written. */
  pose(gesture: RobotGesture, key: number): void;
}

const GROUPS = [['head', 'Tête et cou'], ['hull', 'Coque'], ['tracks', 'Chenilles'], ['leftArm', 'Bras et main gauches'], ['rightArm', 'Bras et main droits'], ['legs', 'Jambes']] as const;
/** Folded until a key uses them: the other groups are enough for most gestures. */
const FOLDED_GROUPS: ReadonlySet<string> = new Set(['leftArm', 'rightArm', 'legs']);
const FORMS = [['', 'Forme : selon le geste'], ['compact', 'Forme : tank compact'], ['tall', 'Forme : tank debout'], ['humanoid', 'Forme : humanoïde']] as const;
/** One colour per channel for the curves, in the channels' order (head warm, hull cool, tracks green, arms pink then violet, legs brown). */
const CURVE_COLORS: Readonly<Record<GestureChannelId, string>> = {
  yaw: '#e8a25c', headPitch: '#e0d06a', headRoll: '#e57b7b', neck: '#c79be0', eyes: '#7fe0ff',
  lift: '#6fb7e8', pitch: '#7fd6d0', roll: '#9aa8f0', shift: '#5f8fd0',
  leftLift: '#8fd47a', leftPitch: '#c2e07a', rightLift: '#5fc08f', rightPitch: '#a6d9a0',
  leftRaise: '#f08fb0', leftOpen: '#f5b0c8', leftElbow: '#e0709a', leftReach: '#f7c6d9', leftWrist: '#d9588a', leftHand: '#ffd9e6',
  rightRaise: '#b48cf0', rightOpen: '#cbb0f5', rightElbow: '#9a6fe0', rightReach: '#dcc6f7', rightWrist: '#8558d9', rightHand: '#e9dcff',
  knees: '#d9b38c', leftFoot: '#c99a6b', leftStep: '#e6cba8', rightFoot: '#b5835a', rightStep: '#f0dcc0',
};

/** Preview speeds of « Jouer » (the game always plays a gesture at its own pace). */
export const GESTURE_SPEEDS = [1, 0.5, 0.25] as const;

/**
 * Where the preview of a gesture is after `elapsed` real seconds: slowed by `speed`, and, when
 * `loop`, started again at its end (each turn plays its last instant). `turn` counts the ends
 * reached, so the sounds of the keys are heard again on each turn.
 */
export function playbackTime(elapsed: number, length: number, speed: number, loop: boolean): { seconds: number; done: boolean; turn: number } {
  const played = Math.max(0, elapsed) * speed;
  if (!(length > 0)) return { seconds: 0, done: true, turn: 0 };
  if (!loop) return { seconds: Math.min(played, length), done: played >= length, turn: 0 };
  const turn = Math.floor(played / length);
  return { seconds: played - turn * length, done: false, turn };
}

export function mountGestures(bench: Workbench): GesturePanel {
  let chosen: string | undefined;
  let key = 0;
  /** The template of the next « Nouveau geste » (kept across the pane's renders). */
  let template: string = gestureTemplates[0]!.id;
  let playing: ReturnType<typeof setInterval> | undefined;
  /**
   * Preview speed of « Jouer » (1, 0.5, 0.25) and whether it plays again from the start: kept by
   * the browser from one visit to the next, with « Pelure » (docs/36 § 12.7).
   */
  const prefs = new KeptPrefs(GESTURE_PREFS_KEY);
  const keptSpeed = prefs.number('speed', 1);
  let speed: number = GESTURE_SPEEDS.some(value => value === keptSpeed) ? keptSpeed : 1;
  let looping = prefs.flag('loop', false);
  /** The « Jouer » button of the current render: it shows whether a preview is playing. */
  let playControl: HTMLButtonElement | undefined;
  /** A key's pose copied by « Copier la pose » (kept while the atelier is open, across gestures). */
  let copied: ReturnType<typeof keyPose> | undefined;
  /** The play head of the key strip (rebuilt by each render) and the seconds its width spans. */
  let head: HTMLElement | undefined;
  let span = 1;
  /** The curves' play head (rebuilt by each render), and the one channel shown alone, if any. */
  let curveHead: ((seconds: number | undefined) => void) | undefined;
  let solo: GestureChannelId | undefined;
  /** « Viser » armed: the next click in the view sets where the chosen key's head looks. Ends it. */
  let aiming: (() => void) | undefined;

  /**
   * « Viser » (docs/36 § 12.7): the next click in the view — on an object, else on the floor —
   * turns the chosen key's head towards that point (yaw and pitch, from R-01's eye at the key's
   * neck height, within the head's travel). One undo step. Échap or the button again: cancelled.
   * Until the click, the head follows the pointer over the view (the pose shown, nothing written).
   */
  function aim(gesture: RobotGesture, index: number) {
    if (aiming) { aiming(); showKey(gestures().find(item => item.id === gesture.id), index); bench.report('Viser : annulé.'); bench.refresh(); return; }
    posing?.();
    const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const onStage = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : undefined;
      return target instanceof HTMLCanvasElement && !!target.closest('.stage');
    };
    /** Where the head of the key looks for a pointer: the point under it, the angles, or why not. */
    const aimAt = (x: number, y: number) => {
      const session = bench.session();
      const world = session.world;
      const { origin, direction } = session.edit.ray(x, y);
      const ray = [origin, direction].map(v => [v[0]!, v[1]!, v[2]!] as const);
      // Walls and ceiling cut away by the camera are not aimed at (what is behind them is).
      const cut = session.edit.cutaway;
      const point = pickHit({ entities: world.room.entities.filter(item => !cut.has(item.id)) }, ray[0]!, ray[1]!)?.point ?? hitHorizontal(ray[0]!, ray[1]!, world.player[1]!);
      if (!point) return 'Viser : rien sous le pointeur.';
      // Read again: the pane may have changed the gesture since « Viser » was pressed.
      const keys = gestures().find(item => item.id === gesture.id)?.keys;
      const at = keys?.[index];
      if (!keys || !at) return 'Viser : cette clé n’existe plus.';
      const head = world.body.head + ((at.neck ?? 0) + (at.lift ?? 0)) / 100;
      const [yaw, pitch] = aimToward(world.player, world.heading, head, point, world.size.scale);
      // The key adds to the robot's own aim (at rest: none).
      const degrees = (radians: number, base: number, bound: number) => {
        const value = Math.round((radians - base) * 180 / Math.PI);
        return { value: Math.max(-bound, Math.min(bound, value)), clamped: Math.abs(value) > bound };
      };
      return { keys, at, turn: degrees(yaw, world.body.aim[0], 90), lift: degrees(pitch, world.body.aim[1], 35) };
    };
    // Before the click, the head follows the pointer (the key's pose shown, nothing written).
    let shown = '';
    const hover = (event: PointerEvent) => {
      if (event.buttons !== 0 || !onStage(event)) return;
      const found = aimAt(event.clientX, event.clientY);
      if (typeof found === 'string') return;
      const label = `${found.turn.value},${found.lift.value}`;
      if (label === shown) return;
      shown = label;
      const keys = found.keys.map((k, i) => (i === index ? { ...k, yaw: found.turn.value || undefined, headPitch: found.lift.value || undefined } : k));
      show(gesturePose({ keys }, found.at.t), { keys });
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || !onStage(event)) return;
      swallow(event);
      // The click that ends this press must not select an object in the view either.
      window.addEventListener('pointerup', swallow, { capture: true, once: true });
      window.addEventListener('click', swallow, { capture: true, once: true });
      aiming?.();
      const found = aimAt(event.clientX, event.clientY);
      if (typeof found === 'string') { showKey(gestures().find(item => item.id === gesture.id), index); bench.report(found); bench.refresh(); return; }
      const { at, turn, lift } = found;
      const written = save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, yaw: turn.value || undefined, headPitch: lift.value || undefined } : k)) })),
        `R-01 regarde ce point à ${tidy(at.t)} s : tête tournée de ${turn.value}°, levée de ${lift.value}°${turn.clamped || lift.clamped ? ' (au bout de sa course : le point est hors de portée)' : ''}.`);
      if (written) key = index;
      bench.refresh();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      swallow(event);
      aiming?.();
      showKey(gestures().find(item => item.id === gesture.id), index);
      bench.report('Viser : annulé.');
      bench.refresh();
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointermove', hover, { capture: true });
    window.addEventListener('keydown', keydown, { capture: true });
    aiming = () => {
      window.removeEventListener('pointerdown', down, { capture: true });
      window.removeEventListener('pointermove', hover, { capture: true });
      window.removeEventListener('keydown', keydown, { capture: true });
      aiming = undefined;
    };
    bench.report('Viser : cliquez dans la vue l’endroit que R-01 doit regarder à cette clé (Échap : annuler).');
    bench.refresh();
  }
  /** « Poser » armed: drags on R-01 in the view pose the chosen key. Ends it. */
  let posing: (() => void) | undefined;
  const PART_NAMES: Record<PosePart, string> = { head: 'la tête', hull: 'la coque', left: 'la chenille gauche', right: 'la chenille droite', leftHand: 'la main gauche', rightHand: 'la main droite', leftFoot: 'le pied gauche', rightFoot: 'le pied droit' };

  /** The part of R-01 nearest the pointer on the screen, if the pointer is on R-01. */
  const robotPartAt = (x: number, y: number, at?: GestureKey): { part: PosePart; facing: number } | undefined => {
    const session = bench.session();
    const world = session.world;
    const { scale } = world.size;
    const [px, py, pz] = world.player as readonly number[] as [number, number, number];
    const right = [Math.cos(world.heading), 0, -Math.sin(world.heading)] as const;
    const neck = ((at?.neck ?? 0) + (at?.lift ?? 0)) / 100;
    const point = (side: number, height: number) => session.edit.project([px + right[0] * side * scale, py + height * scale, pz + right[2] * side * scale]);
    const anchors: [PosePart, readonly [number, number]][] = [
      ['head', point(0, robotDimensions.eyeHeight + world.body.head + neck)],
      ['hull', point(0, world.body.mode === 'humanoid' ? 0.42 : 0.2)],
      // Standing, the foot is what moves, the track with it.
      [world.body.mode === 'humanoid' ? 'leftFoot' : 'left', point(-0.15, 0.05)],
      [world.body.mode === 'humanoid' ? 'rightFoot' : 'right', point(0.15, 0.05)],
    ];
    if (world.body.mode !== 'compact') for (const [part, side] of [['leftHand', 'L'], ['rightHand', 'R']] as const) {
      const hand = session.edit.robotHand(side);
      if (hand) anchors.push([part, session.edit.project(hand)]);
    }
    const centre = anchors[1]![1];
    const head = anchors[0]![1];
    // Within about R-01's size on the screen.
    const reach = Math.max(24, Math.hypot(head[0] - centre[0], head[1] - centre[1]) * 0.9);
    let best: PosePart | undefined;
    let distance = reach;
    for (const [part, [ax, ay]] of anchors) {
      // A hand is small, over the rest: only close to it.
      const d = Math.hypot(ax - x, ay - y) * (part.endsWith('Hand') ? 2 : 1);
      if (d <= distance) { distance = d; best = part; }
    }
    if (!best) return undefined;
    // R-01's right on the screen: a drag to it moves to the robot's right, whichever way it faces.
    const facing = Math.sign(anchors[3]![1][0] - anchors[2]![1][0]) || 1;
    return { part: best, facing };
  };

  /**
   * « Poser » (docs/36 § 12.7): while armed, a drag that starts on R-01 in the view poses the
   * chosen key — on the head (turn, lift; Maj: lean, neck), the hull (height, lean; Maj: raise the
   * front, slide) or a track (lift; Maj: raise its front). The pose follows the pointer on the robot;
   * the release writes it (one undo step); Échap during the drag gives it back. A drag that starts
   * off the robot moves the camera as usual. Échap or the button again: the tool stops.
   */
  function poseTool(gesture: RobotGesture) {
    if (posing) { posing(); bench.report('Poser : arrêté.'); bench.refresh(); return; }
    if (aiming) aiming();
    const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
    const onStage = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : undefined;
      return target instanceof HTMLCanvasElement && !!target.closest('.stage');
    };
    const chosenKey = () => {
      const found = gestures().find(item => item.id === gesture.id);
      return found ? { found, at: found.keys[key] } : undefined;
    };
    const partAt = (x: number, y: number) => robotPartAt(x, y, chosenKey()?.at);
    let drag: { part: PosePart; facing: number; x: number; y: number; index: number; base: GestureKey; next?: GestureKey } | undefined;
    const marker = (name: 'posing' | 'poseHover', value: string | undefined) => {
      const pane = document.querySelector<HTMLElement>('[data-anim-gestures]');
      if (!pane) return;
      const keyName = name === 'posing' ? 'animGesturePosing' : 'animGesturePoseHover';
      if (value === undefined) delete pane.dataset[keyName]; else pane.dataset[keyName] = value;
    };
    const down = (event: PointerEvent) => {
      if (event.button !== 0 || !onStage(event)) return;
      const found = partAt(event.clientX, event.clientY);
      const at = chosenKey()?.at;
      if (!found || !at) return;
      swallow(event);
      window.addEventListener('click', swallow, { capture: true, once: true });
      stop();
      drag = { ...found, x: event.clientX, y: event.clientY, index: key, base: at };
      marker('posing', found.part);
    };
    const move = (event: PointerEvent) => {
      if (!drag) {
        if (event.buttons === 0 && onStage(event)) marker('poseHover', partAt(event.clientX, event.clientY)?.part);
        return;
      }
      swallow(event);
      const found = chosenKey()?.found;
      if (!found) return;
      const next = dragPose(drag.base, drag.part, (event.clientX - drag.x) * drag.facing, drag.y - event.clientY, event.shiftKey);
      drag.next = next;
      const keys = found.keys.map((item, i) => (i === drag!.index ? next : item));
      show(gesturePose({ keys }, next.t), { keys });
    };
    const up = (event: PointerEvent) => {
      if (!drag) return;
      swallow(event);
      const { next, index, part, base } = drag;
      drag = undefined;
      marker('posing', undefined);
      const found = gestures().find(item => item.id === gesture.id);
      if (!next || JSON.stringify(next) === JSON.stringify(base)) { showKey(found, index); return; }
      const changed = gestureChannels.filter(channel => next[channel.id] !== base[channel.id]).map(channel => `${channel.label.toLowerCase()} ${tidy(next[channel.id] ?? 0)} ${channel.unit}`);
      if (save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? next : k)) })), `Clé à ${tidy(next.t)} s posée sur ${PART_NAMES[part]} : ${changed.join(', ')}.`)) key = index;
      bench.refresh();
    };
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      swallow(event);
      if (drag) {
        const index = drag.index;
        drag = undefined;
        marker('posing', undefined);
        showKey(gestures().find(item => item.id === gesture.id), index);
        bench.report('Poser : pose rendue (rien d’écrit).');
        return;
      }
      posing?.();
      bench.report('Poser : arrêté.');
      bench.refresh();
    };
    window.addEventListener('pointerdown', down, { capture: true });
    window.addEventListener('pointermove', move, { capture: true });
    window.addEventListener('pointerup', up, { capture: true });
    window.addEventListener('keydown', keydown, { capture: true });
    posing = () => {
      window.removeEventListener('pointerdown', down, { capture: true });
      window.removeEventListener('pointermove', move, { capture: true });
      window.removeEventListener('pointerup', up, { capture: true });
      window.removeEventListener('keydown', keydown, { capture: true });
      if (drag) showKey(gestures().find(item => item.id === gesture.id), drag.index);
      drag = undefined;
      marker('posing', undefined);
      marker('poseHover', undefined);
      posing = undefined;
    };
    bench.report('Poser : glissez la tête, la coque, une main ou une chenille de R-01 dans la vue (Maj : les autres réglages ; Échap : arrêter).');
    bench.refresh();
  }

  function setHead(seconds: number | undefined) {
    if (!head) return;
    head.hidden = seconds === undefined;
    if (seconds !== undefined) head.style.left = `${(Math.min(seconds, span) / span) * 100}%`;
    curveHead?.(seconds);
  }

  const gestures = () => bench.animations().gestures ?? [];
  const current = () => gestures().find(gesture => gesture.id === chosen);
  /** R-01's form in the view: the author's choice, else the one that shows the gesture (docs/202). */
  let form: typeof FORMS[number][0] = '';
  let stance: RobotModeId | undefined;
  let formed: { session: ReturnType<Workbench['session']>; own: RobotModeId; shown: RobotModeId } | undefined;
  function formOf(gesture: Pick<RobotGesture, 'keys'> | undefined, asked?: RobotModeId): RobotModeId {
    const session = bench.session();
    const { mode } = session.world.body;
    if (formed?.session !== session || formed.shown !== mode) formed = { session, own: mode, shown: mode };
    const need = gesture && gestureForm(gesture);
    return asked ?? stance ?? (!gesture ? formed.own : form || (need === 'humanoid' || (need && formed.own === 'compact') ? need : formed.own));
  }
  function showForm(gesture: Pick<RobotGesture, 'keys'> | undefined, asked?: RobotModeId) {
    const session = bench.session(), wanted = formOf(gesture, asked);
    if (wanted === session.world.body.mode || !formed) return;
    session.edit.robotForm(wanted === formed.own ? undefined : wanted);
    formed.shown = session.world.body.mode;
  }
  const show = (pose: Parameters<ReturnType<Workbench['session']>['edit']['robotPose']>[0], gesture?: Pick<RobotGesture, 'keys'>) => {
    showForm(pose && gesture);
    bench.session().edit.robotPose(pose);
  };

  function stop() {
    if (playing === undefined) return;
    clearInterval(playing);
    playing = undefined;
    setHead(undefined);
    playControl?.setAttribute('aria-pressed', 'false');
  }

  /** Shows a key of a gesture (its exact pose) on the robot. */
  function showKey(gesture: RobotGesture | undefined, index: number) {
    const at = gesture?.keys[index];
    show(gesture && at ? gesturePose(gesture, at.t) : undefined, gesture);
  }

  /** « Pelure d'oignon »: R-01 outlined in the keys before and after the one chosen. */
  let onion = prefs.flag('onion', false);
  /** « Importer… »: an exchange file of animations (a gesture exported alone, or clips with theirs). */
  const picker = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  picker.dataset.animGestureImport = '';
  picker.onchange = async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    const report = await importAnimationFile(bench, file);
    if (report?.gestures[0]) { stop(); chosen = report.gestures[0]; key = 0; bench.refresh(); }
  };
  // ——— « Mes gestes » (docs/36 § 12.10): gestures kept in this browser, for any room ———
  /** The kept gestures (read once, then after each change); undefined until read. */
  let kept: { records: GestureRecord[]; broken: number } | undefined;
  let keptChoice: string | undefined;
  let reading: Promise<void> | undefined;
  function readKept() {
    reading ??= listKeptGestures().then(result => { kept = result; reading = undefined; bench.refresh(); });
    return reading;
  }
  async function keep(gesture: RobotGesture) {
    try {
      const { replaced } = await storeGesture(gesture);
      keptChoice = gesture.id;
      bench.report(replaced ? `« ${gesture.label} » mis à jour dans Mes gestes.` : `« ${gesture.label} » gardé dans Mes gestes : « Mettre dans le niveau » le reprend dans un autre niveau.`);
    } catch (error) {
      bench.report(error instanceof Error ? error.message : String(error));
    }
    await readKept();
  }
  function putInRoom(record: GestureRecord) {
    const made = gestureFromLibrary(gestures(), record.gesture);
    if (typeof made === 'string') return void bench.report(made);
    if (save(made.gestures, `« ${record.gesture.label} » mis dans le niveau${made.id === record.gesture.id ? '' : ` (nom déjà pris : ${made.id})`}.`)) {
      stop();
      chosen = made.id;
      key = 0;
      bench.refresh();
    }
  }
  async function forget(record: GestureRecord) {
    try {
      await deleteKeptGesture(record.gesture.id);
      bench.report(`« ${record.gesture.label} » retiré de Mes gestes (les niveaux qui l’ont le gardent).`);
    } catch (error) {
      bench.report(error instanceof Error ? error.message : String(error));
    }
    if (keptChoice === record.gesture.id) keptChoice = undefined;
    await readKept();
  }
  function libraryRow(list: readonly RobotGesture[], gesture: RobotGesture | undefined) {
    const row = el('div', { className: 'anim-row anim-gesture-library' });
    row.dataset.animGestureLibrary = kept ? String(kept.records.length) : 'loading';
    const keepButton = button('Garder', () => { if (gesture) void keep(gesture); }, gesture ? `Garder « ${gesture.label} » dans Mes gestes (ce navigateur), pour le mettre dans un autre niveau` : 'Choisissez d’abord un geste');
    keepButton.dataset.animGestureKeep = '';
    keepButton.disabled = !gesture;
    if (!kept) {
      void readKept();
      row.append(el('span', { className: 'anim-hint' }, 'Mes gestes…'), keepButton);
      return row;
    }
    const records = kept.records;
    if (!records.some(record => record.gesture.id === keptChoice)) keptChoice = records[0]?.gesture.id;
    const choice = selectInput('gesture.kept', keptChoice ?? '', records.length ? records.map(record => [record.gesture.id, `Mes gestes : ${record.gesture.label}`] as const) : [['', 'Mes gestes : aucun'] as const], value => { keptChoice = value; });
    choice.title = kept.broken ? `Gestes gardés dans ce navigateur (${kept.broken} abîmé(s) écarté(s))` : 'Gestes gardés dans ce navigateur, pour tous les niveaux';
    choice.disabled = !records.length;
    const chosenRecord = () => records.find(record => record.gesture.id === keptChoice);
    const put = button('Mettre dans le niveau', () => { const record = chosenRecord(); if (record) putInRoom(record); }, 'Ajoute ce geste gardé aux gestes du niveau (un nom déjà pris est renommé)');
    put.dataset.animGestureKeptPut = '';
    put.disabled = !records.length || list.length >= GESTURE_LIMITS.gestures;
    const drop = button('Retirer', () => { const record = chosenRecord(); if (record) void forget(record); }, 'Retire ce geste de Mes gestes (les niveaux qui l’ont le gardent)');
    drop.dataset.animGestureKeptDelete = '';
    drop.disabled = !records.length;
    row.append(choice, put, drop, keepButton);
    return row;
  }

  function exportGesture(gesture: RobotGesture) {
    download(`${gesture.id}.geste.json`, JSON.stringify(exportLibrary(bench.animations(), [], [gesture.id]), null, 2), 'application/json');
    bench.report(`Geste « ${gesture.label} » exporté : « Importer… » le reprend dans un autre niveau.`);
  }
  let ghosted: { session: ReturnType<Workbench['session']>; signature: string } | undefined;
  function ghosts(gesture: RobotGesture | undefined, index: number) {
    const poses = onion && gesture ? [gesture.keys[index - 1], gesture.keys[index + 1]].filter(at => at !== undefined).map(at => gesturePose(gesture, at.t)) : [];
    const signature = JSON.stringify(poses);
    // Sent again to a rebuilt view (a new session), never twice the same to one view.
    const session = bench.session();
    if (ghosted?.session === session && ghosted.signature === signature) return;
    ghosted = { session, signature };
    session.edit.robotGhosts(poses);
  }

  function save(next: RobotGesture[] | string, text: string) {
    if (typeof next === 'string') {
      bench.report(next);
      return false;
    }
    return bench.changeAnimations({ ...bench.animations(), gestures: next }, text);
  }

  function create(template: string) {
    const made = addGesture(gestures(), gestureTemplates.find(item => item.id === template));
    if (typeof made === 'string') return bench.report(made);
    if (save(made.gestures, `Geste « ${made.gestures[made.gestures.length - 1]!.label} » créé : réglez ses clés, puis ajoutez l’action « Geste » à une animation ou à une réaction.`)) {
      chosen = made.id;
      key = 0;
      bench.refresh();
    }
  }

  function remove(gesture: RobotGesture) {
    posing?.();
    const room = bench.room();
    const uses = room ? gestureUses(room, gesture.id) : [];
    if (uses.length) return bench.report(`« ${gesture.label} » est utilisé par : ${uses.join(', ')}. Retirez d’abord ces actions.`);
    const rest = gestures().filter(item => item.id !== gesture.id);
    const animations = { ...bench.animations() };
    if (rest.length) animations.gestures = rest;
    else delete animations.gestures;
    if (bench.changeAnimations(animations, `Geste « ${gesture.label} » supprimé (Ctrl+Z pour revenir).`)) {
      chosen = rest[0]?.id;
      key = 0;
      bench.refresh();
    }
  }

  function duplicate(gesture: RobotGesture) {
    const made = duplicateGesture(gestures(), gesture.id);
    if (typeof made === 'string') return bench.report(made);
    if (save(made.gestures, `« ${gesture.label} » dupliqué : la copie est choisie.`)) {
      chosen = made.id;
      bench.refresh();
    }
  }

  /** Left becomes right; « gauche » and « droite » are exchanged in the name too. */
  function mirror(gesture: RobotGesture) {
    const label = mirrorLabel(gesture.label);
    if (save(updateGesture(gestures(), gesture.id, item => ({ ...mirrorGesture(item), label })), `« ${gesture.label} » en miroir : la gauche devient la droite${label !== gesture.label ? ` (renommé « ${label} »)` : ''}.`)) bench.refresh();
  }

  function retime(gesture: RobotGesture, duration: number) {
    const made = retimeGesture(gesture, duration);
    if (typeof made === 'string') {
      bench.report(made);
      bench.refresh();
      return;
    }
    if (save(updateGesture(gestures(), gesture.id, () => made), `« ${gesture.label} » dure ${tidy(gestureDuration(made))} s : toutes ses clés suivent.`)) bench.refresh();
  }

  /** `after`: what the robot shows at the end — the chosen key (the pane) or rest (a preview). */
  function play(gesture: RobotGesture, after: 'key' | 'rest' = 'key', preview = false) {
    stop();
    const start = performance.now();
    const length = gestureDuration(gesture);
    // The atelier's own « Jouer » may be slowed or looped; a gesture played for an animation is not.
    const rate = preview ? speed : 1;
    const again = preview && looping && length > 0;
    // Sounds of the keys as they are reached (a key at 0 s at once), as in the game; again on each turn.
    let heard = -1;
    let turn = 0;
    const hear = (seconds: number) => {
      const at = Math.min(seconds, length);
      for (const { cue, volume } of gestureSounds(gesture, heard, at)) bench.sound(cue, volume);
      heard = at;
    };
    hear(0);
    if (preview) playControl?.setAttribute('aria-pressed', 'true');
    // The view's rate: one pose (one image) every 50 ms, never more.
    playing = setInterval(() => {
      const now = playbackTime((performance.now() - start) / 1000, length, rate, again);
      if (now.turn !== turn) {
        // The end of a turn: its last sounds, then the next turn from the start.
        hear(length);
        turn = now.turn;
        heard = -1;
      }
      hear(now.seconds);
      if (now.done) {
        stop();
        if (after === 'key') showKey(current(), key);
        else show(undefined);
        return;
      }
      show(gesturePose(gesture, now.seconds), gesture);
      setHead(now.seconds);
    }, 50);
  }

  /**
   * The keys on a strip, placed by their time: a click chooses a key; dragging one moves its time
   * (by 0.05 s, Ctrl: free), never past its neighbours, and writes it when released (one undo
   * step). The play head follows « Jouer » and the time slider. The buttons above stay the way
   * to reach keys without a pointer.
   */
  function strip(gesture: RobotGesture) {
    const length = gestureDuration(gesture);
    span = Math.max(1, Math.min(GESTURE_LIMITS.duration, length * 1.25));
    const track = el('div', { className: 'anim-gesture-strip' });
    track.dataset.animGestureStrip = String(span);
    track.title = 'Glisser une clé change son instant (pas de 0,05 s, Ctrl : libre)';
    head = el('span', { className: 'anim-gesture-head' });
    head.hidden = true;
    track.append(head);
    gesture.keys.forEach((at, index) => {
      const mark = el('span', { className: 'anim-gesture-mark' });
      mark.dataset.animGestureMark = String(index);
      mark.style.left = `${(at.t / span) * 100}%`;
      if (index === key) mark.dataset.active = '';
      if (at.sound) mark.dataset.sound = '';
      mark.onpointerdown = event => {
        if (event.button !== 0) return;
        event.preventDefault();
        stop();
        mark.setPointerCapture(event.pointerId);
        const width = track.getBoundingClientRect().width || 1;
        const low = index === 0 ? 0 : gesture.keys[index - 1]!.t + 0.01;
        const high = index === gesture.keys.length - 1 ? GESTURE_LIMITS.duration : gesture.keys[index + 1]!.t - 0.01;
        const x0 = event.clientX;
        let t = at.t;
        let moved = false;
        mark.onpointermove = move => {
          const raw = at.t + ((move.clientX - x0) / width) * span;
          const stepped = move.ctrlKey || move.metaKey ? Math.round(raw * 100) / 100 : Math.round(raw / 0.05) * 0.05;
          t = Math.round(Math.min(high, Math.max(low, stepped)) * 100) / 100;
          moved ||= Math.abs(move.clientX - x0) > 2;
          mark.style.left = `${(t / span) * 100}%`;
          mark.title = `${tidy(t)} s`;
        };
        mark.onpointerup = () => {
          mark.onpointermove = null;
          mark.onpointerup = null;
          key = index;
          if (moved && t !== at.t) save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === index ? { ...k, t } : k)) })), `Clé à ${tidy(t)} s.`);
          bench.refresh();
        };
      };
      track.append(mark);
    });
    return track;
  }

  /**
   * The curves of the channels the gesture uses, over the strip's span (docs/36 § 12.7): each
   * channel against its own bound (0 on the middle line), the keys as thin upright lines. A click or
   * a drag on them moves the time (as the « Temps » slider: the pose is shown, nothing written). A
   * channel of the legend shows it alone; again, all of them.
   *
   * Each key is a point on each curve shown: dragging it up or down sets that channel of the key
   * (to its step, Ctrl: a tenth of it, within its bounds), the pose and the curve following the
   * pointer; released, it is written (one undo step). Échap during the drag gives it back. With
   * the keyboard: ↑ ↓ change the value by a step, ← → go to the key before or after.
   */
  function curves(gesture: RobotGesture, seek: (seconds: number) => void) {
    const box = el('div', { className: 'anim-gesture-curves' });
    const lines = gestureCurves(gesture, span);
    if (!lines.length) {
      box.append(hint('Toutes les clés sont au repos : pas de courbe.'));
      return box;
    }
    if (solo && !lines.some(line => line.id === solo)) solo = undefined;
    const named = lines.map(line => gestureChannels.find(channel => channel.id === line.id)!);
    const channelOf = (id: string) => gestureChannels.find(channel => channel.id === id)!;
    const bound = (channel: typeof gestureChannels[number]) => Math.max(Math.abs(channel.min), Math.abs(channel.max)) || 1;
    const withKey = (index: number, next: GestureKey) => ({ ...gesture, keys: gesture.keys.map((k, i) => (i === index ? next : k)) });
    // Only this channel of the key as the document has it now: the rest of the key stays.
    const write = (point: GraphPoint, value: number) => {
      const channel = channelOf(point.curve);
      return save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === point.key ? setKeyChannel(k, channel.id, value, true) : k)) })),
        `Clé à ${tidy(point.t)} s : ${channel.label.toLowerCase()} à ${tidy(value)} ${channel.unit}.`);
    };
    const graph = curveGraph({
      span,
      label: `Courbes : ${named.map(channel => channel.label).join(', ')}`,
      pointData: 'animCurveDot',
      scrub: true,
      zero: true,
      keys: gesture.keys.map((at, index) => ({ t: at.t, active: index === key })),
      curves: lines.map((curve, index) => ({ id: curve.id, colour: CURVE_COLORS[curve.id], points: curve.points, range: [-bound(named[index]!), bound(named[index]!)] as const, faded: solo !== undefined && solo !== curve.id })),
      points: lines.filter(curve => !solo || solo === curve.id).flatMap(curve => {
        const channel = channelOf(curve.id);
        return gesture.keys.map((at, index): GraphPoint => ({
          curve: curve.id, key: index, t: at.t, value: at[channel.id] ?? 0, name: `${index}:${channel.id}`,
          label: `${channel.label}, clé à ${tidy(at.t)} s`, min: channel.min, max: channel.max, text: value => `${tidy(value)} ${channel.unit}`, active: index === key,
        }));
      }),
      handlers: {
        propose: (point, raw, fine) => {
          const id = point.curve as GestureChannelId;
          const next = setKeyChannel(gesture.keys[point.key]!, id, raw, fine);
          return { value: next[id] ?? 0, points: gestureCurves(withKey(point.key, next), span).find(curve => curve.id === id)?.points ?? [] };
        },
        press: () => stop(),
        show: (point, value) => {
          const changed = withKey(point.key, setKeyChannel(gesture.keys[point.key]!, point.curve as GestureChannelId, value, true));
          show(gesturePose(changed, point.t), changed);
        },
        commit: (point, value) => { key = point.key; write(point, value); bench.refresh(); },
        choose: point => { key = point.key; bench.refresh(); },
        cancel: () => { bench.report('Courbe : rien changé.'); bench.refresh(); },
        step: (point, direction, fine) => {
          const channel = channelOf(point.curve);
          const next = setKeyChannel(gesture.keys[point.key]!, channel.id, point.value + (fine ? channel.step / 10 : channel.step) * direction, fine)[channel.id] ?? 0;
          key = point.key;
          if (next !== point.value) write(point, next);
          else bench.report(`${channel.label} : au bout de sa course (${direction > 0 ? channel.max : channel.min} ${channel.unit}).`);
          bench.refresh();
        },
        move: (point, direction) => {
          const target = point.key + direction;
          if (target < 0 || target >= gesture.keys.length || gesture.keys[target]!.t > span) return;
          key = target;
          curveFocus.keep(`${target}:${point.curve}`);
          bench.refresh();
        },
        seek,
      },
    }, curveFocus);
    curveHead = graph.head;
    graph.svg.dataset.animGestureCurves = lines.map(line => line.id).join(' ');
    const legend = el('div', { className: 'curve-graph-legend' });
    lines.forEach((curve, index) => {
      const channel = named[index]!;
      const chip = button(channel.label.replace(/ \(.*\)$/, ''), () => { solo = solo === curve.id ? undefined : curve.id; bench.refresh(); }, `${channel.label} : ${solo === curve.id ? 'montrer toutes les courbes' : 'montrer cette courbe seule'}`);
      chip.dataset.animGestureCurve = curve.id;
      chip.style.setProperty('--curve', CURVE_COLORS[curve.id]);
      chip.setAttribute('aria-pressed', String(solo === curve.id));
      legend.append(chip);
    });
    box.append(graph.element, legend);
    return box;
  }

  /** The folded groups the author opened (kept while the atelier is open). */
  const unfolded = new Set<string>();

  /** The key's point that had the focus, given back after each render of the pane. */
  const curveFocus = new CurveFocus('animCurveDot');

  function keyEditor(gesture: RobotGesture) {
    const at = gesture.keys[key]!;
    const box = el('div', { className: 'anim-gesture-key' });
    const write = (patch: Partial<GestureKey>, text: string) => save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === key ? { ...k, ...patch } : k)) })), text);
    /** The key replaced as a whole (a pose pasted or put back at rest: channels it lacks are removed). */
    const replace = (next: GestureKey, text: string) => save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === key ? next : k)) })), text);
    const when = numberInput('gesture.key.t', at.t, { min: 0, max: GESTURE_LIMITS.duration, step: 0.05, title: 'Instant de la clé, en secondes depuis le début du geste' }, t => {
      const moved = updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.map((k, i) => (i === key ? { ...k, t } : k)) }));
      if (typeof moved !== 'string') key = moved.find(item => item.id === gesture.id)!.keys.findIndex(k => k.t === t);
      save(moved, `Clé à ${tidy(t)} s.`);
    });
    const ease = selectInput('gesture.key.ease', at.ease ?? 'smooth', [['smooth', 'Doux'], ['linear', 'Régulier'], ['snap', 'Sec (au dernier moment)']], value => write(value === 'smooth' ? { ease: undefined } : { ease: value }, 'Passage modifié.'));
    ease.title = 'Comment le robot arrive à cette clé depuis la précédente';
    const sound = selectInput('gesture.key.sound', at.sound ?? '', [['', 'Aucun'], ...animationCues.map(cue => [cue, cue] as const)], value => {
      // No sound, no volume (a volume goes with its sound).
      write(value ? { sound: value as GestureKey['sound'] } : { sound: undefined, volume: undefined }, value ? `Son « ${value} » à cette clé.` : 'Son retiré.');
      if (value) bench.sound(value as NonNullable<GestureKey['sound']>, (at.volume ?? 100) / 100);
    });
    sound.title = 'Son entendu quand le geste arrive à cette clé (comme les sons d’une animation)';
    // Its loudness (v53): 10 to 100 %, by tens; full is written as nothing.
    const volumes = Array.from({ length: (GESTURE_VOLUME.max - GESTURE_VOLUME.min) / GESTURE_VOLUME.step + 1 }, (_, k) => GESTURE_VOLUME.max - k * GESTURE_VOLUME.step);
    const volume = selectInput('gesture.key.volume', String(at.volume ?? GESTURE_VOLUME.max), volumes.map(item => [String(item), `${item} %`] as const), value => {
      const percent = Number(value);
      write({ volume: percent >= GESTURE_VOLUME.max ? undefined : percent }, `Volume du son : ${percent} %.`);
      if (at.sound) bench.sound(at.sound, percent / 100);
    });
    volume.title = 'Volume du son de cette clé (100 % : comme les sons d’une animation)';
    volume.disabled = at.sound === undefined;
    // The key's pose: copied, pasted on another key (of this gesture or another), or back at rest.
    const copy = button('Copier la pose', () => {
      copied = keyPose(at);
      bench.report(`Pose de la clé à ${tidy(at.t)} s copiée.`);
      bench.refresh();
    }, 'Garde les canaux de cette clé (pas son instant, son arrivée ni son son)');
    copy.dataset.animGestureCopy = '';
    const paste = button('Coller', () => {
      if (!copied) return;
      if (replace(withPose(at, copied), `Pose collée sur la clé à ${tidy(at.t)} s.`)) bench.refresh();
    }, copied ? 'Donne à cette clé la pose copiée' : 'Copiez d’abord la pose d’une clé');
    paste.dataset.animGesturePaste = '';
    paste.disabled = copied === undefined;
    const rest = button('Repos', () => { if (replace(withPose(at, {}), `Clé à ${tidy(at.t)} s au repos.`)) bench.refresh(); }, 'Remet tous les canaux de cette clé à zéro (le robot au repos)');
    rest.dataset.animGestureRest = '';
    const look = button('Viser', () => aim(gesture, key), 'Cliquez ensuite dans la vue : la tête de R-01 regarde ce point à cette clé (tourner et lever)');
    look.dataset.animGestureAim = '';
    look.setAttribute('aria-pressed', String(aiming !== undefined));
    const pose = button('Poser', () => poseTool(gesture), 'Glisser R-01 dans la vue pour poser cette clé : la tête (tourner, lever), la coque (hauteur, pencher), une main (lever le bras, écarter), une chenille ou, debout, un pied (lever) ; Maj : pencher la tête et rentrer le cou, cabrer et glisser la coque, cabrer la chenille, plier le coude et tourner la main, avancer le pied');
    pose.dataset.animGesturePose = '';
    pose.setAttribute('aria-pressed', String(posing !== undefined));
    box.append(el('div', { className: 'anim-row' }, el('label', { className: 'anim-field' }, el('span', {}, 'Instant (s)'), when), el('label', { className: 'anim-field' }, el('span', {}, 'Arrivée'), ease)),
      el('div', { className: 'anim-row' }, el('label', { className: 'anim-field' }, el('span', {}, 'Son'), sound), el('label', { className: 'anim-field' }, el('span', {}, 'Volume'), volume)),
      el('div', { className: 'anim-row' }, copy, paste, rest, look, pose));
    for (const [group, title] of GROUPS) {
      const channels = gestureChannels.filter(item => item.group === group);
      let into = box;
      if (FOLDED_GROUPS.has(group)) {
        const fold = el('details', { className: 'anim-gesture-fold' }, el('summary', { className: 'anim-sub' }, title));
        fold.dataset.animGestureFold = group;
        fold.open = unfolded.has(group) || channels.some(channel => at[channel.id]);
        fold.ontoggle = () => { if (fold.open) unfolded.add(group); else unfolded.delete(group); };
        into = el('div', { className: 'anim-gesture-key' });
        into.append(hint(group === 'legs'
          ? 'En jeu : les genoux en tank debout et en humanoïde, les pieds en humanoïde seulement. En tank compact, rien ne bouge.'
          : 'En jeu : en tank debout et en humanoïde, les bras sortent le temps du geste. Pas en tank compact, ni en camisole, ni la main qui tient un objet.'));
        if (group !== 'legs') {
          const from = group === 'leftArm' ? 'left' : 'right';
          const same = button(from === 'left' ? 'Pareil à droite' : 'Pareil à gauche', () => { if (replace(copyArm(at, from), `Les deux bras pareils à ${tidy(at.t)} s.`)) bench.refresh(); }, 'Donne à l’autre bras la pose de celui-ci, comme dans un miroir');
          same.dataset.animGestureSame = from;
          into.append(el('div', { className: 'anim-row' }, same));
        }
        fold.append(into);
        box.append(fold);
      } else box.append(el('div', { className: 'anim-sub' }, title));
      for (const channel of channels) {
        const value = at[channel.id] ?? 0;
        const output = el('output', {}, `${tidy(value)} ${channel.unit}`);
        const slider = el('input', { type: 'range', min: String(channel.min), max: String(channel.max), step: String(channel.step), value: String(value) });
        slider.dataset.key = `gesture.ch.${channel.id}`;
        slider.setAttribute('aria-label', channel.label);
        const read = () => Number(slider.value);
        const patch = (number: number): Partial<GestureKey> => ({ [channel.id]: number === 0 ? undefined : number } as Partial<Record<GestureChannelId, number | undefined>>);
        // Dragging shows the pose at once; the key is written when the slider is released.
        slider.oninput = () => {
          stop();
          output.textContent = `${tidy(read())} ${channel.unit}`;
          const keys = gesture.keys.map((k, i) => (i === key ? { ...k, ...patch(read()) } : k));
          show(gesturePose({ keys }, at.t), { keys });
        };
        slider.onchange = () => write(patch(read()), `${channel.label} : ${tidy(read())} ${channel.unit}.`);
        into.append(el('label', { className: 'anim-field anim-gesture-channel' }, el('span', {}, channel.label), slider, output));
      }
    }
    return box;
  }

  return {
    render(root) {
      const list = gestures();
      if (chosen !== undefined && !list.some(gesture => gesture.id === chosen)) chosen = undefined;
      if (!bench.robotVisit) chosen ??= list[0]?.id;
      const gesture = current();
      if (gesture) key = Math.min(key, gesture.keys.length - 1);
      const section = el('section', { className: 'anim-gestures' });
      section.dataset.animGestures = String(list.length);
      section.append(el('h3', { className: 'anim-heading' }, `Gestes de R-01 (${list.length}/${GESTURE_LIMITS.gestures})`));
      const templates = selectInput('gesture.template', template, [...gestureTemplates.map(item => [item.id, `Modèle : ${item.label}`] as const), ['vide', 'Modèle : pose libre'] as const], value => { template = value; });
      templates.title = 'Point de départ du nouveau geste';
      const make = button('Nouveau geste', () => create(template), 'Un geste de la tête, de la coque, des chenilles, des bras et des jambes, joué par une animation ou une réaction');
      make.dataset.animGestureNew = '';
      const load = button('Importer…', () => picker.click(), 'Ajoute les gestes d’un fichier d’animations (un geste exporté seul, ou des animations avec les gestes qu’elles jouent) ; un nom déjà pris est renommé');
      load.dataset.animGestureLoad = '';
      load.disabled = list.length >= GESTURE_LIMITS.gestures;
      section.append(el('div', { className: 'anim-row' }, templates, make, load, picker));
      section.append(libraryRow(list, gesture));
      if (!gesture) {
        section.append(hint('Un geste est une suite de poses de R-01 : tête, coque, chenilles, bras, mains et jambes. Visuel seulement : il ne déplace pas le robot et ne change rien au jeu.'));
        show(undefined);
        ghosts(undefined, 0);
        root.append(section);
        return;
      }
      const pick = selectInput('gesture.chosen', gesture.id, list.map(item => [item.id, item.label] as const), value => { stop(); posing?.(); aiming?.(); chosen = value; key = 0; bench.refresh(); });
      pick.setAttribute('aria-label', 'Geste');
      // « Jouer » again while it plays: stopped, the chosen key shown.
      const playButton = iconButton(icon('play'), 'Jouer le geste sur R-01 dans la vue (à nouveau : arrêter)', () => {
        if (playing !== undefined) { stop(); showKey(current(), key); return; }
        play(gesture, 'key', true);
      }, { data: 'data-anim-gesture-play' });
      playButton.setAttribute('aria-pressed', String(playing !== undefined));
      playControl = playButton;
      const trash = iconButton(icon('trash'), 'Supprimer ce geste', () => remove(gesture), { data: 'data-anim-gesture-delete' });
      const look = iconButton(icon('eye'), 'Cadrer R-01 dans la vue (vue « Robot »)', () => bench.viewRobot(), { data: 'data-anim-gesture-frame' });
      const copyGesture = iconButton(icon('copy'), 'Dupliquer ce geste (pour en faire une variante)', () => duplicate(gesture), { data: 'data-anim-gesture-duplicate', disabled: list.length >= GESTURE_LIMITS.gestures });
      const exportButton = iconButton(icon('download'), 'Exporter ce geste dans un fichier, pour le reprendre dans un autre niveau', () => exportGesture(gesture), { data: 'data-anim-gesture-export' });
      const mirrorButton = iconButton(icon('flipH'), 'Miroir : la gauche devient la droite (tête, coque, chenilles, bras, pieds)', () => mirror(gesture), { data: 'data-anim-gesture-mirror' });
      const onionButton = button('Pelure', () => { onion = !onion; prefs.set('onion', onion); bench.report(onion ? 'Pelure d’oignon : R-01 est dessiné en traits aux clés voisines de la clé choisie.' : 'Pelure d’oignon : retirée.'); bench.refresh(); }, 'Pelure d’oignon : dessiner R-01 en traits à la clé d’avant et à celle d’après, pour régler la pose entre les deux');
      onionButton.dataset.animGestureOnion = '';
      onionButton.setAttribute('aria-pressed', String(onion));
      section.append(el('div', { className: 'anim-row' }, pick, playButton, look, copyGesture, mirrorButton, onionButton, exportButton, trash),
        textField('gesture.label', 'Nom', gesture.label, 40, label => save(updateGesture(gestures(), gesture.id, item => ({ ...item, label })), `Geste renommé « ${label} ».`)));
      const shape = selectInput('gesture.form', form, FORMS, value => { stop(); form = value as typeof form; showKey(current(), key); });
      shape.title = 'La forme de R-01 dans la vue de l’atelier, pour voir le geste dans chacune (rien n’est écrit : en jeu, R-01 garde la forme du joueur)';
      section.append(el('div', { className: 'anim-row' }, shape));
      const length = gestureDuration(gesture);
      const duration = numberInput('gesture.duration', length, { min: 0.05, max: GESTURE_LIMITS.duration, step: 0.05, title: 'Durée du geste : toutes les clés gardent leur place relative (plus vite, plus lentement)', disabled: length <= 0 }, value => retime(gesture, value));
      // The time slider: the pose between the keys, shown on the robot (nothing is written).
      const scrub = el('input', { type: 'range', min: '0', max: String(length), step: '0.01', value: String(gesture.keys[key]?.t ?? 0) });
      scrub.dataset.key = 'gesture.scrub';
      scrub.setAttribute('aria-label', 'Temps du geste');
      scrub.disabled = length <= 0;
      const time = el('output', {}, `${tidy(Number(scrub.value))} s`);
      scrub.oninput = () => {
        stop();
        const seconds = Number(scrub.value);
        time.textContent = `${tidy(seconds)} s`;
        section.dataset.animGestureTime = String(seconds);
        show(gesturePose(gesture, seconds), gesture);
        setHead(seconds);
      };
      // How « Jouer » previews: slowed down to study a pose, or again and again.
      const pace = selectInput('gesture.speed', String(speed), GESTURE_SPEEDS.map(value => [String(value), value === 1 ? 'Vitesse réelle' : `Ralenti ×${String(value).replace('.', ',')}`] as const), value => { speed = Number(value); prefs.set('speed', speed); bench.report(speed === 1 ? 'Jouer : vitesse réelle.' : `Jouer : ralenti ×${value.replace('.', ',')} (dans l’atelier seulement ; le jeu joue le geste à sa vitesse).`); });
      pace.title = 'Vitesse de « Jouer » dans l’atelier (le jeu joue toujours le geste à sa vitesse)';
      const loopButton = button('Boucle', () => { looping = !looping; prefs.set('loop', looping); loopButton.setAttribute('aria-pressed', String(looping)); bench.report(looping ? 'Jouer en boucle : le geste reprend à son début jusqu’à « Jouer » à nouveau.' : 'Jouer une fois.'); }, '« Jouer » reprend le geste à son début jusqu’à ce qu’on l’arrête (« Jouer » à nouveau)');
      loopButton.dataset.animGestureLoop = '';
      loopButton.setAttribute('aria-pressed', String(looping));
      section.append(el('div', { className: 'anim-row' }, el('label', { className: 'anim-field' }, el('span', {}, 'Durée (s)'), duration), pace, loopButton),
        el('label', { className: 'anim-field anim-gesture-channel' }, el('span', {}, 'Temps'), scrub, time));
      // The keys, in time order: one button each; the chosen one is edited below.
      const keys = el('div', { className: 'anim-gesture-keys' });
      gesture.keys.forEach((at, index) => {
        const control = button(`${tidy(at.t)} s${at.sound ? ' ♪' : ''}`, () => { stop(); key = index; bench.refresh(); }, `Clé ${index + 1} : sa pose${at.sound ? `, son « ${at.sound} »` : ''}`);
        control.dataset.animGestureKey = String(index);
        control.setAttribute('aria-pressed', String(index === key));
        keys.append(control);
      });
      const addKey = iconButton(icon('plus'), 'Ajouter une clé après celle-ci (même pose)', () => {
        const made = insertGestureKey(gesture, key);
        if (typeof made === 'string') return bench.report(made);
        if (save(updateGesture(gestures(), gesture.id, () => made.gesture), `Clé ajoutée à ${tidy(made.gesture.keys[made.index]!.t)} s.`)) {
          key = made.index;
          bench.refresh();
        }
      }, { data: 'data-anim-gesture-key-add' });
      const dropKey = iconButton(icon('trash'), 'Supprimer cette clé', () => {
        if (gesture.keys.length <= 1) return bench.report('Un geste garde au moins une clé.');
        if (save(updateGesture(gestures(), gesture.id, item => ({ ...item, keys: item.keys.filter((_, i) => i !== key) })), 'Clé supprimée.')) {
          key = Math.max(0, key - 1);
          bench.refresh();
        }
      }, { data: 'data-anim-gesture-key-remove', disabled: gesture.keys.length <= 1 });
      keys.append(addKey, dropKey);
      const seek = (seconds: number) => {
        scrub.value = String(seconds);
        scrub.dispatchEvent(new Event('input'));
      };
      section.append(el('div', { className: 'anim-sub' }, `Clés · ${tidy(gestureDuration(gesture))} s`), keys, strip(gesture), curves(gesture, seek), keyEditor(gesture));
      if (playing === undefined) showKey(gesture, key);
      ghosts(gesture, key);
      root.append(section);
      curveFocus.restore();
    },
    rest() {
      stance = undefined;
      stop();
      aiming?.();
      posing?.();
      show(undefined);
      ghosts(undefined, 0);
    },
    perform(id) {
      const gesture = gestures().find(item => item.id === id);
      if (gesture) play(gesture, 'rest');
    },
    open(id, at = 0) {
      if (id !== chosen) { posing?.(); aiming?.(); }
      stop();
      chosen = id;
      key = at;
    },
    get at() { return { id: chosen, key }; },
    partAt: (x, y) => (posing || aiming ? undefined : robotPartAt(x, y, gestures().find(({ id }) => id === chosen)?.keys[key])?.part),
    stand(shape) {
      // Asked again after a change of the level: its robot is a new one, in its own shape.
      if (shape === stance && (shape === undefined || bench.session().world.body.mode === shape)) return;
      stop();
      stance = shape;
      const gesture = current();
      if (gesture) showKey(gesture, key); else show(undefined);
    },
    demo: gesture => play(gesture),
    shapeOf: gesture => formOf(gesture),
    picture(gesture, seconds) { show(gesturePose(gesture, seconds), gesture); },
    pose(gesture, at) { stop(); showKey(gesture, at); },
    react(mood) {
      stop();
      // What only its two legs do is shown on them; the rest in the shape looked at.
      const only = (standingOnly as readonly string[]).includes(mood);
      showForm(undefined, only ? 'humanoid' : undefined);
      const standing = bench.session().world.body.mode === 'humanoid';
      // Its author's version, when it has one: what the game plays then.
      const id = moodGesture(bench.room()?.settings, mood, standing), own = gestures().find(item => item.id === id);
      // The side its author chose, or one drawn each time (docs/245).
      const set = moodSide(bench.room()?.settings, mood, standing), side = set === 'same' || (set === 'random' && Math.random() < 0.5) ? 1 : -1;
      if (own) return play(side < 0 ? mirrorGesture(own) : own, 'rest');
      const length = MOOD_DURATIONS[mood] && ((standing && standingSeconds(mood)) || MOOD_DURATIONS[mood]);
      if (!length) return;
      // The game's own pose of the mood, by time only, at the view's rate; then rest.
      const start = performance.now();
      playing = setInterval(() => {
        const seconds = (performance.now() - start) / 1000;
        if (seconds >= length) {
          stop();
          show(undefined);
          return;
        }
        const pose = moodPose({ id: mood, start: 0, side }, seconds);
        bench.session().edit.robotPose(standing ? standingPose(pose, mood, seconds, side, undefined, 'out') : pose);
      }, 50);
    },
  };
}
