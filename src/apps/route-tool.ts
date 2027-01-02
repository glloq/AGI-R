import { isDuctTube } from '../content/duct-tubes';
import type { Entity, RouteData } from '../content/room';
import { numberedName } from '../content/numbered-name';
import { isWear, routesOf, type Route } from '../content/route-schema';
import { LOW_WALL_PRESETS, PAINT_PRESETS, WEAR_PRESETS, presetOf, ROUTE_PRESETS, type ConnectRule, type GlowPreset, type MarkingPreset, type RouteAsset, type RoutePreset } from '../content/route-presets';
import { connectMarking, connectTube, standingOn, type ConnectBox, type ConnectRoom } from '../content/route-connect';
import { surfaceHit } from '../content/tube-route';
import { avoidLeg, fieldOf, type Field } from '../content/floor-line-avoid';
import { worldBox } from '../content/collision-bodies';
import { ROUTE_HEX, WEAR_HEX } from '../rendering/floor-line-mesh';
import { TUBE_HEX } from '../rendering/tube-mesh';
import { FLOOR_LINE_ICON, mountFloorLineTool, type FloorLineHost } from './floor-line-tool';
import { barrierPicture, glowPicture } from './barrier-pictures';
import { icon } from './icons';
import { surfaceMaterials, type ProceduralMaterialId } from '../content/surface-materials';
import { thumbnail } from './surface-preset-picker';
import { mountTubeTool, SHAPE_NAMES, type TubeProfile } from './tube-tool';
import { clickTile, mountEquipmentSide, type EquipmentHost } from './equipment-side';
import { EQUIPMENT, type EquipmentFamily } from '../content/equipment';
import { mountDuctTool, type DuctHost, type PointHandle } from './duct-tool';
import { mountDoorTool, type DoorHost } from './door-tool';
import { mountRoomTool } from './room-tool';
import { mountTeleportTool } from './teleport-tool';
import { mountNoteTool } from './note-tool';
import { mountConveyorTool } from './conveyor-tool';
import './route-window.css';

type Guide = Parameters<FloorLineHost['guides']>[0][number];
type Vec3 = readonly [number, number, number];
export type RouteProfile = 'floor-line' | TubeProfile;
type Method = 'draw' | 'connect';

/** What « Tracé » needs of the editor: the floor-line tool's needs, and the surfaces tubes are laid on. */
export interface RouteHost extends FloorLineHost, EquipmentHost, Partial<Pick<DuctHost, 'commitPlan' | 'handles' | 'gizmo' | 'addObject' | 'showFloors'>> {
  /** Says a refusal over the view too, where the author is clicking (docs/190). */
  refused?(text: string): void;
  /** Shows the 3D view again when the plan 2D stands in its place (lot PV-3): the ducts are set in 3D. */
  show3d?(): void;
  surfaces(): readonly Entity[];
  /** A tool card or a model of the side panel (lot TR-5): turn the editor's « line » tool on and draw it. */
  draw?(asset: RouteAsset, presetId: string): void;
  /** The tool was turned on (key T, a card): the catalogue shows « Tracés », where its models and list are. */
  opened?(): void;
  /** Objects hidden in the editor while a tool works (« Pièces »: the storeys above the one shaped); [] shows them again. */
  hideForTool?(ids: readonly string[]): void;
  /** What the « Pièces » tool has chosen, set in the inspector (FINITION-1); nothing: the inspector is given back. */
  inspectTool?(settings: HTMLElement | undefined): void;
  /** Brings the camera's pivot to a height (« Pièces »: the storey chosen). */
  viewHeight?(y: number): void;
  pivotHeight?(): number | undefined;
  /** Whether the view draws this object (hidden or cut away: not). */
  shown?(id: string): boolean;
  /** Brings the camera's pivot to a place (a note chosen in the list). */
  look?(point: Vec3): void;
  /** Whether the storey at that height is shown (« Étage seul »). */
  inSight?(y: number): boolean;
  viewWhole?(centre: readonly [number, number, number], radius: number, near?: boolean): void;
}

const assetOf = (profile: RouteProfile): RouteAsset => (profile === 'floor-line' ? 'marking' : profile);
const profileOf = (asset: RouteAsset): RouteProfile => (asset === 'marking' ? 'floor-line' : asset);
/**
 * The tools of the routes: one per asset, and the low walls (lot MURET-2, greg 2026-12-26), drawn as
 * barriers but found with the rooms and walls whose materials they take.
 */
export type RouteFamily = RouteAsset | 'low-wall';
/** The tool a route or a model is found in: a painted band is with « Marquage » (lot TR-7b). */
const familyOf = (asset: RouteAsset, kind: unknown): RouteFamily => (asset !== 'barrier' ? asset : kind === 'paint' ? 'marking' : kind === 'low-wall' ? 'low-wall' : 'barrier');
const presetFamily = (preset: RoutePreset) => familyOf(preset.asset, (preset.settings as { kind?: string }).kind);
const assetOfFamily = (family: RouteFamily): RouteAsset => (family === 'low-wall' ? 'barrier' : family);
const FAMILY_PRESETS: Readonly<Record<RouteFamily, readonly RoutePreset[]>> = { ...ROUTE_PRESETS, marking: [...ROUTE_PRESETS.marking, ...WEAR_PRESETS, ...PAINT_PRESETS], 'low-wall': LOW_WALL_PRESETS };
const ASSET_ICONS: Record<RouteFamily, string> = {
  'low-wall': '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h18v11H3zM3 14.5h18M9 9v5.5M15 14.5V20"/></svg>',
  marking: FLOOR_LINE_ICON,
  cable: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 6c5 0 4 12 9 12s4-12 9-12"/></svg>',
  pipe: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h10v12M3 15h4v6"/><path d="M2 8v8M12 21h8"/></svg>',
  glow: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="5" cy="17" r="1.6"/><circle cx="12" cy="17" r="1.6"/><circle cx="19" cy="17" r="1.6"/><path d="M5 11v2M12 11v2M19 11v2M3 9l1.4 1.4M10 9l1.4 1.4M17 9l1.4 1.4"/></svg>',
  barrier: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7h18M3 13h18M5 7v13M12 7v13M19 7v13"/></svg>',
};
/** Icons of the edit bar kept here (the shared icon set is in the game's first load). */
const EDIT_CHECK = '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>';
const EDIT_MINUS = '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
/** The tools as the catalogue names them (lot TR-5, docs/67): « Câbles » is « Électrique ». */
/** Sockets and boxes beside « Électrique » (greg 2026-12-10, point 74: decor only, nothing to wire). */
const WALL_DECOR = [['kit:wall-outlet', 'Prise murale'], ['kit:industrial-socket', 'Prises industrielles'], ['kit:power-strip', 'Multiprise'],
  ['kit:junction-box', 'Boîte de dérivation'], ['kit:breaker-panel', 'Tableau électrique']] as const;
