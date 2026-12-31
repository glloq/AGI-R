import { metricDefinition, resourceCategories, STATE_THRESHOLDS, type MetricId, type MetricUnit, type ResourceCategory } from './budgets';

/**
 * Metric model of the Resource Monitor (docs/51 § 3). Pure: numbers in, numbers out.
 *
 * - `calculated`: derived exactly from the level data or the scene census.
 * - `estimated`: a model of a cost that cannot be read (raycasts per tick, draw calls before the
 *   static batches are merged, GPU memory of the driver).
 * - `measured`: read from the running engine (renderer counters, frame intervals).
 * - `unknown`: not available here: never shown as 0, the analysis is then partial.
 */
export type Provenance = 'calculated' | 'estimated' | 'measured' | 'unknown';

/** Family of an element, for its icon, its filter and its recommendations. */
export type ElementFamily = 'mesh' | 'structure' | 'model' | 'light' | 'animation' | 'body' | 'logic' | 'laser' | 'optics'
  | 'camera' | 'projector' | 'terminal' | 'conveyor' | 'audio' | 'robot' | 'engine' | 'texture' | 'export' | 'route';

export interface Contributor {
  /** Entity id, `robot`, `engine:…`, `texture:…` or `model:…`. */
  readonly id: string;
  readonly label: string;
  readonly family: ElementFamily;
  /** Its part of the metric, in the metric's unit. */
  readonly value: number;
  /** Rooms of the floor plan it belongs to (none: global). */
  readonly rooms?: readonly string[];
  /** Its resource is also used elsewhere (counted once in level totals). */
  readonly shared?: boolean;
  /** Its part is a model, not read (see the metric's method). */
  readonly estimated?: boolean;
}

export interface Metric {
  readonly id: MetricId;
  /** Null: unknown (never 0). */
  readonly value: number | null;
  /** Design budget of the chosen profile; undefined: informative, or Libre. */
  readonly budget?: number;
  /** Part of the budget an empty room already takes: 0 % (budgets.ts). */
  readonly empty?: number;
  /** Figure of docs/03 for the graphics profile compared, if any. */
  readonly contract?: number;
  readonly provenance: Provenance;
  readonly contributors: readonly Contributor[];
  /** Why a value is missing or partial, shown beside it. */
  readonly note?: string;
}

export type UsageState = 'unknown' | 'free' | 'optimal' | 'watch' | 'near' | 'over';

export const stateLabels: Readonly<Record<UsageState, string>> = {
  unknown: 'Non évalué', free: 'Libre', optimal: 'Optimal', watch: 'Vigilance', near: 'Proche de la limite', over: 'Budget dépassé',
};

/**
 * Utilisation of a budget in percent; null when the value is unknown or there is no budget.
 * A zero budget (forbidden, e.g. decorative shadows in Ultra Low) has no ratio: 0 % when nothing
 * uses it, otherwise a violation of 100 % per unit over the first 100 % (1 → 200 %, 2 → 300 %).
 * `empty` is what a level without content already takes: 0 % up to it, 100 % at the budget still.
 */
export function utilisation(value: number | null, budget: number | undefined, empty = 0): number | null {
  if (value === null || budget === undefined) return null;
  if (budget <= 0) return value > 0 ? 100 * (1 + value) : 0;
  return Math.max(0, value - empty) / (budget - empty) * 100;
}

/** Utilisation of a metric: what the author added, against what the empty room leaves. */
export const metricUsage = (metric: Pick<Metric, 'value' | 'budget' | 'empty'>) => utilisation(metric.value, metric.budget, metric.empty);

/** Share of one element in that same room left; null for what R-01 takes in every level. */
export function elementShare(value: number, metric: Pick<Metric, 'budget' | 'empty'> | undefined, family: ElementFamily): number | null {
  if (metric?.budget === undefined || (family === 'robot' && metric.empty)) return null;
  return utilisation(value, metric.budget > 0 ? metric.budget - (metric.empty ?? 0) : metric.budget);
}

