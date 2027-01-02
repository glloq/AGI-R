import { grabAt as grabPoint, lockOf, nudgeOf, toggledLock, type Axis } from '../content/points-3d';
import { numberedName } from '../content/numbered-name';
import { POINT_COLORS, pointMarks, type PointBall } from './point-marks';
import { heldText, pointArrows, type ArrowHost } from './point-arrows';
import type { Room, RouteData } from '../content/room';
import { floorLinesOf, isWear, LINE_WIDTHS, type FloorLine } from '../content/route-schema';
import {
  anchorProblem, arrival, insertAnchor, legAt, legMiddles, legPoints, legsOf, LINE_LIMITS, moveAnchor, newRouteId, pullAnchor, removeAnchor, routeAt, tooClose, withLegs, type Legs, type P2,
} from '../content/floor-line-route';
import { avoidLeg, avoidRouter, clearAnchor, fieldOf, type Field } from '../content/floor-line-avoid';
import { ROUTE_HEX, terrainOf, WEAR_HEX, type GroundRules, type Terrain } from '../rendering/floor-line-mesh';
import { joinWear, TRACK_SPAN, wearBend, WEAR_STRENGTH } from '../rendering/floor-wear';
import { BASE_FLOOR, isSlope, stairSteps, STEP_HEIGHT, surfaceUnder } from '../runtime/terrain';
import { hitHorizontal, snap } from '../runtime/editor-pick';
import { icon } from './icons';

type Vec3 = readonly [number, number, number];
type Color = FloorLine['color'];
type Style = FloorLine['style'];
type Arrows = FloorLine['arrows'];
type Head = NonNullable<FloorLine['head']>;
type Settings = { color: Color; width: number; style: Style; arrows: Arrows; head?: Head | undefined; strength?: number | undefined; tint?: string | undefined; bend?: number | undefined; avoid: boolean; fresh?: true | undefined };
type Guide = { readonly points: readonly number[]; readonly color: readonly [number, number, number] };

