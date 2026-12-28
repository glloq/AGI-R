/**
 * « Tapis tracé par points », in « Outils › Plateformes › Tapis » (lot CONVOYEURS-1, docs/132; greg 2026-12-21:
 * « des points 3D dans l'espace qui utilisent la logique des conduits, mais avec juste un support »).
 * The points are the top of the belt; each side between two points is one conveyor of the engine
 * on its legs (content/conveyor-line.ts). Gestures, as the ducts' (lot POINTS-1):
 * - « Tracer un tapis », then clicks on the floor at the height chosen: corners at right
 *   angles are added on their own; Page↑ / Page↓ raise or lower the next point (a slope);
 *   Entrée or a double-click ends the line, Échap drops it.
 * - A line chosen (in its list or by clicking one of its pieces): its points are the balls of
 *   every point editor of the Lab (POINTS-2, docs/191): dragged on the ground, along an arrow of
 *   the chosen one, up with Maj, held on X, Y or Z; a « + » adds one; the points across a side
 *   follow, so that sides stay along X or Z and no point is added by a move. While a point is
 *   dragged, the belts are outlined where they will be, in red when the line would be refused.
 */
import type { Entity, Room } from '../content/room';
import {
  curveFor, turnOf, LINE_DEFAULTS, LINE_LEVELS, LINE_LIMITS, LINE_SIDES, LINE_TURNS, lineEntities, linePath, lineName, lineOfPiece, lineProblem, lineWithout, movedLine, nextLineId, nextPoints, pulledLine, squaredPoints, withConveyorLine, withoutConveyorLine,
  type ConveyorLine, type ConveyorSides, type LinePoint, type LineTurn,
} from '../content/conveyor-line';
import { curvePoint, curveRadii, curveHeight } from '../content/belt-curve';
import { withBeltStyle, type BeltDesign } from '../content/conveyor-look';
import { BELT_LOOKS } from '../content/conveyor-look-names';
import { alongAxis, grabAt, lockOf, middleOf, nudgeOf, onLevel, toggledLock, type Axis, type Vec3 } from '../content/points-3d';
import { pickHit } from '../runtime/editor-pick';
import { pointMarks, type PointBall } from './point-marks';
import { heldText, POINT_HELP, pointArrows, type ArrowHost } from './point-arrows';

type Rgb = readonly [number, number, number];
type Guide = { readonly points: readonly number[]; readonly color: Rgb };

