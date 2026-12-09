import { assetFamilies, type AssetFamily, type AssetSummary, type MeshAsset } from '../../content/mesh-asset';
import { MODEL_LIMITS } from '../../content/model-manifest';

/**
 * The cost of an asset for the kind of object it is meant to be (docs/59 § 8): what one copy of
 * it weighs in the game — triangles, draw calls, estimated GPU memory — against the budget of the
 * target type the author chooses (`asset.family`). The share of the most loaded gauge is the
 * asset's figure, with the states of the level's resource bar. Advice only, never a block, except
 * the engine's hard limit. Pure: no DOM.
 */

export type CostState = 'optimal' | 'watch' | 'near' | 'over';

/** Draw calls (one per material, and per moving part) a target type should keep to. */
const CALLS: Record<AssetFamily, number> = { decor: 2, button: 3, item: 3, furniture: 4, door: 4, terminal: 5, machine: 6, articulated: 8, robot: 10 };
/** Bytes per drawn triangle once compiled (three vertices: position, normal, colour, UV), an upper bound. */
const BYTES_PER_TRIANGLE = 3 * (12 + 12 + 4 + 8);

export interface CostGauge {
  readonly id: 'triangles' | 'calls' | 'memory' | 'pictures';
  readonly label: string;
  readonly value: number;
  readonly limit: number;
  readonly share: number;
  readonly state: CostState;
  readonly text: string;
}

export interface AssetCost {
  readonly family: AssetFamily;
  readonly target: string;
  /** Share of the most loaded gauge (1 = the whole budget of the target type). */
  readonly share: number;
  readonly state: CostState;
  /** Past the engine's limit for a model: publishing is refused. */
  readonly refused: boolean;
  readonly gauges: readonly CostGauge[];
  /** What to do, most useful first. */
  readonly advice: readonly string[];
}

/**
 * Memory of panels' pictures (lot MR-6) per target type: about one 256 × 256 picture and a text for a small
 * object, four for a terminal or a machine. Counted apart from the geometry, which weighs far less.
 */
const PICTURES: Record<AssetFamily, number> = {
  decor: 512 * 1024, button: 160 * 1024, item: 512 * 1024, furniture: 700 * 1024, door: 700 * 1024,
  terminal: 1400 * 1024, machine: 1400 * 1024, articulated: 1400 * 1024, robot: 2800 * 1024,
};

export function stateOf(share: number): CostState {
  return share <= 0.6 ? 'optimal' : share <= 0.85 ? 'watch' : share <= 1 ? 'near' : 'over';
}

const kio = (bytes: number) => `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} Kio`;

export function assetCost(asset: Pick<MeshAsset, 'family' | 'materials' | 'config'>, summary: Pick<AssetSummary, 'triangles' | 'drawCalls'>, pictureBytes = 0): AssetCost {
  const family = assetFamilies[asset.family];
  const [, high] = family.triangles;
  const gauge = (id: CostGauge['id'], label: string, value: number, limit: number, text: (value: number, limit: number) => string): CostGauge => {
    const share = limit > 0 ? value / limit : 0;
    return { id, label, value, limit, share, state: stateOf(share), text: text(value, limit) };
  };
  const memory = summary.triangles * BYTES_PER_TRIANGLE;
  const gauges = [
    gauge('triangles', 'Triangles', summary.triangles, high, (value, limit) => `${value} / ${limit}`),
    gauge('calls', 'Appels de dessin', summary.triangles ? summary.drawCalls : 0, CALLS[asset.family], (value, limit) => `${value} / ${limit}`),
    gauge('memory', 'Mémoire', memory, high * BYTES_PER_TRIANGLE, (value, limit) => `${kio(value)} / ${kio(limit)}`),
    ...(pictureBytes ? [gauge('pictures', 'Images', pictureBytes, PICTURES[asset.family], (value, limit) => `${kio(value)} / ${kio(limit)}`)] : []),
  ];
  const share = Math.max(...gauges.map(item => item.share));
  const refused = summary.triangles > MODEL_LIMITS.triangles;
  const advice: string[] = [];
  if (refused) advice.push(`Au-delà de ${MODEL_LIMITS.triangles} triangles le moteur refuse le modèle : Optimisation › Simplifier.`);
  else if (gauges[0]!.state === 'over') advice.push(`Trop de triangles pour « ${family.label} » : Optimisation › Simplifier, ou moins de segments sur les cylindres et sphères.`);
  if (gauges[1]!.state === 'over') advice.push('Trop d’appels de dessin : regroupez les zones de même finition (Optimisation › Partager les matériaux) ; peindre les faces coûte moins qu’une zone de plus.');
  if (gauges[3]?.state === 'over') advice.push('Images de panneaux trop lourdes : Apparence › Netteté « Économe », ou des panneaux plus petits.');
  const glowing = asset.materials.filter(material => material.emissive !== undefined).length;
  if (glowing > 2) advice.push(`${glowing} zones lumineuses : une seule suffit souvent (les voyants peuvent partager la même).`);
  const doubled = asset.materials.filter(material => material.doubleSided).length;
  if (doubled) advice.push(`${doubled} zone(s) à deux faces : dessinées deux fois ; une épaisseur réelle est parfois moins chère.`);
  if (!advice.length && share <= 0.6) advice.push(`Léger pour « ${family.label} » : il en tient beaucoup dans un niveau.`);
  return { family: asset.family, target: family.label, share, state: refused ? 'over' : stateOf(share), refused, gauges, advice };
}
