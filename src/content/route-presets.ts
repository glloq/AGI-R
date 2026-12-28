import type { Barrier, Cable, FloorLine, Glow, Pipe } from './route-schema';

/**
 * Presets of the three route assets (docs/55 § 5.6): what the author picks in the « Tracés »
 * window before drawing. A preset sets everything at once: the look of the route and the rule
 * that lays it between two objects (« Relier deux objets », `route-connect.ts`). Pure data, one
 * list per asset: a new kind of route is a new entry, nothing else changes.
 */

export type RouteAsset = 'marking' | 'cable' | 'pipe' | 'barrier' | 'glow';

/**
 * How a route goes from one object to another:
 * - `floor`: on the ground, at right angles, from the side of one facing the other;
 * - `height`: at that height over the ground (m), from side to side, at right angles;
 * - `top`: from the top of one to the top of the other (a cable hangs between them);
 * - `ceiling`: up to the ceiling, along it, and down onto the other.
 * - `walls`: at that height, from one to its nearest wall, along the wall (round one corner if the
 *   other is on the next wall), and from the wall to the other.
 */
export type ConnectRule = { readonly kind: 'floor' } | { readonly kind: 'top' } | { readonly kind: 'ceiling' } | { readonly kind: 'height'; readonly height: number }
  | { readonly kind: 'walls'; readonly height: number };

export type MarkingSettings = Pick<FloorLine, 'color' | 'width' | 'style' | 'arrows' | 'strength' | 'tint' | 'bend'> & { avoid: boolean };
export type CableSettings = Pick<Cable, 'color' | 'radius' | 'sag' | 'look'>;
export type PipeSettings = Pick<Pipe, 'color' | 'radius' | 'clamps' | 'solid'>;
export type BarrierSettings = Pick<Barrier, 'kind' | 'color' | 'radius' | 'height' | 'solid'> & { style?: Barrier['style']; finish?: Barrier['finish'] };
export type GlowSettings = Pick<Glow, 'kind' | 'color' | 'radius' | 'spacing'>;

interface PresetBase<A extends RouteAsset, S> {
  readonly id: string;
  readonly asset: A;
  readonly label: string;
  /** One line under the name: where such a route goes, what it is for. */
  readonly help: string;
  readonly settings: S;
  readonly rule: ConnectRule;
}
export type MarkingPreset = PresetBase<'marking', MarkingSettings>;
export type CablePreset = PresetBase<'cable', CableSettings>;
export type PipePreset = PresetBase<'pipe', PipeSettings>;
export type BarrierPreset = PresetBase<'barrier', BarrierSettings>;
/** `shape`: laid with one click, not drawn point by point (question 3194). */
export type GlowPreset = PresetBase<'glow', GlowSettings> & { readonly shape?: 'circle' | 'door' | 'room' };
export type RoutePreset = MarkingPreset | CablePreset | PipePreset | BarrierPreset | GlowPreset;

const FLOOR = { kind: 'floor' } as const;

export const MARKING_PRESETS: readonly MarkingPreset[] = [
  { id: 'circulation', asset: 'marking', label: 'Circulation', help: 'Jaune, 8 cm : une allée', settings: { color: 'yellow', width: 0.08, style: 'solid', arrows: 'none', avoid: true }, rule: FLOOR },
  { id: 'danger', asset: 'marking', label: 'Danger', help: 'Hachurée jaune et noir : un bord à ne pas franchir', settings: { color: 'yellow', width: 0.12, style: 'hazard', arrows: 'none', avoid: true }, rule: FLOOR },
  { id: 'sortie', asset: 'marking', label: 'Sortie', help: 'Verte, flèches : le chemin de la sortie', settings: { color: 'green', width: 0.08, style: 'solid', arrows: 'forward', avoid: true }, rule: FLOOR },
  { id: 'robot', asset: 'marking', label: 'Parcours robot', help: 'Bleue en tirets, flèches : un trajet à suivre', settings: { color: 'blue', width: 0.05, style: 'dashed', arrows: 'forward', avoid: true }, rule: FLOOR },
  { id: 'delimitation', asset: 'marking', label: 'Délimitation', help: 'Blanche, double : le bord d’une zone', settings: { color: 'white', width: 0.05, style: 'double', arrows: 'none', avoid: false }, rule: FLOOR },
];