export interface ConveyorHost extends Pick<ArrowHost, 'gizmo'> {
  room(): Room | undefined;
  /** Records the room changed (one step of undo); false when refused (the editor says why). */
  commit(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  guides(segments: readonly Guide[]): void;
  handles?(list: readonly PointBall[]): void;
  grid(): number;
  /** Says a refusal over the view too, where the author is clicking (docs/190). */
  refused?(text: string): void;
  /** Chooses an object in the view and the inspector. */
  select?(id: string): void;
}

const DRAFT: Rgb = [0.95, 0.76, 0.19];
const LINE: Rgb = [0.45, 0.86, 0.81];
const REFUSED: Rgb = [0.95, 0.25, 0.2];
const SPEEDS = [[0.3, 'Lente'], [0.6, 'Normale'], [1, 'Rapide']] as const;
const WIDTHS = [0.4, 0.6, 0.8, 1] as const;
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const cm = (value: number) => (value >= 1 ? `${String(Math.round(value * 100) / 100).replace('.', ',')} m` : `${Math.round(value * 100)} cm`);
const round = (value: number) => Math.round(value * 1000) / 1000;
const clampHeight = (value: number) => round(Math.min(LINE_LIMITS.height[1], Math.max(LINE_LIMITS.height[0], value)));

export function mountConveyorTool(host: ConveyorHost) {
  let open = false;
  let chosen: string | undefined;
  let point: number | undefined;
  /** Settings of the next line. */
  let level = 0.4;
  let width: number = LINE_DEFAULTS.width;
  let speed: number = LINE_DEFAULTS.speed;
  let sides: ConveyorSides | 'bare' = 'bare';
  let look: BeltDesign = 'chevron';
  let turns: LineTurn = 'curve';
  let drawing: { points: LinePoint[]; level: number } | undefined;
  let hover: [number, number] | undefined;
  /** A point being dragged: from its place (`insert`: a « + », in the middle of that side) to `to`. */
  let drag: { pointer: number; index: number; insert?: number; from: LinePoint; to?: LinePoint; lock?: Axis | undefined; lifted?: boolean } | undefined;
  const arrows = pointArrows(host);
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** The settings unfolded by the author stay so from one render to the next. */
  let settingsOpen = false;

  // Not « .route-models » itself: the route tool hides those of its side while a family is shown.
  const element = document.createElement('div');
  element.className = 'conveyor-tool';
  element.dataset.conveyorTool = '';
  element.hidden = true;

  /** What the next line is made of, for what depends on its turns. */
  const shape = () => { const curve = curveFor(turns); return { width, ...(curve ? { curve } : {}) }; };
  const lines = () => host.room()?.conveyorLines ?? [];
  const line = () => lines().find(item => item.id === chosen);
  const step = () => Math.max(0.05, host.grid());
  const say = (text: string | undefined, kind: 'error' | 'info' = 'error') => {
    message = text;
    messageKind = kind;
    if (text && kind === 'error') host.refused?.(text);
  };

  function commit(next: ConveyorLine, select?: string): boolean {
    const room = host.room();
    if (!room) return false;
    const made = withConveyorLine(room, next);
    if ('reason' in made) {
      say(made.reason);
      return false;
    }
    if (!host.commit(made.room)) return false;
    chosen = next.id;
    if (select) host.select?.(select);
    return true;
  }

  function finish() {
    if (!drawing) return;
    const room = host.room();
    const points = squaredPoints(drawing.points);
    drawing = undefined;
    hover = undefined;
    if (!room || points.length < 2) {
      say('Il faut au moins deux points : recommencez.');
      render();
      return;
    }
    const id = nextLineId(room);
    const next: ConveyorLine = { id, points, speed, ...shape(), ...(sides === 'bare' ? {} : { sides }), ...(look === 'chevron' ? {} : { look }) };
    if (commit(next, `${id}-1`)) {
      const curved = lineEntities(next).filter(piece => piece.shape === 'curve').length;
      const square = points.length - 2 - curved;
      say(`Tapis posé : ${points.length - 1} tronçon${points.length > 2 ? 's' : ''}${curved ? ` et ${curved} virage${curved > 1 ? 's' : ''}` : ''}, commandé${points.length > 2 ? 's ensemble' : ''} dans « Orchestrer ».${turns !== 'square' && square > 0 ? ` ${square > 1 ? `${square} coins restent` : 'Un coin reste'} à angle droit, faute de place pour la courbe.` : ''}`, 'info');
    }
    render();
  }

  /** The last point of the belt being drawn taken back. */
  function dropLast() {
    drawing?.points.pop();
    say(undefined);
    render();
  }

  function ray(x: number, y: number) {
    return host.ray(x, y) as { origin: Vec3; direction: Vec3 };
  }

  function draw() {
    const guides: Guide[] = [];
    const balls: PointBall[] = [];
    const polyline = (points: readonly Vec3[], color: Rgb) => {
      for (let index = 0; index + 1 < points.length; index++) guides.push({ points: [...points[index]!, ...points[index + 1]!], color });
    };
    if (open && drawing) {
      const shown: Vec3[] = drawing.points.map(item => [...item] as Vec3);
      if (hover) {
        const ahead = nextPoints(drawing.points, [hover[0], drawing.level, hover[1]], shape());
        shown.push(...('added' in ahead ? ahead.added : []).map(item => [...item] as Vec3));
        // The place under the pointer: a post down to the floor.
        guides.push({ points: [hover[0], 0, hover[1], hover[0], drawing.level, hover[1]], color: DRAFT });
      }
      polyline(linePath({ points: shown.map(item => [...item] as LinePoint), ...shape() }), DRAFT);
      for (const at of drawing.points) balls.push({ at: [...at] as Vec3, color: DRAFT, size: 0.09 });
    }
    const current = line();
    if (open && current && !drawing) {
      const moved = dragged(current);
      const points = moved?.points ?? current.points;
      const color = moved && lineProblem({ ...current, points }) ? REFUSED : LINE;
      polyline(linePath({ ...current, points }), color);
      if (moved && color === LINE) for (const piece of lineEntities({ ...current, points })) guides.push(outline(piece, color));
      const marks = pointMarks(host.handles !== undefined);
      const hot = moved?.index ?? point;
      marks.points(points, hot, 0.16, !drag && points.length < LINE_LIMITS.points);
      for (const at of points) guides.push({ points: [at[0], current.floor ?? 0, at[2], ...at], color });
      const at = hot === undefined ? undefined : points[hot];
      const held = drag?.lock ?? (drag?.lifted ? 1 : undefined);
      if (at && held !== undefined) marks.axes(at, 0.3, held);
      arrows.show(at, held);
      balls.push(...marks.balls);
      guides.push(...marks.lines);
    } else arrows.show(undefined);
    host.guides(guides);
    host.handles?.(balls);
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]') ?? document.querySelector<HTMLCanvasElement>('canvas');
    if (canvas) {
      if (open && current) canvas.dataset.conveyorPoints = (dragged(current)?.points ?? current.points).map(at => host.project(at).map(value => value.toFixed(1)).join(',')).join(';');
      else delete canvas.dataset.conveyorPoints;
    }
  }

