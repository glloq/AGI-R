/**
 * « Tapis tracé par points », in « Outils › Plateformes › Tapis » (lot CONVOYEURS-1, docs/132; greg 2026-12-21:
 * « des points 3D dans l'espace qui utilisent la logique des conduits, mais avec juste un support »).
 * The points are the top of the belt; each side between two points is one conveyor of the engine
 * on its legs (content/conveyor-line.ts). Gestures, as the ducts' (lot POINTS-1):
 * - « Tracer un tapis », then clicks on the floor at the height chosen: corners at right
 *   angles are added on their own; Page↑ / Page↓ raise or lower the next point (a slope);
 *   Entrée or a double-click ends the line, Échap drops it.
 * - A line chosen (in its list or by clicking one of its pieces): its points are balls; a ball
 *   dragged slides at its height (its neighbours follow, sides stay along X or Z); the chosen
 *   ball goes up or down with Page↑ / Page↓ (Alt: by 1 cm); Suppr takes it off.
 */
import type { Room } from '../content/room';
import {
  LINE_DEFAULTS, LINE_LEVELS, LINE_LIMITS, LINE_SIDES, lineOfPiece, lineProblem, nextLineId, nextPoints, squaredPoints, withConveyorLine, withoutConveyorLine,
  type ConveyorLine, type ConveyorSides, type LinePoint,
} from '../content/conveyor-line';
import { withBeltStyle, type BeltDesign } from '../content/conveyor-look';
import { BELT_LOOKS } from '../content/conveyor-look-names';
import { grabAt, onLevel, type Vec3 } from '../content/points-3d';
import { movedPoints } from '../content/duct-edit';
import { pickHit } from '../runtime/editor-pick';
import { POINT_COLORS, type PointBall } from './point-marks';

type Rgb = readonly [number, number, number];
type Guide = { readonly points: readonly number[]; readonly color: Rgb };

export interface ConveyorHost {
  room(): Room | undefined;
  /** Records the room changed (one step of undo); false when refused (the editor says why). */
  commit(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  guides(segments: readonly Guide[]): void;
  handles?(list: readonly PointBall[]): void;
  grid(): number;
  /** Chooses an object in the view and the inspector. */
  select?(id: string): void;
}

const DRAFT: Rgb = [0.95, 0.76, 0.19];
const LINE: Rgb = [0.45, 0.86, 0.81];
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
  let drawing: { points: LinePoint[]; level: number } | undefined;
  let hover: [number, number] | undefined;
  let drag: { pointer: number; index: number; to?: [number, number]; moved: boolean } | undefined;
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** The settings unfolded by the author stay so from one render to the next. */
  let settingsOpen = false;

  // Not « .route-models » itself: the route tool hides those of its side while a family is shown.
  const element = document.createElement('div');
  element.className = 'conveyor-tool';
  element.dataset.conveyorTool = '';
  element.hidden = true;

