import { isDuctTube } from '../content/duct-tubes';
import type { WallOpening } from '../content/room';
import { partLengths } from '../content/wall-openings';
import { circlePoints, LIGHT_SHAPE, openingBoxes, roomOfPoint, shapePoints, sidesFollow, tourHeight, type LightShape } from '../content/light-shapes';
import { WALL_SIDES } from '../content/wall-bases';
import { mountOpenings } from './wall-openings-panel';
import type { Entity, Room, RouteData } from '../content/room';
import { numberedName } from '../content/numbered-name';
import { BARRIER_COLORS, BARRIER_KIND_STYLES, BARRIER_KINDS, CABLE_COLORS, CABLE_LOOKS, GLOW_COLORS, GLOW_KINDS, PIPE_COLORS, ROUTE_LIMITS, routesOf, isTube, type Barrier, type Cable, type Glow, type Pipe, type Tube, type TubePoint } from '../content/route-schema';
import {
  FACE_NORMALS, insertTubePoint, newTubeId, squareLeg, surfaceHit, tubeAt, tubeLength, tubePointAt, tubeTooClose,
} from '../content/tube-route';
import { withAttach } from '../content/tube-follow';
import { movedTube, tubeWithout } from '../content/tube-move';
import { joinPoint, onAxis } from '../content/tube-junctions';
import { alongAxis, liftAxis, middleOf, nudged, onLevel, withCoordinate } from '../content/tube-points';
import { grabAt as grabPoint, lockOf, nudgeOf, toggledLock, type Axis } from '../content/points-3d';
import { pointMarks, type PointBall } from './point-marks';
import { heldText, POINT_HELP, pointArrows, type ArrowHost } from './point-arrows';
import { branchesOf, REACH, withSprinklers } from '../content/sprinklers';
import { PROTECTOR, TRAY, TUBE_HEX } from '../rendering/tube-mesh';
import { barrierPicture } from './barrier-pictures';
import { icon } from './icons';
import { surfacePresetPicker } from './surface-preset-picker';

type Vec3 = readonly [number, number, number];
type Guide = { readonly points: readonly number[]; readonly color: readonly [number, number, number] };
export type TubeProfile = Tube['profile'];
type CableSettings = Pick<Cable, 'color' | 'radius' | 'sag' | 'look'>;
type Look = Cable['look'];
type PipeSettings = Pick<Pipe, 'color' | 'radius' | 'clamps' | 'solid'>;
type BarrierSettings = Pick<Barrier, 'kind' | 'color' | 'radius' | 'height' | 'solid'> & { style?: Barrier['style'] | undefined; finish?: Barrier['finish'] | undefined };
type GlowSettings = Pick<Glow, 'kind' | 'color' | 'radius' | 'spacing'>;
/** What the click of a shape lays (question 3194). */
const SHAPE_HINT: Record<LightShape['kind'], string> = {
  circle: 'Cliquez un mur, le sol ou le plafond : l’anneau s’y pose, centré sous le pointeur.',
  door: 'Cliquez une porte ou un passage : la lumière l’entoure du côté où vous êtes.',
  room: 'Cliquez dans une pièce : la lumière en fait le tour.',
};
export const SHAPE_NAMES: Record<LightShape['kind'], string> = { circle: 'Cercle lumineux', door: 'Contour de porte', room: 'Tour de pièce' };
type AnySettings = Partial<Omit<CableSettings, 'color'> & Omit<PipeSettings, 'color'> & Omit<BarrierSettings, 'color' | 'kind'> & Omit<GlowSettings, 'color' | 'kind'>> & { color?: string; signal?: string; kind?: string };
/** Kinds of glowing lines (lot TR-3) and the spacings offered for night lights. */
const GLOW_NAMES: Record<Glow['kind'], string> = { dots: 'Veilleuses', strip: 'Bandeau LED' };
const GLOW_SPACINGS = [0.25, 0.5, 1, 2] as const;
const GLOW_HELP = 'Veilleuses : petits points lumineux espacés · Bandeau LED : bande lumineuse continue ; ils brillent sans éclairer (aucune lampe en plus)';
/** Kinds of barriers (lot TR-2) and their usual heights, offered in the bar. */
const BARRIER_NAMES: Record<Barrier['kind'], string> = { plinth: 'Plinthe', 'low-wall': 'Muret', railing: 'Rambarde', cord: 'Cordon', handrail: 'Main courante', bumper: 'Rail anti-choc', paint: 'Bande peinte' };
/** Names of the styles of a kind (lot TR-8): the kind's own first (absent from the room). */
const STYLE_NAMES: Record<Barrier['kind'], string> = { plinth: 'Plinthe', 'low-wall': 'Muret', railing: 'Lisses', cord: 'Corde', handrail: 'Ronde', bumper: 'Rail', paint: 'Pleine' };
const BARRIER_STYLE_NAMES: Record<NonNullable<Barrier['style']>, string> = { bars: 'Barreaux', panel: 'Tôle perforée', cables: 'Câbles tendus', glass: 'Vitre', tube: 'Tube simple', frame: 'Verre feuilleté', mesh: 'Grillage', planks: 'Planches', square: 'Carrée', double: 'Double', belt: 'Sangle', chain: 'Chaîne', dashes: 'Tirets', hazard: 'Hachurée', arrows: 'Flèches' };
const BARRIER_HEIGHTS: Record<Barrier['kind'], readonly number[]> = {
  plinth: [0.05, 0.08, 0.12, 0.2], 'low-wall': [0.3, 0.5, 0.75, 1, 1.25, 1.5], railing: [0.5, 0.8, 1, 1.2], cord: [0.8, 0.9, 1], handrail: [0.8, 0.9, 1], bumper: [0.08, 0.12, 0.2], paint: [0.03],
};
/** Widths of a painted band (half-widths, m): 5, 8 and 10 cm. */
const PAINT_RADII = [0.025, 0.04, 0.05] as const;
/** Thicknesses of a low wall (half, m): 5 to 20 cm. */
const LOW_WALL_RADII = [0.025, 0.05, 0.075, 0.1] as const;
const BARRIER_HELP = 'Rambarde : poteaux et lisses, le robot bute mais voit à travers · Cordon : poteaux et corde qui pend · Main courante : barre sur pattes, contre un mur · Rail anti-choc : bande épaisse contre le mur, vers 30 cm';

/** What the tool needs of the editor (as « Ligne au sol », with the surfaces a click can land on). */
export interface TubeHost extends Pick<ArrowHost, 'gizmo'> {
  room(): Room | undefined;
  commit(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  project(point: Vec3): readonly [number, number];
  showRoutes(routes: readonly RouteData[]): void;
  guides(segments: readonly Guide[]): void;
  /** The points drawn as balls over everything (lot POINTS-1, the Lab's one look of 3D points). */
  handles?(list: readonly PointBall[]): void;
  /** Entities a tube can be laid on, and that hide a tube behind them (shown, not locked, not cut away). */
  surfaces(): readonly Entity[];
  /** A tube was chosen (its profile): the entity selection and a chosen floor line are dropped. */
  chose(profile: TubeProfile): void;
  leave(): void;
  /** The tool's state changed (draft, choice, hint): the « Tracés » window shows it again. */
  changed?(): void;
}

const COLOR_NAMES: Record<string, string> = {
  black: 'Noir', grey: 'Gris', red: 'Rouge', blue: 'Bleu', yellow: 'Jaune', earth: 'Vert et jaune : terre',
  green: 'Vert : eau', orange: 'Orange : électricité', metal: 'Métal nu', white: 'Blanc', wood: 'Bois', warm: 'Blanc chaud', amber: 'Ambre',
};
const PIPE_NAMES: Record<string, string> = { red: 'Rouge : incendie', yellow: 'Jaune : gaz', blue: 'Bleu : air', grey: 'Gris : vapeur' };
/** Radii offered: a bare cable, a conduit (standard diameters, 16 to 50 mm), a busbar trunk (half-thickness), a pipe. */
const RADII: Record<Look | 'pipe' | 'barrier' | 'glow', readonly number[]> = {
  bare: [0.005, 0.008, 0.012, 0.02], conduit: [0.008, 0.01, 0.0125, 0.016, 0.02, 0.025], busbar: [0.015, 0.02, 0.025, 0.03], tray: [0.015, 0.02, 0.025, 0.03], protector: [0.01, 0.015, 0.02], pipe: [0.02, 0.03, 0.04, 0.06, 0.08, 0.12],
  barrier: [0.008, 0.012, 0.02, 0.03],
  glow: [0.01, 0.015, 0.02, 0.03],
};
/** The settings without their keys left undefined (a strict schema refuses them). */
const defined = <T extends object>(value: T): T => Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
/** Radius a cable takes when it changes look. */
const LOOK_RADIUS: Record<Look, number> = { bare: 0.012, conduit: 0.01, busbar: 0.025, tray: 0.025, protector: 0.015 };
const LOOK_NAMES: Record<Look, string> = { bare: 'Câble nu', conduit: 'Sous gaine', busbar: 'Canalisation', tray: 'Chemin de câbles', protector: 'Passe-câble au sol' };
const LOOK_HELP = 'Rendu du câble : nu (souple, il pend), sous gaine (tube rond rigide, à angle droit) canalisation préfabriquée (conduit plat, rigide, à angle droit), chemin de câbles (gouttière ouverte) ou passe-câble au sol (rampe basse que le robot franchit)';
/** Grid along the surface a point is laid on (docs/55 § 5.1). */
const SURFACE_GRID = 0.05;

const HINT_DRAW: Record<'cable' | 'rigid', string> = {
  cable: 'Clic sur une surface : point de passage · Entrée ou double-clic : terminer · Retour arrière : retirer le dernier · Échap : annuler',
  rigid: 'Clic sur une surface : point de passage, à angle droit · Maj : tronçon libre · Entrée ou double-clic : terminer · Retour arrière : retirer le dernier · Échap : annuler',
};
const HINT_SELECTED = `${POINT_HELP}, ou le tube · Ctrl en glissant : reposer sur une surface`;
/** The surface a point lies on, by its face (1 to 6), in the list of points (lot C4). */
const FACE_WORDS = ['contre une face tournée vers +X', 'contre une face tournée vers −X', 'posé au sol ou sur un dessus', 'sous un plafond', 'contre une face tournée vers +Z', 'contre une face tournée vers −Z'];
const HANDLE = 0.05;

const hexRgb = (hex: string) => [1, 3, 5].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255) as unknown as [number, number, number];
const label = (profile: TubeProfile, color: string) => (profile === 'pipe' ? PIPE_NAMES[color] : undefined) ?? COLOR_NAMES[color] ?? color;
/** How far off its surface a point is laid: a radius for a cable or a pipe, none for a barrier (it stands on it). */
const liftOf = (settings: { profile: TubeProfile; radius: number }) => (settings.profile === 'barrier' || settings.profile === 'glow' ? 0 : settings.radius);
const section = (radius: number) => `${Math.round(radius * 400)} × ${Math.round(radius * 200)} cm`;
const size = (radius: number) => (radius < 0.015 ? `${Math.round(radius * 2000)} mm` : `${(radius * 200).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} cm`);
const metres = (value: number) => `${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m`;
const centreOf = (point: TubePoint): Vec3 => [point[0], point[1], point[2]];

