import { updateTrack } from '../../content/animation/edit';
import {
  advanceCamera, aimCamera, circleCamera, keyCamera, moveCamera, placed, putView, shotAt, slideCamera, spinCamera, turnCamera, viewAt,
} from '../../content/animation/camera-edit';
import type { Locate } from '../../content/animation/camera-view';
import type { CameraView, TrackOf } from '../../content/animation/schema';
import type { CameraPose } from '../../runtime/animation/engine';
import { arrowAt, GIZMO_SCALE, hitHorizontal, pickHit, rayAxis, RING_RADIUS, ringAt, type Axis } from '../../runtime/editor-pick';
import { el } from '../dom';
import { icon } from '../icons';
import { iconButton, tidy } from './fields';
import type { Film } from './guides';
import type { Workbench } from './workbench';

/**
 * The cinematic camera as an object of the view (docs/144): it is taken, moved and turned with
 * the same arrows and rings as the objects, or flown by looking through it. Whatever moves it
 * prepares its place, as a pose does: « Poser une clé » (or « Auto ») writes it in the open
 * animation's camera track at the play head, in one undo step.
 */
type CameraTrack = TrackOf<'camera'>;
type Vec3 = readonly [number, number, number];
type Handle = 'camera' | 'target';
/** A change of the view, computed from the view as it is at the play head. */
export type CameraChange = (view: CameraView, locate: Locate) => CameraView;

export interface CameraToolHost {
  readonly bench: Workbench;
  readonly stage: HTMLElement;
  /** The small bar of the view, which receives the tool's buttons. */
  readonly bar: HTMLElement;
  /** The picture is the animation's camera. */
  through(): boolean;
  setThrough(on: boolean): void;
  readonly locate: Locate;
  /** The place set in the view and not keyed yet; `draft` shows one (undefined: the document's again). */
  waiting(): CameraView | undefined;
  draft(view: CameraView | undefined): void;
  /** « Auto » is ticked: each move writes its key at once. */
  auto(): boolean;
  drawGuides(): void;
}

/** How near a handle the pointer takes it (pixels), and how far it must go to move something. */
const GRAB = 14;
const START = 4;
const AXES = { x: 0, y: 1, z: 2 } as const;
/** Quiet time after the wheel before its move is written (ms). */
const WHEEL_REST = 300;
const PATH_STEPS = 64;

type Drag = { readonly pointer: number; readonly x: number; readonly y: number; readonly base: CameraView; readonly before: CameraView | undefined; next?: CameraView; readonly move: (event: PointerEvent) => CameraView | undefined; readonly text: string; hot?: Axis };

export type CameraTool = ReturnType<typeof mountCameraTool>;