  const lines = () => host.room()?.conveyorLines ?? [];
  const line = () => lines().find(item => item.id === chosen);
  const step = () => Math.max(0.05, host.grid());
  const say = (text: string | undefined, kind: 'error' | 'info' = 'error') => { message = text; messageKind = kind; };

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
    const next: ConveyorLine = { id, points, width, speed, ...(sides === 'bare' ? {} : { sides }), ...(look === 'chevron' ? {} : { look }) };
    if (commit(next, `${id}-1`)) say(`Tapis posé : ${points.length - 1} tronçon${points.length > 2 ? 's, commandés ensemble' : ', commandé'} dans « Orchestrer ».`, 'info');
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
        const ahead = nextPoints(drawing.points, [hover[0], drawing.level, hover[1]]);
        shown.push(...('added' in ahead ? ahead.added : []).map(item => [...item] as Vec3));
        // The place under the pointer: a post down to the floor.
        guides.push({ points: [hover[0], 0, hover[1], hover[0], drawing.level, hover[1]], color: DRAFT });
      }
      polyline(shown, DRAFT);
      for (const at of drawing.points) balls.push({ at: [...at] as Vec3, color: DRAFT, size: 0.09 });
    }
    const current = line();
    if (open && current && !drawing) {
      const points = shownPoints(current);
      polyline(points, LINE);
      points.forEach((at, index) => {
        const hot = index === (drag?.index ?? point);
        balls.push({ at, color: hot ? POINT_COLORS.hot : POINT_COLORS.point, size: hot ? 0.13 : 0.1 });
        guides.push({ points: [at[0], 0, at[2], ...at], color: LINE });
      });
    }
    host.guides(guides);
    host.handles?.(balls);
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]') ?? document.querySelector<HTMLCanvasElement>('canvas');
    if (canvas) {
      if (open && current) canvas.dataset.conveyorPoints = shownPoints(current).map(at => host.project(at).map(value => value.toFixed(1)).join(',')).join(';');
      else delete canvas.dataset.conveyorPoints;
    }
  }

  function shownPoints(current: ConveyorLine): Vec3[] {
    let points: Vec3[] = current.points.map(item => [...item] as Vec3);
    if (drag?.to) {
      const flat = movedPoints(points.map(item => [item[0], item[2]] as const), drag.index, drag.to);
      points = points.map((item, index) => [flat[index]![0], item[1], flat[index]![1]] as Vec3);
    }
    return points;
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
      ${drawing ? `<p class="hint" data-conveyor-hint>Cliquez les points sur le sol. Hauteur du prochain : <b>${cm(drawing.level)}</b> (Page↑ Page↓). Entrée ou double-clic pour finir, Échap pour annuler.</p>` : ''}
      ${message ? `<p class="${messageKind === 'error' ? 'route-error' : 'hint'}" data-conveyor-message role="status">${escape(message)}</p>` : ''}
      ${current && !drawing ? `<div class="conveyor-tool-chosen" data-conveyor-chosen="${current.id}">
        <h5>Tapis « ${escape(current.id)} »</h5>
        <p class="hint">${point === undefined ? 'Glissez une boule pour déplacer un point ; cliquez-la pour le monter, le descendre ou le retirer.' : `Point ${point + 1} sur ${current.points.length}, à <b>${cm(current.points[point]![1])}</b> du sol.`}</p>
        <div class="conveyor-tool-actions">${point === undefined ? '' : `
          <button type="button" data-conveyor-raise="1" title="Monter le point de 5 cm (Page↑, Alt : 1 cm)">▲ Monter</button>
          <button type="button" data-conveyor-raise="-1" title="Descendre le point de 5 cm (Page↓, Alt : 1 cm)">▼ Descendre</button>
          <button type="button" data-conveyor-add title="Ajouter un point au milieu du tronçon qui suit (ou du dernier)">+ Point</button>
          <button type="button" data-conveyor-drop title="Retirer ce point (Suppr) ; un tapis en garde deux au moins"${current.points.length <= 2 ? ' disabled' : ''}>− Point</button>`}
          <button type="button" data-conveyor-remove title="Supprimer tout le tapis (une étape d’annulation)">Supprimer le tapis</button></div>
      </div>` : ''}
      <details class="conveyor-tool-look" data-conveyor-settings${settingsOpen ? ' open' : ''}><summary>${current && !drawing ? 'Réglages de ce tapis' : 'Réglages du prochain'} <small>${cm(width)}, ${escape(dress.toLowerCase())}</small></summary>
        <div class="conveyor-tool-settings">
        ${row('Largeur', WIDTHS.map(value => `<button type="button" data-conveyor-width="${value}" ${pressed(Math.abs(value - width) < 1e-6)}>${cm(value)}</button>`).join(''))}
        ${row('Vitesse', SPEEDS.map(([value, label]) => `<button type="button" data-conveyor-speed="${value}" ${pressed(Math.abs(value - Math.abs(speed)) < 1e-6)}>${label}</button>`).join(''))}
        ${row('Bords', LINE_SIDES.map(([value, label, help]) => `<button type="button" data-conveyor-dress="${value}" title="${escape(help)}" ${pressed(value === sides)}>${label}</button>`).join(''))}
        ${row('Aspect de la bande', BELT_LOOKS.map(([value, label, help]) => `<button type="button" data-conveyor-look="${value}" title="${escape(help)}" ${pressed(value === look)}>${label}</button>`).join(''))}
        </div></details></section>`;
    element.querySelector<HTMLDetailsElement>('[data-conveyor-settings]')!.ontoggle = event => { settingsOpen = (event.target as HTMLDetailsElement).open; };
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
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-conveyor-raise]')) button.onclick = event => raisePoint(Number(button.dataset.conveyorRaise) as 1 | -1, event.altKey);
    const add = q<HTMLButtonElement>('[data-conveyor-add]');
    if (add) add.onclick = addPoint;
    const drop = q<HTMLButtonElement>('[data-conveyor-drop]');
    if (drop) drop.onclick = dropPoint;
    const remove = q<HTMLButtonElement>('[data-conveyor-remove]');
    if (remove) remove.onclick = () => {
      const room = host.room();
      if (!room || !chosen) return;
      if (host.commit(withoutConveyorLine(room, chosen))) {
        say(`Tapis « ${chosen} » supprimé.`, 'info');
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
    }
    say(undefined);
    render();
  }

  function setPoint(index: number, at: LinePoint, current: ConveyorLine): boolean {
    const points = current.points.map(item => [...item] as LinePoint);
    points[index] = at;
    const next = { ...current, points };
    const problem = lineProblem(next);
    if (problem) {
      say(problem);
      return false;
    }
    return commit(next);
  }

  /** The chosen point up or down by a step (5 cm, 1 cm with Alt). */
  function raisePoint(way: 1 | -1, fine: boolean) {
    const current = line();
    if (!current || point === undefined) return;
    const at = current.points[point]!;
    if (setPoint(point, [at[0], clampHeight(at[1] + way * (fine ? 0.01 : 0.05)), at[2]], current)) say(undefined);
    render();
  }

  /** The line with these points instead, refused with its reason; `next` is the point then chosen. */
  function withPoints(current: ConveyorLine, points: LinePoint[], next: number | undefined) {
    const made = { ...current, points };
    const problem = lineProblem(made);
    if (problem) say(problem);
    else if (commit(made)) {
      point = next;
      say(undefined);
    }
    render();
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
    withPoints(current, squaredPoints(current.points.filter((_, index) => index !== point)), undefined);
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
        const next = nextPoints(drawing.points, [at[0], drawing.level, at[1]]);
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
        const grab = grabAt(current.points.map(item => [...item] as Vec3), undefined, host.project, event.clientX, event.clientY);
        if (grab) {
          point = grab.index;
          drag = { pointer: event.pointerId, index: grab.index, moved: false };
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
      if (!drag || !current || event.pointerId !== drag.pointer) return false;
      const { origin, direction } = ray(event.clientX, event.clientY);
      const at = onLevel(origin, direction, current.points[drag.index]![1], step());
      if (at) {
        drag.to = at;
        drag.moved = true;
        draw();
      }
      return true;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!open || !drag || event.pointerId !== drag.pointer) return false;
      const current = line();
      const done = drag;
      drag = undefined;
      if (keep && current && done.moved && done.to) {
        const points = shownPointsFrom(current, done.index, done.to);
        const next = { ...current, points };
        const problem = lineProblem(next);
        if (problem) say(problem);
        else commit(next);
      }
      render();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!open) return false;
      const key = event.key;
      if (drawing) {
        if (key === 'Enter') { finish(); return true; }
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
      if (!current || point === undefined) return false;
      if (key === 'PageUp' || key === 'PageDown') {
        raisePoint(key === 'PageUp' ? 1 : -1, event.altKey);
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

  function shownPointsFrom(current: ConveyorLine, index: number, to: [number, number]): LinePoint[] {
    const flat = movedPoints(current.points.map(item => [item[0], item[2]] as const), index, to);
    return current.points.map((item, k) => [round(flat[k]![0]), item[1], round(flat[k]![1])] as LinePoint);
  }
}