  /** The points as the drag under way leaves them, and where the dragged one is among them. */
  function dragged(current: ConveyorLine): { points: LinePoint[]; index: number } | undefined {
    if (!drag || (!drag.to && drag.insert === undefined)) return undefined;
    const to = drag.to ?? drag.from;
    if (drag.insert !== undefined) return pulledLine(current.points, drag.insert, to);
    return { points: movedLine(current.points, new Map([[drag.index, to]])), index: drag.index };
  }

  /** The twelve edges of a piece (a slope's top follows it). */
  function outline(piece: Entity, color: Rgb): Guide {
    const { position: [x, y, z], size: [w, h, d], shape, slope } = piece;
    if (piece.mechanism?.type === 'conveyor' && piece.mechanism.curve) {
      const { inner, outer } = curveRadii(piece.size, piece.mechanism.curve);
      const at = (radius: number, share: number) => { const [px, pz] = curvePoint(piece, piece.position, share, radius); return [px, curveHeight(piece, piece.position, px, pz, 0.01, 0.01) ?? y + h / 2, pz]; };
      return { points: [inner, outer].flatMap(radius => Array.from({ length: 8 }, (_, i) => [...at(radius, i / 8), ...at(radius, (i + 1) / 8)]).flat()), color };
    }
    const top = (sx: number, sz: number) => {
      if (shape !== 'ramp' || !slope) return y + h / 2;
      return y + ((slope.endsWith('x') ? sx : sz) > 0 === slope.startsWith('+') ? h / 2 : -h / 2);
    };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    const at = ([sx, sz]: readonly [number, number], up: boolean) => [x + sx * w / 2, up ? top(sx, sz) : top(sx, sz) - Math.min(h, 0.1), z + sz * d / 2];
    return { points: corners.flatMap((corner, i) => {
      const next = corners[(i + 1) % 4]!;
      return [...at(corner, true), ...at(next, true), ...at(corner, false), ...at(next, false), ...at(corner, true), ...at(corner, false)];
    }), color };
  }