const TOOL_NAMES: Record<RouteFamily, string> = { marking: 'Marquage', cable: 'Électrique', pipe: 'Tuyaux', barrier: 'Rambardes et cordons', 'low-wall': 'Murets', glow: 'Tracés lumineux' };
const TOOL_HELP: Record<RouteFamily, string> = {
  'low-wall': 'Petits murs de 30 cm à 1,5 m, droits ou en biais, avec les matières des murs',
  marking: 'Lignes peintes au sol : allées, zones, flèches',
  cable: 'Câbles, gaines et canalisations électriques',
  pipe: 'Tuyaux à angle droit, colliers, tés',
  barrier: 'Rambardes, cordons et mains courantes : le robot bute dessus',
  glow: 'Veilleuses et bandeaux qui brillent sans éclairer',
};
/** A small drawing per tool (lot TR-5): plain SVG, nothing rendered. */
const svg = (body: string) => `<svg class="route-tool-picture" viewBox="0 0 72 44" aria-hidden="true">${body}</svg>`;
const TOOL_PICTURES: Record<RouteFamily, string> = {
  'low-wall': svg('<path d="M4 40 H68" stroke="#33454f" stroke-width="3"/><path d="M8 18 L16 12 H66 L58 18 Z" fill="#c9d1d6"/><rect x="8" y="18" width="50" height="20" fill="#b5654a"/><path d="M58 18 L66 12 V32 L58 38 Z" fill="#7d4433"/><path d="M8 25 H58 M8 31.5 H58 M20 18 V25 M38 18 V25 M29 25 V31.5 M47 25 V31.5 M20 31.5 V38 M38 31.5 V38" stroke="#e2cdbf" stroke-width="1.4"/>'),
  marking: svg('<path d="M4 38 L22 8 H70 L52 38 Z" fill="#33454f"/><path d="M14 30 H34 M40 30 H50" stroke="#f2c230" stroke-width="3.2"/><path d="M28 18 H56" stroke="#4fb36c" stroke-width="3"/><path d="M52 13 L60 18 L52 23 Z" fill="#4fb36c"/>'),
  cable: svg('<rect x="50" y="6" width="16" height="22" rx="2" fill="#5d6a72"/><circle cx="55" cy="14" r="1.6" fill="#1b252b"/><circle cx="61" cy="14" r="1.6" fill="#1b252b"/><path d="M58 28 C58 40 30 40 30 26 S8 12 6 38" fill="none" stroke="#1d1d1d" stroke-width="3.4"/><path d="M58 28 C58 40 30 40 30 26 S8 12 6 38" fill="none" stroke="#f2c230" stroke-width="1" stroke-dasharray="3 4"/>'),
  pipe: svg('<path d="M4 14 H40 V40" fill="none" stroke="#c8473d" stroke-width="7" stroke-linejoin="round"/><path d="M40 22 H68" fill="none" stroke="#c8473d" stroke-width="5"/><rect x="14" y="9" width="3" height="10" fill="#d8dde0"/><rect x="36" y="30" width="10" height="3" fill="#d8dde0"/><circle cx="58" cy="30" r="3" fill="#d8dde0"/><path d="M58 33 V38 M54 38 H62" stroke="#d8dde0" stroke-width="1.5"/>'),
  barrier: svg('<path d="M4 40 H68" stroke="#33454f" stroke-width="3"/><path d="M8 12 V40 M26 12 V40 M44 12 V40 M62 12 V40" stroke="#c9d1d6" stroke-width="2.6"/><path d="M6 12 H66 M6 24 H66" stroke="#c9d1d6" stroke-width="2.6"/><path d="M8 32 Q17 38 26 32" fill="none" stroke="#c8473d" stroke-width="2"/>'),
  glow: svg('<rect x="2" y="2" width="68" height="40" rx="4" fill="#0f1a20"/><path d="M6 36 H66" stroke="#33454f" stroke-width="2"/><g fill="#ffd9a0"><circle cx="10" cy="32" r="2.4"/><circle cx="24" cy="32" r="2.4"/><circle cx="38" cy="32" r="2.4"/><circle cx="52" cy="32" r="2.4"/><circle cx="66" cy="32" r="2.4"/></g><g fill="#ffd9a0" opacity=".22"><circle cx="10" cy="32" r="6"/><circle cx="24" cy="32" r="6"/><circle cx="38" cy="32" r="6"/><circle cx="52" cy="32" r="6"/><circle cx="66" cy="32" r="6"/></g><path d="M6 12 H66" stroke="#7fd3ff" stroke-width="3"/><path d="M6 12 H66" stroke="#7fd3ff" stroke-width="9" opacity=".18"/>'),
};
const g = (body: string) => svg(`<g fill="none" stroke="#c9d1d6" stroke-width="3" stroke-linejoin="round">${body}</g>`);
/** The pictures of the equipment families and of the tools to come (greyed, « bientôt »). */
const EQUIPMENT_PICTURES: Record<EquipmentFamily, string> = {
  // LAMPES-1 (greg 2026-12-18): a light bulb, its rays.
  light: g('<path d="M30 28 A11 11 0 1 1 42 28 L41 32 H31 Z"/><path d="M31 36 H41 M32 40 H40"/><path d="M33 26 L36 20 L39 26" stroke-width="2"/><path d="M17 15 H21 M51 15 H55 M21 4 L24 7 M51 4 L48 7" stroke-opacity=".55"/>'),
  // OUTILS-2: steps going up, a lift cage beside.
  stairs: g('<path d="M6 40 H16 V32 H26 V24 H36 V16 H44"/><rect x="50" y="6" width="16" height="34"/><path d="M58 12 L54 17 H62 Z M58 34 L54 29 H62 Z" fill="#c9d1d6"/>'),
 // AMBIANCES-1: a sound wave.
  ambience: g('<path d="M8 22 Q18 6 28 22 T48 22 T68 22"/>'),
  display: g('<rect x="22" y="4" width="28" height="36"/><path d="M28 14 H44 M28 22 H44 M28 30 H38"/>'),
  machine: g('<rect x="14" y="6" width="44" height="26" rx="2"/><path d="M28 38 H44 M36 32 V38"/>'),
  // PROJ-1: a projector and its beam on a canvas.
  projector: g('<rect x="6" y="16" width="20" height="13" rx="2"/><path d="M10 29 V33 M22 29 V33"/><path d="M27 22 L50 9 M27 23 L50 36" stroke-opacity=".55"/><path d="M52 5 V40 L66 36 V9 Z"/>'),
  speaker: g('<path d="M16 16 H26 L38 6 V38 L26 28 H16 Z"/><path d="M46 14 Q54 22 46 30"/>'),
  camera: g('<rect x="12" y="14" width="34" height="18" rx="2"/><path d="M46 20 L60 13 V33 L46 26"/>'),
  // AC-4: a hand on a push button.
  actuator: g('<rect x="14" y="26" width="44" height="12" rx="2"/><circle cx="36" cy="22" r="6"/><path d="M36 4 V12 M31 8 L36 13 L41 8"/>'),
  // RANGEMENT-1: a flag at the start, an arrow going out.
  level: g('<path d="M12 40 V6 L30 13 L12 20"/><path d="M44 8 H64 V38 H44"/><path d="M34 23 H54 M48 17 L54 23 L48 29"/>'),
  platform: g('<rect x="8" y="24" width="56" height="8"/><path d="M16 24 V14 H56 V24"/>'),
  belt: g('<rect x="6" y="16" width="60" height="14" rx="7"/><circle cx="13" cy="23" r="3"/><circle cx="59" cy="23" r="3"/><path d="M30 8 H44 M39 4 L44 8 L39 12"/>'),
  robot: g('<rect x="14" y="14" width="44" height="18" rx="5"/><path d="M22 21 H50"/><circle cx="24" cy="36" r="4"/><circle cx="48" cy="36" r="4"/>'),
  minigame: g('<rect x="10" y="6" width="52" height="32" rx="3"/><path d="M18 30 V20 M14 25 H22"/><circle cx="48" cy="20" r="3"/><circle cx="54" cy="27" r="3"/>'),
  // SLIME-3: a ball with a tread, its two eyes.
  enemy: g('<circle cx="36" cy="22" r="17"/><path d="M32 6 V38 M40 6 V38"/><ellipse cx="25" cy="19" rx="3" ry="5" fill="#c9d1d6"/><ellipse cx="47" cy="19" rx="3" ry="5" fill="#c9d1d6"/>'),
  // Déco › Garniture: a shelf with a box and a book on it.
  furnishing: g('<path d="M14 4 V40 M58 4 V40 M14 16 H58 M14 30 H58"/><rect x="20" y="8" width="12" height="8" fill="#c9d1d6"/><rect x="40" y="21" width="5" height="9"/><rect x="46" y="23" width="5" height="7"/>'),
  industry: g('<rect x="6" y="26" width="60" height="8" rx="4"/><path d="M20 26 V12 L34 8 L44 16"/><rect x="40" y="16" width="10" height="10"/>'),
};

/** One entry of the « Outils » tab: a route tool, an equipment family, or a tool to come. */
export type ToolEntry = (
  | { readonly kind: 'route'; readonly key: RouteFamily; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'equipment'; readonly key: EquipmentFamily; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'duct'; readonly key: 'ducts'; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'windows'; readonly key: 'windows'; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'doors'; readonly key: 'doors'; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'rooms'; readonly key: 'rooms'; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'notes'; readonly key: 'notes'; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'teleport'; readonly key: 'teleport'; readonly name: string; readonly help: string; readonly picture: string }
  | { readonly kind: 'soon'; readonly key: string; readonly name: string; readonly help: string; readonly picture: string }
) & {
  /** Reached from another tool's panel, not shown in the family's row (OUTILS-2: the glowing lines in « Lampes »). */
  readonly under?: string;
};

const route = (key: RouteFamily): ToolEntry => ({ kind: 'route', key, name: TOOL_NAMES[key], help: TOOL_HELP[key], picture: TOOL_PICTURES[key] });
const family = (key: EquipmentFamily): ToolEntry => ({ kind: 'equipment', key, name: EQUIPMENT[key].name, help: EQUIPMENT[key].help, picture: EQUIPMENT_PICTURES[key] });

/** The family buttons of the « Outils » tab (OUTILS-2): a picture and a short name, always on the left. */
const FAMILY_PICTURES = {
  architecture: g('<path d="M8 40 V18 L36 4 L64 18 V40 Z"/><rect x="28" y="24" width="16" height="16"/>'),
  medias: g('<rect x="8" y="6" width="56" height="30" rx="2"/><path d="M30 14 V28 L44 21 Z" fill="#c9d1d6"/><path d="M26 42 H46"/>'),
  interactions: g('<circle cx="36" cy="22" r="14"/><circle cx="36" cy="22" r="6" fill="#c9d1d6"/><path d="M36 2 V6 M36 38 V42 M16 22 H20 M52 22 H56"/>'),
  deco: g('<path d="M4 34 H40 V14 H68"/><path d="M4 26 H32 V6" stroke-opacity=".45"/><path d="M48 40 H68" stroke="#f2c230"/>'),
} as const;
export type ToolFamily = keyof typeof FAMILY_PICTURES;

/**
 * The tools of the « Outils » tab in their 4 families (lot OU-1, then OUTILS-1, notes 18, 22, 24 to
 * 27; OUTILS-2, greg 2026-12-18: the families always on the left, the tools of the one chosen on top,
 * what they create below). The same order in the tab and in the rail of the tools' panel.
 */