export function usageState(percent: number | null): UsageState {
  if (percent === null) return 'unknown';
  if (percent > STATE_THRESHOLDS.over) return 'over';
  if (percent >= STATE_THRESHOLDS.near) return 'near';
  if (percent >= STATE_THRESHOLDS.watch) return 'watch';
  return 'optimal';
}

export interface CategorySummary {
  /** Highest utilisation of its budgeted metrics; null when none is known. */
  readonly percent: number | null;
  /** Metric that sets it. */
  readonly limiting?: MetricId;
  /** A budgeted metric of the category is unknown. */
  readonly partial: boolean;
}

export interface UsageSummary {
  readonly categories: Readonly<Record<ResourceCategory, CategorySummary>>;
  /** Highest category: the limiting factor, never an average. */
  readonly percent: number | null;
  readonly limiting?: ResourceCategory;
  readonly partial: boolean;
  /** Metrics over a figure of docs/03 (alerts in every profile, Libre included). */
  readonly contract: readonly MetricId[];
}

/**
 * Category = maximum of its metrics' utilisations; global = maximum of the categories (docs/51
 * § 5). Informative metrics (no budget) never weigh. A mean would hide one saturated resource.
 */
export function summarize(metrics: readonly Metric[]): UsageSummary {
  const categories = Object.fromEntries(resourceCategories.map(category => {
    let percent: number | null = null;
    let limiting: MetricId | undefined;
    let partial = false;
    for (const metric of metrics) {
      if (metricDefinition(metric.id).category !== category || metric.budget === undefined) continue;
      const used = metricUsage(metric);
      if (used === null) {
        partial = true;
        continue;
      }
      if (percent === null || used > percent) {
        percent = used;
        limiting = metric.id;
      }
    }
    return [category, { percent, ...(limiting ? { limiting } : {}), partial }];
  })) as Record<ResourceCategory, CategorySummary>;
  let percent: number | null = null;
  let limiting: ResourceCategory | undefined;
  for (const category of resourceCategories) {
    const value = categories[category].percent;
    if (value !== null && (percent === null || value > percent)) {
      percent = value;
      limiting = category;
    }
  }
  const contract = metrics.filter(metric => metric.contract !== undefined && metric.value !== null && metric.value > metric.contract).map(metric => metric.id);
  return { categories, percent, ...(limiting ? { limiting } : {}), partial: resourceCategories.some(category => categories[category].partial), contract };
}

/** A figure with its unit, French style (« 12 500 tri. », « 3,2 Mio »). */
export function formatValue(value: number | null, unit: MetricUnit): string {
  if (value === null) return 'inconnu';
  // Small sizes in kilo: « 0 Mo » would hide a real weight.
  if ((unit === 'MB' || unit === 'MiB') && value > 0 && value < 1) {
    const kilo = unit === 'MB' ? value * 1000 : value * 1024;
    return `${(kilo < 10 ? Math.round(kilo * 10) / 10 : Math.round(kilo)).toLocaleString('fr-FR')} ${unit === 'MB' ? 'ko' : 'Kio'}`;
  }
  const rounded = unit === 'MiB' || unit === 'MB' || unit === 'KiB' ? (value < 10 ? Math.round(value * 100) / 100 : Math.round(value * 10) / 10) : Math.round(value);
  const text = rounded.toLocaleString('fr-FR');
  const suffix = { count: '', triangles: ' tri.', calls: Math.abs(rounded) <= 1 ? ' objet' : ' objets', KiB: ' Kio', MiB: ' Mio', MB: ' Mo', 'per-tick': ' / image', depth: '' }[unit];
  return `${text}${suffix}`;
}

export function formatPercent(percent: number | null): string {
  return percent === null ? '—' : `${Math.round(percent)} %`;
}
