import { categoryHints, categoryPlain, designProfileCodes, designProfileLabels, metricDefinition, resourceCategories, type MetricId } from '../../content/resources/budgets';
import { formatPercent, formatValue, metricUsage, stateLabels, usageState, type ElementFamily, type Metric, type Provenance, type UsageState } from '../../content/resources/metrics';
import { limitLines } from '../../content/resources/verdict';
import type { ResourceReport, ScopeReport } from '../../content/resources/analysis';
import { el } from '../dom';
import { icon, type IconName } from '../icons';

/** Shared pieces of the Resource Monitor's views (docs/51): gauges, labels, families. */

export const familyLabels: Readonly<Record<ElementFamily, string>> = {
  mesh: 'Mesh', structure: 'Structure', model: 'Modèle importé', light: 'Lumière', animation: 'Animation', body: 'Corps mobile',
  logic: 'Logique', laser: 'Laser', optics: 'Optique', camera: 'Caméra', projector: 'Projecteur', terminal: 'Terminal',
  conveyor: 'Convoyeur', audio: 'Audio', robot: 'Robot', engine: 'Moteur', texture: 'Texture', export: 'Export', route: 'Tracés',
};
const FAMILY_ICONS: Readonly<Record<ElementFamily, IconName>> = {
  mesh: 'overview', structure: 'walls', model: 'overview', light: 'bulb', animation: 'film', body: 'move', logic: 'chain',
  laser: 'bolt', optics: 'eye', camera: 'camera', projector: 'projector', terminal: 'terminal', conveyor: 'loop',
  audio: 'sound', robot: 'robot', engine: 'settings', texture: 'palette', export: 'download', route: 'chain',
};
export const familyIcon = (family: ElementFamily) => {
  const span = el('span', { className: 'resource-family', title: familyLabels[family] });
  span.innerHTML = icon(FAMILY_ICONS[family]);
  return span;
};

export const provenanceLabels: Readonly<Record<Provenance, string>> = {
  calculated: 'calculé', estimated: '≈ estimé', measured: 'mesuré', unknown: 'inconnu',
};

/** Text that says the state without colour (docs/51 § 5: colour is never the only sign). */
export const stateMarks: Readonly<Record<UsageState, string>> = {
  unknown: '?', free: '∞', optimal: '✓', watch: '!', near: '!!', over: '▲',
};

export function shade(report: ResourceReport | undefined, percent: number | null): UsageState {
  if (report?.profile === 'free') return 'free';
  return usageState(percent);
}

/** Under this share of its budget, a gauge has nothing to say: drawn quiet, « OK » (docs/51 § 5). */
const QUIET = 35;

/** A small horizontal gauge: label, bar (width capped at 100 %), value; quiet when far from the budget. */
export function gauge(label: string, percent: number | null, state: UsageState, detail?: string) {
  const row = el('div', { className: 'resource-gauge' });
  row.dataset.state = state;
  const quiet = state === 'optimal' && percent !== null && percent < QUIET;
  if (quiet) row.dataset.quiet = 'true';
  const track = el('span', { className: 'resource-gauge-track' });
  const fill = el('span', { className: 'resource-gauge-fill' });
  fill.style.width = `${Math.min(100, Math.max(0, percent ?? 0))}%`;
  track.append(fill);
  const value = state === 'free' ? 'libre' : quiet ? 'OK' : `${formatPercent(percent)}${state === 'over' ? ' ▲' : ''}`;
  row.append(el('span', { className: 'resource-gauge-label' }, label), track, el('span', { className: 'resource-gauge-value' }, value));
  row.title = [detail, quiet ? `${formatPercent(percent)} du budget : rien à faire.` : ''].filter(Boolean).join('\n');
  return row;
}

export function categoryGauges(scope: ScopeReport, report: ResourceReport) {
  return resourceCategories.map(category => {
    const summary = scope.summary.categories[category];
    const limiting = summary.limiting ? metricDefinition(summary.limiting).plain : undefined;
    const node = gauge(categoryPlain[category], summary.percent, shade(report, summary.percent),
      [categoryHints[category], limiting ? `Le plus chargé : ${limiting}.` : 'Aucune valeur budgétée connue.', summary.partial ? 'Analyse partielle (valeurs inconnues).' : ''].filter(Boolean).join('\n'));
    node.dataset.category = category;
    return node;
  });
}

/** What an empty room already counts, for a figure that is not 0 at 0 %. */
function emptyNote(id: MetricId) {
  const { empty, unit } = metricDefinition(id);
  return empty ? `Une pièce vide avec R-01 en compte déjà ${formatValue(empty, unit)} : c’est le 0 % de la jauge.` : '';
}

/** The limits of the level (docs/180): a gauge each, with its count and the room where it is highest. */
export function limitGauges(report: ResourceReport) {
  const box = el('div', { className: 'resource-limits' }, ...limitLines(report).map(line => {
    const state = shade(report, line.percent);
    const node = gauge(line.name, line.percent, state, [emptyNote(line.id), metricDefinition(line.id).method].filter(Boolean).join('\n'));
    delete node.dataset.quiet;
    node.dataset.limit = line.id;
    node.querySelector('.resource-gauge-value')!.textContent = `${line.text}${state === 'over' ? ' ▲' : ''}`;
    if (line.room) node.title = `Au plus haut dans « ${line.room} ».\n${node.title}`;
    node.append(el('span', { className: 'resource-limit-room' }, line.room ?? ''));
    return node;
  }));
  box.dataset.resourceLimits = '';
  return box;
}

export const profileName = (report: ResourceReport) => designProfileLabels[report.profile];
/** « PC modeste (Low Spec) ». */
export const profileFull = (report: ResourceReport) => (report.profile === 'free' ? 'Libre' : `${designProfileLabels[report.profile]} (${designProfileCodes[report.profile]})`);

/** « 42 % » with its state, or « Libre » / « Non évalué ». */
export function percentText(report: ResourceReport | undefined, percent: number | null) {
  const state = shade(report, percent);
  if (state === 'free') return 'Libre';
  if (state === 'unknown') return 'Non évalué';
  return `${formatPercent(percent)}`;
}

export function metricLine(metric: Metric) {
  const definition = metricDefinition(metric.id);
  return `${metric.provenance === 'estimated' ? '≈ ' : ''}${formatValue(metric.value, definition.unit)}${metric.budget !== undefined ? ` / ${formatValue(metric.budget, definition.unit)}` : ''}`;
}

export function metricPercent(metric: Metric) {
  return metricUsage(metric);
}

export { stateLabels };