export const TOOL_GROUPS: readonly { readonly key: ToolFamily; readonly label: string; readonly short: string; readonly picture: string; readonly tools: readonly ToolEntry[] }[] = [
  // greg 2026-12-18: rooms, lights, ducts, doors, stairs and lifts; the glowing lines inside « Lampes ».
  { key: 'architecture', label: 'Architecture', short: 'Archi.', picture: FAMILY_PICTURES.architecture, tools: [
    // Lot PIECES-1 (note 19): the rooms, walls and pillars of the floor plan, shaped in the view.
    { kind: 'rooms', key: 'rooms', name: 'Pièces', help: 'pièces, murs et piliers : créés, déplacés et redimensionnés dans la vue, sur un ou plusieurs étages',
      picture: g('<rect x="8" y="8" width="30" height="30"/><rect x="38" y="16" width="26" height="22"/><rect x="20" y="20" width="5" height="5" fill="#c9d1d6"/>') },
    // MURET-2 (greg 2026-12-26): the low walls, with the walls' materials; the railings stay in « Déco ».
    route('low-wall'),
    // LUMIERE-1b (notes 23, 28, 29): the lamps, and from their panel the glowing lines.
    family('light'), { ...route('glow'), under: 'light' },
    // Lot CD-1 (docs/81): the ducts of the floor plan, their points moved in the view.
    { kind: 'duct', key: 'ducts', name: 'Conduits', help: 'passages du robot replié : points posés et déplacés dans la vue',
      picture: g('<path d="M6 32 H34 V14 H66"/><path d="M6 24 H26 V6" stroke-opacity=".4"/>') },
    // Lot AC-3 (docs/93): doors and hatches, laid by a click on a wall in the view.
    { kind: 'doors', key: 'doors', name: 'Portes et trappes', help: 'portes, passages et trappes : choisis en images, posés d’un clic sur un mur de la vue, à tous les étages, puis glissés où l’on veut',
      picture: g('<rect x="24" y="6" width="24" height="34"/><path d="M24 6 L38 10 V44 L24 40" fill="#c9d1d6" fill-opacity=".25"/><circle cx="34" cy="24" r="1.5"/>') },
    // Lot FENETRES-1 (docs/259): the windows, in the same walls.
    { kind: 'windows', key: 'windows', name: 'Fenêtres', help: 'vitres, hublots, barreaux et stores : posés d’un clic sur un mur, à la hauteur voulue ; on voit la pièce derrière, ou un paysage quand il n’y a rien',
      picture: g('<rect x="16" y="8" width="40" height="28"/><path d="M36 8 V36 M16 22 H56"/><path d="M12 40 H60"/>') },
    family('stairs')] },
  { key: 'medias', label: 'Affichage et médias', short: 'Médias', picture: FAMILY_PICTURES.medias, tools: [family('display'), family('machine'), family('projector'), family('speaker'), family('camera'), family('ambience'),
    // NOTES-1 (docs/234): what the authors write to each other in the level, never in play.
    { kind: 'notes', key: 'notes', name: 'Notes d’auteur', help: 'un mot posé dans le niveau pour vous ou un autre auteur (à finir, à changer) ; jamais dans le jeu',
      picture: g('<path d="M16 6 H56 V28 L46 38 H16 Z"/><path d="M56 28 H46 V38"/><path d="M23 15 H49 M23 23 H41" stroke-width="2"/>') }] },
  // Lots AC-4, PF, E-7, MJ-1, MJ-2: actuators, platforms, mini-games.
  { key: 'interactions', label: 'Interactions', short: 'Interact.', picture: FAMILY_PICTURES.interactions, tools: [family('level'), family('actuator'), family('platform'), family('minigame'), family('enemy'),
    // Lot TELEPORT-1 (note 73): the duct's hidden teleport put in a door of the plan.
    { kind: 'teleport', key: 'teleport', name: 'Pièges de téléportation', help: 'dans une porte ou un passage : R-01 qui la traverse ressort ailleurs, sans le voir',
      picture: g('<rect x="14" y="8" width="18" height="30"/><rect x="44" y="8" width="18" height="30" stroke-dasharray="3 3"/><path d="M32 24 Q38 10 44 24" stroke="#c58cff"/>') }] },
  { key: 'deco', label: 'Déco et construction', short: 'Déco', picture: FAMILY_PICTURES.deco, tools: [family('furnishing'), family('industry'), ...(['cable', 'pipe', 'barrier', 'marking'] as const).map(route)] },
];

/** The rail button of a tool: what the home tile of « Outils » clicks. */
/** Sent to the « Outils » tab, then to the tools' panel: closes the tool open (the help's visit, docs/247). */
export const TOOLS_HOME = 'tools-home';
export const railSelector = (tool: ToolEntry) => tool.kind === 'route' ? `[data-route-tool="${tool.key}"]` : tool.kind === 'duct' ? '[data-route-duct]' : tool.kind === 'doors' ? '[data-route-doors]' : tool.kind === 'windows' ? '[data-route-windows]' : tool.kind === 'rooms' ? '[data-route-rooms]' : tool.kind === 'teleport' ? '[data-route-teleport]' : tool.kind === 'notes' ? '[data-route-notes]' : tool.kind === 'equipment' ? `[data-route-equipment="${tool.key}"]` : `[data-route-soon="${tool.key}"]`;
/** A sentence for each rule, in the steps of « Relier deux objets ». */
const RULE_TEXT = (rule: ConnectRule) => rule.kind === 'floor' ? 'au sol, à angle droit, depuis le flanc qui fait face'
  : rule.kind === 'top' ? 'du dessus de l’un au dessus de l’autre'
    : rule.kind === 'ceiling' ? 'par le plafond : il y monte, le longe et redescend sur l’autre'
      : rule.kind === 'walls' ? `le long des murs, à ${String(rule.height).replace('.', ',')} m de haut (un coin au plus)`
      : `à ${String(rule.height).replace('.', ',')} m de haut, de flanc à flanc, à angle droit`;
const BOX_COLOR = [0.84, 0.64, 0.39] as const;
const FIRST_COLOR = [0.45, 0.86, 0.81] as const;

/** Whether a route is wear on the ground (docs/149), and the mark its swatch takes. */
const wearOf = (route: { readonly profile: string; readonly style?: unknown }) => route.profile === 'floor-line' && (route.style === 'steps' || route.style === 'tracks');
const wearMark = (route: { readonly profile: string; readonly style?: unknown }) => (wearOf(route) ? ` data-wear="${String(route.style)}"` : '');
/** The picture of a low wall's material, when it has one of the walls' presets (lot MURET-2). */
const materialPicture = (finish: { readonly material: string } | undefined) => (finish && Object.hasOwn(surfaceMaterials, finish.material) ? thumbnail(finish.material as ProceduralMaterialId) : undefined);
const colorOf = (route: Pick<Route, 'profile' | 'color'> & { readonly style?: unknown }): string => wearOf(route) ? (route as { tint?: string }).tint ?? WEAR_HEX : route.profile === 'floor-line'
  ? (ROUTE_HEX as Record<string, string>)[route.color] ?? '#888'
  : ((TUBE_HEX as Record<string, Record<string, string>>)[route.profile]?.[route.color]) ?? '#888';
const swatchOf = (route: Route): string => {
  const picture = materialPicture((route as { finish?: { material: string } }).finish);
  return picture ? `url(${picture}) center / cover` : colorOf(route);
};
export const presetSwatch = (preset: RoutePreset) => colorOf({ profile: profileOf(preset.asset), color: preset.settings.color, style: (preset.settings as { style?: string }).style } as Route);

/** The picture of a barrier or glow preset (lot TR-8). */
function pictureOf(preset: RoutePreset): string {
  if (preset.asset === 'barrier') return barrierPicture(preset.settings.kind, preset.settings.style, presetSwatch(preset), materialPicture(preset.settings.finish));
  if (preset.asset === 'glow') return glowPicture(preset.settings.kind, presetSwatch(preset), preset.rule.kind === 'walls', (preset as GlowPreset).shape);
  return '';
}

/** The name of a route in the list: its kind, then its id. */
function routeName(route: Route): string {
  if (route.profile === 'floor-line' && isWear(route)) return numberedName(route.style === 'tracks' ? 'Traces de chenilles' : 'Passage usé', route.id);
  if (route.profile === 'floor-line') return numberedName('Marquage', route.id);
  if (route.profile === 'pipe') return numberedName(route.solid ? 'Tuyau solide' : 'Tuyau', route.id);
  if (route.profile === 'glow') return numberedName(route.shape ? SHAPE_NAMES[route.shape.kind] : route.kind === 'dots' ? 'Veilleuses' : 'Bandeau LED', route.id);
  if (route.profile === 'barrier') return numberedName(({ plinth: 'Plinthe', 'low-wall': 'Muret', railing: 'Rambarde', cord: 'Cordon', handrail: 'Main courante', bumper: 'Rail anti-choc', paint: 'Bande peinte' })[route.kind], route.id);
  const kind = route.look === 'busbar' ? 'Canalisation' : route.look === 'tray' ? 'Chemin de câbles' : route.look === 'protector' ? 'Passe-câble' : route.look === 'conduit' ? 'Câble sous gaine' : route.signal ? 'Câble de signal' : 'Câble';
  return numberedName(kind, route.id);
}

/** The twelve edges of a box, a guide in the view. */
function boxEdges(entity: Pick<Entity, 'position' | 'size'>, color: readonly [number, number, number]): Guide {
  const [cx, cy, cz] = entity.position;
  const [hx, hy, hz] = entity.size.map(value => value / 2 + 0.01) as [number, number, number];
  const corner = (i: number): Vec3 => [cx + (i & 1 ? hx : -hx), cy + (i & 2 ? hy : -hy), cz + (i & 4 ? hz : -hz)];
  const pairs = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
  return { points: pairs.flatMap(([a, b]) => [...corner(a), ...corner(b)]), color: [...color] as [number, number, number] };
}

/**
 * « Tracé » (docs/55 § 5 and § 5.6): the floor-line tool and the cable and pipe tool in one
 * window over the view, moved by its title bar. The author picks an asset (marking, cable,
 * pipe), a preset, and a method: point by point (a click per point on any surface), or « Relier
 * deux objets » (two clicks on objects; the route is laid by the preset's rule). The window
 * shows the step to do next, buttons for what keys do (finish, remove the last point, cancel),
 * the settings of the next or chosen route, and the routes of the room.
 */