export function mountCameraTool(host: CameraToolHost) {
  const { bench, stage, bar } = host;
  const lifetime = new AbortController();
  let held: Handle | undefined;
  /** The animation whose camera is taken: opening another one releases it. */
  let heldClip: string | undefined;
  let mode: 'move' | 'rotate' = 'move';
  let inset = true;
  let owned = false;
  let hot: Axis | undefined;
  let drag: Drag | undefined;
  let flown: { base: CameraView; timer: number } | undefined;
  let picking = false;

  const track = () => bench.clip()?.tracks.find((item): item is CameraTrack => item.type === 'camera');
  const edit = () => bench.session().edit;
  const idle = () => bench.room() !== undefined && !bench.preview()?.running;
  const pose: CameraPose = { position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 };
  /** The picture of the open animation at an instant. */
  function poseAt(time: number, out: CameraPose = pose): CameraPose | undefined {
    const preview = bench.preview();
    const clip = bench.clip();
    const shots = clip && preview?.engine.compiled.byId.get(clip.id)?.shots;
    return shots && preview.engine.shotPose(shots, time, preview.seconds, out) ? out : undefined;
  }
  /** The view to change: the one waiting for its key, else the one of the key at the play head, else the picture between its keys. */
  function current(): CameraView | undefined {
    const source = track();
    const waits = source && host.waiting();
    if (waits) return waits;
    const now = source && poseAt(bench.time());
    return now && viewAt(bench.animations(), source, bench.time(), now, host.locate);
  }

  function blocked(source: CameraTrack | undefined): string | undefined {
    if (!source) return 'Cette animation n’a pas de piste « Caméra ».';
    if (source.locked) return 'La piste « Caméra » est verrouillée.';
    if (source.shots.length >= 32 && shotAt(source, bench.time()) < 0) return 'La piste « Caméra » a déjà 32 clés : placez la tête de lecture sur l’une d’elles.';
    return undefined;
  }
  function write(view: CameraView, text: string): boolean {
    const source = track();
    const refusal = blocked(source);
    host.draft(undefined);
    if (refusal || !source) { bench.report(refusal ?? ''); bench.refresh(); return false; }
    const time = bench.time();
    const fresh = shotAt(source, time) < 0;
    if (!bench.changeClip(clip => updateTrack(clip, source.id, item => (item.type === 'camera' ? keyCamera(item, time, view) : item)), `${text} : clé ${fresh ? 'posée' : 'changée'} à ${tidy(time)} s.`)) return false;
    selectKey();
    return true;
  }
  /** The key under the play head becomes the chosen one. */
  function selectKey() {
    const written = track();
    const at = written ? shotAt(written, bench.time()) : -1;
    if (written && at >= 0) bench.select(new Map([[written.id, new Set([at])]]), written.id);
  }
  /** What a gesture of the view leaves: a place that waits for its key, or the key itself with « Auto ». */
  function leaveAt(view: CameraView, text: string) {
    const refusal = blocked(track());
    if (refusal) { host.draft(undefined); bench.report(refusal); bench.refresh(); return; }
    if (host.auto()) { write(view, text); return; }
    host.draft(view);
    bench.report(`${text}, en attente : « Poser une clé » (Entrée) l’enregistre à ${tidy(bench.time())} s, Échap l’abandonne.`);
    bench.refresh();
  }
  /** Changes a setting of the camera at the play head: in the key there, else the change waits for its key. */
  function change(apply: CameraChange, text: string) {
    const source = track();
    const view = current();
    if (!source || !view) return false;
    const next = apply(view, host.locate);
    if (shotAt(source, bench.time()) >= 0) return write(next, text);
    leaveAt(next, text);
    return true;
  }

  function hold(next: Handle | undefined) {
    held = next;
    heldClip = bench.clip()?.id;
    if (next) {
      if (bench.selected().length) bench.editor.select(undefined);
      const source = track();
      const at = source ? shotAt(source, bench.time()) : -1;
      if (source) bench.select(at >= 0 ? new Map([[source.id, new Set([at])]]) : new Map(), source.id);
    }
    bench.refresh();
  }

  // ---- What the view shows -----------------------------------------------------------------------
  /** The path of the camera and its keys, for the helper lines of the view. */
  function film(): Film | undefined {
    const source = track();
    const clip = bench.clip();
    const preview = bench.preview();
    if (!source || !clip || !preview || host.through()) return undefined;
    const now = poseAt(bench.time());
    if (!now) return undefined;
    const point = (): CameraPose => ({ position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 });
    const path: (readonly number[])[] = [];
    const first = source.shots[0]!.t;
    const last = source.shots.at(-1)!.t;
    const scratch = point();
    if (last > first) for (let step = 0; step <= PATH_STEPS; step++) if (poseAt(first + (last - first) * step / PATH_STEPS, scratch)) path.push([...scratch.position]);
    const keys = source.shots.flatMap(shot => {
      const key = poseAt(shot.t, point());
      return key ? [{ t: shot.t, ...key }] : [];
    });
    return { now: structuredClone(poseAt(bench.time())!), path, keys, held: held !== undefined };
  }

  const frame = el('div', { className: 'anim-camera-frame', hidden: true }, el('span', {}, 'Ce que voit la caméra'));
  stage.append(frame);
  function showInset() {
    const now = inset && !host.through() && bench.room() ? poseAt(bench.time()) : undefined;
    frame.hidden = !now;
    if (!now) return edit().inset();
    const width = Math.round(Math.max(150, Math.min(320, stage.clientWidth * 0.28)));
    // Under the bar of the view, on the left: the corners of the tools and of the view cube stay free.
    const bar = stage.querySelector<HTMLElement>('.editor-topbar');
    const box = { width, height: Math.round(width * 9 / 16), left: 8, top: (bar ? bar.offsetTop + bar.offsetHeight : 0) + 8 };
    Object.assign(frame.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    edit().inset(now, box);
  }

  /** Balls to take: the camera, what it looks at, and the other keys of its path. */
  function marks(): { readonly at: Vec3; readonly kind: Handle | 'key'; readonly t: number }[] {
    const source = track();
    if (!source || host.through() || !idle()) return [];
    const now = poseAt(bench.time());
    if (!now) return [];
    const time = bench.time();
    const list: { at: Vec3; kind: Handle | 'key'; t: number }[] = [{ at: [...now.position], kind: 'camera', t: time }];
    // What the camera follows is where it is: only a point of its own is taken by the pointer.
    if (held && current()?.follow === undefined) list.push({ at: [...now.target], kind: 'target', t: time });
    const scratch: CameraPose = { position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 };
    for (const shot of source.shots) if (Math.abs(shot.t - time) > 1e-3 && poseAt(shot.t, scratch)) list.push({ at: [...scratch.position], kind: 'key', t: shot.t });
    return list;
  }
  let handled = false;
  function showHandles() {
    const list = marks();
    if (!list.length && !handled) return;
    handled = list.length > 0;
    edit().handles(list.map(({ at, kind }) => ({
      at, size: kind === 'key' ? 0.035 : 0.05,
      color: kind === held ? [1, 0.62, 0.15] as const : kind === 'target' ? [1, 0.85, 0.3] as const : kind === 'key' ? [0.4, 0.75, 0.9] as const : [0.75, 0.93, 1] as const,
    })));
  }

  const centre = (): Vec3 | undefined => (held ? marks().find(mark => mark.kind === held)?.at : undefined);
  const gizmoMode = () => (held === 'target' ? 'move' : mode);
  function showGizmo() {
    const at = centre();
    if (at) {
      owned = true;
      edit().gizmo(gizmoMode(), at, drag?.hot ?? hot);
      // Diagnostic: where the camera and each of its arrows are taken on screen.
      const length = Math.hypot(...at.map((value, axis) => value - edit().cameraPose.position[axis]!)) * GIZMO_SCALE * 0.7;
      const spot = (axis?: number) => edit().project([0, 1, 2].map(k => at[k]! + (k === axis ? length : 0)) as [number, number, number]).map(value => value.toFixed(1)).join(',');
      frame.dataset.cameraGizmo = `at:${spot()};x:${spot(0)};y:${spot(1)};z:${spot(2)}`;
    } else if (owned) {
      owned = false;
      delete frame.dataset.cameraGizmo;
      edit().gizmo(undefined);
      bench.editor.refreshSelection();
    }
  }

  // ---- The bar ------------------------------------------------------------------------------------
  const group = el('span', { className: 'anim-camera-bar', hidden: true });
  bar.append(group);
  function renderBar() {
    const source = track();
    group.hidden = !source || !bench.room();
    if (group.hidden) return;
    const through = host.through();
    const button = (name: string, glyph: Parameters<typeof icon>[0], label: string, title: string, pressed: boolean, click: () => void) => {
      const node = iconButton(icon(glyph), label, click, { pressed, title });
      node.dataset.camera = name;
      return node;
    };
    group.replaceChildren(
      button('hold', 'camera', 'Prendre la caméra', 'Prendre la caméra dans la vue : ses flèches la déplacent, « Poser une clé » l’enregistre à la tête de lecture', held !== undefined && !through, () => { if (through) host.setThrough(false); hold(held && !through ? undefined : 'camera'); }),
      ...(held && !through ? [
        button('move', 'move', 'Déplacer', 'Déplacer la caméra (flèches X, Y, Z), ou la boule jaune : le point qu’elle regarde', mode === 'move', () => { mode = 'move'; refresh(); }),
        button('rotate', 'rotate', 'Tourner', 'Tourner la caméra (anneaux). Une caméra qui vise un point ou un objet se tourne seule', mode === 'rotate', () => { mode = 'rotate'; held = 'camera'; refresh(); }),
      ] : []),
      button('aim', 'pipette', 'Viser', 'Viser : cliquez dans la vue l’objet ou le point que la caméra doit garder au centre', picking, () => pick()),
      button('through', 'eye', 'Piloter', 'Piloter : voir par la caméra et la déplacer (glisser : tourner ; clic droit : glisser ; molette : avancer)', through, () => {
        host.setThrough(!through);
        if (!through) bench.report('Vous voyez par la caméra. Glisser : la tourner ; clic droit : la faire glisser ; molette : avancer ou reculer. Puis « Poser une clé » (Entrée).');
      }),
      button('inset', 'panelRight', 'Petit aperçu', 'Montrer en petit, dans un coin, ce que voit la caméra', inset, () => { inset = !inset; refresh(); }),
    );
  }

  function refresh() {
    if (held && (!track() || bench.selected().length || bench.clip()?.id !== heldClip)) held = undefined;
    if (!track() || !bench.room()) stopPicking();
    renderBar();
    showHandles();
    showGizmo();
    showInset();
  }

  // ---- The pointer --------------------------------------------------------------------------------
  const onView = (event: Event) => event.target instanceof HTMLCanvasElement && stage.contains(event.target);
  const swallow = (event: Event) => { event.preventDefault(); event.stopImmediatePropagation(); };
  const ray = (event: { clientX: number; clientY: number }) => {
    const { origin, direction } = edit().ray(event.clientX, event.clientY);
    return [origin as unknown as Vec3, direction as unknown as Vec3] as const;
  };
  function axisAt(event: PointerEvent): Axis | undefined {
    const at = centre();
    if (!at) return undefined;
    const [origin, direction] = ray(event);
    const scale = Math.hypot(...at.map((value, axis) => value - origin[axis]!)) * GIZMO_SCALE;
    return gizmoMode() === 'move' ? arrowAt(origin, direction, at, scale, scale * 0.12) : ringAt(origin, direction, at, scale * RING_RADIUS, scale * 0.09);
  }
  /** Angle of the pointer around an axis through `at` (undefined: the ring is seen edge-on). */
  function angleAt(event: PointerEvent, at: Vec3, axis: 0 | 1 | 2) {
    const [origin, direction] = ray(event);
    if (Math.abs(direction[axis]!) < 0.05) return undefined;
    const reach = (at[axis]! - origin[axis]!) / direction[axis]!;
    const [i, j] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
    return Math.atan2(origin[j]! + direction[j]! * reach - at[j]!, origin[i]! + direction[i]! * reach - at[i]!);
  }
  const nearest = (event: PointerEvent) => {
    const [origin, forward] = ray(event);
    let best: { mark: ReturnType<typeof marks>[number]; gap: number } | undefined;
    for (const mark of marks()) {
      if (mark.at.reduce((sum, value, axis) => sum + (value - origin[axis]!) * forward[axis]!, 0) <= 0) continue;
      const [x, y] = edit().project([mark.at[0], mark.at[1], mark.at[2]]);
      const gap = Math.hypot(x - event.clientX, y - event.clientY);
      if (gap <= GRAB && (!best || gap < best.gap)) best = { mark, gap };
    }
    return best?.mark;
  };
  /** The handle taken goes to a place of the room: the camera, or the point it looks at. */
  const carry = (base: CameraView, handle: Handle, to: readonly number[]) => (handle === 'camera'
    ? moveCamera(base, to, host.locate)
    : putView(base, { target: [to[0]!, to[1]!, to[2]!] }, host.locate));

  function begin(event: PointerEvent, made: Pick<Drag, 'move' | 'text'> & { hot?: Axis }) {
    const base = current();
    const refusal = blocked(track());
    if (!base || refusal) { if (refusal) bench.report(refusal); return; }
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, base, before: host.waiting(), ...made };
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
  }
  function preview(view: CameraView) {
    if (track()) host.draft(view);
  }

  /** Looking through the camera: the pointer turns it, slides it or carries it around its aim. */
  function fly(event: PointerEvent) {
    const base = current();
    if (!base) return;
    const slide = event.button === 2 || event.shiftKey;
    const aimed = base.follow !== undefined || base.pin === true;
    const { position, target } = placed(base, host.locate);
    const perPixel = 2 * Math.tan(base.fov * Math.PI / 360) / Math.max(1, stage.clientHeight);
    const metres = perPixel * Math.max(0.5, Math.hypot(...position.map((value, axis) => value - target[axis]!)));
    const [x, y] = [event.clientX, event.clientY];
    begin(event, {
      text: slide ? 'Caméra déplacée' : aimed ? 'Caméra tournée autour de ce qu’elle vise' : 'Caméra tournée',
      move: at => {
        const [dx, dy] = [at.clientX - x, at.clientY - y];
        if (slide) return slideCamera(base, -dx * metres, dy * metres, host.locate);
        return aimed ? circleCamera(base, -dx * 0.007, dy * 0.006, host.locate) : turnCamera(base, dx * perPixel, dy * perPixel, host.locate);
      },
    });
  }

  function down(event: PointerEvent) {
    if (!onView(event) || !track() || !idle() || drag) return;
    settle();
    if (picking) {
      if (event.button !== 0) return;
      swallow(event);
      window.addEventListener('pointerup', swallow, { capture: true, once: true });
      window.addEventListener('click', swallow, { capture: true, once: true });
      aimAt(event);
      return;
    }
    if (host.through()) {
      swallow(event);
      fly(event);
      return;
    }
    if (event.button !== 0) return;
    const axis = axisAt(event);
    const at = centre();
    if (axis && at && held) {
      swallow(event);
      const handle = held;
      const base = current();
      if (!base) return;
      if (gizmoMode() === 'move') {
        const [origin, direction] = ray(event);
        const from = rayAxis(origin, direction, at, axis)?.t ?? 0;
        begin(event, {
          hot: axis, text: handle === 'camera' ? 'Caméra déplacée' : 'Point regardé déplacé',
          move: moved => {
            const now = rayAxis(...ray(moved), at, axis);
            return now && carry(base, handle, at.map((value, k) => value + (k === AXES[axis] ? now.t - from : 0)));
          },
        });
        return;
      }
      if (base.follow !== undefined || base.pin) return bench.report('Cette caméra vise un point ou un objet : elle se tourne seule. Mettez « Suit du regard » sur « Rien (point fixe) » pour la tourner à la main.');
      const start = angleAt(event, at, AXES[axis]);
      if (start === undefined) return bench.report('Cet anneau est vu par la tranche : tournez un peu la vue, puis reprenez-le.');
      begin(event, {
        hot: axis, text: 'Caméra tournée',
        move: moved => {
          const now = angleAt(moved, at, AXES[axis]);
          return now === undefined ? undefined : spinCamera(base, AXES[axis], now - start, host.locate);
        },
      });
      return;
    }
    const mark = nearest(event);
    if (!mark) return;
    swallow(event);
    window.addEventListener('click', swallow, { capture: true, once: true });
    if (mark.kind === 'key') {
      bench.seek(mark.t);
      hold('camera');
      return;
    }
    const handle = mark.kind;
    hold(handle);
    const base = current();
    const grip = hitHorizontal(...ray(event), mark.at[1]);
    if (!base || !grip) return;
    // The handle itself slides at its own height, as an object slides on the floor.
    begin(event, {
      text: handle === 'camera' ? 'Caméra déplacée' : 'Point regardé déplacé',
      move: moved => {
        const to = hitHorizontal(...ray(moved), mark.at[1]);
        return to && carry(base, handle, [mark.at[0] + to[0] - grip[0], mark.at[1], mark.at[2] + to[2] - grip[2]]);
      },
    });
  }
  function move(event: PointerEvent) {
    if (!drag) {
      if (!held || event.buttons || !onView(event) || host.through() || !idle()) return;
      const next = axisAt(event);
      if (next !== hot) { hot = next; showGizmo(); }
      return;
    }
    if (event.pointerId !== drag.pointer) return;
    swallow(event);
    if (!drag.next && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < START) return;
    const next = drag.move(event);
    if (!next) return;
    drag.next = next;
    preview(next);
  }
  function up(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointer) return;
    swallow(event);
    const { next, text } = drag;
    drag = undefined;
    if (next) leaveAt(next, text);
    else refresh();
  }
  function cancel() {
    if (!drag) return;
    const { before } = drag;
    drag = undefined;
    host.draft(before);
  }

  function wheel(event: WheelEvent) {
    if (!onView(event) || !host.through() || !track() || !idle() || drag) return;
    swallow(event);
    const refusal = blocked(track());
    const base = flown?.base ?? current();
    if (!base || refusal) { if (refusal) bench.report(refusal); return; }
    if (flown) clearTimeout(flown.timer);
    const { position, target } = placed(base, host.locate);
    const reach = Math.hypot(...position.map((value, axis) => value - target[axis]!));
    const next = advanceCamera(base, -Math.sign(event.deltaY) * Math.max(0.05, Math.min(0.5, reach * 0.1)), host.locate);
    flown = { base: next, timer: window.setTimeout(settle, WHEEL_REST) };
    preview(next);
  }
  /** Writes the move of the wheel, once it rests or before anything else is done. */
  function settle() {
    if (!flown) return;
    clearTimeout(flown.timer);
    const { base } = flown;
    flown = undefined;
    // Keyed or given up meanwhile (Entrée, Échap): nothing waits any more.
    if (host.waiting()) leaveAt(base, 'Caméra avancée ou reculée');
  }

  // ---- « Viser » ------------------------------------------------------------------------------------
  function pick() {
    if (picking) { stopPicking(); bench.report('Viser : annulé.'); renderBar(); return; }
    picking = true;
    stage.dataset.cameraAiming = '';
    bench.report('Viser : cliquez dans la vue l’objet que la caméra doit suivre, ou un point du sol ou d’un mur (Échap : annuler).');
    renderBar();
  }
  function stopPicking() {
    picking = false;
    delete stage.dataset.cameraAiming;
  }
  function aimAt(event: PointerEvent) {
    const room = bench.room();
    stopPicking();
    const cut = edit().cutaway;
    const shown = (room?.entities ?? []).filter(entity => !cut.has(entity.id)).map(entity => ({ ...entity, position: [...host.locate(entity.id) ?? entity.position] as typeof entity.position }));
    const hit = pickHit({ entities: shown }, ...ray(event));
    if (!hit) { bench.report('Viser : rien sous le pointeur.'); renderBar(); return; }
    const point = hit.entity.structure !== undefined;
    change((view, locate) => aimCamera(view, point ? { kind: 'point', at: hit.point } : { kind: 'thing', id: hit.entity.id }, locate),
      point ? 'La caméra garde ce point au centre' : `La caméra suit « ${hit.entity.label} » du regard`);
  }

  const options = { capture: true, signal: lifetime.signal } as const;
  window.addEventListener('pointerdown', down, options);
  window.addEventListener('pointermove', move, options);
  window.addEventListener('pointerup', up, options);
  window.addEventListener('pointercancel', cancel, options);
  window.addEventListener('wheel', wheel, { ...options, passive: false });
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || (!drag && !picking)) return;
    swallow(event);
    if (drag) { cancel(); bench.report('Caméra : geste abandonné, rien n’est écrit.'); } else pick();
  }, options);
  const watch = new ResizeObserver(() => { if (!frame.hidden) showInset(); });
  watch.observe(stage);

  return {
    refresh, film, current, change, hold, pick, settle, selectKey,
    /** Why no key can be written at the play head, if so. */
    get refusal() { return blocked(track()); },
    /** The camera (or its aim) is the thing taken in the view. */
    get held() { return held !== undefined; },
    get ownsGizmo() { return owned; },
    get picking() { return picking; },
    /** The mode closes: nothing of the camera stays in the view. */
    leave() {
      if (flown) { clearTimeout(flown.timer); flown = undefined; }
      drag = undefined;
      held = undefined;
      stopPicking();
      if (owned) edit().gizmo(undefined);
      owned = false;
      if (handled) edit().handles([]);
      handled = false;
      edit().inset();
      frame.hidden = true;
      group.hidden = true;
    },
    dispose() {
      lifetime.abort();
      watch.disconnect();
      frame.remove();
      group.remove();
    },
  };
}
