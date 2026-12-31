import { designProfileLabels, LEVEL_LIMITS, metricDefinition, type MetricId } from './budgets';
import { formatPercent, formatValue, metricUsage, elementShare, usageState, type Metric, type UsageState, type UsageSummary } from './metrics';
import type { AssetImpact, ResourceReport, ScopeReport } from './analysis';

/**
 * The Resource Monitor in sentences (docs/51 § 5): what an author reads first, before any figure.
 * Pure: a report in, words out. The figures stay in the details.
 */

/** A value with its unit, « ≈ » in front when it is estimated. */
export function valueText(metric: Pick<Metric, 'id' | 'value' | 'provenance'>, value = metric.value) {
  const unit = metricDefinition(metric.id).unit;
  return `${metric.provenance === 'estimated' ? '≈ ' : ''}${formatValue(value, unit)}`;
}

/** « 77 objets pour 100 conseillés » (the unit once; sizes keep theirs: « 12 Mio pour 48 Mio »). */
export function againstBudget(metric: Metric) {
  if (metric.budget === undefined) return valueText(metric);
  if (metric.budget === 0) return `${valueText(metric)} alors qu’aucune n’est permise`;
  const unit = metricDefinition(metric.id).unit;
  return `${valueText(metric)} pour ${formatValue(metric.budget, unit === 'MB' || unit === 'MiB' ? unit : 'count')} conseillés`;
}

export interface Verdict {
  readonly state: UsageState | 'free';
  /** One sentence, with the state first (« À surveiller : … »). */
  readonly text: string;
  /** The same sentence without the state, where the state is shown beside it. */
  readonly detail: string;
  /** The room to look at, if one sets the score. */
  readonly room?: string;
  /** The metric that sets it. */
  readonly metric?: MetricId;
}

const PREFIX: Readonly<Record<UsageState, string>> = {
  optimal: 'Tout va bien', watch: 'À surveiller', near: 'Proche de la limite', over: 'Budget dépassé', unknown: 'Analyse incomplète', free: 'Profil Libre',
};

/** « À surveiller : x » and « X » (capital first), from the state and the detail. */
const say = (state: UsageState, detail: string) => ({ state, text: `${PREFIX[state]} : ${detail}`, detail: detail.charAt(0).toUpperCase() + detail.slice(1) });

const limitingOf = (scope: ScopeReport) => {
  const category = scope.summary.limiting;
  const id = category ? scope.summary.categories[category].limiting : undefined;
  return id ? scope.metrics.find(item => item.id === id) : undefined;
};

/**
 * The verdict of the level in one sentence: its state, where (the busiest room when a room sets
 * the score) and why (the metric, against its budget).
 */
export function verdictOf(report: ResourceReport): Verdict {
  const verdict = verdictCore(report);
  if (!report.level.summary.partial || verdict.state === 'unknown' || verdict.state === 'free') return verdict;
  const partial = ' Analyse partielle : certaines valeurs sont encore inconnues.';
  return { ...verdict, text: verdict.text + partial, detail: verdict.detail + partial };
}