export function mountRouteTool(stage: HTMLElement, host: RouteHost) {
  let active = false;
  let profile: RouteProfile = 'floor-line';
  let method: Method = 'draw';
  const presets: Record<RouteAsset, string | undefined> = { marking: undefined, cable: undefined, pipe: undefined, barrier: undefined, glow: undefined };
  /** The model last used of each tool: the railings and the low walls share a drawing tool, not their models. */
  const familyModels: Partial<Record<RouteFamily, string>> = {};
  let lineRoutes: readonly RouteData[] | undefined;
  let tubeRoutes: readonly RouteData[] | undefined;
  let lineGuides: readonly Guide[] = [];
  let tubeGuides: readonly Guide[] = [];
  /** « Relier deux objets »: the first object clicked, and the one under the pointer. */
  let first: Entity | undefined;
  let hovered: Entity | undefined;
  let message: string | undefined;
  /** What `message` is: a refusal (amber) or what to do next (green). */
  let messageKind: 'error' | 'info' = 'error';
  const showRoutes = () => {
    const room = host.room()?.routes ?? [];
    host.showRoutes([...(lineRoutes ?? room).filter(route => route.profile === 'floor-line'), ...(tubeRoutes ?? room).filter(route => route.profile !== 'floor-line')]);
  };
  const connectGuides = (): Guide[] => method !== 'connect' || !active ? [] : [
    ...(first ? [boxEdges(first, FIRST_COLOR)] : []),
    ...(hovered && hovered !== first ? [boxEdges(hovered, BOX_COLOR)] : []),
  ];
  let ductGuides: readonly Guide[] = [];
  let roomGuides: readonly Guide[] = [];
  let conveyorGuides: readonly Guide[] = [];
  let trapGuides: readonly Guide[] = [];
  const guides = () => host.guides([...trapGuides, ...lineGuides, ...tubeGuides, ...connectGuides(), ...ductGuides, ...roomGuides, ...conveyorGuides]);
  // The balls of the three point editors (lot POINTS-1): one list for the view.
  let lineBalls: readonly PointHandle[] = [];
  let tubeBalls: readonly PointHandle[] = [];
  let ductBalls: readonly PointHandle[] = [];
  let roomBalls: readonly PointHandle[] = [];
  let conveyorBalls: readonly PointHandle[] = [];
  const balls = () => host.handles?.([...lineBalls, ...tubeBalls, ...ductBalls, ...roomBalls, ...conveyorBalls]);

  // The view has one set of move arrows (POINTS-2): the tool that shows them last holds them, and
  // only that one puts them away.
  let arrowsOf: string | undefined;
  const arrows = (owner: string): Pick<DuctHost, 'gizmo'> => (host.gizmo ? { gizmo: (center, hot, flat) => {
    if (center) {
      arrowsOf = owner;
      host.gizmo!(center, hot, flat);
    } else if (arrowsOf === owner) {
      arrowsOf = undefined;
      host.gizmo!();
    }
  } } : {});

  /**
   * Lot TT-1 (greg 2026-12-12): no window over the view any more; the editing of the route lives in
   * the left panel, under the tool's name, with « Tracé libre » and « Relier » as its two methods.
   * Shown while the tool is on or a route is chosen.
   */
  const panel = document.createElement('section');
  panel.className = 'route-edit-panel';
  panel.dataset.routePanel = '';
  panel.setAttribute('aria-label', 'Édition du tracé');
  panel.hidden = true;
  panel.innerHTML = `
    <div class="route-edit" role="toolbar" aria-label="Édition du tracé">
      <button type="button" class="has-icon" data-route-validate title="Valider : termine le tracé en cours ou lâche le tracé choisi ; l’outil reste prêt pour un autre (Entrée)">${EDIT_CHECK}<span>Valider</span></button>
      <button type="button" class="has-icon" data-route-add-point title="Ajouter un point au tracé choisi, au milieu du tronçon après le point choisi (ou du dernier) ; glissez-le ensuite">${icon('plus')}<span>Point</span></button>
      <button type="button" class="has-icon" data-route-remove-point title="Supprimer le point choisi seulement (cliquez d’abord sa croix) ; le tracé garde deux points au moins">${EDIT_MINUS}<span>Point</span></button>
      <button type="button" class="has-icon" data-route-delete title="Supprimer le tracé choisi (une étape d’annulation)">${icon('trash')}<span>Tracé</span></button>
    </div>
    <div class="route-actions">
      <button type="button" data-route-finish title="Terminer le tracé (Entrée ou double-clic)">✓ Terminer</button>
      <button type="button" data-route-back title="Retirer le dernier point (Retour arrière)">↶ Dernier point</button>
      <button type="button" data-route-cancel title="Abandonner le tracé en cours (Échap)">× Annuler</button>
    </div>
    <p class="route-message" role="status" data-route-message></p>
    <details class="route-help" data-route-help><summary title="Les étapes du tracé en cours">? Étapes</summary><ol class="route-steps" data-route-steps></ol></details>
    <details class="route-settings" open><summary>Réglages</summary><div data-route-settings></div></details>`;
  const q = <T extends Element>(selector: string) => panel.querySelector<T>(selector)!;
  /**
   * The catalogue's « Tracés » part (lot TR-5, docs/67): a card with a drawing per tool, the models
   * of the tool shown, and the routes of the room at the bottom. Kept by this tool, shown by the catalogue.
   */
  const side = document.createElement('div');
  side.className = 'route-side';
  side.dataset.routeSide = '';
  // Lot TR-11 (greg 2026-12-10): a rail of small tool icons on the left, room for the families to
  // come; on its right the family, its free drawing, its models and the routes of the room.
  side.innerHTML = `
    <div class="route-side-top"><div class="route-rail" role="group" aria-label="Outils">${TOOL_GROUPS.map(group => group.tools.map(tool => tool.kind === 'route'
      ? `<button type="button" class="route-rail-button" data-route-tool="${tool.key}" aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'duct'
        ? `<button type="button" class="route-rail-button" data-route-duct aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'teleport'
        ? `<button type="button" class="route-rail-button" data-route-teleport aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'notes'
        ? `<button type="button" class="route-rail-button" data-route-notes aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'rooms'
        ? `<button type="button" class="route-rail-button" data-route-rooms aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'windows'
        ? `<button type="button" class="route-rail-button" data-route-windows aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'doors'
        ? `<button type="button" class="route-rail-button" data-route-doors aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
      : tool.kind === 'equipment'
        ? `<button type="button" class="route-rail-button" data-route-equipment="${tool.key}" aria-label="${tool.name}" title="${tool.name} : ${tool.help}">${tool.picture}</button>`
        : `<button type="button" class="route-rail-button route-rail-soon" data-route-soon="${tool.key}" disabled aria-label="${tool.name} (bientôt)" title="Bientôt : ${tool.name}, ${tool.help}">${tool.picture}</button>`).join('')).join('<hr class="route-rail-sep">')}</div>
    <div class="route-side-main">
      <h3 class="route-family" data-route-family></h3>
      <div class="route-free" role="group" aria-label="Tracer sans modèle">
        <button type="button" data-route-free="draw" title="Tracé libre : un clic par point, sur le sol, un mur ou un objet, avec les derniers réglages de cet outil">✎ Tracé libre</button>
        <button type="button" data-route-free="connect" title="Relier deux objets : deux clics, le tracé se pose selon la règle du modèle">⟷ Relier</button>
      </div>
      <div data-route-panel-slot></div>
      <p class="duct-howto" data-route-chosen-hint hidden>Le tracé choisi se règle dans <b>l’inspecteur</b>. Échap : le lâcher.</p>
      <button type="button" class="route-leave" data-route-leave title="Ranger l’outil : les clics dans la vue choisissent de nouveau les objets (Échap deux fois)">Ranger l’outil</button>
      <section class="route-models"><h4 data-route-models-title>Modèles</h4><div class="route-presets" role="group" aria-label="Modèle" data-route-presets></div></section>
      <section class="route-models" data-route-decor-box hidden><h4>Décor mural</h4><div class="route-presets" role="group" aria-label="Décor mural">${WALL_DECOR.map(([value, label]) =>
        `<button type="button" data-route-decor="${value}" title="${label} : décor seulement ; cliquer, puis cliquer sa place dans la vue"><span class="route-preset-name">${label}</span></button>`).join('')}</div></section>
    </div></div>
    <section class="route-list"><h4 data-route-list-title>Tracés du niveau</h4><ul data-route-list></ul></section>`;
  const sq = <T extends Element>(selector: string) => side.querySelector<T>(selector)!;
  const slot = sq<HTMLElement>('[data-route-panel-slot]');
  slot.append(panel);
  const leaveButton = sq<HTMLButtonElement>('[data-route-leave]');
  leaveButton.onclick = () => host.leave();
  /**
   * What the inspector shows of the side's tools (docs/103: what is chosen is set there). One choice
   * at a time: a room or a duct taken lets the chosen route go.
   */
  const inspect = (settings: HTMLElement | undefined) => {
    if (settings && lines.selected !== undefined) lines.select(undefined);
    if (settings && tubes.selected !== undefined) tubes.select(undefined);
    placePanel();
    if (settings) noteTool.unchoose();
    if (settings) teleportTool.unchoose();
    host.inspectTool?.(settings);
  };
  /** The route whose settings are in the inspector. */
  let inspected: string | undefined;
  /** The route's panel: in the inspector for the route chosen, else under the tool for the next one. */
  function placePanel() {
    const id = lines.selected ?? tubes.selected;
    if (!host.inspectTool || id === inspected) return;
    inspected = id;
    if (id === undefined) {
      host.inspectTool(undefined);
      slot.append(panel);
      return;
    }
    roomTool.unchoose();
    ductTool.unchoose();
    noteTool.unchoose();
    teleportTool.unchoose();
    host.inspectTool(panel);
  }
  /** The model last used of each tool, or its first. */
  const modelOf = (family: RouteFamily) => FAMILY_PRESETS[family].find(item => item.id === familyModels[family]) ?? FAMILY_PRESETS[family][0]!;
  const draw = (chosen: RouteAsset, presetId = presets[chosen] ?? ROUTE_PRESETS[chosen][0]!.id) => {
    if (host.draw) host.draw(chosen, presetId);
    else api.start(chosen, presetId);
  };
  // Speakers and cameras (lots CO-7, CO-8): their own part of the side, the route tool off.
  let equipment: EquipmentFamily | undefined;
  const equipmentSide = mountEquipmentSide({ ...host, chooseLine: id => conveyorTool.choose(id) });
  sq<HTMLElement>('.route-side-main').append(equipmentSide.element);
  // « Plateformes » in three tabs (TAPIS-3, greg 2026-12-23): what R-01 jumps on, every belt, the robots that travel.
  const PLATFORM_TABS = [['platform', 'Plateformes'], ['belt', 'Tapis'], ['robot', 'Robots']] as const;
  type PlatformTab = (typeof PLATFORM_TABS)[number][0];
  const isPlatformTab = (family: EquipmentFamily | undefined): family is PlatformTab => PLATFORM_TABS.some(([key]) => key === family);
  let platformTab: PlatformTab = 'platform';
  const platformTabs = document.createElement('div');
  platformTabs.className = 'surface-tabs platform-tabs';
  platformTabs.setAttribute('role', 'tablist');
  platformTabs.setAttribute('aria-label', 'Plateformes');
  platformTabs.hidden = true;
  for (const [key, label] of PLATFORM_TABS) {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = label;
    tab.dataset.platformTab = key;
    tab.title = EQUIPMENT[key].help;
    tab.setAttribute('role', 'tab');
    tab.onclick = () => {
      equipment = platformTab = key;
      renderSide();
    };
    platformTabs.append(tab);
  }
  const refused = (text: string) => host.refused?.(text);
  // « Tapis tracé par points » (lot CONVOYEURS-1, docs/132), over the belts laid ready.
  const conveyorTool = mountConveyorTool({
    refused,
    room: host.room,
    commit: room => host.commit(room),
    ray: host.ray,
    project: host.project,
    guides: segments => { conveyorGuides = segments; guides(); },
    ...(host.handles ? { handles: (list: readonly PointHandle[]) => { conveyorBalls = list; balls(); } } : {}),
    ...arrows('conveyor'),
    grid: host.grid,
    ...(host.select ? { select: (id: string) => host.select!(id) } : {}),
  });
  // Above the family's models: the line drawn by points is the first thing offered.
  equipmentSide.element.before(platformTabs, conveyorTool.element);
  // Another tab of the left column: its points leave the view, and come back with it.
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(() => {
    if (equipment === 'belt') conveyorTool.setOpen(equipmentSide.element.getClientRects().length > 0);
  }).observe(equipmentSide.element);
  // « Lampes » (LUMIERE-1b): its two glowing lines open the tool of the lines on that model.
  equipmentSide.element.addEventListener('click', event => {
    const glow = (event.target as HTMLElement).closest<HTMLElement>('[data-equipment-glow]');
    if (!glow) return;
    side.querySelector<HTMLButtonElement>('[data-route-tool="glow"]')?.click();
    side.querySelector<HTMLButtonElement>(`[data-catalog-route="glow:${glow.dataset.equipmentGlow}"]`)?.click();
  });
  for (const button of side.querySelectorAll<HTMLButtonElement>('[data-route-equipment]')) button.onclick = () => {
    equipment = button.dataset.routeEquipment as EquipmentFamily;
    if (equipment === 'platform') equipment = platformTab;
    ductsOpen = false;
    doorsOpen = false;
    roomsOpen = false;
    trapsOpen = notesOpen = false;
    if (active) host.leave();
    renderSide();
  };
  // « Conduits » (lot CD-1, docs/81): the ducts of the floor plan, their points in the view.
  let ductsOpen = false;
  const ductTool = mountDuctTool(stage, {
    refused,
    room: host.room,
    commitPlan: room => (host.commitPlan ?? host.commit)(room),
    ray: host.ray,
    project: host.project,
    guides: segments => { ductGuides = segments; guides(); },
    ...(host.handles ? { handles: (list: readonly PointHandle[]) => { ductBalls = list; balls(); } } : {}),
    grid: host.grid,
    surfaces: host.surfaces,
    ...(host.addObject ? { addObject: host.addObject } : {}),
    ...(host.automate ? { automate: host.automate } : {}),
    ...(host.inspectTool ? { inspect } : {}),
    ...(host.showFloors ? { showFloors: host.showFloors } : {}),
    ...arrows('duct'),
  });
  sq<HTMLElement>('.route-side-main').append(ductTool.element);
  // « Portes et trappes » (lot AC-3, docs/93): an opening laid by a click on a wall of the view.
  // « Fenêtres » (docs/259): the same tool with other things to pose.
  let doorsOpen: false | 'doors' | 'windows' = false;
  const wallHost: DoorHost = {
    refused,
    room: host.room,
    commitPlan: room => (host.commitPlan ?? host.commit)(room),
    ray: host.ray,
    grid: host.grid,
    guides: host.guides,
    shown: id => host.shown?.(id) !== false,
    inSight: y => host.inSight?.(y) !== false,
    ...(host.select ? { select: (id: string) => host.select!(id) } : {}),
  };
  const doorTool = mountDoorTool(stage, wallHost), windowTool = mountDoorTool(stage, wallHost, true);
  sq<HTMLElement>('.route-side-main').append(doorTool.element, windowTool.element);
  const gone = typeof IntersectionObserver === 'undefined' ? undefined : new IntersectionObserver(() => {
    if (doorsOpen && !(doorsOpen === 'doors' ? doorTool : windowTool).element.getClientRects().length) {
      doorsOpen = false;
      renderSide();
    }
  });
  for (const tool of [doorTool, windowTool]) gone?.observe(tool.element);
  // « Pièces » (lot PIECES-1): rooms, walls and pillars of the floor plan shaped in the view.
  let roomsOpen = false;
  let trapsOpen = false;
  let notesOpen = false;
  const roomTool = mountRoomTool(stage, {
    refused,
    room: host.room,
    commitPlan: room => (host.commitPlan ?? host.commit)(room),
    ray: host.ray,
    grid: host.grid,
    guides: segments => { roomGuides = segments; guides(); },
    project: host.project,
    ...(host.handles ? { handles: (list: readonly PointHandle[]) => { roomBalls = list; balls(); } } : {}),
    ...(host.hideForTool ? { hide: (ids: readonly string[]) => host.hideForTool!(ids) } : {}),
    ...(host.select ? { select: (id: string) => host.select!(id) } : {}),
    ...(host.inspectTool ? { inspect } : {}),
    ...(host.viewWhole ? { viewWhole: (centre: readonly [number, number, number], radius: number, near?: boolean) => host.viewWhole!(centre, radius, near) } : {}),
    ...(host.viewHeight ? { viewHeight: (y: number) => host.viewHeight!(y) } : {}),
    pivotHeight: () => host.pivotHeight?.(),
    showFloors: y => host.showFloors?.(y),
    shown: id => host.shown?.(id) !== false,
    inSight: y => host.inSight?.(y) !== false,
  });
  sq<HTMLElement>('.route-side-main').append(roomTool.element);
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(() => {
    if (roomsOpen && !roomTool.element.getClientRects().length) {
      roomsOpen = false;
      trapsOpen = false;
      renderSide();
    }
    // « Escaliers et ascenseurs » left (another tab): no more drawing of stair cores in the view.
    if (equipment === 'stairs' && roomTool.open && !roomTool.element.getClientRects().length) roomTool.setOpen(false);
  }).observe(roomTool.element);
  // « Pièges de téléportation » (lot TELEPORT-1).
  const teleportTool = mountTeleportTool(stage, {
    refused,
    room: host.room,
    commit: room => host.commit(room),
    ray: host.ray,
    guides: segments => { trapGuides = segments; guides(); },
    shown: id => host.shown?.(id) !== false,
    ...(host.inspectTool ? { inspect: (settings: HTMLElement | undefined) => {
      if (settings) {
        if (lines.selected !== undefined) lines.select(undefined);
        if (tubes.selected !== undefined) tubes.select(undefined);
        placePanel();
        roomTool.unchoose();
        ductTool.unchoose();
        noteTool.unchoose();
      }
      host.inspectTool!(settings);
    } } : {}),
    ...(host.select ? { select: (id: string) => host.select!(id) } : {}),
  });
  sq<HTMLElement>('.route-side-main').append(teleportTool.element);
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(() => {
    if (trapsOpen && !teleportTool.element.getClientRects().length) {
      trapsOpen = false;
      renderSide();
    }
  }).observe(teleportTool.element);
  // « Notes d'auteur » (docs/234): pinned over the view whatever tool is open, written in the inspector.
  const noteTool = mountNoteTool(stage, {
    refused,
    room: host.room,
    commit: room => host.commit(room),
    ray: host.ray,
    project: host.project,
    surfaces: host.surfaces,
    ...(host.inspectTool ? { inspect: (settings: HTMLElement | undefined) => {
      // One choice at a time: the route, the room or the duct chosen lets go first.
      if (settings) {
        if (lines.selected !== undefined) lines.select(undefined);
        if (tubes.selected !== undefined) tubes.select(undefined);
        placePanel();
        roomTool.unchoose();
        ductTool.unchoose();
        teleportTool.unchoose();
      }
      host.inspectTool!(settings);
    } } : {}),
    show3d: () => host.show3d?.(),
    look: point => host.look?.(point),
    inSight: y => host.inSight?.(y) !== false,
  });
  sq<HTMLElement>('.route-side-main').append(noteTool.element);
  // Another tab of the left column: the next click is not for a note any more.
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(() => {
    if (notesOpen && !noteTool.element.getClientRects().length) {
      notesOpen = false;
      renderSide();
    }
  }).observe(noteTool.element);
  sq<HTMLButtonElement>('[data-route-notes]').onclick = () => {
    equipment = undefined;
    ductsOpen = false;
    doorsOpen = false;
    roomsOpen = false;
    trapsOpen = false;
    notesOpen = true;
    if (active) host.leave();
    renderSide();
  };
  sq<HTMLButtonElement>('[data-route-teleport]').onclick = () => {
    equipment = undefined;
    ductsOpen = false;
    doorsOpen = false;
    roomsOpen = false;
    notesOpen = false;
    trapsOpen = true;
    if (active) host.leave();
    renderSide();
  };
  sq<HTMLButtonElement>('[data-route-rooms]').onclick = () => {
    equipment = undefined;
    ductsOpen = false;
    doorsOpen = false;
    trapsOpen = notesOpen = false;
    roomsOpen = true;
    if (active) host.leave();
    renderSide();
  };
  for (const which of ['doors', 'windows'] as const) sq<HTMLButtonElement>(`[data-route-${which}]`).onclick = () => {
    equipment = undefined;
    ductsOpen = false;
    roomsOpen = false;
    trapsOpen = notesOpen = false;
    doorsOpen = which;
    if (active) host.leave();
    renderSide();
  };
  // Closed from outside (`TOOLS_HOME`): no tool open any more.
  side.addEventListener(TOOLS_HOME, () => {
    equipment = undefined;
    ductsOpen = doorsOpen = roomsOpen = trapsOpen = notesOpen = false;
    if (active) host.leave();
    renderSide();
  });
  // The tool's crosses leave the view with its panel: « ← Tous les outils », another tab of the left column.
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(() => {
    if (ductsOpen && !ductTool.element.getClientRects().length) {
      ductsOpen = false;
      renderSide();
    }
  }).observe(ductTool.element);
  // The route tool leaves with its panel too (« ← Tous les outils », another tab): no drawing without its controls.
  if (typeof IntersectionObserver !== 'undefined') new IntersectionObserver(() => {
    if (active && !familyTitle.getClientRects().length) host.leave();
  }).observe(sq<HTMLElement>('[data-route-family]'));
  sq<HTMLButtonElement>('[data-route-duct]').onclick = () => {
    equipment = undefined;
    doorsOpen = false;
    roomsOpen = false;
    trapsOpen = notesOpen = false;
    ductsOpen = true;
    if (active) host.leave();
    renderSide();
  };
  // Tool on: a card switches the tool as the window's icons do (the method stays); off: it turns it on.
  for (const button of side.querySelectorAll<HTMLButtonElement>('[data-route-tool]')) button.onclick = () => {
    equipment = undefined;
    ductsOpen = false;
    doorsOpen = false;
    roomsOpen = false;
    trapsOpen = notesOpen = false;
    const chosen = button.dataset.routeTool as RouteFamily;
    if (!active) return draw(assetOfFamily(chosen), modelOf(chosen).id);
    // Railings and low walls share their settings: each tool comes back with a model of its own.
    switchTo(profileOf(assetOfFamily(chosen)), familyModels[chosen] || assetOfFamily(chosen) === 'barrier' ? modelOf(chosen) : undefined);
  };
  // « Tracé libre » and « Relier » (lot TR-11): the tool shown, with its last settings, in that method.
  for (const button of side.querySelectorAll<HTMLButtonElement>('[data-route-free]')) button.onclick = () => {
    equipment = undefined;
    ductsOpen = false;
    doorsOpen = false;
    if (!active) draw(asset());
    setMethod(button.dataset.routeFree as Method);
  };
  const presetBox = sq<HTMLElement>('[data-route-presets]');
  const decorBox = sq<HTMLElement>('[data-route-decor-box]');
  for (const button of decorBox.querySelectorAll<HTMLButtonElement>('[data-route-decor]')) button.onclick = event => clickTile(host, event, button.dataset.routeDecor!, button.textContent ?? '');
  const steps = q<HTMLOListElement>('[data-route-steps]');
  const finishButton = q<HTMLButtonElement>('[data-route-finish]');
  const validateButton = q<HTMLButtonElement>('[data-route-validate]');
  const addPointButton = q<HTMLButtonElement>('[data-route-add-point]');
  const removePointButton = q<HTMLButtonElement>('[data-route-remove-point]');
  const deleteButton = q<HTMLButtonElement>('[data-route-delete]');
  const backButton = q<HTMLButtonElement>('[data-route-back]');
  const cancelButton = q<HTMLButtonElement>('[data-route-cancel]');
  const messageBox = q<HTMLElement>('[data-route-message]');
  const listTitle = sq<HTMLElement>('[data-route-list-title]');
  const list = sq<HTMLUListElement>('[data-route-list]');
  const modelsTitle = sq<HTMLElement>('[data-route-models-title]');
  const familyTitle = sq<HTMLElement>('[data-route-family]');

  // The window shows itself again whenever a tool's state changes; at most once per frame.
  let queued = false;
  const changed = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      render();
    });
  };

  const lines = mountFloorLineTool(stage, {
    ...host,
    showRoutes: routes => { lineRoutes = routes; showRoutes(); },
    guides: segments => { lineGuides = segments; guides(); },
    ...(host.handles ? { handles: (list: readonly PointHandle[]) => { lineBalls = list; balls(); } } : {}),
    ...arrows('line'),
    chose: () => {
      tubes.select(undefined);
      if (active) setProfile('floor-line');
      host.chose();
    },
    changed,
  });
  const tubes = mountTubeTool(stage, {
    room: host.room,
    commit: host.commit,
    ray: host.ray,
    project: host.project,
    surfaces: host.surfaces,
    leave: host.leave,
    showRoutes: routes => { tubeRoutes = routes; showRoutes(); },
    guides: segments => { tubeGuides = segments; guides(); },
    ...(host.handles ? { handles: (list: readonly PointHandle[]) => { tubeBalls = list; balls(); } } : {}),
    ...arrows('tube'),
    chose: chosen => {
      lines.select(undefined);
      if (active) setProfile(chosen);
      host.chose();
    },
    changed,
  });
  // The tools' bars are the window's settings.
  q<HTMLElement>('[data-route-settings]').append(lines.bar, tubes.bar);

  const tool = () => (profile === 'floor-line' ? lines : tubes);
  const asset = () => assetOf(profile);
  const preset = () => presetOf(asset(), presets[asset()]);

  function usePreset(chosen: RoutePreset) {
    presets[chosen.asset] = chosen.id;
    const family = presetFamily(chosen);
    if (assetOfFamily(family) === chosen.asset) familyModels[family] = chosen.id;
    message = undefined;
    if (chosen.asset === 'marking') lines.usePreset((chosen as MarkingPreset).settings);
    else tubes.usePreset(chosen.asset, chosen.settings, (chosen as GlowPreset).shape);
    render();
  }

  function setProfile(next: RouteProfile) {
    const changedAsset = next !== profile;
    profile = next;
    if (next !== 'floor-line') tubes.setProfile(next);
    lines.setActive(active && next === 'floor-line');
    tubes.setActive(active && next !== 'floor-line');
    stage.querySelector('canvas')?.setAttribute('data-route-profile', next);
    if (changedAsset) {
      first = undefined;
      message = undefined;
    }
    render();
  }

  function switchTo(next: RouteProfile, model?: RoutePreset) {
    lines.select(undefined);
    tubes.select(undefined);
    setProfile(next);
    // The tool's model last picked, if any, is what the next route looks like.
    if (model) usePreset(model);
  }
  function setMethod(next: Method) {
    method = next;
    tool().cancel();
    first = undefined;
    message = undefined;
    render();
    guides();
  }
  finishButton.onclick = () => {
    message = tool().finish();
    render();
  };
  backButton.onclick = () => tool().back();
  /** The tool that holds the chosen route (the marking or the tube tool). */
  const owner = () => (lines.selected !== undefined ? lines : tubes.selected !== undefined ? tubes : undefined);
  // Edit bar (lot TR-6, docs/67): nothing chosen afterwards, the window stays for the next route.
  validateButton.onclick = () => {
    if (method === 'draw' && tool().drawing >= 2) message = tool().finish();
    else if (method === 'draw' && tool().drawing > 0) tool().cancel();
    lines.select(undefined);
    tubes.select(undefined);
    first = undefined;
    if (!active) host.draw?.(asset(), preset().id);
    render();
    guides();
  };
  addPointButton.onclick = () => owner()?.addPoint();
  removePointButton.onclick = () => owner()?.removePoint();
  deleteButton.onclick = () => owner()?.removeRoute();
  cancelButton.onclick = () => {
    if (method === 'connect') first = undefined;
    tool().cancel();
    message = undefined;
    render();
    guides();
  };

  /** The steps of the method, the one to do now marked. */
  function stepsOf(): { items: string[]; now: number } {
    const chosenPreset = preset();
    if (method === 'connect') {
      return {
        items: [
          first ? `Départ : « ${first.label} ».` : 'Cliquez le premier objet (ou un mur).',
          `Cliquez le second : ${asset() === 'marking' ? 'le marquage' : asset() === 'cable' ? 'le câble' : asset() === 'pipe' ? 'le tuyau' : asset() === 'barrier' ? presetFamily(chosenPreset) === 'low-wall' ? 'le muret' : 'la bordure' : 'le balisage'} se pose ${RULE_TEXT(chosenPreset.rule)}.`,
          'Ajustez-le s’il le faut : glissez ses croix, ou changez ses réglages.',
        ],
        now: first ? 1 : 0,
      };
    }
    const drawing = tool().drawing;
    const where = profile === 'floor-line' ? 'au sol' : 'sur une surface (sol, mur, objet)';
    return {
      items: [
        `Cliquez ${where} : c’est le départ.`,
        profile === 'pipe' ? 'Cliquez les points suivants : le tuyau tourne à angle droit (Maj : tronçon libre).' : 'Cliquez les points suivants (Maj : tronçon droit).',
        'Terminez : bouton « Terminer », Entrée ou double-clic.',
      ],
      now: drawing === 0 ? 0 : drawing === 1 ? 1 : 2,
    };
  }

  /** The catalogue's side (lot TR-5): kept up to date even while the window is closed. */
  /** « Autres tracés » of the list, folded until asked. */
  let othersOpen = false;
  function renderSide() {
    const room = host.room();
    const chosenId = lines.selected ?? tubes.selected;
    // A painted band belongs to « Marquage », a low wall to « Murets », though the barriers' tool draws them.
    const shownAsset = familyOf(asset(), profile === 'barrier' ? (tubes.settings as { kind?: string }).kind : undefined);
    // The route tool turned on (key T, a model) shows the routes again.
    if (active) {
      equipment = undefined;
      ductsOpen = false;
      doorsOpen = false;
      roomsOpen = false;
      trapsOpen = notesOpen = false;
    }
    for (const button of side.querySelectorAll<HTMLButtonElement>('[data-route-tool]')) button.setAttribute('aria-pressed', String(active && button.dataset.routeTool === shownAsset));
    // The glowing lines belong to « Lampes » (LAMPES-1): its button stays pressed while they are drawn.
    for (const button of side.querySelectorAll<HTMLButtonElement>('[data-route-equipment]')) button.setAttribute('aria-pressed', String(button.dataset.routeEquipment === (isPlatformTab(equipment) ? 'platform' : equipment) || (button.dataset.routeEquipment === 'light' && active && shownAsset === 'glow')));
    sq<HTMLButtonElement>('[data-route-duct]').setAttribute('aria-pressed', String(ductsOpen));
    sq<HTMLButtonElement>('[data-route-doors]').setAttribute('aria-pressed', String(doorsOpen === 'doors'));
    sq<HTMLButtonElement>('[data-route-windows]').setAttribute('aria-pressed', String(doorsOpen === 'windows'));
    sq<HTMLButtonElement>('[data-route-rooms]').setAttribute('aria-pressed', String(roomsOpen));
    sq<HTMLButtonElement>('[data-route-teleport]').setAttribute('aria-pressed', String(trapsOpen));
    sq<HTMLButtonElement>('[data-route-notes]').setAttribute('aria-pressed', String(notesOpen));
    for (const part of side.querySelectorAll<HTMLElement>('.route-free, .route-side-main > .route-models, .route-side > .route-list')) part.hidden = equipment !== undefined || ductsOpen || Boolean(doorsOpen) || roomsOpen || trapsOpen || notesOpen;
    equipmentSide.element.hidden = equipment === undefined;
    platformTabs.hidden = !isPlatformTab(equipment);
    for (const tab of platformTabs.querySelectorAll<HTMLButtonElement>('[data-platform-tab]')) tab.setAttribute('aria-selected', String(tab.dataset.platformTab === equipment));
    conveyorTool.setOpen(equipment === 'belt');
    if (conveyorTool.open) host.show3d?.();
    ductTool.setOpen(ductsOpen);
    // The ducts are set in the 3D view (lot CD-6): the « Plan 2D » in place of the view goes back to 3D.
    if (ductsOpen) host.show3d?.();
    doorTool.setOpen(doorsOpen === 'doors');
    windowTool.setOpen(doorsOpen === 'windows');
    // « Escaliers et ascenseurs » (CONSTRUIRE-4, ESC-1): the room tool's ways between storeys over the
    // catalogue's stairs, ramps and lifts laid in a room.
    const climb = equipment === 'stairs';
    roomTool.setSection(climb ? 'climb' : 'rooms');
    if (climb && roomTool.element.nextElementSibling !== equipmentSide.element) equipmentSide.element.before(roomTool.element);
    roomTool.setOpen(roomsOpen || climb);
    if (climb) host.show3d?.();
    teleportTool.setOpen(trapsOpen);
    noteTool.setOpen(notesOpen);
    if (notesOpen) {
      host.show3d?.();
      familyTitle.textContent = 'Notes d’auteur';
      return;
    }
    if (trapsOpen) {
      host.show3d?.();
      familyTitle.textContent = 'Pièges de téléportation';
      return;
    }
    if (roomsOpen) host.show3d?.();
    if (roomsOpen) {
      familyTitle.textContent = 'Pièces';
      return;
    }
    if (doorsOpen) {
      familyTitle.textContent = doorsOpen === 'doors' ? 'Portes et trappes' : 'Fenêtres';
      return;
    }
    if (ductsOpen) {
      familyTitle.textContent = 'Conduits';
      return;
    }
    if (equipment) {
      familyTitle.textContent = EQUIPMENT[isPlatformTab(equipment) ? 'platform' : equipment].name;
      equipmentSide.render(room, equipment);
      return;
    }
    // The preset whose look is that of the chosen route, or of the next one.
    const settingsOf = (item: RoutePreset) => (item.asset === 'marking' ? (profile === 'floor-line' ? lines.settings : {}) : profile === 'floor-line' ? {} : tubes.settings) as Record<string, unknown>;
    const matches = (item: RoutePreset) => {
      const shownSettings = settingsOf(item);
      // A shape of light is told by its form, whatever its colour (question 3194).
      if (item.asset === 'glow' && ((item as GlowPreset).shape || (asset() === 'glow' && tubes.form))) return asset() === 'glow' && (item as GlowPreset).shape === tubes.form;
      return Object.entries(item.settings).every(([key, value]) => key === 'avoid' || key === 'finish' || shownSettings[key] === value)
      && (item.asset !== 'barrier' || JSON.stringify(shownSettings.finish) === JSON.stringify(item.settings.finish))
      && (item.asset !== 'pipe' && item.asset !== 'barrier' || Boolean(shownSettings.solid) === Boolean((item.settings as { solid?: boolean }).solid))
      && (item.asset !== 'barrier' || shownSettings.style === (item.settings as { style?: string }).style);
    };
    familyTitle.textContent = TOOL_NAMES[shownAsset];
    decorBox.hidden = shownAsset !== 'cable';
    modelsTitle.textContent = 'Modèles';
    for (const button of side.querySelectorAll<HTMLButtonElement>('[data-route-free]')) button.setAttribute('aria-pressed', String(active && button.dataset.routeFree === method));
    // Barriers and glows as pictures of their style (lot TR-8); the others as a colour swatch.
    const pictured = shownAsset === 'barrier' || shownAsset === 'low-wall' || shownAsset === 'glow';
    presetBox.classList.toggle('route-presets-pictures', pictured);
    const shownPresets = FAMILY_PRESETS[shownAsset];
    // Marking in two groups (lot TR-11): on the floor, then on the walls and ceiling.
    const groupOf = (item: RoutePreset, index: number) => shownAsset !== 'marking' ? '' : index === 0 ? '<h5 class="route-group">Au sol</h5>' : item === WEAR_PRESETS[0] ? '<h5 class="route-group">Usure au sol</h5>' : item.asset === 'barrier' && shownPresets[index - 1]!.asset !== 'barrier' ? '<h5 class="route-group">Murs et plafond</h5>' : '';
    presetBox.innerHTML = shownPresets.map((item, index) => `${groupOf(item, index)}<button type="button" data-route-preset="${item.id}" data-catalog-route="${item.asset}:${item.id}" aria-pressed="${matches(item)}" title="${item.label} : ${item.help}">
      ${pictured ? pictureOf(item) : `<span class="route-swatch" style="--swatch:${presetSwatch(item)}"${item.asset === 'marking' && (item as MarkingPreset).settings.style === 'hazard' || (item.settings as { style?: string }).style === 'hazard' ? ' data-hazard' : ''}${wearMark({ profile: profileOf(item.asset), ...item.settings })}></span>`}<span class="route-preset-name">${item.label}</span></button>`).join('');
    // Tool on: the model of the next route (the method stays); off: it turns the tool on with it.
    for (const button of presetBox.querySelectorAll<HTMLButtonElement>('[data-route-preset]')) button.onclick = () => {
      const item = shownPresets.find(preset => preset.id === button.dataset.routePreset)!;
      // Another tool (a painted band from the floor lines, or back): it starts with that model.
      if (active && item.asset === asset()) usePreset(item);
      else draw(item.asset, item.id);
    };
    // The routes of the room: choose one, or remove it.
    // The cables and pipes of a duct are set on the duct (CONDUITS-32).
    const routes = routesOf(room?.routes).filter(route => !isDuctTube(route));
    listTitle.textContent = `Tracés du niveau (${routes.length})`;
    // Those of the family shown first (lot TR-11, greg: the open tool shows the examples already
    // in the room), then the others; a painted band is with « Marquage ».
    const routeFamily = (route: typeof routes[number]) => familyOf(assetOf(route.profile), (route as { kind?: string }).kind);
    const same = routes.filter(route => routeFamily(route) === shownAsset);
    const others = routes.filter(route => routeFamily(route) !== shownAsset);
    // Folded until asked, unless the one chosen is among them.
    const othersShown = othersOpen || others.some(route => route.id === chosenId);
    const item = (route: typeof routes[number]) => `<li${route.id === chosenId ? ' aria-current="true"' : ''}>
      <button type="button" class="route-item" data-route-item="${route.id}" title="Choisir ce tracé">${ASSET_ICONS[routeFamily(route)]}<span class="route-swatch" style="--swatch:${swatchOf(route)}"${wearMark(route)}></span><span class="route-item-name">${routeName(route)}</span></button>
      <button type="button" class="has-icon" data-route-remove="${route.id}" aria-label="Supprimer ${routeName(route)}" title="Supprimer ce tracé">${icon('trash')}</button></li>`;
    list.innerHTML = !routes.length ? '<li class="route-empty">Aucun tracé : choisissez un outil, puis cliquez dans la vue.</li>'
      : `<li class="route-list-group" data-route-list-group="same">${TOOL_NAMES[shownAsset]} (${same.length})</li>${same.length ? same.map(item).join('') : '<li class="route-empty">Aucun encore : « Tracé libre » ou un modèle.</li>'}`
        + (others.length ? `<li class="route-list-group" data-route-list-group="others"><button type="button" class="route-others" data-route-others aria-expanded="${othersShown}">Autres tracés (${others.length})</button></li>${othersShown ? others.map(item).join('') : ''}` : '');
    const more = list.querySelector<HTMLButtonElement>('[data-route-others]');
    if (more) more.onclick = () => { othersOpen = !othersShown; renderSide(); };
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-route-item]')) button.onclick = () => {
      const route = routes.find(item => item.id === button.dataset.routeItem);
      if (!route) return;
      if (route.profile === 'floor-line') {
        tubes.select(undefined);
        lines.select(route.id);
      } else {
        lines.select(undefined);
        tubes.select(route.id);
      }
    };
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-route-remove]')) button.onclick = () => {
      const latest = host.room();
      if (!latest) return;
      host.commit({ ...latest, routes: (latest.routes ?? []).filter(route => route.id !== button.dataset.routeRemove) });
    };
  }

  function render() {
    renderSide();
    const chosenId = lines.selected ?? tubes.selected;
    // The next route's settings are not for speakers, cameras or ducts: their own part of the panel.
    const elsewhere = equipment !== undefined || ductsOpen || Boolean(doorsOpen) || roomsOpen || trapsOpen || notesOpen;
    panel.hidden = chosenId === undefined && (!active || elsewhere);
    leaveButton.hidden = !active;
    sq<HTMLElement>('[data-route-chosen-hint]').hidden = !host.inspectTool || chosenId === undefined || elsewhere;
    placePanel();
    if (panel.hidden) return;
    const { items, now } = stepsOf();
    steps.innerHTML = items.map((text, index) => `<li${index === now && active ? ' aria-current="step"' : index < now ? ' data-done' : ''}>${text}</li>`).join('');
    steps.hidden = !active;
    q<HTMLElement>('[data-route-help]').hidden = !active || inspected !== undefined;
    const drawing = method === 'draw' ? tool().drawing : 0;
    const chosenTool = owner();
    validateButton.disabled = drawing === 0 && !chosenTool;
    addPointButton.disabled = removePointButton.disabled = deleteButton.disabled = !chosenTool;
    removePointButton.disabled ||= !chosenTool?.pointChosen;
    finishButton.disabled = drawing < 2;
    backButton.disabled = drawing < 1;
    cancelButton.disabled = drawing < 1 && !(method === 'connect' && first);
    // A chosen route shows its settings alone: ending and undoing a drawing come back with the next click.
    finishButton.parentElement!.hidden = !active || (inspected !== undefined && drawing === 0 && !first);
    const notice = message ?? tool().notice;
    messageBox.textContent = notice ?? '';
    messageBox.hidden = !notice;
    messageBox.dataset.kind = message && messageKind === 'info' ? 'info' : 'error';
    const view = stage.querySelector('canvas');
    if (view) {
      view.dataset.routeMethod = method;
      if (first) view.dataset.routeFirst = first.id;
      else delete view.dataset.routeFirst;
    }
  }

  /** The object under a client point that a route may start or end at (not the floor or ceiling). */
  function objectAt(x: number, y: number): Entity | undefined {
    const { origin, direction } = host.ray(x, y) as { origin: Vec3; direction: Vec3 };
    const hit = surfaceHit(host.surfaces(), origin, direction);
    if (!hit || hit.entity.structure === 'floor' || hit.entity.structure === 'ceiling') return undefined;
    return hit.entity;
  }

  /**
   * The room as the rules see it: rays down to the ground and up to the ceiling, past the two
   * objects. Every solid box of the room counts, the ceiling the editor cuts away included.
   */
  function connectRoom(a: Entity, b: Entity): ConnectRoom {
    const others = (host.room()?.entities ?? []).filter(entity => entity.id !== a.id && entity.id !== b.id && entity.solid && entity.structure !== 'trigger' && entity.mechanism?.type !== 'zone');
    const base = Math.min(a.position[1] - a.size[1] / 2, b.position[1] - b.size[1] / 2);
    const bands = new Map<string, Field>();
    let ground: Field | undefined;
    return {
      ground: (x, z) => {
        const hit = surfaceHit(others, [x, base + 0.05, z], [0, -1, 0]);
        return hit ? hit.at[1] : base;
      },
      ceiling: (x, y, z) => surfaceHit(others, [x, y, z], [0, 1, 0])?.at[1],
      walls: (host.room()?.entities ?? []).filter(entity => entity.structure === 'wall'),
      // On the ground, round the large furniture (the floor lines' router), the two objects aside;
      // at a height, round whatever is in the band of heights the route takes.
      // Each field is made once per link: the rule « en hauteur » asks for up to 16 ways round.
      avoid: (from, to, width, band) => avoidLeg(band ? (bands.get(band.join()) ?? bands.set(band.join(), bandField([...others, a, b], band)).get(band.join())!) : (ground ??= fieldOf(others)), from, to, width),
      boxes: others.filter(entity => entity.structure !== 'floor' && entity.structure !== 'ceiling').map(worldBox),
    };
  }

  /** What is in the way at a height: the solid things in the band (walls included), on the room's floors. */
  function bandField(others: readonly Entity[], [bottom, top]: readonly [number, number]): Field {
    const obstacles = others.filter(entity => entity.structure !== 'floor' && entity.structure !== 'ceiling').flatMap(entity => {
      const { position, size } = worldBox(entity);
      if (position[1] + size[1] / 2 <= bottom || position[1] - size[1] / 2 >= top) return [];
      return [{ id: entity.id, label: entity.label, minX: position[0] - size[0] / 2, maxX: position[0] + size[0] / 2, minZ: position[2] - size[2] / 2, maxZ: position[2] + size[2] / 2 }];
    });
    return { obstacles, floors: fieldOf(others).floors };
  }

  /** « Relier deux objets »: the second click lays the route by the preset's rule. */
  function connect(from: Entity, to: Entity): string | undefined {
    const chosenPreset = preset();
    // From the top of what is clicked, or else from the furniture it stands on.
    const top = chosenPreset.asset !== 'marking' && (chosenPreset.rule.kind === 'top' || chosenPreset.rule.kind === 'ceiling');
    const [a, b] = [from, to].map(item => (top ? item : standingOn(item, host.room()?.entities ?? []))) as [Entity, Entity];
    if (a.id === b.id) return `« ${from.label} » et « ${to.label} » sont sur le même meuble : cliquez un objet plus loin.`;
    const boxA: ConnectBox = { position: a.position, size: a.size };
    const boxB: ConnectBox = { position: b.position, size: b.size };
    if (chosenPreset.asset === 'marking') {
      const anchors = connectMarking(boxA, boxB, (chosenPreset as MarkingPreset).settings.width / 2 + 0.1);
      if (typeof anchors === 'string') return anchors;
      lines.usePreset((chosenPreset as MarkingPreset).settings);
      return lines.place(anchors);
    }
    tubes.usePreset(chosenPreset.asset, chosenPreset.settings);
    const { radius, rigid } = tubes.shape;
    const points = connectTube(boxA, boxB, radius, chosenPreset.rule, rigid, connectRoom(a, b));
    if (typeof points === 'string') return points;
    return tubes.place(points);
  }

  renderSide();
  const api = {
    /** The catalogue's « Tracés » part (lot TR-5). */
    side,
    get profile() { return profile; },
    setProfile,
    /**
     * From the catalogue (lot C3): this asset and model, drawn point by point. The tool must be
     * active (the editor's « line » tool) for clicks in the view to lay it.
     */
    start(chosen: RouteAsset, presetId: string) {
      method = 'draw';
      first = hovered = undefined;
      setProfile(profileOf(chosen));
      usePreset(presetOf(chosen, presetId));
      guides();
    },
    setActive(on: boolean) {
      if (active === on) return;
      active = on;
      if (on) host.opened?.();
      first = hovered = undefined;
      setProfile(profile);
      guides();
    },
    get selected() { return lines.selected ?? tubes.selected; },
    select(id: string | undefined) {
      lines.select(id);
      tubes.select(id);
      if (id === undefined) {
        roomTool.unchoose();
        ductTool.unchoose();
        noteTool.unchoose();
        teleportTool.unchoose();
      }
    },
    roomChanged() {
      lines.roomChanged();
      tubes.roomChanged();
      ductTool.roomChanged();
      conveyorTool.roomChanged();
      doorTool.roomChanged();
      windowTool.roomChanged();
      roomTool.roomChanged();
      teleportTool.roomChanged();
      noteTool.roomChanged();
      render();
    },
    pointerDown(event: PointerEvent, toolName: string) {
      if (noteTool.pointerDown(event) || conveyorTool.pointerDown(event) || ductTool.pointerDown(event) || doorTool.pointerDown(event) || windowTool.pointerDown(event) || roomTool.pointerDown(event) || teleportTool.pointerDown(event)) return true;
      if (active && method === 'connect' && event.button === 0 && event.target instanceof HTMLCanvasElement && !event.altKey) {
        // A chosen route's crosses still move its points.
        const owner = profile === 'floor-line' ? lines : tubes;
        if (owner.grabs(event.clientX, event.clientY)) return owner.pointerDown(event, toolName);
        const target = objectAt(event.clientX, event.clientY);
        messageKind = 'error';
        if (!target) {
          message = 'Cliquez un objet ou un mur : le sol et le plafond ne comptent pas.';
        } else if (!first) {
          first = target;
          message = undefined;
          lines.select(undefined);
          tubes.select(undefined);
        } else if (target.id === first.id) {
          message = 'C’est le même objet : cliquez-en un autre.';
        } else {
          const problem = connect(first, target);
          // Linked: the next click goes on from this object (Échap or « Annuler » stops).
          message = problem ?? `Relié à « ${target.label} ». Cliquez un autre objet pour continuer depuis lui, ou Échap pour arrêter.`;
          messageKind = problem ? 'error' : 'info';
          if (!problem) first = target;
        }
        if (message && messageKind === 'error') refused(message);
        render();
        guides();
        return true;
      }
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      const taken = parts.some(item => item.pointerDown(event, toolName));
      if (taken) message = undefined;
      return taken;
    },
    pointerMove(event: PointerEvent) {
      if (conveyorTool.pointerMove(event) || ductTool.pointerMove(event) || doorTool.pointerMove(event) || windowTool.pointerMove(event) || roomTool.pointerMove(event)) return true;
      if (active && method === 'connect' && !event.buttons) {
        const next = objectAt(event.clientX, event.clientY);
        if (next !== hovered) {
          hovered = next;
          guides();
        }
      }
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      return parts.some(item => item.pointerMove(event));
    },
    pointerUp(event: PointerEvent, keep: boolean) {
      if (conveyorTool.pointerUp(event, keep) || ductTool.pointerUp(event, keep) || doorTool.pointerUp(event, keep) || windowTool.pointerUp(event, keep) || roomTool.pointerUp(event, keep)) return true;
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      return parts.some(item => item.pointerUp(event, keep));
    },
    keyDown(event: KeyboardEvent) {
      if (noteTool.keyDown(event) || conveyorTool.keyDown(event) || ductTool.keyDown(event) || roomTool.keyDown(event) || teleportTool.keyDown(event)) return true;
      if (active && method === 'connect' && first && event.key === 'Escape') {
        first = undefined;
        render();
        guides();
        return true;
      }
      const parts = active && profile !== 'floor-line' ? [tubes, lines] : [lines, tubes];
      return parts.some(item => item.keyDown(event));
    },
    keyUp(event: KeyboardEvent) {
      lines.keyUp(event);
      tubes.keyUp(event);
    },
    probe() {
      lines.probe();
      tubes.probe();
    },
    /** The « Notes d'auteur » tool of the side, and its pins. */
    notes: noteTool,
    /** The « Portes » tool of the side. */
    doors: doorTool,
    /** The « Conduits » tool of the side (lot CD-1). */
    ducts: ductTool,
    /** The « Pièces » tool of the side (lot PIECES-1). */
    rooms: roomTool,
    /** The belts of « Plateformes » opened on a line drawn by points (TAPIS-3). */
    openBelt(line: string) {
      platformTab = 'belt';
      side.querySelector<HTMLButtonElement>('[data-route-equipment="platform"]')?.click();
      conveyorTool.choose(line);
    },
    hide() {
      active = false;
      ductsOpen = false;
      doorsOpen = false;
      roomsOpen = false;
      trapsOpen = notesOpen = false;
      ductTool.setOpen(false);
      conveyorTool.setOpen(false);
      doorTool.setOpen(false);
      windowTool.setOpen(false);
      roomTool.setOpen(false);
      teleportTool.setOpen(false);
      noteTool.hide();
      first = hovered = undefined;
      lineRoutes = tubeRoutes = undefined;
      lines.hide();
      tubes.hide();
      setProfile(profile);
      panel.hidden = true;
      placePanel();
    },
  };
  return api;
}