/** Wear on the ground (docs/149), shown under « Marquage » after the painted lines, drawn with their tool. */
export const WEAR_PRESETS: readonly MarkingPreset[] = [
  { id: 'usure-passage', asset: 'marking', label: 'Passage usé', help: 'Zone grise de 60 cm : là où tout le monde marche', settings: { color: 'yellow', width: 0.6, style: 'steps', arrows: 'none', avoid: true }, rule: FLOOR },
  { id: 'usure-sentier', asset: 'marking', label: 'Passage étroit', help: 'Trace grise de 25 cm : le raccourci de quelques habitués', settings: { color: 'yellow', width: 0.25, style: 'steps', arrows: 'none', avoid: true }, rule: FLOOR },
  { id: 'usure-chenilles', asset: 'marking', label: 'Chenilles', help: 'Deux traces à l’écartement de R-01 : le trajet habituel d’un robot', settings: { color: 'yellow', width: 0.34, style: 'tracks', arrows: 'none', avoid: true }, rule: FLOOR },
];

export const CABLE_PRESETS: readonly CablePreset[] = [
  { id: 'cable-sol', asset: 'cable', label: 'Câble au sol', help: 'Noir, posé à plat d’un objet à l’autre', settings: { color: 'black', radius: 0.012, sag: 0, look: 'bare' }, rule: FLOOR },
  { id: 'cable-suspendu', asset: 'cable', label: 'Câble suspendu', help: 'Pend du dessus d’un objet à l’autre', settings: { color: 'black', radius: 0.012, sag: 0.15, look: 'bare' }, rule: { kind: 'top' } },
  { id: 'gaine', asset: 'cable', label: 'Câble sous gaine', help: 'Gaine grise le long des murs, à 1 m', settings: { color: 'grey', radius: 0.01, sag: 0, look: 'conduit' }, rule: { kind: 'walls', height: 1 } },
  { id: 'canalisation', asset: 'cable', label: 'Canalisation', help: 'Gaine plate au plafond, descend sur les objets', settings: { color: 'grey', radius: 0.025, sag: 0, look: 'busbar' }, rule: { kind: 'ceiling' } },
  { id: 'terre', asset: 'cable', label: 'Câble de terre', help: 'Vert et jaune, au sol', settings: { color: 'earth', radius: 0.008, sag: 0, look: 'bare' }, rule: FLOOR },
  { id: 'chemin-de-cables', asset: 'cable', label: 'Chemin de câbles', help: 'Gouttière métallique ouverte de 15 cm, au plafond, descend sur les objets', settings: { color: 'grey', radius: 0.025, sag: 0, look: 'tray' }, rule: { kind: 'ceiling' } },
  { id: 'chemin-mural', asset: 'cable', label: 'Chemin de câbles mural', help: 'Gouttière ouverte de 12 cm le long des murs, à 2,2 m', settings: { color: 'grey', radius: 0.02, sag: 0, look: 'tray' }, rule: { kind: 'walls', height: 2.2 } },
  { id: 'passe-cable', asset: 'cable', label: 'Passe-câble au sol', help: 'Rampe jaune de 12 cm sur le sol : le robot la franchit', settings: { color: 'yellow', radius: 0.015, sag: 0, look: 'protector' }, rule: FLOOR },
];