/** What the tool needs of the editor: the room, its commit (undoable) and the view's hooks. */
export interface FloorLineHost extends Pick<ArrowHost, 'gizmo'> {
  room(): Room | undefined;
  /** Validates and records the room (one step of undo); false when refused (the editor says why). */
  commit(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  /** Draws these routes instead of the room's (a preview), or the room's again. */
  showRoutes(routes: readonly RouteData[]): void;
  guides(segments: readonly Guide[]): void;
  /** The anchors drawn as balls over everything (lot POINTS-1, the Lab's one look of 3D points). */
  handles?(list: readonly PointBall[]): void;
  /** Grid step of the editor (m). */
  grid(): number;
  /** An entity of the room nearer than `distance` along the ray (it hides the line there). */
  blocked(origin: Vec3, direction: Vec3, distance: number): boolean;
  /** A route was chosen: the entity selection is dropped. */
  chose(): void;
  /** Leaves the tool (second Échap). */
  leave(): void;
  /** The tool's state changed (draft, choice, hint): the « Tracés » window shows it again. */
  changed?(): void;
}

const NAMES: Record<Color, string> = { yellow: 'Jaune : circulation', white: 'Blanc : délimitation', red: 'Rouge : interdit', green: 'Vert : sortie', blue: 'Bleu : robot', orange: 'Orange : danger' };
/** Widths offered as buttons (lot TR-7, docs/67): the schema allows 3 to 20 cm. */
const WIDTHS = [[0.03, '3 cm'], [0.05, '5 cm'], [0.08, '8 cm'], [0.12, '12 cm'], [0.2, '20 cm']] as const;
/** Widths of a wear (docs/149): a passage of people; a robot's, over both tracks. */
const WEAR_WIDTHS = {
  steps: [[0.15, '15 cm'], [0.25, '25 cm'], [0.4, '40 cm'], [0.6, '60 cm'], [0.9, '90 cm']],
  tracks: [[0.25, '25 cm'], [TRACK_SPAN, 'R-01'], [0.5, '50 cm'], [0.8, '80 cm']],
} as const;
/** Colours offered for a wear: the first only darkens the floor, the light ones show on a dark one. */
const WEAR_TINTS = [[undefined, 'Gris : le sol, en plus sombre'], ['#5b3d26', 'Terre'], ['#8a4b1f', 'Rouille'], ['#c9bfa8', 'Poussière claire'], ['#dfe3e4', 'Sol poli, presque blanc']] as const;
const STRENGTHS = [[0.4, 'Légère'], [WEAR_STRENGTH, 'Moyenne'], [1, 'Forte']] as const;
/** Small drawings of the styles and arrows (lot TR-7): what the line looks like, not a word. */
const pict = (body: string) => `<svg viewBox="0 0 40 14" width="40" height="14" aria-hidden="true">${body}</svg>`;
const STYLE_PICTURES: Record<Style, string> = {
  solid: pict('<rect x="2" y="5" width="36" height="4" fill="currentColor"/>'),
  dashed: pict('<path d="M2 7h8M15 7h8M28 7h8" stroke="currentColor" stroke-width="4"/>'),
  double: pict('<path d="M2 4h36M2 10h36" stroke="currentColor" stroke-width="2"/>'),
  hazard: pict('<rect x="2" y="3" width="36" height="8" fill="#f2c230"/><path d="M4 11l6-8M12 11l6-8M20 11l6-8M28 11l6-8" stroke="#111" stroke-width="2.6"/>'),
  steps: pict('<path d="M4 7h32" stroke="currentColor" stroke-width="11" stroke-linecap="round" opacity=".25"/><path d="M6 7h28" stroke="currentColor" stroke-width="5" stroke-linecap="round" opacity=".45"/>'),
  tracks: pict('<path d="M2 3h36M2 11h36" stroke="currentColor" stroke-width="4" stroke-dasharray="2 1.2" opacity=".7"/>'),
};
const ARROW_PICTURES: Record<Arrows, string> = {
  none: pict('<path d="M4 7h32" stroke="currentColor" stroke-width="2.4"/><path d="M14 2l12 10" stroke="currentColor" stroke-width="1.4" opacity=".7"/>'),
  forward: pict('<path d="M3 7h24" stroke="currentColor" stroke-width="2.4"/><path d="M26 2l10 5-10 5z" fill="currentColor"/>'),
  both: pict('<path d="M13 7h14" stroke="currentColor" stroke-width="2.4"/><path d="M14 2L4 7l10 5zM26 2l10 5-10 5z" fill="currentColor"/>'),
};
const HEAD_PICTURES: Record<Head, string> = {
  triangle: pict('<path d="M4 7h18" stroke="currentColor" stroke-width="2.4"/><path d="M20 1l14 6-14 6z" fill="currentColor"/>'),
  chevron: pict('<path d="M4 7h14" stroke="currentColor" stroke-width="2.4"/><path d="M20 1.5l12 5.5-12 5.5" fill="none" stroke="currentColor" stroke-width="3"/>'),
};
const HEADS: Record<Head, string> = { triangle: 'Pointe pleine', chevron: 'Chevron' };
const STYLES: Record<Style, string> = { solid: 'Pleine', dashed: 'Tirets', double: 'Double', hazard: 'Hachurée', steps: 'Passage usé', tracks: 'Traces de chenilles' };
const ARROWS: Record<Arrows, string> = { none: 'Sans flèche', forward: 'Flèches →', both: 'Flèches ↔' };
/* The models (one click sets everything) are in the catalogue's « Tracés » part (route-presets.ts). */
const NO_WEAR = { strength: undefined, tint: undefined, bend: undefined } as const;
const HINT_DRAW = 'Clic : point de passage · Maj : tronçon droit · Entrée ou double-clic : terminer · Retour arrière : retirer le dernier · Échap : annuler';
const HINT_SELECTED = 'Glisser un point pour le déplacer · Flèche rouge ou bleue : le long de X ou Z · X ou Z en glissant : tenir cet axe · « + » bleu, ou Alt+clic sur la ligne : nouveau point · Touches fléchées : 5 cm (Alt : 1 cm) · Suppr : retirer le point choisi, ou la ligne';
/** Screen distance (px) within which a handle is grabbed. */
const GRAB = 12;
const HANDLE = 0.07;

const hexRgb = (hex: string) => [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255) as unknown as [number, number, number];
/** Icon of the tool (an L-shaped path ending in an arrow): its button and its bar. */
// Same markup as `icon()`, kept here so the game's icons (initial bundle) do not grow.
export const FLOOR_LINE_ICON = '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 18h7v-8h9"/><path d="M17 7l3 3-3 3"/></svg>';

/** The robot's ground rules (named, so the terrain module stays tree-shaken in the game). */
const RULES: GroundRules = { BASE_FLOOR, STEP_HEIGHT, isSlope, stairSteps, surfaceUnder };

const metres = (value: number) => `${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m`;

/**
 * « Ligne au sol » (docs/54 § 5, lot L1): draws floor lines in the 3D view of « Construire ». A
 * click per anchor, Entrée to finish; the bar over the view sets the colour, width, style and
 * arrows of the line being drawn or of the chosen one. A chosen line shows its anchors as squares
 * to drag; Alt+click adds one, Suppr removes it. Everything goes through the editor's commit:
 * one step of undo per finished line, per moved anchor, per change of the bar.
 */
export function mountFloorLineTool(stage: HTMLElement, host: FloorLineHost) {
  const bar = document.createElement('div');
  bar.className = 'line-bar';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Ligne au sol');
  bar.innerHTML = `
    <span class="line-bar-title">${FLOOR_LINE_ICON}<span data-line-title>Ligne au sol</span></span>
    <span class="line-pictures" role="group" aria-label="Type de marquage">${(Object.keys(STYLES) as Style[]).map(style =>
      `<button type="button" data-line-style="${style}" aria-label="${STYLES[style]}" title="${STYLES[style]}${style === 'hazard' ? ' (jaune et noir, quelle que soit la couleur)' : ''}">${STYLE_PICTURES[style]}</button>`).join('')}</span>
    <span class="line-widths" role="group" aria-label="Largeur" data-line-widths></span>
    <span class="line-widths" role="group" aria-label="Force de l’usure" data-line-strengths>${STRENGTHS.map(([value, name]) =>
      `<button type="button" data-line-strength="${value}" title="Usure ${name.toLowerCase()}">${name}</button>`).join('')}</span>
    <span class="line-colors" role="group" aria-label="Couleur de l’usure" data-wear-only>${WEAR_TINTS.map(([tint, name]) =>
      `<button type="button" data-line-tint="${tint ?? ''}" aria-label="${name}" title="${name}" style="--swatch:${tint ?? WEAR_HEX}"></button>`).join('')}<input type="color" data-line-tint-own aria-label="Couleur de l’usure" title="Une autre couleur"></span>
    <details class="line-fine" data-wear-only data-line-fine><summary>Réglages fins</summary>
      <label>Largeur <input type="range" min="0.1" max="1.2" step="0.01" data-line-fine-width><output></output></label>
      <label title="À quelle distance d’un angle l’usure commence à tourner ; 0 : angle vif">Arrondi des angles <input type="range" min="0" max="2" step="0.05" data-line-fine-bend><output></output></label>
      <label>Transparence <input type="range" min="0" max="90" step="5" data-line-fine-clear><output></output></label>
      <button type="button" data-line-fine-reset title="Largeur, angles, couleur et transparence du modèle">Réglages du modèle</button>
    </details>
    <span class="line-pictures" role="group" aria-label="Flèches" data-paint-only>${(Object.keys(ARROWS) as Arrows[]).map(arrows =>
      `<button type="button" data-line-arrows="${arrows}" aria-label="${ARROWS[arrows]}" title="${ARROWS[arrows]}">${ARROW_PICTURES[arrows]}</button>`).join('')}${(Object.keys(HEADS) as Head[]).map(head =>
      `<button type="button" data-line-head="${head}" aria-label="${HEADS[head]}" title="Style des flèches : ${HEADS[head].toLowerCase()}">${HEAD_PICTURES[head]}</button>`).join('')}</span>
    <span class="line-colors" role="group" aria-label="Couleur" data-paint-only>${(Object.keys(NAMES) as Color[]).map(color =>
      `<button type="button" data-line-color="${color}" aria-label="${NAMES[color]}" title="${NAMES[color]}" style="--swatch:${ROUTE_HEX[color]}"></button>`).join('')}</span>
    <label class="line-avoid" data-paint-only title="Peinture usée devant les portes et là où une usure du sol croise la ligne. Décoché : peinture neuve."><input type="checkbox" data-line-worn> Usée</label>
    <label class="line-avoid" title="Éviter les meubles : la ligne contourne les gros meubles et les murs, et passe par les portes. Décoché : tronçons en L."><input type="checkbox" data-line-avoid> Éviter</label>
    <span class="line-bar-info" data-line-info></span>
    <button class="has-icon" type="button" data-line-delete aria-label="Supprimer la ligne" title="Supprimer la ligne (Suppr)" hidden>${icon('trash')}</button>
    <p class="line-bar-hint" data-line-hint></p>`;
  stage.append(bar);
  const q = <T extends Element>(selector: string) => bar.querySelector<T>(selector)!;
  const widthBox = q<HTMLElement>('[data-line-widths]');
  const info = q<HTMLElement>('[data-line-info]');
  const hint = q<HTMLElement>('[data-line-hint]');
  const title = q<HTMLElement>('[data-line-title]');
  const remove = q<HTMLButtonElement>('[data-line-delete]');
  const avoidBox = q<HTMLInputElement>('[data-line-avoid]');
  const wornBox = q<HTMLInputElement>('[data-line-worn]');
  const ownTint = q<HTMLInputElement>('[data-line-tint-own]');
  /** The settings each kind of wear had when it was left for another style. */
  const lastWear = new Map<Style, Partial<Settings>>();

  let active = false;
  /** Settings of the next line (the last ones used). */
  let settings: Settings = { color: 'yellow', width: 0.08, style: 'solid', arrows: 'none', avoid: true };
  /** The line being drawn: its anchors and legs, and whether Maj was held for the next leg. */
  let draft: { anchors: P2[]; straight: boolean[] } | undefined;
  let hover: P2 | undefined;
  let straightNext = false;
  let selected: string | undefined;
  /** The anchor last clicked or dragged on the chosen line (Suppr removes it). */
  let anchor: number | undefined;
  let drag: { pointer: number; index: number; legs: Legs; moved?: P2; joins?: string | undefined; lock?: Axis | undefined; added?: boolean } | undefined;
  let ground: { room: Room; terrain: Terrain } | undefined;
  /** Obstacles of the room (docs/54 § 6), computed again after any change of the room. */
  let obstacles: { room: Room; field: Field } | undefined;
  /** The draft's own points (its anchors), kept while only the pointer moves. */
  let draftCache: { key: string; room: Room | undefined; route: FloorLine } | undefined;
  /** A hover path took more than 8 ms: until the next click, the preview shows an L. */
  let slow = false;
  /** Under the pointer: a point the line cannot start or turn at (inside a large piece of furniture). */
  let hoverBlocked = false;
  /** Under the pointer: the wear a point would join. */
  let hoverJoins: string | undefined;
  /** The X and Z arrows on the chosen anchor (POINTS-2): it stays on the ground. */
  const arrows = pointArrows(host, true);
  /** Shown in the hint until the next click (a leg with no passage, an anchor moved out). */
  let notice: string | undefined;

  const canvas = () => stage.querySelector('canvas');
  // The room's floor lines, valid and with their defaults; its cables and pipes are not this tool's.
  const routes = () => floorLinesOf(host.room()?.routes);
  const chosen = () => routes().find(route => route.id === selected);
  const current = (): Settings => {
    const route = chosen();
    return route ? { color: route.color, width: route.width, style: route.style, arrows: route.arrows, head: route.head, strength: route.strength, tint: route.tint, bend: route.bend, avoid: route.avoid ?? false, fresh: route.fresh } : settings;
  };

  function field(): Field | undefined {
    const room = host.room();
    if (!room) return undefined;
    if (obstacles?.room !== room) obstacles = { room, field: fieldOf(room.entities) };
    return obstacles.field;
  }

  const noPassage = (width: number) => `Aucun passage de ${Math.round(width * 100)} cm pour un tronçon : il reste en L. Déplacez un point, ou tenez Maj pour un trait droit.`;

  /** A route on these legs: round the furniture when it avoids, else in L or straight legs. */
  function routed<T extends FloorLine>(route: T, legs: Legs): T {
    const shape = route.avoid ? field() : undefined;
    const router = shape ? avoidRouter(shape, route.width) : undefined;
    const result = withLegs(route, legs, router);
    if (router?.failed) notice = noPassage(route.width);
    return result;
  }

  /**
   * Where an anchor clicked at `point` goes when the line avoids: there, or just outside a large
   * piece of furniture whose edge is within 20 cm; undefined (and why, in the hint) inside it.
   */
  function anchorFor(point: P2, avoid: boolean, width: number): P2 | undefined {
    const shape = avoid ? field() : undefined;
    if (!shape) return point;
    const clear = clearAnchor(shape, point, width);
    if (!clear.point) {
      notice = `Ce point est sous « ${clear.obstacle?.label ?? 'un meuble'} » : posez-le à côté, ou décochez « Éviter ».`;
      showBar();
      host.changed?.();
    }
    return clear.point;
  }

  /** Height of the ground a line is painted on at (x, z): ramps, stairs, low steps, else the floor. */
  function heightAt(x: number, z: number) {
    const room = host.room();
    if (!room) return BASE_FLOOR;
    if (ground?.room !== room) ground = { room, terrain: terrainOf(room.entities, RULES) };
    let top = BASE_FLOOR;
    for (const entity of ground.terrain.supports) {
      const surface = surfaceUnder(entity, entity.position as [number, number, number], x, z, 0);
      if (surface !== undefined && surface > top) top = surface;
    }
    return top;
  }

  /** The ground point under the pointer: the floor, a ramp, a tread or a step (a few refinements). */
  function groundHit(x: number, y: number): { point: P2; distance: number; origin: Vec3; direction: Vec3 } | undefined {
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    let height: number = BASE_FLOOR;
    let hit: [number, number, number] | undefined;
    for (let pass = 0; pass < 4; pass++) {
      hit = hitHorizontal(origin, direction, height);
      if (!hit) return undefined;
      const next = heightAt(hit[0], hit[2]);
      if (Math.abs(next - height) < 1e-4) break;
      height = next;
    }
    if (!hit) return undefined;
    return { point: [hit[0], hit[2]], distance: Math.hypot(hit[0] - origin[0], hit[1] - origin[1], hit[2] - origin[2]), origin, direction };
  }

  const snapped = ([x, z]: P2): P2 => [snap(x, host.grid()), snap(z, host.grid())];
  /** A point of a wear: on another wear when it is near one (they join there), else on the grid. */
  function worn(point: P2): { point: P2; joins?: string } {
    const join = isWear(current()) ? joinWear(point, routes().filter(route => isWear(route) && !(drag && route.id === selected))) : undefined;
    if (!join) return { point: snapped(point) };
    return { point: [Math.round(join.point[0] * 1000) / 1000, Math.round(join.point[1] * 1000) / 1000], joins: join.id };
  }

  /** Squares on the anchors (the active one larger, in orange), and the cursor while drawing. */
  function drawGuides() {
    const guides: Guide[] = [];
    let balls: readonly PointBall[] = [];
    const square = ([x, z]: P2, size: number, color: readonly [number, number, number]) => {
      const y = heightAt(x, z) + 0.01;
      const corners = [[x - size, z - size], [x + size, z - size], [x + size, z + size], [x - size, z + size]];
      const points: number[] = [];
      corners.forEach((corner, i) => {
        const next = corners[(i + 1) % 4]!;
        points.push(corner[0]!, y, corner[1]!, next[0]!, y, next[1]!);
      });
      guides.push({ points, color });
    };
    const route = chosen();
    if (route && !draft) {
      const legs = drag ? (drag.moved ? moved(route, drag.legs, drag.index, drag.moved, drag.added) : drag.legs) : legsOf(route);
      const marks = pointMarks(host.handles !== undefined);
      const at = legs.anchors.map(([x, z]) => [x, heightAt(x, z) + 0.01, z] as const);
      marks.points(at, drag?.index ?? anchor, HANDLE, false);
      if (!drag && legs.anchors.length < LINE_LIMITS.anchors) for (const [x, z] of legMiddles(route)) marks.mark([x, heightAt(x, z) + 0.01, z], HANDLE * 0.6, POINT_COLORS.plus);
      const hot = at[drag?.index ?? anchor ?? -1];
      if (hot && drag?.lock !== undefined) marks.axes(hot, 0.25, drag.lock);
      arrows.show(hot, drag?.lock);
      guides.push(...marks.lines);
      balls = marks.balls;
    } else arrows.show(undefined);
    for (const item of draft?.anchors ?? []) square(item, HANDLE, [1, 1, 1]);
    if (active && hover) square(hover, settings.width / 2 + 0.02, hoverBlocked ? [0.95, 0.2, 0.15] : hoverJoins ? [0.35, 0.95, 0.55] : hexRgb(isWear(settings) ? WEAR_HEX : ROUTE_HEX[settings.color]));
    host.guides(guides);
    host.handles?.(balls);
  }

  /**
   * The route the draft would give with `extra` as its next anchor. Its own legs are computed once
   * per click; only the leg to the pointer is computed as it moves (an L when that took over 8 ms).
   */
  function draftRoute(extra?: P2): FloorLine | undefined {
    if (!draft) return undefined;
    const anchors = extra ? [...draft.anchors, extra] : draft.anchors;
    if (anchors.length < 2 || tooClose(anchors)) return undefined;
    const key = JSON.stringify([draft, settings]);
    if (draftCache?.key !== key || draftCache.room !== host.room()) {
      draftCache = { key, room: host.room(), route: routed({ id: 'ligne-en-cours', profile: 'floor-line', ...settings, points: [] } as FloorLine, draft) };
    }
    const base = draftCache.route;
    if (!extra) return base;
    const last = draft.anchors.at(-1)!;
    const first = arrival(base.points, extra);
    const shape = settings.avoid && !straightNext && !slow ? field() : undefined;
    const start = performance.now();
    const path = shape ? avoidLeg(shape, last, extra, settings.width, first) : undefined;
    if (performance.now() - start > 8) slow = true;
    const leg = path ?? legPoints(last, extra, straightNext, first);
    return { ...base, anchors: anchors.map(([x, z]) => [x, z]), points: [...base.points, ...leg.map(([x, z]) => [x, z] as [number, number])] };
  }

  /** The line with an anchor moved: what is aligned with it follows, except into furniture or off another wear. */
  function moved(route: FloorLine, legs: Legs, index: number, to: P2, added = false): Legs {
    if (added) return moveAnchor(legs, index, to);
    const shape = route.avoid ? field() : undefined;
    return pullAnchor(legs, index, to, (at, place) => (isWear(route) && (at === 0 || at === legs.anchors.length - 1))
      || Boolean(shape && !clearAnchor(shape, place, route.width).point));
  }

  /** Shows the room's lines, the one being drawn, or a chosen one being dragged. */
  function preview() {
    // Every route of the room is shown (its cables and pipes too), the chosen line as dragged.
    const shown: RouteData[] = [...host.room()?.routes ?? []];
    const route = chosen();
    if (drag?.moved && route) {
      const pulled = routed(route, moved(route, drag.legs, drag.index, drag.moved, drag.added));
      if (!tooClose(pulled.points)) shown.splice(shown.findIndex(item => item.id === route.id), 1, pulled);
    }
    const pending = draftRoute(hover);
    if (pending) shown.push(pending);
    host.showRoutes(shown);
    drawGuides();
    const view = canvas();
    if (view) {
      view.dataset.lineDraft = String(draft?.anchors.length ?? 0);
      if (active && hoverJoins) view.dataset.lineJoins = hoverJoins;
      else delete view.dataset.lineJoins;
      if (selected) view.dataset.lineSelected = selected;
      else delete view.dataset.lineSelected;
      // Diagnostic: the stored path of the chosen line (« x,z;x,z »).
      const path = chosen()?.points.map(point => point.join(',')).join(';');
      if (path) view.dataset.linePath = path;
      else delete view.dataset.linePath;
    }
  }

  /** The bar: shown with the tool or a chosen line, on the settings of the one it changes. */
  function showBar() {
    const route = chosen();
    bar.hidden = !active && !route;
    const shown = current();
    for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-line-color]')) button.setAttribute('aria-pressed', String(button.dataset.lineColor === shown.color));
    const widths: (readonly [number, string])[] = [...(shown.style === 'steps' || shown.style === 'tracks' ? WEAR_WIDTHS[shown.style] : WIDTHS)];
    if (!widths.some(([value]) => value === shown.width)) widths.push([shown.width, `${Math.round(shown.width * 100)} cm`]);
    const widthKey = widths.map(item => item.join(' ')).sort().join();
    if (widthBox.dataset.key !== widthKey) {
      widthBox.dataset.key = widthKey;
      widthBox.innerHTML = widths.sort((a, b) => a[0] - b[0]).map(([value, name]) => `<button type="button" data-line-width="${value}" title="Largeur de la bande : ${name}">${name}</button>`).join('');
      for (const button of widthBox.querySelectorAll<HTMLButtonElement>('[data-line-width]')) button.onclick = () => apply({ width: Number(button.dataset.lineWidth) });
    }
    for (const button of widthBox.querySelectorAll<HTMLButtonElement>('[data-line-width]')) button.setAttribute('aria-pressed', String(Number(button.dataset.lineWidth) === shown.width));
    for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-line-style]')) button.setAttribute('aria-pressed', String(button.dataset.lineStyle === shown.style));
    for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-line-arrows]')) button.setAttribute('aria-pressed', String(button.dataset.lineArrows === shown.arrows));
    for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-line-head]')) {
      button.setAttribute('aria-pressed', String(button.dataset.lineHead === (shown.head ?? 'triangle')));
      button.disabled = shown.arrows === 'none';
    }
    avoidBox.checked = shown.avoid;
    wornBox.checked = !shown.fresh;
    for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-line-strength]')) button.setAttribute('aria-pressed', String(Number(button.dataset.lineStrength) === (shown.strength ?? WEAR_STRENGTH)));
    for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-line-tint]')) button.setAttribute('aria-pressed', String(button.dataset.lineTint === (shown.tint ?? '')));
    ownTint.value = shown.tint ?? WEAR_HEX;
    ownTint.dataset.used = String(shown.tint !== undefined && !WEAR_TINTS.some(([tint]) => tint === shown.tint));
    showFine('width', shown.width, `${Math.round(shown.width * 100)} cm`);
    showFine('bend', wearBend(shown), wearBend(shown) < 0.01 ? 'vifs' : `${Math.round(wearBend(shown) * 100)} cm`);
    const clear = Math.round((1 - (shown.strength ?? WEAR_STRENGTH)) * 100);
    showFine('clear', clear, `${clear} %`);
    // A wear has neither painted colour nor arrows, but settings of its own.
    bar.dataset.wear = String(isWear(shown));
    // Hazard stripes are yellow and black whatever the colour.
    bar.dataset.hazard = String(shown.style === 'hazard');
    title.textContent = isWear(shown) ? (route ? numberedName('Usure', route.id) : 'Nouvelle usure au sol') : route ? numberedName('Ligne', route.id) : 'Nouvelle ligne au sol';
    remove.hidden = !route;
    info.textContent = route ? `${metres(length(route))} · ${legsOf(route).anchors.length} points` : draft ? `${draft.anchors.length} point(s)` : '';
    hint.textContent = hint.title = notice ?? (route && !draft ? HINT_SELECTED : HINT_DRAW);
  }

  const length = (route: Pick<FloorLine, 'points'>) => route.points.reduce((sum, point, i) => (i ? sum + Math.hypot(point[0] - route.points[i - 1]![0], point[1] - route.points[i - 1]![1]) : 0), 0);

  /** Replaces a route of the room (undefined: removes it) through the editor's commit. */
  function save(id: string, change: (route: FloorLine) => FloorLine | undefined) {
    const room = host.room();
    if (!room) return false;
    const line = routes().find(route => route.id === id);
    const next = (room.routes ?? []).flatMap(route => {
      if (route.id !== id) return [route];
      const changed = line && change(line);
      return changed ? [changed] : [];
    });
    return host.commit({ ...room, routes: next });
  }

  /** A slider of « Réglages fins »: its place (unless it is the one being moved) and its value in words. */
  function showFine(key: 'width' | 'bend' | 'clear', value: number, words: string) {
    const input = q<HTMLInputElement>(`[data-line-fine-${key}]`);
    if (Number(input.value) !== value) input.value = String(value);
    input.nextElementSibling!.textContent = words;
  }

  /** Applies a change of the bar to the chosen line (one step of undo) or to the next one. */
  function apply(asked: Partial<Settings>) {
    const before = current();
    const change = { ...asked };
    // From paint to wear, from people to tracks or back: the width of the new kind, and no trace of
    // what it does not have.
    const style = change.style ?? before.style;
    if (style !== before.style && (isWear({ style }) || isWear(before))) {
      change.width ??= style === 'steps' ? 0.6 : style === 'tracks' ? TRACK_SPAN : Math.min(before.width, LINE_WIDTHS.band) === before.width ? before.width : 0.08;
      if (isWear({ style })) Object.assign(change, { arrows: 'none', head: undefined, fresh: undefined });
      // Each kind of wear has its own settings: those it had last time, never those of the other.
      if (isWear(before)) lastWear.set(before.style, { width: before.width, strength: before.strength, tint: before.tint, bend: before.bend });
      Object.assign(change, NO_WEAR, isWear({ style }) && !('avoid' in asked) ? lastWear.get(style) : {});
    }
    // A model gives every setting: what it does not say is the default.
    if ('avoid' in asked && 'style' in asked) Object.assign(change, NO_WEAR, asked);
    settings = { ...before, ...change };
    notice = undefined;
    // Its avoidance and its width (the room it needs) change the path of a line.
    if (selected) save(selected, route => ('avoid' in change || 'width' in change ? routed({ ...route, ...change }, legsOf(route)) : { ...route, ...change }));
    refresh();
  }

  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-line-color]')) button.onclick = () => apply({ color: button.dataset.lineColor as Color });
  for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-line-style]')) button.onclick = () => apply({ style: button.dataset.lineStyle as Style });
  for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-line-arrows]')) button.onclick = () => apply({ arrows: button.dataset.lineArrows as Arrows });
  // The middle strength is the default: not written in the room; nor is a filled head.
  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-line-strength]')) button.onclick = () => apply({ strength: Number(button.dataset.lineStrength) === WEAR_STRENGTH ? undefined : Number(button.dataset.lineStrength) });
  for (const button of bar.querySelectorAll<HTMLButtonElement>('button[data-line-head]')) button.onclick = () => apply({ head: button.dataset.lineHead === 'chevron' ? 'chevron' : undefined });
  avoidBox.onchange = () => apply({ avoid: avoidBox.checked });
  wornBox.onchange = () => apply({ fresh: wornBox.checked ? undefined : true });
  remove.onclick = () => removeChosen(true);

  for (const button of bar.querySelectorAll<HTMLButtonElement>('[data-line-tint]')) button.onclick = () => apply({ tint: button.dataset.lineTint || undefined });
  ownTint.onchange = () => apply({ tint: ownTint.value.toLowerCase() });
  // While a slider moves, only its words follow; the line changes when it is let go: one step of undo.
  const fine = (key: 'width' | 'bend' | 'clear', words: (value: number) => string, change: (value: number) => Partial<Settings>) => {
    const input = q<HTMLInputElement>(`[data-line-fine-${key}]`);
    input.oninput = () => showFine(key, Number(input.value), words(Number(input.value)));
    input.onchange = () => apply(change(Number(input.value)));
  };
  fine('width', value => `${Math.round(value * 100)} cm`, width => ({ width }));
  fine('bend', value => (value < 0.01 ? 'vifs' : `${Math.round(value * 100)} cm`), bend => ({ bend }));
  fine('clear', value => `${value} %`, value => ({ strength: Math.round(100 - value) / 100 }));
  q<HTMLButtonElement>('[data-line-fine-reset]').onclick = () => apply({ ...NO_WEAR, width: current().style === 'tracks' ? TRACK_SPAN : 0.6 });

  /** Finishes the line being drawn: a new route of the room, chosen. Returns why not, if it cannot. */
  function finish(): string | undefined {
    const room = host.room();
    if (!draft || !room) return 'Aucune ligne en cours : cliquez au sol pour poser son premier point.';
    const fail = (problem: string) => {
      notice = problem;
      refresh();
      return problem;
    };
    if (draft.anchors.length < 2) return fail('Une ligne demande au moins deux points : cliquez au sol pour en poser.');
    const route = routed({ id: newRouteId(room.routes ?? [], isWear(settings) ? 'usure' : 'ligne'), profile: 'floor-line', ...settings, points: [] } as FloorLine, draft);
    if ((room.routes?.length ?? 0) >= LINE_LIMITS.routes) return fail(`Un niveau a au plus ${LINE_LIMITS.routes} lignes au sol.`);
    if (route.points.length > LINE_LIMITS.points || tooClose(route.points)) return fail('Cette ligne ne tient pas : un tronçon est trop court ou il y a trop de points.');
    if (!host.commit({ ...room, routes: [...room.routes ?? [], route] })) return 'L’éditeur a refusé cette ligne.';
    draft = undefined;
    notice = undefined;
    select(route.id);
    return undefined;
  }

  /** Retour arrière while drawing: the last anchor. */
  function back() {
    if (!draft) return;
    draft.anchors.pop();
    draft.straight.pop();
    if (!draft.anchors.length) draft = undefined;
    refresh();
  }

  function cancel() {
    draft = undefined;
    refresh();
  }

  /** Suppr: the active anchor if the line keeps two, else the line; the bar's button: the line. */
  function removeChosen(whole = false) {
    const route = chosen();
    if (!route) return;
    const legs = legsOf(route);
    const fewer = !whole && anchor !== undefined ? removeAnchor(legs, anchor) : undefined;
    if (fewer) {
      save(route.id, item => routed(item, fewer));
      anchor = undefined;
    } else {
      save(route.id, () => undefined);
      selected = undefined;
    }
    refresh();
  }

  /** Chooses a line (undefined: none). */
  function select(id: string | undefined) {
    if (id !== selected) anchor = undefined;
    selected = id;
    if (id) host.chose();
    refresh();
  }

  function refresh() {
    if (selected && !chosen()) {
      selected = undefined;
      anchor = undefined;
    }
    showBar();
    preview();
    host.changed?.();
  }

  /** The anchor of the chosen line under a client point, or the « + » of a leg, if any. */
  function handleAt(x: number, y: number) {
    const route = chosen();
    if (!route) return undefined;
    const raised = ([ax, az]: P2) => [ax, heightAt(ax, az), az] as const;
    const { anchors } = legsOf(route);
    return grabPoint(anchors.map(raised), anchors.length < LINE_LIMITS.anchors ? legMiddles(route).map(raised) : undefined, host.project, x, y, GRAB);
  }
  /** Where the chosen anchor stands (none, or a line being drawn: undefined). */
  function anchorAt(): Vec3 | undefined {
    const at = !draft && anchor !== undefined ? chosen() && legsOf(chosen()!).anchors[anchor] : undefined;
    return at && [at[0], heightAt(at[0], at[1]) + 0.01, at[1]];
  }

  return {
    bar,
    /** Edit bar of the « Tracés » window (lot TR-6): an anchor is chosen (it may be removed). */
    get pointChosen() { return chosen() !== undefined && anchor !== undefined; },
    /** A new anchor halfway along the leg after the chosen anchor (or the last leg); it is chosen. */
    addPoint() {
      const route = chosen();
      if (!route) return;
      const legs = legsOf(route);
      const leg = Math.min(anchor ?? legs.anchors.length - 2, legs.anchors.length - 2);
      const a = legs.anchors[leg]!;
      const b = legs.anchors[leg + 1]!;
      const changed = routed(route, insertAnchor(legs, leg, snapped([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])));
      if (tooClose(changed.points)) notice = 'Pas de point ici : il tomberait sur son voisin.';
      else if (save(route.id, () => changed)) anchor = leg + 1;
      refresh();
    },
    /** The chosen anchor only: a line keeps two at least. */
    removePoint() {
      const route = chosen();
      if (!route || anchor === undefined) return;
      const fewer = removeAnchor(legsOf(route), anchor);
      if (!fewer) notice = 'Un marquage garde deux points au moins : supprimez le tracé pour l’enlever.';
      else {
        save(route.id, item => routed(item, fewer));
        anchor = undefined;
      }
      refresh();
    },
    removeRoute() { removeChosen(true); },
    /** Anchors of the line being drawn (0: none). */
    get drawing() { return draft?.anchors.length ?? 0; },
    get hint() { return hint.textContent ?? ''; },
    /** Settings of the chosen line, else of the next one. */
    get settings(): Settings { return current(); },
    /** Why the last action did nothing, until the next one (shown in the window). */
    get notice() { return notice; },
    /** Whether a client point is on a cross of the chosen route (a drag starts there). */
    grabs(x: number, y: number) { return handleAt(x, y) !== undefined; },
    finish,
    back,
    cancel,
    /** A preset of the « Tracés » window: the next line's settings, and the chosen line's. */
    usePreset(change: Settings) {
      apply(change);
    },
    /** A line between two anchors computed elsewhere (« Relier deux objets »), routed like a drawn one. */
    place(anchors: readonly P2[]): string | undefined {
      selected = undefined;
      draft = { anchors: anchors.map(([x, z]) => [x, z] as P2), straight: anchors.map(() => false) };
      const problem = finish();
      if (problem) draft = undefined;
      refresh();
      return problem;
    },
    /** The tool is on (« Ligne au sol » in the tools of the view) or off. */
    setActive(on: boolean) {
      if (active === on) return;
      active = on;
      if (!on) {
        draft = undefined;
        hover = undefined;
      }
      refresh();
    },
    get selected() { return selected; },
    select,
    /** After any change of the room (commit, undo, redo): the chosen line may be gone. */
    roomChanged() {
      ground = undefined;
      if (!drag) refresh();
    },
    /** Returns true when the click belongs to the tool (the editor does nothing more with it). */
    pointerDown(event: PointerEvent, tool: string): boolean {
      if (event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return false;
      notice = undefined;
      slow = false;
      const handle = !draft ? handleAt(event.clientX, event.clientY) : undefined;
      const onArrow = (!handle || handle.insert !== undefined) && anchor !== undefined && arrows.press(anchorAt(), event.clientX, event.clientY);
      if (handle || onArrow) {
        const route = chosen()!;
        event.target.setPointerCapture(event.pointerId);
        const legs = legsOf(route);
        const added = !onArrow && handle?.insert !== undefined;
        drag = { pointer: event.pointerId, index: onArrow ? anchor! : handle!.index, legs: added ? insertAnchor(legs, handle!.insert!, snapped(legMiddles(route)[handle!.insert!]!)) : legs, added };
        anchor = drag.index;
        refresh();
        return true;
      }
      const hit = groundHit(event.clientX, event.clientY);
      const route = chosen();
      // Alt+click on the chosen line (tool on or not): a new anchor there, in the leg under the pointer.
      if (hit && route && !draft && event.altKey && routeAt([route], hit.point, 0.05)) {
        const leg = legAt(route, hit.point);
        const changed = routed(route, insertAnchor(legsOf(route), leg, snapped(hit.point)));
        if (!tooClose(changed.points) && save(route.id, () => changed)) anchor = leg + 1;
        refresh();
        return true;
      }
      if (active) {
        if (!hit) return true;
        if (event.detail >= 2 && draft) {
          finish();
          return true;
        }
        const joined = worn(hit.point);
        // On another wear, the place is already good: nothing to move it away from.
        const point = joined.joins ? joined.point : anchorFor(joined.point, settings.avoid, settings.width);
        if (!point) return true;
        const problem = anchorProblem(draft?.anchors ?? [], point);
        if (problem) {
          notice = problem;
          refresh();
          return true;
        }
        if (!draft) {
          draft = { anchors: [], straight: [] };
          selected = undefined;
        } else draft.straight.push(event.shiftKey);
        draft.anchors.push(point);
        refresh();
        return true;
      }
      if (!hit || (tool === 'view' && !event.shiftKey)) return false;
      const found = routeAt(routes(), hit.point);
      // An object between the camera and the line is what the click is for.
      if (!found || host.blocked(hit.origin, hit.direction, hit.distance - 0.02)) return false;
      select(found.id);
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      if (drag && event.pointerId === drag.pointer) {
        const from = drag.legs.anchors[drag.index]!;
        if (arrows.dragging) {
          const pulled = arrows.pull(event.clientX, event.clientY);
          if (pulled) drag.moved = pulled.axis === 0 ? [pulled.value, from[1]] : [from[0], pulled.value];
          preview();
          return true;
        }
        const hit = groundHit(event.clientX, event.clientY);
        if (hit) {
          const place = worn(hit.point);
          // X or Z pressed while dragging: the point is held on that axis.
          drag.moved = drag.lock === undefined ? place.point : drag.lock === 0 ? [place.point[0], from[1]] : [from[0], place.point[1]];
          drag.joins = drag.lock === undefined ? place.joins : undefined;
        }
        preview();
        return true;
      }
      if (!event.buttons && arrows.hover(anchorAt(), event.clientX, event.clientY)) drawGuides();
      if (!active || event.buttons) return false;
      const hit = groundHit(event.clientX, event.clientY);
      const place = hit && worn(hit.point);
      hover = place?.point;
      hoverJoins = place?.joins;
      const shape = settings.avoid ? field() : undefined;
      hoverBlocked = Boolean(hover && !hoverJoins && shape && !clearAnchor(shape, hover, settings.width).point);
      straightNext = event.shiftKey;
      preview();
      return false;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!drag || event.pointerId !== drag.pointer) return false;
      const { index, legs, moved: to, joins, added } = drag;
      drag = undefined;
      arrows.release();
      // A « + » let go where it was taken adds its point there.
      const target = to ?? (added ? legs.anchors[index] : undefined);
      const route = chosen();
      const placed = keep && target && route ? joins ? target : anchorFor(target, route.avoid ?? false, route.width) : undefined;
      if (placed && route && (added || placed[0] !== legs.anchors[index]![0] || placed[1] !== legs.anchors[index]![1])) {
        const changed = routed(route, moved(route, legs, index, placed, added));
        if (tooClose(changed.points)) notice = 'Ce point tomberait sur son voisin : il reste où il était.';
        else if (save(route.id, () => changed)) anchor = index;
      } else if (keep && target && !placed) notice = hint.textContent ?? undefined;
      if (added && route && legsOf(chosen() ?? route).anchors.length < legs.anchors.length) anchor = undefined;
      refresh();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      const key = event.key.toLowerCase();
      const lock = drag && !arrows.dragging && !event.ctrlKey && !event.metaKey ? lockOf(key) : undefined;
      if (drag && lock !== undefined && lock !== 1) {
        drag.lock = toggledLock(drag.lock, lock);
        notice = heldText(drag.lock);
        refresh();
        return true;
      }
      if (event.key === 'Shift' && active) {
        straightNext = true;
        preview();
        return false;
      }
      if (draft) {
        if (key === 'enter') finish();
        else if (key === 'escape') cancel();
        else if (key === 'backspace' || key === 'delete') back();
        else return false;
        return true;
      }
      if (selected && (key === 'delete' || key === 'backspace')) {
        removeChosen();
        return true;
      }
      // Arrows: the chosen anchor along X and Z, 5 cm (Alt: 1 cm), as every point of the Lab (lot POINTS-1).
      const nudge = nudgeOf(event);
      const route = chosen();
      if (nudge && nudge.axis !== 1 && route && anchor !== undefined && !drag && !event.ctrlKey && !event.metaKey) {
        const legs = legsOf(route);
        const from = legs.anchors[anchor]!;
        const to: P2 = nudge.axis === 0 ? [Math.round((from[0] + nudge.delta) * 1000) / 1000, from[1]] : [from[0], Math.round((from[1] + nudge.delta) * 1000) / 1000];
        const changed = routed(route, moved(route, legs, anchor, to));
        if (tooClose(changed.points)) notice = 'Ce point tomberait sur son voisin : il reste où il était.';
        else save(route.id, () => changed);
        refresh();
        return true;
      }
      if (key === 'escape' && selected) {
        select(undefined);
        return true;
      }
      if (key === 'escape' && active) {
        host.leave();
        return true;
      }
      return false;
    },
    keyUp(event: KeyboardEvent) {
      if (event.key === 'Shift' && active) {
        straightNext = false;
        preview();
      }
    },
    /** Test diagnostic: `data-line-probe` on the stage (« x,z;x,z ») → their screen points. */
    probe() {
      const view = canvas();
      const asked = stage.dataset.lineProbe;
      if (!view || !asked) return;
      view.dataset.lineProbeScreen = asked.split(';').map(pair => {
        const [x, z] = pair.split(',').map(Number) as [number, number];
        return host.project([x, heightAt(x, z), z]).map(value => value.toFixed(1)).join(',');
      }).join(';');
    },
    hide() {
      active = false;
      draft = undefined;
      hover = undefined;
      selected = undefined;
      drag = undefined;
      bar.hidden = true;
      arrows.release();
      arrows.show(undefined);
      host.guides([]);
      host.handles?.([]);
    },
  };
}