function verdictCore(report: ResourceReport): Verdict {
  const profile = designProfileLabels[report.profile];
  if (report.profile === 'free') {
    const warnings = report.alerts.filter(alert => alert.severity === 'warning').length;
    return { ...say('free', `aucune limite de conception. ${warnings ? `${warnings} alerte(s) technique(s) à lire.` : 'Aucune alerte technique.'}`), state: 'free' };
  }
  const level = report.level;
  const state = usageState(level.summary.percent);
  if (state === 'unknown') return say(state, 'la scène n’est pas encore recensée. Les valeurs inconnues ne comptent jamais pour 0.');
  const metric = limitingOf(level);
  const worst = report.rooms.find(item => item.id === report.worst);
  // A room sets the score when the limiting metric is one of what is seen at once.
  const scenario = metric && metricDefinition(metric.id).reach === 'scenario';
  // The room where that metric is highest (not always the room with the highest score).
  let busiest: { room: ScopeReport; metric: Metric } | undefined;
  if (scenario && report.hasPlan) {
    // On a tie (a room sees its neighbour's lamp through the door), the room where the heaviest
    // contributor stands.
    const owner = metric.contributors[0]?.rooms ?? [];
    for (const room of report.rooms) {
      const found = room.metrics.find(item => item.id === metric.id);
      if (found?.value == null) continue;
      const best = busiest?.metric.value ?? -1;
      if (found.value > best || (found.value === best && owner.includes(room.id) && !owner.includes(busiest!.room.id))) busiest = { room, metric: found };
    }
  }
  if (state === 'optimal') {
    const room = worst && report.hasPlan ? ` La pièce la plus chargée, « ${worst.label} », est à ${formatPercent(worst.summary.percent)}.` : '';
    return { ...say(state, `le niveau utilise ${formatPercent(level.summary.percent)} du budget « ${profile} ».${room}`),
      ...(worst && report.hasPlan ? { room: worst.id } : {}), ...(metric ? { metric: metric.id } : {}) };
  }
  // « Too many » only past the limit.
  const amount = (id: MetricId) => (state === 'over' ? `, ${metricDefinition(id).excess}` : ` en ${metricDefinition(id).plain.toLowerCase()}`);
  if (metric && busiest) {
    return { ...say(state, `« ${busiest.room.label} » est la pièce la plus chargée${amount(metric.id)} (${againstBudget(busiest.metric)}).`), room: busiest.room.id, metric: metric.id };
  }
  if (metric) return { ...say(state, `le niveau est chargé${amount(metric.id)} (${againstBudget(metric)}).`), metric: metric.id };
  return say(state, `${formatPercent(level.summary.percent)} du budget « ${profile} ».`);
}

export interface LimitLine {
  readonly id: MetricId;
  /** « Objets par vue ». */
  readonly name: string;
  /** « 239 / 250 »; the value alone in the profile Libre. */
  readonly text: string;
  /** « Par vue : 239 / 250 objets », for the bar. */
  readonly short: string;
  readonly percent: number | null;
  /** The room where it is highest. */
  readonly room?: string;
}

/** The limits of the level as counts (docs/180): what is used, what is allowed, and in which room. */
export function limitLines(report: ResourceReport): LimitLine[] {
  return LEVEL_LIMITS.map(({ id, short, unit }) => {
    const definition = metricDefinition(id);
    const metric = report.level.metrics.find(item => item.id === id)!;
    // An estimate, to the hundred: the last figures would only move.
    const value = metric.provenance === 'estimated' && metric.value !== null ? Math.round(metric.value / 100) * 100 : metric.value;
    const text = `${metric.provenance === 'estimated' ? '≈ ' : ''}${formatValue(value, 'count')}${metric.budget === undefined ? '' : ` / ${formatValue(metric.budget, 'count')}`}`;
    const room = definition.reach === 'scenario' && report.hasPlan && metric.value !== null
      ? report.rooms.find(item => item.metrics.some(entry => entry.id === id && entry.value === metric.value)) : undefined;
    return { id, name: definition.plain, text, short: `${short}${text} ${unit}`, percent: metricUsage(metric), ...(room ? { room: room.label } : {}) };
  });
}

export interface ElementCost {
  /** Share of the budget of its room (or of the level), in percent; null when not known. */
  readonly percent: number | null;
  readonly text: string;
  /** The same in a few words, for the one line of the inspector (`text` is its tooltip). */
  readonly short?: string;
}

/**
 * The cost of one element in one line (inspector, docs/51 § 9): its largest share of a budget of
 * the room it stands in (its scenario), or of the level for what has no room.
 */