export const PIPE_PRESETS: readonly PipePreset[] = [
  { id: 'eau', asset: 'pipe', label: 'Eau', help: 'Vert, colliers, le long des murs à 60 cm', settings: { color: 'green', radius: 0.03, clamps: true }, rule: { kind: 'walls', height: 0.6 } },
  { id: 'incendie', asset: 'pipe', label: 'Incendie', help: 'Rouge, colliers, à 1,2 m', settings: { color: 'red', radius: 0.04, clamps: true }, rule: { kind: 'height', height: 1.2 } },
  { id: 'gaz', asset: 'pipe', label: 'Gaz', help: 'Jaune, fin, à 1 m', settings: { color: 'yellow', radius: 0.02, clamps: true }, rule: { kind: 'height', height: 1 } },
  { id: 'collecteur', asset: 'pipe', label: 'Collecteur', help: 'Gros, métal, au plafond', settings: { color: 'metal', radius: 0.08, clamps: true }, rule: { kind: 'ceiling' } },
  { id: 'obstacle', asset: 'pipe', label: 'Tuyau-obstacle', help: 'Orange, solide, au sol : le robot bute dessus', settings: { color: 'orange', radius: 0.06, clamps: true, solid: true }, rule: FLOOR },
];

/**
 * Barriers (v71, docs/60 § 6, lot TR-2): generated in the tubes' mesh, no texture, no draw call of
 * their own. Every barrier stops the robot (solid, greg's choice of 2026-12-09); a railing and a
 * rope barrier let the room be seen.
 */