  function render() {
    const current = line();
    const pressed = (on: boolean) => `aria-pressed="${on}"`;
    const row = (name: string, buttons: string) => `<span>${name}</span><div class="route-presets" role="group" aria-label="${name}">${buttons}</div>`;
    const dress = LINE_SIDES.find(([value]) => value === sides)?.[1] ?? '';
    element.innerHTML = `<section class="route-models">
      <h4>Tapis tracé par points</h4>
      ${drawing || current ? '' : '<p class="route-equipment-help" title="Chaque point est le dessus de la bande, les pieds descendent au sol. Un point plus haut ou plus bas fait une pente.">Un clic par point sur le sol : virages et pentes se font seuls.</p>'}
      <div class="conveyor-tool-settings">
        <label>${drawing ? 'Hauteur du prochain point' : 'Hauteur de départ'} <select data-conveyor-level>${LINE_LEVELS.map(value => `<option value="${value}"${Math.abs(value - level) < 1e-6 ? ' selected' : ''}>${value < 0.1 ? 'Au sol' : cm(value)}</option>`).join('')}${LINE_LEVELS.some(value => Math.abs(value - level) < 1e-6) ? '' : `<option value="${level}" selected>${cm(level)}</option>`}</select></label>
      </div>
      <button type="button" class="route-start" data-conveyor-draw ${pressed(Boolean(drawing))}>${drawing ? 'Terminer le tapis (Entrée)' : current ? 'Tracer un autre tapis' : 'Tracer un tapis'}</button>
      ${drawing ? `<p class="hint" data-conveyor-hint>Cliquez les points sur le sol. Hauteur du prochain : <b>${cm(drawing.level)}</b> (Page↑ Page↓). Entrée ou double-clic pour finir, Échap pour annuler.</p>
        <div class="conveyor-tool-actions"><button type="button" data-conveyor-undo-point title="Enlever le dernier point (Retour arrière)"${drawing.points.length ? '' : ' disabled'}>↶ Point</button></div>` : ''}
      ${message ? `<p class="${messageKind === 'error' ? 'route-error' : 'hint'}" data-conveyor-message role="status">${escape(message)}</p>` : ''}
      ${current && !drawing ? `<div class="conveyor-tool-chosen" data-conveyor-chosen="${current.id}">
        <h5>${escape(lineName(current))}</h5>
        <p class="hint" title="${escape(POINT_HELP)}">${point === undefined ? 'Glissez une boule pour déplacer un point, un « + » bleu pour en ajouter un ; cliquez une boule pour voir ses flèches.' : `Point ${point + 1} sur ${current.points.length}, à <b>${cm(current.points[point]![1])}</b> du sol.`}</p>
        <div class="conveyor-tool-actions">${point === undefined ? '' : `
          <button type="button" data-conveyor-raise="1" title="Monter le point de 5 cm (Page↑, Alt : 1 cm)">▲ Monter</button>
          <button type="button" data-conveyor-raise="-1" title="Descendre le point de 5 cm (Page↓, Alt : 1 cm)">▼ Descendre</button>
          <button type="button" data-conveyor-add title="Ajouter un point au milieu du tronçon qui suit (ou du dernier)">+ Point</button>
          <button type="button" data-conveyor-drop title="Retirer ce point (Suppr) ; un tapis en garde deux au moins"${current.points.length <= 2 ? ' disabled' : ''}>− Point</button>`}
          <button type="button" data-conveyor-remove title="Supprimer tout le tapis (une étape d’annulation)">Supprimer le tapis</button></div>
      </div>` : ''}
      ${current && !drawing ? '' : `<details class="conveyor-tool-look" data-conveyor-settings${settingsOpen ? ' open' : ''}><summary>Réglages du prochain <small>${cm(width)}, ${escape(dress.toLowerCase())}, ${turns === 'square' ? 'angles droits' : turns === 'curve' ? 'virages courbes' : 'virages relevés'}</small></summary>
        <div class="conveyor-tool-settings">
        ${row('Largeur', WIDTHS.map(value => `<button type="button" data-conveyor-width="${value}" ${pressed(Math.abs(value - width) < 1e-6)}>${cm(value)}</button>`).join(''))}
        ${row('Vitesse', SPEEDS.map(([value, label]) => `<button type="button" data-conveyor-speed="${value}" ${pressed(Math.abs(value - Math.abs(speed)) < 1e-6)}>${label}</button>`).join(''))}
        ${row('Bords', LINE_SIDES.map(([value, label, help]) => `<button type="button" data-conveyor-dress="${value}" title="${escape(help)}" ${pressed(value === sides)}>${label}</button>`).join(''))}
        ${row('Virages', LINE_TURNS.map(([value, label, help]) => `<button type="button" data-conveyor-turns="${value}" title="${escape(help)}" ${pressed(value === turns)}>${label}</button>`).join(''))}
        ${row('Aspect de la bande', BELT_LOOKS.map(([value, label, help]) => `<button type="button" data-conveyor-look="${value}" title="${escape(help)}" ${pressed(value === look)}>${label}</button>`).join(''))}
        </div></details>`}</section>`;
    const folded = element.querySelector<HTMLDetailsElement>('[data-conveyor-settings]');
    if (folded) folded.ontoggle = () => { settingsOpen = folded.open; };
    const q = <T extends HTMLElement>(selector: string) => element.querySelector<T>(selector);
    q<HTMLSelectElement>('[data-conveyor-level]')!.onchange = event => {
      level = Number((event.target as HTMLSelectElement).value);
      if (drawing) drawing.level = level;
      render();
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-width]')) button.onclick = () => {
      width = Number(button.dataset.conveyorWidth);
      const current = line();
      if (current && !drawing) commit({ ...current, width });
      render();
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-look]')) button.onclick = () => {
      look = button.dataset.conveyorLook as BeltDesign;
      const current = line();
      if (current && !drawing) commit(withBeltStyle(current, { look: look === 'chevron' ? undefined : look, tint: current.tint }));
      render();
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-dress]')) button.onclick = () => {
      sides = button.dataset.conveyorDress as ConveyorSides | 'bare';
      const current = line();
      if (current && !drawing) {
        const { sides: _old, ...rest } = current;
        void _old;
        commit(sides === 'bare' ? rest : { ...rest, sides });
      }
      render();
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-turns]')) button.onclick = () => {
      turns = button.dataset.conveyorTurns as LineTurn;
      render();
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-speed]')) button.onclick = () => {
      const current = line();
      const sign = current && (current.speed ?? 1) < 0 ? -1 : 1;
      speed = Number(button.dataset.conveyorSpeed);
      if (current && !drawing) commit({ ...current, speed: sign * speed });
      render();
    };
    q<HTMLButtonElement>('[data-conveyor-draw]')!.onclick = () => {
      if (drawing) finish();
      else {
        drawing = { points: [], level };
        point = undefined;
        say(undefined);
      }
      render();
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-raise]')) button.onclick = event => nudge(1, Number(button.dataset.conveyorRaise) * (event.altKey ? 0.01 : 0.05));
    const undo = q<HTMLButtonElement>('[data-conveyor-undo-point]');
    if (undo) undo.onclick = dropLast;
    const add = q<HTMLButtonElement>('[data-conveyor-add]');
    if (add) add.onclick = addPoint;
    const drop = q<HTMLButtonElement>('[data-conveyor-drop]');
    if (drop) drop.onclick = dropPoint;
    const remove = q<HTMLButtonElement>('[data-conveyor-remove]');
    if (remove) remove.onclick = () => {
      const room = host.room();
      if (!room || !chosen) return;
      if (host.commit(withoutConveyorLine(room, chosen))) {
        say(`${lineName({ id: chosen })} supprimé (Ctrl+Z pour revenir).`, 'info');
        chosen = undefined;
        point = undefined;
      }
      render();
    };
    draw();
  }

  function choose(id: string | undefined) {
    chosen = id;
    point = undefined;
    drawing = undefined;
    const current = line();
    if (current) {
      width = current.width ?? LINE_DEFAULTS.width;
      speed = Math.abs(current.speed ?? LINE_DEFAULTS.speed);
      sides = current.sides ?? 'bare';
      look = current.look ?? 'chevron';
      turns = turnOf(current);
    }
    say(undefined);
    render();
  }

  /** The line with its points changed, refused with its reason; `next` is the point then chosen. */
  function withPoints(current: ConveyorLine, points: LinePoint[], next: number | undefined): boolean {
    const made = { ...current, points };
    const problem = lineProblem(made);
    if (problem) say(problem);
    else if (commit(made)) {
      point = next;
      say(undefined);
      render();
      return true;
    }
    render();
    return false;
  }

  /** The chosen point moved along an axis by the keys. */
  function nudge(axis: Axis, delta: number) {
    const current = line();
    if (!current || point === undefined) return;
    const to = current.points[point]!.map((value, k) => (k === axis ? round(value + delta) : value)) as LinePoint;
    to[1] = clampHeight(to[1]);
    withPoints(current, movedLine(current.points, new Map([[point, to]])), point);
  }

  /** A point in the middle of the side after the chosen one (of the last side, from the last point). */
  function addPoint() {
    const current = line();
    if (!current || point === undefined) return;
    if (current.points.length >= LINE_LIMITS.points) {
      say(`Un tapis a au plus ${LINE_LIMITS.points} points.`);
      return render();
    }
    const from = Math.min(point, current.points.length - 2);
    const [a, b] = [current.points[from]!, current.points[from + 1]!];
    const middle = a.map((value, axis) => round((value + b[axis]!) / 2)) as LinePoint;
    withPoints(current, [...current.points.slice(0, from + 1), middle, ...current.points.slice(from + 1)], from + 1);
  }

  function dropPoint() {
    const current = line();
    if (!current || point === undefined) return;
    if (current.points.length <= 2) {
      say('Un tapis garde au moins deux points : « Supprimer le tapis » le retire.');
      return render();
    }
    withPoints(current, lineWithout(current.points, point), undefined);
  }

  return {
    element,
    get open() { return open; },
    get chosen() { return chosen; },
    setOpen(on: boolean) {
      if (open === on) return;
      open = on;
      if (!on) {
        drawing = undefined;
        drag = undefined;
        hover = undefined;
        arrows.release();
        arrows.show(undefined);
        host.guides([]);
        host.handles?.([]);
      }
      element.hidden = !on;
      if (on) render();
    },
    choose,
    /** Draws a new line (from the inspector or a test): the next clicks lay its points. */
    startDrawing() {
      drawing = { points: [], level };
      render();
    },
    roomChanged() {
      if (!open || drag) return;
      if (chosen && !line()) chosen = undefined;
      // Its last point taken away, by the tool or an undo: nothing left to show the arrows of.
      if (point !== undefined && point >= (line()?.points.length ?? 0)) point = undefined;
      render();
    },
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey) return false;
      if (drawing) {
        if (event.detail >= 2 && drawing.points.length >= 2) {
          finish();
          return true;
        }
        const { origin, direction } = ray(event.clientX, event.clientY);
        const at = onLevel(origin, direction, drawing.level, step());
        if (!at) return true;
        const next = nextPoints(drawing.points, [at[0], drawing.level, at[1]], shape());
        // Refused: said at once, what is already drawn stays.
        if ('reason' in next) {
          say(next.reason);
          render();
          return true;
        }
        const { added } = next;
        if (!added.length) {
          if (drawing.points.length >= 2) finish();
          return true;
        }
        if (drawing.points.length + added.length > LINE_LIMITS.points) {
          say(`Une ligne a au plus ${LINE_LIMITS.points} points : Entrée pour la terminer.`);
          render();
          return true;
        }
        drawing.points.push(...added);
        say(undefined);
        render();
        return true;
      }
      const current = line();
      if (current) {
        const balls = current.points.map(item => [...item] as Vec3);
        const grab = grabAt(balls, balls.length < LINE_LIMITS.points ? balls.slice(1).map((_, side) => middleOf(balls, side)) : undefined, host.project, event.clientX, event.clientY);
        // A ball first, then the arrows of the chosen point, then a « + ».
        if (point !== undefined && (!grab || grab.insert !== undefined) && arrows.press(balls[point], event.clientX, event.clientY)) {
          drag = { pointer: event.pointerId, index: point, from: current.points[point]! };
        } else if (grab) {
          const from = grab.insert === undefined ? current.points[grab.index]! : [...middleOf(balls, grab.insert)] as LinePoint;
          drag = { pointer: event.pointerId, index: grab.index, from, ...(grab.insert !== undefined ? { insert: grab.insert } : {}) };
          point = grab.insert === undefined ? grab.index : undefined;
        }
        if (drag) {
          event.target.setPointerCapture(event.pointerId);
          say(undefined);
          render();
          return true;
        }
      }
      // A piece of a line clicked: that line is chosen (the click still chooses the object).
      const room = host.room();
      if (room) {
        const { origin, direction } = ray(event.clientX, event.clientY);
        const hit = pickHit({ entities: room.entities.filter(entity => entity.mechanism?.type === 'conveyor') }, origin, direction);
        const owner = hit && lineOfPiece(room, hit.entity);
        if (owner && owner.id !== chosen) choose(owner.id);
      }
      return false;
    },
    pointerMove(event: PointerEvent): boolean {
      if (!open) return false;
      if (drawing) {
        const { origin, direction } = ray(event.clientX, event.clientY);
        hover = onLevel(origin, direction, drawing.level, step());
        draw();
        return false;
      }
      const current = line();
      if (!drag || !current || event.pointerId !== drag.pointer) {
        if (current && !event.buttons && arrows.hover(point === undefined ? undefined : current.points[point], event.clientX, event.clientY)) draw();
        return false;
      }
      const to = dragTo(event);
      if (to) {
        to[1] = clampHeight(to[1]);
        // Let go of where it began: nothing moved, unless a « + » adds its point there.
        if (drag.to || to.some((value, axis) => Math.abs(value - drag!.from[axis]!) > 1e-6)) drag.to = to;
        draw();
      }
      return true;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!open || !drag || event.pointerId !== drag.pointer) return false;
      const current = line();
      const shape = current && dragged(current);
      drag = undefined;
      arrows.release();
      if (keep && current && shape) withPoints(current, shape.points, shape.index);
      else render();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!open) return false;
      const key = event.key;
      if (drawing) {
        if (key === 'Enter') { finish(); return true; }
        if (key === 'Backspace') { dropLast(); return true; }
        if (key === 'Escape') { drawing = undefined; hover = undefined; say(undefined); render(); return true; }
        if (key === 'PageUp' || key === 'PageDown') {
          const by = (key === 'PageUp' ? 1 : -1) * (event.altKey ? 0.01 : 0.05);
          drawing.level = clampHeight(drawing.level + by);
          level = drawing.level;
          render();
          return true;
        }
        return false;
      }
      const current = line();
      // X, Y or Z while dragging: the point is held on that axis (again: free).
      const lock = drag && !arrows.dragging && !event.ctrlKey && !event.metaKey ? lockOf(key) : undefined;
      if (drag && lock !== undefined) {
        drag.lock = toggledLock(drag.lock, lock);
        say(heldText(drag.lock), 'info');
        render();
        return true;
      }
      if (!current || point === undefined || drag) return false;
      const step = !event.ctrlKey && !event.metaKey ? nudgeOf(event) : undefined;
      if (step) {
        nudge(step.axis, step.delta);
        return true;
      }
      if (key === 'Delete' || key === 'Backspace') {
        dropPoint();
        return true;
      }
      if (key === 'Escape') {
        point = undefined;
        render();
        return true;
      }
      return false;
    },
  };

  /** Where the drag puts the point: along its arrow or its held axis, up with Maj, else on its level. */
  function dragTo(event: PointerEvent): LinePoint | undefined {
    if (!drag) return undefined;
    const { from, lock } = drag;
    const along = (axis: Axis, value: number | undefined) => (value === undefined ? undefined : from.map((old, k) => (k === axis ? round(value) : old)) as LinePoint);
    if (arrows.dragging) {
      const pulled = arrows.pull(event.clientX, event.clientY, undefined);
      return pulled && along(pulled.axis, pulled.value);
    }
    const { origin, direction } = ray(event.clientX, event.clientY);
    drag.lifted = event.shiftKey && lock === undefined;
    if (lock !== undefined || drag.lifted) return along(lock ?? 1, alongAxis(origin, direction, from, lock ?? 1));
    const at = onLevel(origin, direction, from[1], step());
    return at && [at[0], from[1], at[1]];
  }
}
