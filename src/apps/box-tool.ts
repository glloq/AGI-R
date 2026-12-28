/**
 * « Dessiner les boîtes » (docs/208): the collision boxes of one object, drawn and changed on it in
 * the view. A rectangle dragged on the object makes a box that goes through it; the balls of the
 * chosen box pull its faces, the box itself is dragged along the face pressed; keys move it, Suppr
 * takes it off. Every gesture is one change of the room (one undo step), so there is nothing to
 * validate at the end. Editor only.
 */
import { GRAB_PX, grabAt, nudgeOf } from '../content/points-3d';
import {
  boxEdges, boxesOf, boxHatch, boxesUnder, drawnBox, drawRefusal, faceCentre, FACES, hitBox, MAX_BOXES, movedBox, onPlane, pulled, toObject, toRoom, withDrawnBoxes, withFace,
  type Box, type FaceId, type V3,
} from '../content/drawn-boxes';
import type { Entity } from '../content/room';
import { modelBoxes } from './collision-geometry';
import { toKind } from '../content/mesh-config';
import type { PointBall, PointLine } from './point-marks';

export interface BoxHost {
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Readonly<V3>): readonly [number, number];
  /** The object as the room has it now. */
  entity(id: string): Entity | undefined;
  /** One step of undo. */
  commit(entity: Entity): void;
  draw(lines: readonly PointLine[], balls: readonly PointBall[]): void;
  /** The tool starts or ends: the view leaves it the place, or takes it back. */
  changed(on: boolean): void;
  report(text: string): void;
}

/** What the inspector's « Dessiner les boîtes » calls; set by the editor that holds the view. */
export const boxDrawing: { start?: (id: string) => void; stop?: () => void; active: string | undefined } = { active: undefined };

const LIMIT = [0.55, 0.6, 0.66] as const;
const BOX = [0.3, 0.8, 1] as const;
const CHOSEN = [1, 0.55, 0.15] as const;
const HATCH = [0.75, 0.42, 0.14] as const;
const FACE = [1, 1, 1] as const;
/** Radius of a face's ball, for one metre from the camera. */
const BALL = 0.011;

type Drag = { readonly pointer: number; readonly start: readonly Box[]; boxes: readonly Box[]; moved: boolean } & (
  | { readonly kind: 'draw'; readonly axis: 0 | 1 | 2; readonly from: V3 }
  | { readonly kind: 'face'; readonly face: FaceId; readonly at: V3; readonly grabbed: number }
  | { readonly kind: 'move'; readonly axis: 0 | 1 | 2; readonly from: V3; /** What a click without a drag chooses. */ readonly click: number }
);

const cm = (value: number) => String(Math.round(value * 1000) / 10).replace('.', ',');

