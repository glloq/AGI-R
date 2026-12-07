import type { Cable, FloorLine, Pipe } from './route-schema';

/**
 * Presets of the three route assets (docs/55 § 5.6): what the author picks in the « Tracés »
 * window before drawing. A preset sets everything at once: the look of the route and the rule
 * that lays it between two objects (« Relier deux objets », `route-connect.ts`). Pure data, one
 * list per asset: a new kind of route is a new entry, nothing else changes.
 */

export type RouteAsset = 'marking' | 'cable' | 'pipe';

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

export type MarkingSettings = Pick<FloorLine, 'color' | 'width' | 'style' | 'arrows'> & { avoid: boolean };
export type CableSettings = Pick<Cable, 'color' | 'radius' | 'sag' | 'look'>;
export type PipeSettings = Pick<Pipe, 'color' | 'radius' | 'clamps' | 'solid'>;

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
export type RoutePreset = MarkingPreset | CablePreset | PipePreset;

const FLOOR = { kind: 'floor' } as const;

export const MARKING_PRESETS: readonly MarkingPreset[] = [
  { id: 'circulation', asset: 'marking', label: 'Circulation', help: 'Jaune, 8 cm : une allée', settings: { color: 'yellow', width: 0.08, style: 'solid', arrows: 'none', avoid: true }, rule: FLOOR },
  { id: 'danger', asset: 'marking', label: 'Danger', help: 'Hachurée jaune et noir : un bord à ne pas franchir', settings: { color: 'yellow', width: 0.12, style: 'hazard', arrows: 'none', avoid: true }, rule: FLOOR },
  { id: 'sortie', asset: 'marking', label: 'Sortie', help: 'Verte, flèches : le chemin de la sortie', settings: { color: 'green', width: 0.08, style: 'solid', arrows: 'forward', avoid: true }, rule: FLOOR },
  { id: 'robot', asset: 'marking', label: 'Parcours robot', help: 'Bleue en tirets, flèches : un trajet à suivre', settings: { color: 'blue', width: 0.05, style: 'dashed', arrows: 'forward', avoid: true }, rule: FLOOR },
  { id: 'delimitation', asset: 'marking', label: 'Délimitation', help: 'Blanche, double : le bord d’une zone', settings: { color: 'white', width: 0.05, style: 'double', arrows: 'none', avoid: false }, rule: FLOOR },
];

export const CABLE_PRESETS: readonly CablePreset[] = [
  { id: 'cable-sol', asset: 'cable', label: 'Câble au sol', help: 'Noir, posé à plat d’un objet à l’autre', settings: { color: 'black', radius: 0.012, sag: 0, look: 'bare' }, rule: FLOOR },
  { id: 'cable-suspendu', asset: 'cable', label: 'Câble suspendu', help: 'Pend du dessus d’un objet à l’autre', settings: { color: 'black', radius: 0.012, sag: 0.15, look: 'bare' }, rule: { kind: 'top' } },
  { id: 'gaine', asset: 'cable', label: 'Câble sous gaine', help: 'Gaine grise le long des murs, à 1 m', settings: { color: 'grey', radius: 0.01, sag: 0, look: 'conduit' }, rule: { kind: 'walls', height: 1 } },
  { id: 'canalisation', asset: 'cable', label: 'Canalisation', help: 'Gaine plate au plafond, descend sur les objets', settings: { color: 'grey', radius: 0.025, sag: 0, look: 'busbar' }, rule: { kind: 'ceiling' } },
  { id: 'terre', asset: 'cable', label: 'Câble de terre', help: 'Vert et jaune, au sol', settings: { color: 'earth', radius: 0.008, sag: 0, look: 'bare' }, rule: FLOOR },
];

export const PIPE_PRESETS: readonly PipePreset[] = [
  { id: 'eau', asset: 'pipe', label: 'Eau', help: 'Vert, colliers, le long des murs à 60 cm', settings: { color: 'green', radius: 0.03, clamps: true }, rule: { kind: 'walls', height: 0.6 } },
  { id: 'incendie', asset: 'pipe', label: 'Incendie', help: 'Rouge, colliers, à 1,2 m', settings: { color: 'red', radius: 0.04, clamps: true }, rule: { kind: 'height', height: 1.2 } },
  { id: 'gaz', asset: 'pipe', label: 'Gaz', help: 'Jaune, fin, à 1 m', settings: { color: 'yellow', radius: 0.02, clamps: true }, rule: { kind: 'height', height: 1 } },
  { id: 'collecteur', asset: 'pipe', label: 'Collecteur', help: 'Gros, métal, au plafond', settings: { color: 'metal', radius: 0.08, clamps: true }, rule: { kind: 'ceiling' } },
  { id: 'obstacle', asset: 'pipe', label: 'Tuyau-obstacle', help: 'Orange, solide, au sol : le robot bute dessus', settings: { color: 'orange', radius: 0.06, clamps: true, solid: true }, rule: FLOOR },
];

export const ROUTE_PRESETS: Readonly<Record<RouteAsset, readonly RoutePreset[]>> = { marking: MARKING_PRESETS, cable: CABLE_PRESETS, pipe: PIPE_PRESETS };

export const ASSET_NAMES: Readonly<Record<RouteAsset, string>> = { marking: 'Marquage au sol', cable: 'Câble', pipe: 'Tuyau' };

/** The preset of an asset by id, or its first. */
export function presetOf<A extends RouteAsset>(asset: A, id: string | undefined): Extract<RoutePreset, { asset: A }> {
  const list = ROUTE_PRESETS[asset] as readonly Extract<RoutePreset, { asset: A }>[];
  return list.find(preset => preset.id === id) ?? list[0]!;
}