export function elementCost(report: ResourceReport, id: string): ElementCost | undefined {
  const row = report.elements.find(item => item.id === id);
  if (!row) return undefined;
  const scope = (row.rooms[0] ? report.rooms.find(item => item.id === row.rooms[0]) : undefined) ?? report.level;
  const where = scope.kind === 'room' && report.hasPlan ? `de « ${scope.label} »` : 'du niveau';
  let best: { percent: number; metric: MetricId; estimated: boolean } | undefined;
  for (const [key, value] of Object.entries(row.values) as [MetricId, number][]) {
    const metric = scope.metrics.find(item => item.id === key) ?? report.level.metrics.find(item => item.id === key);
    const percent = elementShare(value, metric, row.family);
    if (percent !== null && (!best || percent > best.percent)) best = { percent, metric: key, estimated: metric?.provenance === 'estimated' };
  }
  if (report.profile === 'free') {
    const parts = (Object.entries(row.values) as [MetricId, number][]).filter(([, value]) => value > 0).slice(0, 2)
      .map(([key, value]) => `${formatValue(value, metricDefinition(key).unit)} (${metricDefinition(key).plain.toLowerCase()})`);
    return { percent: null, text: parts.length ? `Coût : ${parts.join(', ')} — profil Libre, sans budget.` : 'Coût : aucun relevé (profil Libre).' };
  }
  if (!best && row.family === 'robot') return { percent: null, text: 'Coût : R-01 est compris dans tout niveau, hors budget.', short: 'Coût : compris' };
  if (!best) return { percent: null, text: 'Coût : non évalué ici (aucune ressource budgétée relevée pour cet objet).' };
  const name = metricDefinition(best.metric).plain.toLowerCase();
  const approx = best.estimated ? '≈ ' : '';
  if (best.percent < 1) return { percent: best.percent, text: `Coût : négligeable (moins de 1 % du budget ${where}).`, short: 'Coût : négligeable' };
  return { percent: best.percent, text: `Coût : ${approx}${formatPercent(best.percent)} du budget ${where} (${name}).`, short: `Coût : ${approx}${formatPercent(best.percent)} · ${name}` };
}

/** « 78 % → 80 % ». */
const move = (before: UsageSummary, after: UsageSummary) => `${formatPercent(before.percent)} → ${formatPercent(after.percent)}`;

/**
 * What adding a catalogue entry would change, in one line (docs/51 § 13): the two largest changes
 * against their budgets, then the room it lands in (or the level) before → after.
 */
export function impactText(label: string, impact: AssetImpact) {
  // The two largest changes against their budgets, one per unit (visible and resident triangles
  // would say the same thing twice).
  // Triangles first when known (what an author pictures), then the largest other change.
  const units = new Set<string>();
  const changes = (Object.entries(impact.delta) as [MetricId, number | null][])
    .filter(([id, value]) => value !== null && value !== 0 && metricDefinition(id).budgets && (impact.geometryKnown || !GEOMETRY.has(id)))
    .map(([id, value]) => ({ id, value: value!, weight: id === 'gpu.triangles' ? Infinity : Math.abs(value!) / (metricDefinition(id).budgets!['low-spec'] || 1) }))
    .sort((a, b) => b.weight - a.weight)
    .filter(item => {
      const unit = metricDefinition(item.id).unit;
      if (unit !== 'count' && units.has(unit)) return false;
      units.add(unit);
      return true;
    })
    .slice(0, 2)
    .map(item => {
      const { unit, plain } = metricDefinition(item.id);
      const what = unit === 'count' ? ` ${plain.toLowerCase()}` : unit === 'MiB' ? ' en mémoire' : unit === 'MB' ? ' à télécharger' : '';
      return `${item.value > 0 ? '+' : '−'}${formatValue(Math.abs(item.value), unit)}${what}`;
    });
  const scope = impact.room ? { name: `« ${impact.room.label} »`, before: impact.room.before, after: impact.room.after } : { name: 'le niveau', before: impact.before, after: impact.after };
  const same = Math.round(scope.before.percent ?? -1) === Math.round(scope.after.percent ?? -1);
  const where = same ? `${scope.name} reste à ${formatPercent(scope.after.percent)}` : `${scope.name} ${move(scope.before, scope.after)}`;
  const known = impact.geometryKnown ? '' : ' · triangles connus après l’ajout';
  if (impact.profile === 'free') return `${label} : ${changes.length ? changes.join(' · ') : 'aucun coût budgété'} (profil Libre)${known}.`;
  return `${label} : ${changes.length ? `${changes.join(' · ')} · ` : ''}${where}${known}.`;
}

/** Metrics read from the scene census: unknown for an entity whose objects were not built. */
const GEOMETRY = new Set<MetricId>(['gpu.triangles', 'gpu.draw-calls', 'gpu.materials', 'gpu.textures', 'gpu.triangles-resident', 'memory.gpu', 'memory.textures', 'memory.geometry']);