export const BARRIER_PRESETS: readonly BarrierPreset[] = [
  { id: 'rambarde', asset: 'barrier', label: 'Rambarde', help: 'Poteaux et lisses à 1 m, solide : le robot bute mais voit à travers', settings: { kind: 'railing', color: 'metal', radius: 0.02, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-barreaux', asset: 'barrier', label: 'À barreaux', help: 'Barreaux serrés entre deux lisses, à 1 m', settings: { kind: 'railing', style: 'bars', color: 'black', radius: 0.02, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-tole', asset: 'barrier', label: 'Tôle perforée', help: 'Panneau de tôle percée entre les poteaux, à 1 m', settings: { kind: 'railing', style: 'panel', color: 'grey', radius: 0.02, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-cables', asset: 'barrier', label: 'Câbles tendus', help: 'Trois câbles tendus sous la lisse, à 1 m', settings: { kind: 'railing', style: 'cables', color: 'metal', radius: 0.02, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-vitree', asset: 'barrier', label: 'Vitrée', help: 'Vitre teintée entre les poteaux, à 1 m', settings: { kind: 'railing', style: 'glass', color: 'metal', radius: 0.02, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-feuillete', asset: 'barrier', label: 'Verre feuilleté', help: 'Grande vitre dans un cadre, à 1,1 m', settings: { kind: 'railing', style: 'frame', color: 'black', radius: 0.02, height: 1.1, solid: true }, rule: FLOOR },
  { id: 'rambarde-tube', asset: 'barrier', label: 'Tube simple', help: 'Une seule lisse sur ses poteaux, à 1 m', settings: { kind: 'railing', style: 'tube', color: 'yellow', radius: 0.025, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-grillage', asset: 'barrier', label: 'Grillage', help: 'Grillage tendu entre les poteaux, à 1,2 m', settings: { kind: 'railing', style: 'mesh', color: 'grey', radius: 0.02, height: 1.2, solid: true }, rule: FLOOR },
  { id: 'rambarde-planches', asset: 'barrier', label: 'Planches', help: 'Trois planches de bois sur des poteaux, à 1 m', settings: { kind: 'railing', style: 'planks', color: 'black', radius: 0.02, height: 1, solid: true }, rule: FLOOR },
  { id: 'rambarde-basse', asset: 'barrier', label: 'Rambarde basse', help: 'Jaune, à 50 cm, solide : bord de fosse ou de quai', settings: { kind: 'railing', color: 'yellow', radius: 0.02, height: 0.5, solid: true }, rule: FLOOR },
  { id: 'cordon', asset: 'barrier', label: 'Cordon', help: 'Poteaux chromés et corde rouge qui pend, solide : zone interdite, file d’attente', settings: { kind: 'cord', color: 'red', radius: 0.012, height: 0.9, solid: true }, rule: FLOOR },
  { id: 'cordon-sangle', asset: 'barrier', label: 'Sangle', help: 'Sangle tendue entre poteaux chromés : file d’attente', settings: { kind: 'cord', style: 'belt', color: 'black', radius: 0.012, height: 0.9, solid: true }, rule: FLOOR },
  { id: 'cordon-double', asset: 'barrier', label: 'Double cordon', help: 'Deux cordes qui pendent entre les poteaux', settings: { kind: 'cord', style: 'double', color: 'red', radius: 0.012, height: 0.9, solid: true }, rule: FLOOR },
  { id: 'cordon-chaine', asset: 'barrier', label: 'Chaîne', help: 'Chaîne métallique entre les poteaux : accès fermé', settings: { kind: 'cord', style: 'chain', color: 'yellow', radius: 0.012, height: 0.8, solid: true }, rule: FLOOR },
  { id: 'main-courante', asset: 'barrier', label: 'Main courante', help: 'Barre en bois sur pattes, contre un mur à 90 cm, solide : le robot la longe sans s’y coller', settings: { kind: 'handrail', color: 'wood', radius: 0.02, height: 0.9, solid: true }, rule: { kind: 'walls', height: 0.9 } },
  { id: 'main-courante-carree', asset: 'barrier', label: 'Main courante carrée', help: 'Barre carrée en métal, contre un mur à 90 cm', settings: { kind: 'handrail', style: 'square', color: 'metal', radius: 0.02, height: 0.9, solid: true }, rule: { kind: 'walls', height: 0.9 } },
  { id: 'main-courante-double', asset: 'barrier', label: 'Double main courante', help: 'Deux barres, à 90 et 65 cm, contre un mur', settings: { kind: 'handrail', style: 'double', color: 'grey', radius: 0.02, height: 0.9, solid: true }, rule: { kind: 'walls', height: 0.9 } },
  { id: 'anti-choc', asset: 'barrier', label: 'Rail anti-choc', help: 'Rail industriel jaune à 30 cm le long des murs : protège les murs des chariots et du robot', settings: { kind: 'bumper', color: 'yellow', radius: 0.02, height: 0.12, solid: true }, rule: { kind: 'walls', height: 0.3 } },
];

/**
 * Glowing lines (v71, docs/60 § 7, lot TR-3): lit without lighting, one draw call for all of a room.
 * Useful in a dark room (ADR 0137): a path to follow, the edge of a step.
 */
// Two types (LUMIERE-1b, greg's note 29): colour, height and spacing are set in the line's window.
export const GLOW_PRESETS: readonly GlowPreset[] = [
  { id: 'veilleuses', asset: 'glow', label: 'Veilleuses', help: 'Points blanc chaud tous les 50 cm au sol : un chemin à suivre dans le noir', settings: { kind: 'dots', color: 'warm', radius: 0.02, spacing: 0.5 }, rule: FLOOR },
  { id: 'bandeau', asset: 'glow', label: 'Bandeau LED', help: 'Bande blanche continue, le long des murs à 2 m', settings: { kind: 'strip', color: 'white', radius: 0.015, spacing: 0.5 }, rule: { kind: 'walls', height: 2 } },
  { id: 'cercle', asset: 'glow', label: 'Cercle', help: 'Un clic sur un mur, le sol ou le plafond pose un anneau de lumière ; son diamètre se règle ensuite', settings: { kind: 'strip', color: 'white', radius: 0.015, spacing: 0.5 }, rule: FLOOR, shape: 'circle' },
  { id: 'contour-porte', asset: 'glow', label: 'Contour de porte', help: 'Un clic sur une porte ou un passage l’entoure de lumière, du côté cliqué', settings: { kind: 'strip', color: 'green', radius: 0.015, spacing: 0.5 }, rule: FLOOR, shape: 'door' },
  { id: 'tour-piece', asset: 'glow', label: 'Tour de pièce', help: 'Un clic dans une pièce en fait le tour, sous le plafond ; hauteur et murs se règlent ensuite', settings: { kind: 'strip', color: 'warm', radius: 0.015, spacing: 0.5 }, rule: FLOOR, shape: 'room' },
];

/**
 * Bands painted on the walls and ceilings (lot TR-7b, greg 2026-12-10): barriers of kind `paint`,
 * shown under « Marquage » after the floor lines, drawn with the tool of the barriers.
 */
export const PAINT_PRESETS: readonly BarrierPreset[] = [
  { id: 'bande-murale', asset: 'barrier', label: 'Bande murale', help: 'Bande jaune de 5 cm peinte le long des murs, à 1,2 m', settings: { kind: 'paint', color: 'yellow', radius: 0.025, height: 0.03, solid: false }, rule: { kind: 'walls', height: 1.2 } },
  { id: 'bande-hachuree-murale', asset: 'barrier', label: 'Danger au mur', help: 'Hachurée jaune et noir, 10 cm, au bas des murs : un bord, une machine', settings: { kind: 'paint', style: 'hazard', color: 'yellow', radius: 0.05, height: 0.03, solid: false }, rule: { kind: 'walls', height: 0.4 } },
  { id: 'fleches-murales', asset: 'barrier', label: 'Flèches au mur', help: 'Flèches vertes peintes sur les murs : le chemin de la sortie', settings: { kind: 'paint', style: 'arrows', color: 'green', radius: 0.04, height: 0.03, solid: false }, rule: { kind: 'walls', height: 1.5 } },
  { id: 'bande-plafond', asset: 'barrier', label: 'Bande au plafond', help: 'Tirets blancs de 8 cm peints au plafond : une allée vue d’en haut', settings: { kind: 'paint', style: 'dashes', color: 'white', radius: 0.04, height: 0.03, solid: false }, rule: { kind: 'ceiling' } },
];

const lowWall = (id: string, label: string, help: string, settings: Partial<BarrierSettings> = {}): BarrierPreset =>
  ({ id, asset: 'barrier', label, help, settings: { kind: 'low-wall', color: 'white', radius: 0.05, height: 1, solid: true, ...settings }, rule: FLOOR });
/**
 * Low walls (lots MURET-1 and MURET-2, greg 2026-12-26): barriers of kind `low-wall`, shown with the
 * rooms and walls in « Architecture » for they take the walls' materials.
 */
export const LOW_WALL_PRESETS: readonly BarrierPreset[] = [
  lowWall('muret', 'Uni', 'Petit mur plein à 1 m (de 30 cm à 1,5 m), droit ou en biais, solide : il cache, arrête R-01 et suit sa pièce'),
  lowWall('muret-brique', 'Brique', 'Muret de brique de 20 cm d’épaisseur, à 1 m', { radius: 0.1, finish: { material: 'brick' } }),
  lowWall('muret-beton', 'Béton', 'Muret de béton de 20 cm d’épaisseur, à 1 m', { radius: 0.1, finish: { material: 'concrete' } }),
  lowWall('muret-pierre', 'Pierre', 'Muret bas en pierre, à 75 cm', { radius: 0.1, height: 0.75, finish: { material: 'stone' } }),
  lowWall('muret-bois', 'Bois', 'Cloison basse en bois de 10 cm, à 1 m', { finish: { material: 'wood' } }),
  lowWall('muret-carrele', 'Carrelage', 'Muret carrelé de 15 cm, à 1,25 m : vestiaire, cuisine', { radius: 0.075, height: 1.25, finish: { material: 'tiles' } }),
];

export const ROUTE_PRESETS: Readonly<Record<RouteAsset, readonly RoutePreset[]>> = { marking: MARKING_PRESETS, cable: CABLE_PRESETS, pipe: PIPE_PRESETS, barrier: BARRIER_PRESETS, glow: GLOW_PRESETS };

/** The preset of an asset by id, or its first. */
export function presetOf<A extends RouteAsset>(asset: A, id: string | undefined): Extract<RoutePreset, { asset: A }> {
  const list = ROUTE_PRESETS[asset] as readonly Extract<RoutePreset, { asset: A }>[];
  // The painted bands of « Marquage » and the low walls of « Murets » are barriers too.
  const extra = (asset === 'barrier' ? [...PAINT_PRESETS, ...LOW_WALL_PRESETS] : asset === 'marking' ? WEAR_PRESETS : []) as readonly Extract<RoutePreset, { asset: A }>[];
  return list.find(preset => preset.id === id) ?? extra.find(preset => preset.id === id) ?? list[0]!;
}