/** A tube's points moved off their surfaces by `delta` (a change of radius keeps it against them). */
function offset(points: readonly TubePoint[], delta: number): TubePoint[] {
  const round = (value: number) => Math.round(value * 1e4) / 1e4;
  return points.map(point => {
    if (point.length !== 4) return point;
    const normal = FACE_NORMALS[point[3] - 1]!;
    return [round(point[0] + normal[0] * delta), round(point[1] + normal[1] * delta), round(point[2] + normal[2] * delta), point[3]];
  });
}

/**
 * Câbles et tuyaux in the « Tracé » tool (docs/55 § 5, lot T1): a click on any surface lays a point
 * a radius off it; a pipe goes at right angles (Maj: a free part), a cable through the points and
 * hangs between two in the air. A chosen tube shows its points as crosses to drag along the
 * surfaces; Alt+click adds one, Suppr removes it. Each finished tube, moved point or change of the
 * bar is one step of undo, through the editor's commit.
 */
export function mountTubeTool(stage: HTMLElement, host: TubeHost) {
  const bar = document.createElement('div');
  bar.className = 'line-bar';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Câble ou tuyau');
  bar.innerHTML = `
    <span class="line-bar-title"><span data-tube-title>Nouveau câble</span></span>
    <span class="line-colors" role="group" aria-label="Couleur" data-tube-colors></span>
    <div class="low-wall-finish" data-tube-finish hidden></div>
    <select data-tube-kind aria-label="Sorte de bordure" title="${BARRIER_HELP}">${BARRIER_KINDS.map(kind => `<option value="${kind}"${kind === 'plinth' || kind === 'paint' || kind === 'low-wall' ? ' hidden' : ''}>${BARRIER_NAMES[kind]}</option>`).join('')}</select>
    <span class="tube-styles" role="group" aria-label="Style de la bordure" data-tube-styles></span>
    <select data-tube-glow aria-label="Sorte de balisage" title="${GLOW_HELP}">${GLOW_KINDS.map(kind => `<option value="${kind}">${GLOW_NAMES[kind]}</option>`).join('')}</select>
    <select data-tube-height aria-label="Hauteur de la bordure" title="Hauteur de la bordure"></select>
    <select data-tube-spacing aria-label="Espacement des veilleuses" title="Espacement des veilleuses">${GLOW_SPACINGS.map(value => `<option value="${value}">tous les ${String(value).replace('.', ',')} m</option>`).join('')}</select>
    <select data-tube-look aria-label="Rendu" title="${LOOK_HELP}">${CABLE_LOOKS.map(look => `<option value="${look}">${LOOK_NAMES[look]}</option>`).join('')}</select>
    <select data-tube-radius aria-label="Diamètre" title="Diamètre"></select>
    <label class="line-avoid" data-tube-sag-label title="Mou : creux du câble entre deux points en l’air (0 : tendu)">Mou <input type="range" min="0" max="0.5" step="0.05" data-tube-sag></label>
    <label class="line-avoid" data-tube-clamps-label title="Colliers de fixation sur les parties posées contre une surface, environ un par mètre"><input type="checkbox" data-tube-clamps> Colliers</label>
    <label class="line-avoid" data-tube-solid-label title="Solide : le robot, la caméra et la lumière le heurtent comme un mur (une boîte par partie droite)"><input type="checkbox" data-tube-solid> Solide</label>
    <span class="tube-sprinklers" data-tube-sprinklers-box hidden><button type="button" data-tube-sprinklers title="Une branche sous le plafond de chaque pièce voisine du même niveau, une tête de sprinkler pour environ 9 m² (générer à nouveau remplace les branches)">Générer les sprinklers</button><button type="button" data-tube-sprinklers-off title="Retirer les branches générées depuis ce tuyau">Retirer</button></span>
    <select data-tube-signal aria-label="Signal" title="Signal : le câble s’allume en vert, le balisage s’allume, quand cet objet est actif (au plus 8 par niveau)"></select>
    <div class="light-shape" data-tube-shape hidden></div>
    <div data-tube-openings hidden></div>
    <span class="line-bar-info" data-tube-info></span>
    <button class="has-icon" type="button" data-tube-delete aria-label="Supprimer" title="Supprimer (Suppr)" hidden>${icon('trash')}</button>
    <p class="line-bar-hint" data-tube-hint></p>
    <details class="tube-points" data-tube-points open hidden><summary data-tube-points-title>Points de passage</summary>
      <p class="tube-points-help">Glissez une croix dans la vue (Maj : la monter ou la descendre hors de sa surface ; Ctrl : la reposer sur une surface), un petit « + » bleu pour ajouter un point, ou tapez ses coordonnées (m). Flèches et Page↑ Page↓ décalent le point choisi de 5 cm (Alt : 1 cm). « + » ajoute un point après, « − » le retire.</p>
      <ol data-tube-point-list></ol>
    </details>`;
  stage.append(bar);
  const q = <T extends Element>(selector: string) => bar.querySelector<T>(selector)!;
  const colors = q<HTMLElement>('[data-tube-colors]');
  const radiusSelect = q<HTMLSelectElement>('[data-tube-radius]');
  const lookSelect = q<HTMLSelectElement>('[data-tube-look]');
  const kindSelect = q<HTMLSelectElement>('[data-tube-kind]');
  const finishBox = q<HTMLElement>('[data-tube-finish]');
  const styleBox = q<HTMLElement>('[data-tube-styles]');
  const heightSelect = q<HTMLSelectElement>('[data-tube-height]');
  const glowSelect = q<HTMLSelectElement>('[data-tube-glow]');
  const spacingSelect = q<HTMLSelectElement>('[data-tube-spacing]');
  const sagInput = q<HTMLInputElement>('[data-tube-sag]');
  const sagLabel = q<HTMLElement>('[data-tube-sag-label]');
  const clampsBox = q<HTMLInputElement>('[data-tube-clamps]');
  const clampsLabel = q<HTMLElement>('[data-tube-clamps-label]');
  const solidBox = q<HTMLInputElement>('[data-tube-solid]');
  const solidLabel = q<HTMLElement>('[data-tube-solid-label]');
  const signalSelect = q<HTMLSelectElement>('[data-tube-signal]');
  const sprinklersBox = q<HTMLElement>('[data-tube-sprinklers-box]');
  const sprinklersButton = q<HTMLButtonElement>('[data-tube-sprinklers]');
  const sprinklersOff = q<HTMLButtonElement>('[data-tube-sprinklers-off]');
  const info = q<HTMLElement>('[data-tube-info]');
  const hint = q<HTMLElement>('[data-tube-hint]');
  const title = q<HTMLElement>('[data-tube-title]');
  const remove = q<HTMLButtonElement>('[data-tube-delete]');
  const pointsBox = q<HTMLDetailsElement>('[data-tube-points]');
  const pointsTitle = q<HTMLElement>('[data-tube-points-title]');
  const pointList = q<HTMLOListElement>('[data-tube-point-list]');
  /** What the list shows (tube, points, chosen point): redrawn only when it changes, not while typing. */
  let pointsKey = '';

  let active = false;
  let profile: TubeProfile = 'cable';
  /** Settings of the next cable and of the next pipe (the last ones used). */
  let cable: CableSettings = { color: 'black', radius: 0.012, sag: 0.15, look: 'bare' };
  let pipe: PipeSettings = { color: 'grey', radius: 0.04, clamps: false };
  let barrier: BarrierSettings = { kind: 'railing', color: 'metal', radius: 0.02, height: 1, solid: true };
  let glow: GlowSettings = { kind: 'dots', color: 'warm', radius: 0.02, spacing: 0.5 };
  /** The tube being drawn: its points, and how many each click added (Retour arrière removes them). */
  let draft: { points: TubePoint[]; groups: number[] } | undefined;
  let hover: TubePoint | undefined;
  /** The shape of light the next click lays (question 3194), and what it would lay under the pointer. */
  let shaping: LightShape['kind'] | undefined;
  let shaped: { shape: LightShape; points: TubePoint[] } | undefined;
  let diameter = LIGHT_SHAPE.radius * 2;
  /** The pipe under the pointer that the next point would join (a tee), if any. */
  let hoverHost: Tube | undefined;
  let free = false;
  let selected: string | undefined;
  let point: number | undefined;
  /**
   * A point being dragged (lot TR-1): `base` is the tube's points when it began (with the point a
   * « + » handle adds); `axis` is set while Maj lifts it off its surface.
   */
  let drag: { pointer: number; index: number; base: readonly TubePoint[]; added: boolean; moved?: TubePoint; axis?: 0 | 1 | 2; lock?: Axis } | undefined;
  let notice: string | undefined;
  /** The X, Y and Z arrows on the chosen point (POINTS-2). */
  const arrows = pointArrows(host);

  const canvas = () => stage.querySelector('canvas');
  const tubes = () => routesOf(host.room()?.routes).filter(isTube).filter(tube => !isDuctTube(tube));
  const chosen = () => tubes().find(route => route.id === selected);
  /** Its points with one moved: a pipe, a conduit or a busbar stays at right angles (docs/55 § 5.4). */
  const moveTubePoint = (tube: Tube, index: number, to: TubePoint, base?: readonly TubePoint[]) => movedTube(tube, index, to, tubes(), base);
  /** Where the chosen point stands (none chosen, or a tube being drawn: undefined). */
  const chosenAt = () => {
    const at = !draft && point !== undefined ? chosen()?.points[point] : undefined;
    return at && centreOf(at);
  };
  /** Profile and settings the bar shows: the chosen tube's, else the next one's. */
  /** Pipes, conduits and busbars go at right angles; a bare cable goes through its points. */
  const rigid = () => {
    const settings = shown();
    return settings.profile === 'pipe' || (settings.profile === 'cable' && settings.look !== 'bare');
  };
  const shown = (): Tube | ({ profile: 'cable' } & CableSettings) | ({ profile: 'pipe' } & PipeSettings) | ({ profile: 'barrier' } & BarrierSettings) | ({ profile: 'glow' } & GlowSettings) => {
    const tube = chosen();
    if (tube) return tube;
    return profile === 'cable' ? { profile, ...cable } : profile === 'pipe' ? { profile, ...pipe } : profile === 'barrier' ? { profile, ...barrier } : { profile, ...glow };
  };

  /** The surface under the pointer and the point a tube of `radius` goes through there. */
  function pick(x: number, y: number, radius: number) {
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    let hit = surfaceHit(host.surfaces(), origin, direction);
    const settings = shown();
    if (hit && hit.face !== 3 && settings.profile === 'barrier' && settings.kind === 'low-wall') {
      // A low wall stands on the ground: a click on a wall gives the foot of that wall.
      const from = [0, 1, 2].map(axis => hit!.at[axis]! + hit!.normal[axis]! * 0.02) as unknown as Vec3;
      const ground = surfaceHit(host.surfaces(), from, [0, -1, 0]);
      if (ground) hit = { ...ground, distance: hit.distance };
    }
    return hit ? { hit, point: tubePointAt(hit, radius, SURFACE_GRID), origin, direction } : undefined;
  }

  /**
   * Where a point goes under the pointer: on a surface, or — for a pipe — on the axis of another
   * pipe under the pointer (a tee, lot C4), unless a surface is in front of it. `except`: the pipe
   * whose point is moved.
   */
  function place(x: number, y: number, radius: number, except?: string): { point: TubePoint; host?: Tube } | undefined {
    const picked = pick(x, y, radius);
    if (shown().profile === 'pipe') {
      const found = tubeUnder(x, y, tubes().filter(item => item.profile === 'pipe' && item.id !== except));
      if (found && (!picked || found.distance <= picked.hit.distance + found.tube.radius)) {
        const joint = joinPoint(found.tube, found.at, found.tube.radius);
        if (joint) return { point: joint.at, host: found.tube };
      }
    }
    return picked && { point: picked.point };
  }

  /** The shape a click lays there: a ring on the surface, the opening or the room under the pointer. */
  function shapeAt(x: number, y: number): { shape: LightShape; points: TubePoint[] } | undefined {
    const plan = host.room()?.floorPlan, { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    const hit = surfaceHit(host.surfaces(), origin, direction);
    let shape: LightShape | undefined;
    if (shaping === 'circle') {
      if (!hit?.face) return undefined;
      shape = { kind: 'circle', radius: diameter / 2, face: hit.face };
      return { shape, points: circlePoints(centreOf(tubePointAt(hit, LIGHT_SHAPE.off, SURFACE_GRID)), hit.face, shape.radius) };
    }
    if (!plan) return undefined;
    if (shaping === 'door') {
      const boxes = openingBoxes(plan), met = surfaceHit(boxes.map(({ door, position, size }) => ({ id: door, position, size }) as unknown as Entity), origin, direction);
      if (!met || (hit && hit.distance < met.distance - 0.1)) return undefined;
      const box = boxes.find(item => item.door === met.entity.id)!, near = origin[box.axis === 'x' ? 2 : 0]! > box.line ? 1 : 0;
      const side = box.rooms[near] ?? box.rooms[1 - near];
      if (side) shape = { kind: 'door', door: box.door, room: side };
    } else {
      const inside = hit && roomOfPoint(plan, [0, 1, 2].map(axis => hit.at[axis]! + hit.normal[axis]! * 0.1) as unknown as Vec3);
      if (inside) shape = { kind: 'room', room: inside.id, height: tourHeight(plan, inside.id) };
    }
    const points = shape && shapePoints(plan, shape, []);
    return shape && points ? { shape, points } : undefined;
  }

  /** Lays the shape under the pointer, chosen at once. */
  function layShape(x: number, y: number) {
    const room = host.room(), made = shapeAt(x, y);
    if (!room || !shaping) return;
    if (!made) notice = !room.floorPlan && shaping !== 'circle' ? 'Ce niveau n’a pas de plan d’étage : seul le cercle s’y pose.' : SHAPE_HINT[shaping];
    else if ((room.routes?.length ?? 0) >= ROUTE_LIMITS.routes) notice = `Un niveau a au plus ${ROUTE_LIMITS.routes} tracés.`;
    else {
      const placed = withAttach({ id: newTubeId(room.routes ?? [], 'glow'), profile: 'glow', ...glow, points: made.points, shape: made.shape } as Tube, room.entities);
      if (host.commit({ ...room, routes: [...room.routes ?? [], placed] })) {
        shaped = undefined;
        select(placed.id);
        return;
      }
    }
    refresh();
  }

  /** The chosen shape with other sizes: its points again, in one step of undo. */
  function reshape(shape: LightShape) {
    const tube = chosen();
    if (tube?.profile !== 'glow') return;
    const points = shapePoints(host.room()?.floorPlan, shape, tube.points);
    if (points) save(tube.id, item => ({ ...item, points, shape }) as Tube);
    notice = undefined;
    refresh();
  }

  let shapeKey = '';
  const shapeBox = q<HTMLElement>('[data-tube-shape]');
  /** The sizes of a shape: a diameter; a height and the walls it follows. */
  function showShape(tube: Tube | undefined) {
    const shape = tube?.profile === 'glow' ? tube.shape : undefined, next = !tube && active && shaping === 'circle';
    shapeBox.hidden = !next && (!shape || shape.kind === 'door');
    const key = shapeBox.hidden ? '' : JSON.stringify([tube?.id, shape, diameter]);
    if (key === shapeKey) return;
    shapeKey = key;
    shapeBox.replaceChildren();
    if (shapeBox.hidden) return;
    const field = (name: string, value: number, min: number, max: number, step: number, change: (value: number) => void) => {
      const box = document.createElement('label'), input = document.createElement('input');
      Object.assign(input, { type: 'number', min: String(min), max: String(max), step: String(step), value: String(value) });
      input.dataset.lightShapeSize = '';
      input.onchange = () => {
        const wanted = Math.min(max, Math.max(min, input.valueAsNumber));
        if (Number.isFinite(wanted)) change(Math.round(wanted * 1000) / 1000);
        else input.value = String(value);
      };
      box.append(`${name} `, input);
      return box;
    };
    if (shape?.kind === 'room') {
      const place = host.room()?.floorPlan?.rooms.find(item => item.id === shape.room);
      const sides = document.createElement('span');
      sides.className = 'light-shape-sides';
      sides.setAttribute('role', 'group');
      sides.setAttribute('aria-label', 'Murs suivis');
      const kept = shape.sides ?? WALL_SIDES.map(side => side.id);
      for (const { id, label: name } of WALL_SIDES) {
        const button = document.createElement('button'), on = kept.includes(id), wanted = on ? kept.filter(side => side !== id) : [...kept, id];
        button.type = 'button';
        button.textContent = name;
        button.dataset.lightShapeSide = id;
        button.setAttribute('aria-pressed', String(on));
        button.disabled = !place || !sidesFollow(place, wanted);
        button.title = button.disabled ? 'Les murs suivis se touchent : une seule ligne continue' : `Mur ${name.toLowerCase()}`;
        button.onclick = () => {
          const { sides: _sides, ...whole } = shape;
          void _sides;
          reshape(wanted.length === WALL_SIDES.length ? whole : { ...whole, sides: wanted });
        };
        sides.append(button);
      }
      shapeBox.append(field('Hauteur (m)', shape.height, 0.02, 24, 0.05, height => reshape({ ...shape, height })), sides);
    } else shapeBox.append(field('Diamètre (m)', shape?.kind === 'circle' ? Math.round(shape.radius * 2000) / 1000 : diameter, LIGHT_SHAPE.least * 2, LIGHT_SHAPE.most * 2, 0.05, value => {
      diameter = value;
      if (shape?.kind === 'circle') reshape({ ...shape, radius: value / 2 });
      else refresh();
    }));
  }

  /** The points a click at `to` adds to the draft: a pipe's corners (unless Maj), or the point. */
  function legTo(to: TubePoint, straight: boolean, host?: Tube): TubePoint[] {
    const last = draft?.points.at(-1);
    if (!last) return [to];
    if (host && rigid() && !straight) {
      // Into a pipe at right angles (a tee): the last part runs square to the host, along the
      // axis where the previous point is furthest; before it, the usual right-angled path.
      const along = onAxis(host, joinPoint(host, centreOf(to), host.radius)?.segment ?? 0, centreOf(to)).along;
      const axes = [0, 1, 2].filter(axis => Math.abs(along[axis]!) < 0.5);
      const axis = axes.sort((a, b) => Math.abs(last[b]! - to[b]!) - Math.abs(last[a]! - to[a]!))[0];
      if (axis !== undefined && Math.abs(last[axis]! - to[axis]!) > 0.02) {
        const before = [to[0], to[1], to[2]] as [number, number, number];
        before[axis] = last[axis]!;
        const path = squareLeg(last, before);
        return [...path, to];
      }
    }
    return rigid() && !straight ? squareLeg(last, to) : [to];
  }

  function draftTube(extra?: TubePoint): Tube | undefined {
    if (!draft) return undefined;
    const points = extra ? [...draft.points, ...legTo(extra, free, hoverHost)] : draft.points;
    if (points.length < 2 || points.length > ROUTE_LIMITS.tubePoints || tubeTooClose(points)) return undefined;
    const settings = profile === 'cable' ? cable : profile === 'pipe' ? pipe : profile === 'barrier' ? barrier : glow;
    return { id: 'tube-en-cours', profile, ...settings, points } as Tube;
  }

  /** Crosses on the points (the active one larger, in orange), and the cursor while drawing. */
  function drawGuides() {
    const guides: Guide[] = [];
    const marks = pointMarks(host.handles !== undefined);
    const cross = (at: Vec3, half: number, color: readonly [number, number, number]) => marks.mark(at, half, color);
    const tube = chosen();
    if (tube && !draft) {
      // While a point is dragged, those that follow it are shown where they go (POINTS-2).
      const shape = drag && (drag.moved || drag.added) ? moveTubePoint(tube, drag.index, drag.moved ?? drag.base[drag.index]!, drag.base) : undefined;
      const hot = shape?.index ?? point;
      const points = shape?.points ?? tube.points;
      // « + » handles in the middle of each part (lot TR-1): dragged, they add a point there.
      marks.points(points.map(centreOf), hot, HANDLE + tube.radius, !drag && points.length < ROUTE_LIMITS.tubePoints);
      // The axes through the chosen point; the one it is held on (Maj, or X Y Z), long.
      const at = hot !== undefined ? points[hot] : undefined;
      const held = drag?.lock ?? drag?.axis;
      if (at && (held !== undefined || !host.gizmo)) marks.axes(centreOf(at), 0.25 + tube.radius, held);
      arrows.show(at && centreOf(at), held);
    } else arrows.show(undefined);
    for (const item of draft?.points ?? []) cross(centreOf(item), HANDLE, [1, 1, 1]);
    if (active && hover && !shaping) {
      const settings = shown();
      cross(centreOf(hover), HANDLE + settings.radius, hexRgb((TUBE_HEX[settings.profile] as Record<string, string>)[settings.color] ?? '#888888'));
    }
    guides.push(...marks.lines);
    host.handles?.(marks.balls);
    host.guides(guides);
  }

  function preview() {
    const shownRoutes: RouteData[] = [...host.room()?.routes ?? []];
    const tube = chosen();
    if (drag && tube && (drag.moved || drag.added)) {
      const { points } = moveTubePoint(tube, drag.index, drag.moved ?? drag.base[drag.index]!, drag.base);
      if (!tubeTooClose(points)) shownRoutes.splice(shownRoutes.findIndex(item => item.id === tube.id), 1, { ...tube, points });
    }
    const pending = draftTube(hover);
    if (pending) shownRoutes.push(pending);
    if (active && shaping && shaped && !drag) shownRoutes.push({ id: 'forme-en-cours', profile: 'glow', ...glow, points: shaped.points } as RouteData);
    host.showRoutes(shownRoutes);
    drawGuides();
    const view = canvas();
    if (view) {
      view.dataset.tubeDraft = String(draft?.points.length ?? 0);
      if (selected) view.dataset.tubeSelected = selected;
      else delete view.dataset.tubeSelected;
      // Diagnostic: the stored points of the chosen tube (« x,y,z,face;… »).
      const path = tube?.points.map(item => item.join(',')).join(';');
      if (path) view.dataset.tubePath = path;
      else delete view.dataset.tubePath;
    }
  }

  function showBar() {
    const tube = chosen();
    bar.hidden = !active && !tube;
    const settings = shown();
    const kind = settings.profile;
    const palette: readonly string[] = kind === 'cable' ? CABLE_COLORS : kind === 'pipe' ? PIPE_COLORS : kind === 'barrier' ? BARRIER_COLORS : GLOW_COLORS;
    const hex = TUBE_HEX[kind] as Record<string, string>;
    if (colors.dataset.tubeProfile !== kind) {
      colors.dataset.tubeProfile = kind;
      colors.innerHTML = palette.map(color => `<button type="button" data-tube-color="${color}" aria-label="${label(kind, color)}" title="${label(kind, color)}" style="--swatch:${color === 'earth' ? `linear-gradient(135deg, ${hex[color]} 50%, #e3c22a 50%)` : hex[color]}"></button>`).join('');
      for (const button of colors.querySelectorAll<HTMLButtonElement>('[data-tube-color]')) button.onclick = () => apply({ color: button.dataset.tubeColor });
    }
    for (const button of colors.querySelectorAll<HTMLButtonElement>('[data-tube-color]')) button.setAttribute('aria-pressed', String(button.dataset.tubeColor === settings.color));
    const paint = settings.profile === 'barrier' && settings.kind === 'paint';
    const look = settings.profile === 'cable' ? settings.look : settings.profile;
    const lowWall = settings.profile === 'barrier' && settings.kind === 'low-wall';
    const radii = paint ? [...PAINT_RADII] : lowWall ? [...LOW_WALL_RADII] : [...RADII[look]];
    if (!radii.includes(settings.radius)) radii.push(settings.radius);
    radiusSelect.innerHTML = radii.sort((a, b) => a - b).map(value => `<option value="${value}"${value === settings.radius ? ' selected' : ''}>${paint ? `${Math.round(value * 200)} cm de large` : look === 'busbar' ? section(value) : look === 'tray' ? `${Math.round(value * 2 * TRAY.half * 100)} cm de large` : look === 'protector' ? `${Math.round(value * 2 * PROTECTOR.half * 100)} cm de large` : size(value)}</option>`).join('');
    radiusSelect.title = radiusSelect.ariaLabel = paint || look === 'tray' || look === 'protector' ? 'Largeur' : look === 'busbar' ? 'Section' : lowWall ? 'Épaisseur du muret' : look === 'barrier' ? 'Épaisseur des poteaux et barres' : look === 'glow' ? 'Taille des veilleuses ou largeur du bandeau' : 'Diamètre';
    glowSelect.hidden = kind !== 'glow';
    spacingSelect.hidden = !(settings.profile === 'glow' && settings.kind === 'dots');
    if (settings.profile === 'glow') {
      glowSelect.value = settings.kind;
      if (![...spacingSelect.options].some(option => Number(option.value) === settings.spacing)) spacingSelect.add(new Option(`tous les ${String(settings.spacing).replace('.', ',')} m`, String(settings.spacing)));
      spacingSelect.value = String(settings.spacing);
    }
    lookSelect.hidden = kind !== 'cable';
    kindSelect.hidden = heightSelect.hidden = styleBox.hidden = kind !== 'barrier';
    // A painted band (lot TR-7b) is chosen in « Marquage »: neither a kind nor a height of its own.
    if (paint) kindSelect.hidden = heightSelect.hidden = true;
    // A low wall has its own tool, beside the rooms (lot MURET-2): its material in place of a kind.
    if (lowWall) kindSelect.hidden = true;
    const finish = lowWall ? (settings as BarrierSettings).finish : undefined;
    colors.hidden = finish !== undefined;
    showFinish(lowWall, finish);
    q<HTMLElement>('[data-tube-openings]').hidden = !lowWall || !tube;
    openings.refresh();
    showShape(tube);
    if (settings.profile === 'barrier') {
      // Plinths belong to the room in the floor plan (greg, 2026-12-09): offered only to an old route that is one.
      kindSelect.querySelector<HTMLOptionElement>('option[value="plinth"]')!.hidden = settings.kind !== 'plinth';
      kindSelect.value = settings.kind;
      const heights = [...BARRIER_HEIGHTS[settings.kind]];
      if (!heights.includes(settings.height)) heights.push(settings.height);
      heightSelect.innerHTML = heights.sort((a, b) => a - b).map(value => `<option value="${value}"${value === settings.height ? ' selected' : ''}>${size(value / 2)}</option>`).join('');
      // Styles of the kind as pictures (lot TR-8), the kind's own first.
      const styles: readonly (Barrier['style'] | undefined)[] = [undefined, ...BARRIER_KIND_STYLES[settings.kind]];
      const tint = (TUBE_HEX.barrier as Record<string, string>)[settings.color] ?? '#b4bbc0';
      const styleKey = `${settings.kind}|${tint}`;
      if (styleBox.dataset.key !== styleKey) {
        styleBox.dataset.key = styleKey;
        styleBox.innerHTML = styles.length < 2 ? '' : styles.map(style => {
          const name = style ? BARRIER_STYLE_NAMES[style] : STYLE_NAMES[settings.kind];
          return `<button type="button" data-tube-style="${style ?? ''}" aria-label="${name}" title="Style : ${name}">${barrierPicture(settings.kind, style, tint)}</button>`;
        }).join('');
        for (const button of styleBox.querySelectorAll<HTMLButtonElement>('[data-tube-style]')) button.onclick = () => apply({ style: (button.dataset.tubeStyle || undefined) as Barrier['style'] } as AnySettings);
      }
      for (const button of styleBox.querySelectorAll<HTMLButtonElement>('[data-tube-style]')) button.setAttribute('aria-pressed', String((button.dataset.tubeStyle || undefined) === (settings as Barrier).style));
      heightSelect.disabled = settings.kind === 'handrail' && (settings as Barrier).points?.every(item => item.length === 4 && item[3] !== 3 && item[3] !== 4) === true;
    }
    if (settings.profile === 'cable') lookSelect.value = settings.look;
    sagLabel.hidden = look !== 'bare';
    clampsLabel.hidden = kind !== 'pipe';
    solidLabel.hidden = kind === 'cable' || kind === 'glow' || paint;
    // A main pipe generates its sprinklers (lot TR-9); a branch says where it comes from.
    const generated = tube?.profile === 'pipe' ? tube.from : undefined;
    sprinklersBox.hidden = !(tube && tube.profile === 'pipe' && !generated);
    if (tube && tube.profile === 'pipe' && !generated) {
      const count = branchesOf(host.room()?.routes, tube.id).length;
      sprinklersButton.textContent = count ? `Régénérer les sprinklers (${count})` : 'Générer les sprinklers';
      sprinklersOff.hidden = !count;
    }
    // A chosen cable may show an object's state: the sources of the room's links first, then its other mechanisms.
    // A glowing line too (lot TR-4): dim while its object is off, lit while it is active.
    signalSelect.hidden = !(tube && (tube.profile === 'cable' || tube.profile === 'glow'));
    if (tube && (tube.profile === 'cable' || tube.profile === 'glow')) {
      const room = host.room();
      const sources = new Set(room?.links.map(link => link.from) ?? []);
      const choices = (room?.entities ?? []).filter(entity => sources.has(entity.id) || entity.mechanism).sort((a, b) => Number(sources.has(b.id)) - Number(sources.has(a.id)));
      const options = [`<option value="">Signal : aucun</option>`, ...choices.map(entity => `<option value="${entity.id}">Signal : ${entity.label.replace(/[<&"]/g, '')}</option>`)];
      if (tube.signal && !choices.some(entity => entity.id === tube.signal)) options.push(`<option value="${tube.signal}">Signal : ${tube.signal} (absent)</option>`);
      signalSelect.innerHTML = options.join('');
      signalSelect.value = tube.signal ?? '';
    }
    if (settings.profile === 'cable') sagInput.value = String(settings.sag);
    else if (settings.profile !== 'glow') {
      if (settings.profile === 'pipe') clampsBox.checked = settings.clamps;
      solidBox.checked = settings.solid === true;
    }
    if (settings.profile === 'glow') {
      const form = tube ? (settings as Glow).shape?.kind : shaping, name = form ? SHAPE_NAMES[form] : GLOW_NAMES[settings.kind];
      title.textContent = tube ? numberedName(name, tube.id) : form ? `Nouveau ${name.toLowerCase()}` : settings.kind === 'dots' ? 'Nouvelles veilleuses' : 'Nouveau bandeau LED';
      remove.title = `Supprimer ${settings.kind === 'dots' ? 'les veilleuses' : 'le bandeau'} (Suppr)`;
    } else if (settings.profile === 'barrier') {
      const name = BARRIER_NAMES[settings.kind];
      const feminine = settings.kind !== 'cord' && settings.kind !== 'low-wall' && settings.kind !== 'bumper';
      title.textContent = tube ? numberedName(name, tube.id) : `${feminine ? 'Nouvelle' : 'Nouveau'} ${name.toLowerCase()}`;
      remove.title = `Supprimer ${feminine ? 'la' : 'le'} ${name.toLowerCase()} (Suppr)`;
    } else {
      const noun = look === 'busbar' ? 'canalisation' : look === 'tray' ? 'chemin de câbles' : look === 'protector' ? 'passe-câble' : kind === 'cable' ? 'câble' : 'tuyau';
      const name = look === 'busbar' ? 'Canalisation' : look === 'conduit' ? 'Câble sous gaine' : look === 'tray' ? 'Chemin de câbles' : look === 'protector' ? 'Passe-câble' : kind === 'cable' ? 'Câble' : 'Tuyau';
      title.textContent = tube ? numberedName(name, tube.id) : look === 'busbar' ? 'Nouvelle canalisation' : `Nouveau ${look === 'conduit' ? 'câble sous gaine' : noun}`;
      remove.title = `Supprimer ${look === 'busbar' ? 'la' : 'le'} ${noun} (Suppr)`;
    }
    remove.hidden = !tube;
    info.textContent = tube ? `${metres(tubeLength(tube.points))} · ${tube.points.length} points` : draft ? `${draft.points.length} point(s)` : '';
    const from = tube?.profile === 'pipe' ? tube.from : undefined;
    hint.textContent = hint.title = notice ?? (active && !tube && shaping ? SHAPE_HINT[shaping] : from && !draft ? `Branche de sprinklers générée depuis le ${numberedName('tuyau', from)} : choisissez ce tuyau pour la régénérer.` : tube && !draft ? HINT_SELECTED : HINT_DRAW[rigid() ? 'rigid' : 'cable']);
    showPoints(tube && !draft ? tube : undefined);
  }

  let finishKey = '';
  /** « Uni » (a plain colour) or a material of the walls, with the same cards and « Régler… » as a room's. */
  function showFinish(shownNow: boolean, finish: Barrier['finish']) {
    finishBox.hidden = !shownNow;
    const key = shownNow ? JSON.stringify([selected, finish]) : '';
    if (key === finishKey) return;
    finishKey = key;
    finishBox.replaceChildren();
    if (!shownNow) return;
    const plain = document.createElement('button');
    plain.type = 'button';
    plain.textContent = 'Couleur unie';
    plain.title = 'Sans matière : une couleur à choisir';
    plain.dataset.tubePlain = '';
    plain.setAttribute('aria-pressed', String(!finish));
    plain.onclick = () => apply({ finish: undefined } as AnySettings);
    const picker = surfacePresetPicker('walls', finish ?? { material: 'none' }, next => apply({ finish: next } as AnySettings), { room: () => host.room(), about: { title: 'Muret', hint: 'Tout le muret prend ce revêtement : les deux côtés, le dessus et les bouts.' } });
    // Nothing to set on a plain colour.
    if (!finish) picker.querySelector('.surface-preset-row')?.remove();
    finishBox.append(plain, picker);
  }

  /** The chosen tube's points (lot C4): coordinates to type, a point added after or removed. */
  function showPoints(tube: Tube | undefined) {
    pointsBox.hidden = !tube;
    if (!tube) {
      pointsKey = '';
      return;
    }
    const key = `${tube.id}|${tube.points.map(item => item.join(',')).join(';')}|${point ?? ''}`;
    if (key === pointsKey) return;
    pointsKey = key;
    pointsTitle.textContent = `Points de passage (${tube.points.length})`;
    const full = tube.points.length >= ROUTE_LIMITS.tubePoints;
    pointList.innerHTML = tube.points.map((item, index) => {
      const face = item.length === 4 ? FACE_WORDS[item[3] - 1] : 'en l’air';
      const field = (axis: number, name: string) => `<input type="number" step="0.05" min="-100" max="100" value="${item[axis]}" data-tube-coord="${index}:${axis}" aria-label="Point ${index + 1}, ${name}" title="${name} (m)">`;
      return `<li data-tube-point="${index}"${index === point ? ' aria-current="true"' : ''}>
        <button type="button" class="tube-point-pick" data-tube-point-pick="${index}" title="Choisir ce point (${face}) : sa croix s’allume dans la vue">${index + 1}</button>
        ${field(0, 'X')}${field(1, 'Y (hauteur)')}${field(2, 'Z')}
        <button type="button" data-tube-point-add="${index}" aria-label="Ajouter un point après le point ${index + 1}" title="Ajouter un point après celui-ci"${full ? ' disabled' : ''}>+</button>
        <button type="button" data-tube-point-remove="${index}" aria-label="Retirer le point ${index + 1}" title="Retirer ce point"${tube.points.length <= 2 ? ' disabled' : ''}>−</button></li>`;
    }).join('');
  }
  pointList.addEventListener('click', event => {
    const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button');
    const tube = chosen();
    if (!target || !tube) return;
    if (target.dataset.tubePointPick !== undefined) {
      point = Number(target.dataset.tubePointPick);
      refresh();
    } else if (target.dataset.tubePointAdd !== undefined) addPointAfter(tube, Number(target.dataset.tubePointAdd));
    else if (target.dataset.tubePointRemove !== undefined) {
      point = Number(target.dataset.tubePointRemove);
      removeChosen();
    }
  });
  pointList.addEventListener('change', event => {
    const input = (event.target as HTMLElement).closest<HTMLInputElement>('[data-tube-coord]');
    const tube = chosen();
    if (!input || !tube) return;
    const [index, axis] = input.dataset.tubeCoord!.split(':').map(Number) as [number, number];
    const value = Number(input.value);
    const old = tube.points[index]!;
    if (!Number.isFinite(value) || Math.abs(value) > 100 || value === old[axis]) {
      input.value = String(old[axis]);
      return;
    }
    // Moved off its surface (along the face's normal): a point in the air; along it: it stays on it.
    const moved = withCoordinate(old, axis as 0 | 1 | 2, value);
    movePoint(tube, index, moved);
    pointsKey = '';
    refresh();
  });

  /** Moves a point for good and keeps it chosen, wherever it now is in the list; or says why not. */
  function movePoint(tube: Tube, index: number, to: TubePoint, base?: readonly TubePoint[]) {
    const { points, index: at } = moveTubePoint(tube, index, to, base);
    point = index;
    if (tubeTooClose(points)) notice = 'Ce point tomberait sur son voisin : il reste où il était.';
    else if (points.length > ROUTE_LIMITS.tubePoints) notice = `Un tube a au plus ${ROUTE_LIMITS.tubePoints} points.`;
    else if (save(tube.id, item => ({ ...item, points }))) {
      point = at;
      return true;
    }
    return false;
  }

  /** A point after point `index`: halfway to the next one, or 25 cm further than the last. */
  function addPointAfter(tube: Tube, index: number) {
    const a = tube.points[index]!;
    const b = tube.points[index + 1];
    let points: TubePoint[];
    if (b) points = insertTubePoint(tube.points, index, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
    else {
      const before = tube.points[index - 1]!;
      const d = [a[0] - before[0], a[1] - before[1], a[2] - before[2]];
      const span = Math.hypot(d[0]!, d[1]!, d[2]!) || 1;
      const round = (value: number) => Math.round(value * 1e4) / 1e4;
      points = [...tube.points, [round(a[0] + d[0]! / span * 0.25), round(a[1] + d[1]! / span * 0.25), round(a[2] + d[2]! / span * 0.25)]];
    }
    if (points.length > ROUTE_LIMITS.tubePoints || tubeTooClose(points)) notice = 'Pas de point ici : il tomberait sur son voisin, ou le tube en a déjà 32.';
    else if (save(tube.id, item => ({ ...item, points }))) point = index + 1;
    refresh();
  }

  /** Replaces a tube of the room (undefined: removes it) through the editor's commit. */
  function save(id: string, change: (tube: Tube) => Tube | undefined) {
    const room = host.room();
    const tube = tubes().find(item => item.id === id);
    if (!room || !tube) return false;
    const result = change(tube);
    // Its points on objects that can move are attached to them (docs/55 § 8.1).
    const changed = result && withAttach(result, room.entities);
    const next = (room.routes ?? []).flatMap(route => (route.id !== id ? [route] : changed ? [changed] : []));
    return host.commit({ ...room, routes: next });
  }

  /** The openings of the chosen low wall (question 3192). */
  const openings = mountOpenings({
    room: () => host.room(),
    wall() {
      const wall = draft ? undefined : chosen();
      if (wall?.profile !== 'barrier' || wall.kind !== 'low-wall') return undefined;
      const ground = wall.points.map((item): [number, number] => [item[0], item[2]]);
      return { lengths: partLengths(ground), height: wall.height, openings: wall.openings ?? [], askew: ground.slice(1).some((to, index) => Math.min(Math.abs(to[0] - ground[index]![0]), Math.abs(to[1] - ground[index]![1])) > 1e-3) };
    },
    commit(list, gate) {
      const room = host.room();
      if (!room || !selected) return false;
      const routes = (room.routes ?? []).map(route => {
        if (route.id !== selected) return route;
        const next = { ...route, openings: [...list] } as typeof route & { openings?: WallOpening[] };
        if (!list.length) delete next.openings;
        return next;
      });
      return host.commit({ ...room, routes, ...(gate ? { entities: [...room.entities, gate] } : {}) });
    },
    say(text) { notice = text; refresh(); },
  });
  q('[data-tube-openings]').append(openings.element);

  function apply(change: AnySettings) {
    notice = undefined;
    const tube = chosen();
    if (tube) {
      save(tube.id, item => {
        const radius = change.radius ?? item.radius;
        // A barrier stands on its surfaces: its points do not move with its thickness.
        const points = item.profile === 'barrier' || item.profile === 'glow' ? item.points : offset(item.points, radius - item.radius);
        const next = { ...item, ...change, points } as Tube & { signal?: string; solid?: boolean };
        if (next.signal === undefined) delete next.signal;
        if (!next.solid) delete next.solid;
        if ((next as { style?: string }).style === undefined) delete (next as { style?: string }).style;
        if ((next as { finish?: unknown }).finish === undefined) delete (next as { finish?: unknown }).finish;
        return next;
      });
      // The signal belongs to that cable: the next one starts without.
      delete (change as { signal?: string }).signal;
      if (tube.profile === 'cable') cable = defined({ color: tube.color, radius: tube.radius, sag: tube.sag, look: tube.look, ...change }) as CableSettings;
      else if (tube.profile === 'pipe') pipe = defined({ color: tube.color, radius: tube.radius, clamps: tube.clamps, solid: tube.solid, ...change }) as PipeSettings;
      else if (tube.profile === 'barrier') barrier = defined({ kind: tube.kind, style: tube.style, finish: tube.finish, color: tube.color, radius: tube.radius, height: tube.height, solid: tube.solid, ...change }) as BarrierSettings;
      else glow = defined({ kind: tube.kind, color: tube.color, radius: tube.radius, spacing: tube.spacing, ...change }) as GlowSettings;
    } else if (profile === 'cable') cable = defined({ ...cable, ...change }) as CableSettings;
    else if (profile === 'pipe') pipe = defined({ ...pipe, ...change }) as PipeSettings;
    else if (profile === 'barrier') barrier = defined({ ...barrier, ...change }) as BarrierSettings;
    else glow = defined({ ...glow, ...change }) as GlowSettings;
    refresh();
  }
  radiusSelect.onchange = () => apply({ radius: Number(radiusSelect.value) });
  // A new look takes its usual size; the cable stays against its surfaces (`apply`).
  lookSelect.onchange = () => apply({ look: lookSelect.value as Look, radius: LOOK_RADIUS[lookSelect.value as Look] });
  // One step of undo per gesture: the slider is read when it is let go.
  sagInput.onchange = () => apply({ sag: Number(sagInput.value) });
  signalSelect.onchange = () => apply({ signal: signalSelect.value || undefined } as AnySettings);
  // Sprinklers (lot TR-9): the branches of the chosen main pipe, generated again or removed, in one step.
  const sprinklers = (generate: boolean) => {
    const room = host.room();
    const main = chosen();
    if (!room || !main || main.profile !== 'pipe') return;
    if (generate && !room.floorPlan) notice = 'Sprinklers : le niveau n’a pas de plan d’étage (ses pièces donnent où mettre les branches).';
    else {
      const routes = withSprinklers(room.routes ?? [], main, room.floorPlan, generate);
      const count = branchesOf(routes, main.id).length;
      if (generate && !count) notice = `Sprinklers : aucune pièce à moins de ${String(REACH).replace('.', ',')} m de ce tuyau.`;
      else if (host.commit({ ...room, routes: routes as Room['routes'] })) {
        const heads = branchesOf(routes, main.id).reduce((sum, branch) => sum + ((branch as { heads?: readonly unknown[] }).heads?.length ?? 0), 0);
        notice = generate ? `Sprinklers : ${count} branche${count > 1 ? 's' : ''}, ${heads} tête${heads > 1 ? 's' : ''}.` : 'Sprinklers retirés.';
      }
    }
    refresh();
  };
  sprinklersButton.onclick = () => sprinklers(true);
  sprinklersOff.onclick = () => sprinklers(false);
  // Another kind takes its usual height (the first offered that is not the smallest, or the only one).
  kindSelect.onchange = () => {
    const kind = kindSelect.value as Barrier['kind'];
    const heights = BARRIER_HEIGHTS[kind];
    apply({ kind, height: heights[Math.min(1, heights.length - 1)]!, solid: true, style: undefined } as AnySettings);
  };
  heightSelect.onchange = () => apply({ height: Number(heightSelect.value) });
  glowSelect.onchange = () => apply({ kind: glowSelect.value });
  spacingSelect.onchange = () => apply({ spacing: Number(spacingSelect.value) });
  clampsBox.onchange = () => apply({ clamps: clampsBox.checked });
  // A solid pipe's boxes are computed by the editor's commit (docs/55 § 8.3).
  solidBox.onchange = () => apply({ solid: solidBox.checked || undefined });
  remove.onclick = () => removeChosen(true);

  /** Finishes the tube being drawn: a new route of the room, chosen. Returns why not, if it cannot. */
  function finish(): string | undefined {
    const room = host.room();
    if (!draft || !room) return 'Aucun tube en cours : cliquez sur une surface pour poser son premier point.';
    const tube = draftTube();
    const problem = !tube
      ? (draft.points.length < 2 ? 'Un tube demande au moins deux points : cliquez sur une surface pour en poser.' : 'Ce tube ne tient pas : deux points sont trop proches, ou il y en a trop.')
      : (room.routes?.length ?? 0) >= ROUTE_LIMITS.routes ? `Un niveau a au plus ${ROUTE_LIMITS.routes} tracés.` : undefined;
    if (problem || !tube) {
      notice = problem;
      refresh();
      return problem;
    }
    const placed = withAttach({ ...tube, id: newTubeId(room.routes ?? [], profile) }, room.entities);
    if (!host.commit({ ...room, routes: [...room.routes ?? [], placed] })) return 'L’éditeur a refusé ce tube.';
    draft = undefined;
    notice = undefined;
    select(placed.id);
    return undefined;
  }

  /** Retour arrière while drawing: the points the last click added. */
  function back() {
    if (!draft) return;
    draft.points.splice(draft.points.length - (draft.groups.pop() ?? 1));
    if (!draft.points.length) draft = undefined;
    refresh();
  }

  function cancel() {
    draft = undefined;
    refresh();
  }

  function removeChosen(whole = false) {
    const tube = chosen();
    if (!tube) return;
    const fewer = !whole && point !== undefined ? tubeWithout(tube, point, tubes()) : undefined;
    if (fewer && !tubeTooClose(fewer)) {
      save(tube.id, item => ({ ...item, points: fewer }));
      point = undefined;
    } else {
      save(tube.id, () => undefined);
      selected = undefined;
    }
    refresh();
  }

  function select(id: string | undefined) {
    if (id !== selected) {
      point = undefined;
      // A message about the last tube does not follow to another one.
      notice = undefined;
    }
    selected = id;
    const tube = chosen();
    if (tube) {
      profile = tube.profile;
      host.chose(tube.profile);
    }
    refresh();
  }

  function refresh() {
    if (selected && !chosen()) {
      selected = undefined;
      point = undefined;
    }
    showBar();
    preview();
    host.changed?.();
  }

  function handleAt(x: number, y: number) {
    return grabAt(x, y)?.index;
  }

  /** The cross, or the « + » handle (`insert`: the part it is in the middle of), under a client point. */
  function grabAt(x: number, y: number): { index: number; insert?: number } | undefined {
    const tube = chosen();
    if (!tube) return undefined;
    const middles = tube.points.length < ROUTE_LIMITS.tubePoints ? tube.points.slice(1).map((_, part) => middleOf(tube.points, part)) : undefined;
    return grabPoint(tube.points.map(centreOf), middles, host.project, x, y);
  }

  /** Where a dragged point goes (lot TR-1): along its axis with Maj, in its plane in the air, else on the surfaces. */
  function dragTo(event: PointerEvent, tube: Tube, grabbed: TubePoint): TubePoint | undefined {
    if (!drag) return undefined;
    // An arrow dragged: along its axis, whatever the point lies on.
    if (arrows.dragging) {
      const pulled = arrows.pull(event.clientX, event.clientY);
      return pulled ? withCoordinate(grabbed, pulled.axis, pulled.value) : drag.moved;
    }
    const { origin, direction } = host.ray(event.clientX, event.clientY) as { origin: Vec3; direction: Vec3 };
    // X, Y or Z pressed while dragging (lot POINTS-1): the point is held on that axis.
    if (drag.lock !== undefined) {
      const value = alongAxis(origin, direction, centreOf(grabbed), drag.lock);
      return value === undefined ? drag.moved : withCoordinate(grabbed, drag.lock, value);
    }
    if (event.shiftKey) {
      const axis = drag.axis ?? liftAxis(grabbed);
      drag.axis = axis;
      const value = alongAxis(origin, direction, centreOf(grabbed), axis);
      return value === undefined ? drag.moved : withCoordinate(grabbed, axis, value);
    }
    drag.axis = undefined;
    // A point in the air glides at its height; Ctrl (or ⌘) brings it back onto a surface.
    if (grabbed.length !== 4 && !(event.ctrlKey || event.metaKey)) {
      const level = onLevel(origin, direction, grabbed[1]);
      return level ? [level[0], grabbed[1], level[1]] : drag.moved;
    }
    return place(event.clientX, event.clientY, liftOf(tube), tube.id)?.point ?? drag.moved;
  }

  /** The tube under the pointer, unless a surface hides it. */
  function tubeUnder(x: number, y: number, among = tubes()) {
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    const found = tubeAt(among, origin, direction);
    if (!found) return undefined;
    const wall = surfaceHit(host.surfaces(), origin, direction);
    return wall && wall.distance < found.distance - found.tube.radius - 0.02 ? undefined : found;
  }

  return {
    bar,
    /** Edit bar of the « Tracés » window (lot TR-6): a point is chosen (it may be removed). */
    get pointChosen() { return chosen() !== undefined && point !== undefined; },
    /** A point after the chosen one (or in the last part); it is chosen. */
    addPoint() {
      const tube = chosen();
      if (tube) addPointAfter(tube, Math.min(point ?? tube.points.length - 2, tube.points.length - 1));
    },
    /** The chosen point only: a tube keeps two at least. */
    removePoint() {
      const tube = chosen();
      if (!tube || point === undefined) return;
      const fewer = tubeWithout(tube, point, tubes());
      if (!fewer || fewer.length < 2) notice = 'Un tube garde deux points au moins : supprimez le tracé pour l’enlever.';
      else if (tubeTooClose(fewer)) notice = 'Sans ce point, ses voisins se toucheraient : il reste.';
      else {
        save(tube.id, item => ({ ...item, points: fewer }));
        point = undefined;
      }
      refresh();
    },
    removeRoute() { removeChosen(true); },
    get profile() { return profile; },
    /** The shape the next click lays, or the chosen line's. */
    get form() { const tube = chosen(); return tube ? (tube.profile === 'glow' ? tube.shape?.kind : undefined) : shaping; },
    /** Points of the tube being drawn (0: none). */
    get drawing() { return draft?.points.length ?? 0; },
    /** The radius and rigidity of the next tube, or of the chosen one. */
    get shape() { return { radius: liftOf(shown()), rigid: rigid() }; },
    get hint() { return hint.textContent ?? ''; },
    /** Settings of the chosen tube, else of the next one. */
    get settings() { return shown() as Partial<CableSettings & PipeSettings> & { profile: TubeProfile }; },
    /** Why the last action did nothing, until the next one (shown in the window). */
    get notice() { return notice; },
    /** Whether a client point is on a cross of the chosen route (a drag starts there). */
    grabs(x: number, y: number) { return handleAt(x, y) !== undefined; },
    finish,
    back,
    cancel,
    /** A preset of the « Tracés » window: the next tube's settings, and the chosen tube's. */
    usePreset(next: TubeProfile, settings: Partial<CableSettings> | Partial<PipeSettings> | Partial<BarrierSettings> | Partial<GlowSettings>, form?: LightShape['kind']) {
      // A shape is a new line, never the chosen one turned into it; a plain line leaves the shapes.
      if (form) {
        selected = undefined;
        draft = undefined;
      }
      shaping = form;
      shaped = undefined;
      if (selected && chosen()?.profile !== next) selected = undefined;
      if (next !== profile && !selected) {
        profile = next;
        draft = undefined;
      }
      // A pipe preset says whether it is solid (absent: not); a cable has no such setting.
      // A barrier preset says its style and its material too (absent: the kind's own, a plain colour).
      apply((next === 'cable' || next === 'glow' ? settings : { ...settings, solid: (settings as PipeSettings).solid, ...(next === 'barrier' ? { style: (settings as BarrierSettings).style, finish: (settings as BarrierSettings).finish } : {}) }) as AnySettings);
    },
    /** A tube computed elsewhere (« Relier deux objets »): recorded like a drawn one. */
    place(points: readonly TubePoint[]): string | undefined {
      selected = undefined;
      draft = { points: [...points], groups: [points.length] };
      const problem = finish();
      if (problem) draft = undefined;
      refresh();
      return problem;
    },
    /** Cable or pipe for the next tube (the profile switch of the « Tracé » bar). */
    setProfile(next: TubeProfile) {
      if (next === profile) return;
      shaping = shaped = undefined;
      profile = next;
      draft = undefined;
      hover = undefined;
      refresh();
    },
    setActive(on: boolean) {
      if (active === on) return;
      active = on;
      if (!on) {
        draft = undefined;
        shaped = undefined;
        hover = undefined;
      }
      refresh();
    },
    get selected() { return selected; },
    select,
    roomChanged() {
      if (!drag) refresh();
    },
    pointerDown(event: PointerEvent, tool: string): boolean {
      if (event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return false;
      notice = undefined;
      const grabbed = !draft ? grabAt(event.clientX, event.clientY) : undefined;
      const current = chosen();
      // A ball first, then the arrows of the chosen point, then a « + » (POINTS-2, as the ducts).
      if (current && point !== undefined && (!grabbed || grabbed.insert !== undefined) && arrows.press(chosenAt(), event.clientX, event.clientY)) {
        event.target.setPointerCapture(event.pointerId);
        drag = { pointer: event.pointerId, index: point, base: current.points, added: false };
        refresh();
        return true;
      }
      if (grabbed && current) {
        event.target.setPointerCapture(event.pointerId);
        const base = grabbed.insert === undefined ? current.points : insertTubePoint(current.points, grabbed.insert, middleOf(current.points, grabbed.insert));
        drag = { pointer: event.pointerId, index: grabbed.index, base, added: grabbed.insert !== undefined };
        point = grabbed.index;
        refresh();
        return true;
      }
      const tube = chosen();
      // Alt+click on the chosen tube (tool on or not): a new point there.
      if (tube && !draft && event.altKey) {
        const found = tubeUnder(event.clientX, event.clientY, [tube]);
        if (found) {
          const points = insertTubePoint(tube.points, found.segment, found.at);
          if (points.length > ROUTE_LIMITS.tubePoints || tubeTooClose(points)) notice = 'Pas de point ici : il tomberait sur son voisin, ou le tube en a déjà 32.';
          else if (save(tube.id, item => ({ ...item, points }))) point = found.segment + 1;
          refresh();
          return true;
        }
      }
      if (active && shaping) {
        layShape(event.clientX, event.clientY);
        return true;
      }
      if (active) {
        if (event.detail >= 2 && draft) {
          finish();
          return true;
        }
        const picked = place(event.clientX, event.clientY, liftOf(shown()));
        if (!picked) return true;
        if (picked.host) notice = `Raccordé au ${numberedName('tuyau', picked.host.id)} : un té se pose à la jonction. ${draft?.points.length ? 'Entrée pour terminer ici.' : 'Cliquez les points suivants.'}`;
        if (!draft) {
          draft = { points: [], groups: [] };
          selected = undefined;
        }
        const added = legTo(picked.point, event.shiftKey, picked.host);
        const points = [...draft.points, ...added];
        if (!added.length || tubeTooClose(points)) {
          notice = 'Ce point est sur le précédent : cliquez plus loin.';
          refresh();
          return true;
        }
        if (points.length > ROUTE_LIMITS.tubePoints) {
          notice = `Un tube a au plus ${ROUTE_LIMITS.tubePoints} points : Entrée pour le terminer.`;
          refresh();
          return true;
        }
        draft.points = points;
        draft.groups.push(added.length);
        refresh();
        return true;
      }
      if (tool === 'view' && !event.shiftKey) return false;
      const found = tubeUnder(event.clientX, event.clientY);
      if (!found) return false;
      select(found.tube.id);
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      if (drag && event.pointerId === drag.pointer) {
        const tube = chosen();
        if (tube) drag.moved = dragTo(event, tube, drag.base[drag.index]!);
        preview();
        return true;
      }
      if (!event.buttons && arrows.hover(chosenAt(), event.clientX, event.clientY)) drawGuides();
      if (!active || event.buttons) return false;
      if (shaping) {
        shaped = shapeAt(event.clientX, event.clientY);
        preview();
        return false;
      }
      const placed = place(event.clientX, event.clientY, liftOf(shown()));
      hover = placed?.point;
      hoverHost = placed?.host;
      free = event.shiftKey;
      preview();
      return false;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!drag || event.pointerId !== drag.pointer) return false;
      const { index, moved, base, added } = drag;
      drag = undefined;
      arrows.release();
      const tube = chosen();
      // A « + » let go where it was taken still adds its point, in the middle of the part.
      if (keep && tube && (added || (moved && moved.join() !== base[index]!.join()))) {
        if (!movePoint(tube, index, moved ?? base[index]!, base) && added) point = undefined;
      } else if (added) point = undefined;
      refresh();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      const key = event.key.toLowerCase();
      const lock = drag && !arrows.dragging && !event.ctrlKey && !event.metaKey ? lockOf(key) : undefined;
      if (drag && lock !== undefined) {
        drag.lock = toggledLock(drag.lock, lock);
        notice = heldText(drag.lock);
        refresh();
        return true;
      }
      if (event.key === 'Shift' && active) {
        free = true;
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
      // Arrows: X and Z, Page↑ / Page↓: height, 5 cm (Alt: 1 cm), as an object (lot TR-1).
      const nudge = nudgeOf(event);
      const tube = chosen();
      if (nudge && tube && point !== undefined && !drag && !event.ctrlKey && !event.metaKey) {
        const moved = nudged(tube.points[point]!, nudge.axis, nudge.delta);
        movePoint(tube, point, moved);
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
        free = false;
        preview();
      }
    },
    /** Test diagnostic: `data-tube-probe` on the stage (« x,y,z;… ») → their screen points. */
    probe() {
      const view = canvas();
      const asked = stage.dataset.tubeProbe;
      if (!view || !asked) return;
      view.dataset.tubeProbeScreen = asked.split(';').map(triple => {
        const [x, y, z] = triple.split(',').map(Number) as [number, number, number];
        return host.project([x, y, z]).map(value => value.toFixed(1)).join(',');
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