export function mountBoxTool(stage: HTMLElement, host: BoxHost) {
  let id: string | undefined;
  let chosen: number | undefined;
  let armed = false;
  let drag: Drag | undefined;
  let hot: number | undefined;
  const bar = document.createElement('div');
  bar.className = 'way-bar box-bar';
  bar.dataset.boxBar = '';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Boîtes de collision');
  const text = document.createElement('span');
  text.dataset.boxText = '';
  const button = (label: string, key: string, title: string, run: () => void) => {
    const made = document.createElement('button');
    made.type = 'button';
    made.textContent = label;
    made.title = title;
    made.dataset.box = key;
    // The view keeps the keyboard: Suppr and the arrows go on working after a click here.
    made.onclick = () => { run(); stage.querySelector('canvas')?.focus({ preventScroll: true }); };
    return made;
  };
  const add = button('+ Boîte', 'add', 'Dessiner une boîte : glisser un rectangle sur l’objet, elle le traverse', () => { armed = !armed; render(); });
  const twin = button('Dupliquer', 'copy', 'Une boîte pareille, à côté', duplicate);
  const drop = button('Supprimer', 'remove', 'Retirer la boîte choisie (Suppr)', remove);
  const reset = button('', 'reset', '', restore);
  bar.append(text, add, twin, drop, reset, button('Terminer', 'finish', 'Fermer le dessin des boîtes (Échap) ; tout est déjà gardé', stop));
  stage.append(bar);

  const target = () => (id === undefined ? undefined : host.entity(id));
  const boxes = (entity: Entity): readonly Box[] => drag?.boxes ?? (entity.solid ? boxesOf(entity) : []);
  const whole = (entity: Entity): Box => ({ min: [0, 0, 0], max: [...entity.size] as V3 });
  const rayOf = (entity: Entity, event: { clientX: number; clientY: number }) => {
    const { origin, direction } = host.ray(event.clientX, event.clientY);
    return toObject(entity, origin, direction);
  };
  const faces = (entity: Entity, box: Box) => FACES.map(face => toRoom(entity, faceCentre(box, face)));

  function render() {
    const entity = target();
    bar.hidden = !entity;
    if (!entity) return;
    const list = boxes(entity);
    const box = chosen === undefined ? undefined : list[chosen];
    const size = box && box.max.map((value, k) => cm(value - box.min[k]!)).join(' × ');
    const count = `${list.length} boîte${list.length > 1 ? 's' : ''} sur ${MAX_BOXES}`;
    text.textContent = armed && drag?.kind !== 'draw' ? `Glissez un rectangle sur « ${entity.label} ».${list.length ? '' : entity.solid ? ' Pour l’instant, toute sa boîte arrête R-01.' : ' Pour l’instant, rien n’arrête R-01.'}`
      : box ? `${count} · choisie : ${size} cm`
        : `${count} · cliquez une boîte pour la changer`;
    add.setAttribute('aria-pressed', String(armed));
    add.disabled = list.length >= MAX_BOXES && !drag;
    twin.disabled = !box || list.length >= MAX_BOXES;
    drop.disabled = !box;
    const model = modelBoxes(entity);
    const pushed = entity.mechanism?.type === 'push-block';
    reset.textContent = model?.length ? 'Boîtes du modèle' : 'Boîte entière';
    reset.title = model?.length ? pushed ? 'Partir des boîtes du modèle' : 'Oublier ce dessin : reprendre les boîtes du modèle' : 'Oublier ce dessin : tout l’objet arrête R-01';
    reset.disabled = entity.mesh?.lod !== 'drawn' && !(pushed && model?.length);
    draw(entity, list, box);
  }

  function draw(entity: Entity, list: readonly Box[], box: Box | undefined) {
    const eye = host.ray(0, 0).origin;
    const lines: PointLine[] = [{ points: boxEdges(entity, whole(entity)), color: LIMIT }];
    list.forEach((item, index) => { if (index !== chosen) lines.push({ points: boxEdges(entity, item), color: BOX }); });
    if (box) lines.push({ points: boxHatch(entity, box), color: HATCH }, { points: boxEdges(entity, box), color: CHOSEN });
    const balls = box && !armed ? faces(entity, box).map((at, index) => ({
      at, color: index === hot ? CHOSEN : FACE, size: BALL * (index === hot ? 1.4 : 1) * Math.hypot(...at.map((value, k) => value - eye[k]!)),
    })) : [];
    host.draw(lines, balls);
    // Diagnostic for the tests: the boxes (cm) and where the balls are on the screen.
    bar.dataset.boxes = list.map(item => [...item.min, ...item.max].map(cm).join(' ')).join(';');
    bar.dataset.chosen = String(chosen ?? '');
    bar.dataset.faces = balls.map(({ at }) => host.project(at as V3).map(value => value.toFixed(1)).join(',')).join(';');
  }

  function save(entity: Entity, next: readonly Box[]) {
    host.commit(withDrawnBoxes(entity, next));
    render();
  }
  function remove() {
    const entity = target();
    if (!entity || chosen === undefined || drag) return;
    const next = boxes(entity).filter((_, index) => index !== chosen);
    chosen = undefined;
    armed = !next.length;
    save(entity, next);
    if (!next.length) host.report(`Plus aucune boîte dessinée : toute la boîte de « ${entity.label} » arrête R-01.`);
  }
  function duplicate() {
    const entity = target();
    const box = entity && chosen !== undefined ? boxes(entity)[chosen] : undefined;
    if (!entity || !box || drag || boxes(entity).length >= MAX_BOXES) return;
    // Beside it, on the side of the object that has the most room.
    const room = ([0, 2, 1] as const).flatMap(axis => [{ axis, way: 1, free: entity.size[axis]! - box.max[axis] }, { axis, way: -1, free: box.min[axis] }]);
    const { axis, way } = room.reduce((best, item) => (item.free > best.free + 1e-6 ? item : best));
    const delta: V3 = [0, 0, 0];
    delta[axis] = way * (box.max[axis] - box.min[axis]);
    const next = [...boxes(entity), movedBox(box, delta, entity.size)];
    chosen = next.length - 1;
    save(entity, next);
  }
  function restore() {
    const entity = target();
    if (!entity || drag) return;
    chosen = undefined;
    const model = modelBoxes(entity);
    armed = !model?.length;
    // What R-01 moves is one box unless its author says so: the model's are written as drawn.
    host.commit(entity.mechanism?.type === 'push-block' ? withDrawnBoxes(entity, boxesOf({ size: entity.size, colliders: model })) : toKind(entity, 'simple', model));
    render();
  }

  function stop() {
    if (id === undefined) return;
    id = chosen = drag = hot = undefined;
    armed = false;
    boxDrawing.active = undefined;
    render();
    host.draw([], []);
    host.changed(false);
  }
  function start(next: string) {
    stop();
    const entity = host.entity(next);
    if (!entity) return;
    const refused = drawRefusal(entity) ?? (entity.mesh?.lock ? 'sa précision des collisions est verrouillée' : undefined);
    if (refused) return host.report(`« ${entity.label} » : ${refused}.`);
    id = next;
    armed = !boxes(entity).length;
    boxDrawing.active = id;
    // The keys go to the view at once (and the inspector's button, let go, shows its new state).
    stage.querySelector('canvas')?.focus({ preventScroll: true });
    host.changed(true);
    render();
  }
  boxDrawing.start = start;
  boxDrawing.stop = stop;

  function aim(entity: Entity, event: PointerEvent): Drag | undefined {
    const list = boxes(entity);
    const ray = rayOf(entity, event);
    const common = { pointer: event.pointerId, start: list, boxes: list, moved: false };
    if (armed) {
      const hit = hitBox(ray, whole(entity));
      return hit && { ...common, kind: 'draw', axis: hit.axis, from: hit.point };
    }
    const box = chosen === undefined ? undefined : list[chosen];
    if (box) {
      const grabbed = grabAt(faces(entity, box), undefined, host.project, event.clientX, event.clientY, GRAB_PX)?.index;
      const face = grabbed === undefined ? undefined : FACES[grabbed]!;
      const at = face && faceCentre(box, face);
      const from = at && pulled(ray, at, face.axis);
      if (from !== undefined) return { ...common, kind: 'face', face: face!, at: at!, grabbed: from };
    }
    const under = boxesUnder(ray, list);
    if (!under.length) return undefined;
    // The chosen box wins a drag, wherever it is in the pile; a click goes on to the one behind it.
    const mine = under.findIndex(hit => hit.index === chosen);
    const hit = under[Math.max(0, mine)]!;
    const click = under[(mine + 1) % under.length]!.index;
    chosen = hit.index;
    return { ...common, kind: 'move', axis: hit.axis, from: hit.point, click };
  }

  return {
    get active() { return id !== undefined; },
    stop,
    /** After any change of the room or of the selection. */
    sync(selected: string | undefined) {
      if (id === undefined) return;
      const entity = target();
      if (!entity || selected !== id || drawRefusal(entity)) return stop();
      if (chosen !== undefined && !boxes(entity)[chosen]) chosen = undefined;
      render();
    },
    pointerDown(event: PointerEvent): boolean {
      const entity = target();
      if (!entity || drag) return false;
      drag = aim(entity, event);
      if (!drag) {
        // Beside the object while drawing: the rectangle begins on it. Else the view has the press.
        if (armed) host.report(`Commencez le rectangle sur « ${entity.label} ».`);
        return armed;
      }
      if (event.target instanceof HTMLCanvasElement) event.target.setPointerCapture(event.pointerId);
      render();
      return true;
    },
    /** True while a gesture of this tool is under way. */
    pointerMove(event: PointerEvent): boolean {
      const entity = target();
      if (!entity) return false;
      if (!drag) {
        const box = chosen === undefined || armed ? undefined : boxes(entity)[chosen];
        if (event.buttons || !box) return false;
        const next = grabAt(faces(entity, box), undefined, host.project, event.clientX, event.clientY, GRAB_PX)?.index;
        // Drawn again at each move of the pointer: the camera may have come nearer.
        hot = next;
        render();
        return false;
      }
      if (event.pointerId !== drag.pointer) return false;
      const ray = rayOf(entity, event);
      const at = chosen ?? 0;
      if (drag.kind === 'draw') {
        const to = onPlane(ray, drag.axis, drag.from[drag.axis]);
        const made = to && drawnBox(entity.size, drag.axis, drag.from, to);
        drag.boxes = made ? [...drag.start, made] : drag.start;
        drag.moved = made !== undefined;
        chosen = made ? drag.start.length : undefined;
      } else if (drag.kind === 'face') {
        const now = pulled(ray, drag.at, drag.face.axis);
        if (now === undefined) return true;
        const next = withFace(drag.start[at]!, drag.face, drag.at[drag.face.axis] + now - drag.grabbed, entity.size);
        drag.boxes = drag.start.map((item, index) => (index === at ? next : item));
      } else {
        const to = onPlane(ray, drag.axis, drag.from[drag.axis]);
        if (!to) return true;
        const from = drag.from;
        const next = movedBox(drag.start[at]!, to.map((value, k) => value - from[k]!), entity.size);
        drag.boxes = drag.start.map((item, index) => (index === at ? next : item));
      }
      if (drag.kind !== 'draw') drag.moved = JSON.stringify(drag.boxes) !== JSON.stringify(drag.start);
      render();
      return true;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      const entity = target();
      if (!drag || event.pointerId !== drag.pointer) return false;
      const done = drag;
      drag = undefined;
      if (!entity) return true;
      if (keep && done.moved) {
        armed = false;
        save(entity, done.boxes);
        return true;
      }
      if (done.kind === 'draw') chosen = undefined;
      else if (done.kind === 'move' && keep) chosen = done.click;
      render();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      const entity = target();
      if (!entity || event.ctrlKey || event.metaKey) return false;
      const key = event.key.toLowerCase();
      if (key === 'escape' || key === 'enter') {
        if (drag) {
          if (drag.kind === 'draw') chosen = undefined;
          drag = undefined;
          render();
        } else if (armed && boxes(entity).length && key === 'escape') {
          armed = false;
          render();
        } else stop();
        return true;
      }
      if (key === 'delete' || key === 'backspace') {
        // Never the object itself while its boxes are drawn.
        remove();
        return true;
      }
      const nudge = nudgeOf(event);
      if (!nudge) return false;
      const box = chosen === undefined || drag ? undefined : boxes(entity)[chosen];
      if (!box) return true;
      const delta: V3 = [0, 0, 0];
      delta[nudge.axis] = nudge.delta;
      const next = movedBox(box, delta, entity.size);
      if (JSON.stringify(next) !== JSON.stringify(box)) save(entity, boxes(entity).map((item, index) => (index === chosen ? next : item)));
      return true;
    },
    dispose() {
      stop();
      bar.remove();
      delete boxDrawing.start;
      delete boxDrawing.stop;
    },
  };
}
