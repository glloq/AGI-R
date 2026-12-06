import {
  categoryLabels, designProfileHints, designProfileLabels, designProfiles, metricDefinition, METRICS, resourceCategories,
  type DesignProfile, type MetricId, type ResourceCategory,
} from '../../content/resources/budgets';
import { adviceLabels, type ElementRow, type OptimizationAction, type ResourceReport, type ScopeReport } from '../../content/resources/analysis';
import { formatPercent, formatValue, utilisation, type ElementFamily } from '../../content/resources/metrics';
import { planBounds, roomAt } from '../../content/floor-plan';
import type { FloorPlan } from '../../content/room';
import { drawPlan } from '../plan/render';
import { fitView, panBy, toGround, zoomAt, type PlanView } from '../plan/view';
import { el, field, hint, tabStep } from '../dom';
import type { ResourceMonitor, RuntimeSample } from './monitor';
import {
  categoryGauges, familyIcon, familyLabels, gauge, metricLine, metricPercent, percentText, profileName, provenanceLabels, shade, stateLabels,
} from './ui';

export type MonitorTab = 'summary' | 'elements' | 'measures';
export interface MonitorFocus { readonly room?: string; readonly element?: string }

export interface DialogActions {
  /** The level is being edited (changes go through the editor, one undo step each). */
  editing(): boolean;
  /** Stores the design profile in the document; false when there is no document to store it in. */
  commitProfile(profile: DesignProfile): boolean;
  /** Applies an optimisation through the editor (undoable); false when refused. */
  apply(action: OptimizationAction): boolean;
  /** Shows an element in its editor (selection, scene tree, inspector, framing). */
  reveal(id: string): Promise<boolean>;
  /** Plays the level in the Lab (the player's runtime) to measure it. */
  test(): void;
  /** Floor plan of the analysed level. */
  plan(): FloorPlan | undefined;
}

const TABS: readonly { id: MonitorTab; label: string }[] = [
  { id: 'summary', label: 'Synthèse' }, { id: 'elements', label: 'Éléments' }, { id: 'measures', label: 'Mesures' },
];
const PAGE = 60;

/**
 * The one modal of the Resource Monitor (docs/51 § 8): Synthèse, Éléments, Mesures. Built on its
 * first opening; redrawn only while open, when the monitor publishes a report or a measure. Its
 * plan is the real 2D plan renderer (plan/render.ts) in read-only mode, drawn on demand.
 */
export function createDialog(host: HTMLElement, monitor: ResourceMonitor, actions: DialogActions) {
  const dialog = el('dialog', { className: 'studio-modal resource-dialog' });
  dialog.dataset.resourceDialog = '';
  dialog.setAttribute('aria-labelledby', 'resource-dialog-title');
  const heading = el('h2', { id: 'resource-dialog-title' }, 'Ressources du niveau');
  const tablist = el('div', { className: 'level-tabs resource-tabs' });
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', 'Moniteur de ressources');
  const panel = el('div', { className: 'resource-panel' });
  panel.setAttribute('role', 'tabpanel');
  panel.tabIndex = 0;
  const close = el('button', { type: 'button' }, 'Fermer');
  close.onclick = () => dialog.close();
  const state = {
    tab: 'summary' as MonitorTab,
    room: undefined as string | undefined,
    planCategory: 'all' as 'all' | ResourceCategory,
    scope: 'level' as 'level' | 'room' | 'global',
    category: 'all' as 'all' | ResourceCategory,
    family: 'all' as 'all' | ElementFamily,
    alertsOnly: false,
    metric: undefined as MetricId | undefined,
    page: 1,
    highlight: undefined as string | undefined,
    message: '',
  };
  const tabs = new Map(TABS.map(item => {
    const tab = el('button', { type: 'button', id: `resource-tab-${item.id}` }, item.label);
    tab.setAttribute('role', 'tab');
    tab.dataset.resourceTab = item.id;
    tab.onclick = () => { state.tab = item.id; render(); };
    tab.onkeydown = event => {
      const step = tabStep(event.key, TABS.findIndex(entry => entry.id === item.id), TABS.length);
      if (step === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      state.tab = TABS[step]!.id;
      render();
      tabs.get(state.tab)?.focus();
    };
    tablist.append(tab);
    return [item.id, tab] as const;
  }));
  dialog.append(heading, tablist, panel, el('p', { className: 'actions' }, close));
  (host.querySelector('[data-studio]') ?? host).append(dialog);

  // The plan: one canvas, kept between renders (its view, zoom and pan survive a refresh).
  const canvas = el('canvas', { className: 'resource-plan' });
  canvas.dataset.resourcePlan = '';
  canvas.setAttribute('role', 'img');
  const tooltip = el('div', { className: 'resource-plan-tip' });
  tooltip.hidden = true;
  let view: PlanView | undefined;
  let viewPlan: FloorPlan | undefined;
  let drag: { x: number; y: number; moved: boolean } | undefined;
  const size = () => ({ width: canvas.clientWidth || 600, height: canvas.clientHeight || 240 });
  function drawMap() {
    const plan = actions.plan();
    const report = monitor.report;
    if (!plan || !report || !canvas.isConnected) return;
    const { width, height } = size();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    if (!view || viewPlan !== plan) {
      view = fitView({ width, height }, planBounds(plan), 0.6);
      viewPlan = plan;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const rooms = new Map(report.rooms.map(item => {
      const percent = roomPercent(item);
      return [item.id, { state: shade(report, percent), text: percentText(report, percent) }] as const;
    }));
    drawPlan(ctx, { width, height }, view, plan, {
      step: 0, resources: { rooms, ...(report.worst ? { critical: report.worst } : {}) },
      ...(state.room ? { selection: { kind: 'room', id: state.room } } : {}),
    });
    canvas.setAttribute('aria-label', `Plan des salles colorées selon leur consommation (${state.planCategory === 'all' ? 'globale' : categoryLabels[state.planCategory]}).`);
  }
  const roomPercent = (item: ScopeReport) => (state.planCategory === 'all' ? item.summary.percent : item.summary.categories[state.planCategory].percent);
  const roomUnder = (event: PointerEvent | MouseEvent) => {
    const plan = actions.plan();
    if (!plan || !view) return undefined;
    const rect = canvas.getBoundingClientRect();
    const [x, z] = toGround(view, size(), event.clientX - rect.left, event.clientY - rect.top);
    return roomAt(plan, x, z)?.id;
  };
  canvas.addEventListener('pointerdown', event => {
    canvas.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', event => {
    if (drag && view) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      if (drag.moved) {
        view = panBy(view, dx, dy);
        drag.x = event.clientX;
        drag.y = event.clientY;
        drawMap();
      }
      return;
    }
    const id = roomUnder(event);
    const report = monitor.report;
    const item = report?.rooms.find(entry => entry.id === id);
    if (!item || !report) {
      tooltip.hidden = true;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    tooltip.hidden = false;
    tooltip.style.left = `${event.clientX - rect.left + 14}px`;
    tooltip.style.top = `${event.clientY - rect.top + 10}px`;
    tooltip.replaceChildren(
      el('strong', {}, `${item.label} — ${percentText(report, item.summary.percent)}`),
      ...resourceCategories.map(category => el('div', {}, `${categoryLabels[category]} : ${formatPercent(item.summary.categories[category].percent)}`)),
      el('div', { className: 'hint' }, item.rooms.length > 1 ? `Vues ensemble : ${item.rooms.map(room => report.rooms.find(entry => entry.id === room)?.label ?? room).join(', ')}` : 'Aucune salle voisine visible'),
    );
  });
  canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; });
  canvas.addEventListener('pointerup', event => {
    const moved = drag?.moved;
    drag = undefined;
    if (moved) return;
    const id = roomUnder(event);
    state.room = id === state.room ? undefined : id;
    if (state.room) state.scope = 'room';
    render();
  });
  canvas.addEventListener('wheel', event => {
    if (!view) return;
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    view = zoomAt(view, size(), event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX - rect.left, event.clientY - rect.top);
    drawMap();
  }, { passive: false });

  function render() {
    if (!dialog.open) return;
    for (const [id, tab] of tabs) {
      tab.setAttribute('aria-selected', String(id === state.tab));
      tab.tabIndex = id === state.tab ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', `resource-tab-${state.tab}`);
    panel.dataset.tab = state.tab;
    const report = monitor.report;
    heading.textContent = report ? `Ressources du niveau — ${profileName(report)}` : 'Ressources du niveau';
    if (!report) {
      panel.replaceChildren(hint('Aucune salle à analyser : ouvrez ou créez une scène.'));
      return;
    }
    const scroll = panel.scrollTop;
    panel.replaceChildren(...(state.tab === 'summary' ? summary(report) : state.tab === 'elements' ? elements(report) : measures(report)));
    panel.scrollTop = scroll;
    if (state.tab === 'summary') requestAnimationFrame(drawMap);
  }

  function profileSelect(report: ResourceReport) {
    const select = el('select', {}, ...designProfiles.map(profile => new Option(designProfileLabels[profile], profile)));
    select.dataset.resourceProfile = '';
    select.value = report.profile;
    select.onchange = () => {
      const chosen = select.value as DesignProfile;
      if (actions.commitProfile(chosen)) {
        monitor.preview = undefined;
        state.message = `Profil cible « ${designProfileLabels[chosen]} » enregistré dans le niveau (Ctrl+Z pour revenir).`;
      } else {
        monitor.preview = chosen;
        state.message = 'Aperçu seulement : passez en « Éditer » pour enregistrer le profil dans le niveau.';
      }
      monitor.analyse(true);
    };
    return select;
  }

  function summary(report: ResourceReport): Node[] {
    const level = report.level;
    const worst = report.rooms.find(item => item.id === report.worst);
    const exportMetric = level.metrics.find(item => item.id === 'export.size')!;
    const limiting = level.summary.limiting;
    const limitingMetric = limiting ? level.summary.categories[limiting].limiting : undefined;
    const last = monitor.samples.at(-1);
    const nodes: Node[] = [
      el('div', { className: 'resource-columns' },
        el('div', {},
          field('Profil cible', profileSelect(report)),
          hint(designProfileHints[report.profile]),
          hint('Le profil cible n’est pas le profil graphique du joueur (Éco, Normal, Qualité) : il ne change aucun contenu.'),
          ...(state.message ? [el('p', { className: 'resource-message' }, state.message)] : [])),
        el('div', {},
          gauge('Budget global', level.summary.percent, shade(report, level.summary.percent)),
          ...categoryGauges(level, report),
          el('p', {}, limiting ? `Facteur limitant : ${categoryLabels[limiting]}${limitingMetric ? ` — ${metricDefinition(limitingMetric).label}` : ''}.` : 'Aucun facteur limitant connu.'),
          el('p', { className: 'hint' }, `Export joueur : ${formatValue(exportMetric.value, 'MB')} (${provenanceLabels[exportMetric.provenance]}). ${worst && report.hasPlan ? `Salle la plus coûteuse : ${worst.label} (${percentText(report, worst.summary.percent)}).` : ''}`),
          el('p', { className: 'hint' }, last ? `Qualification : mesuré dans le Lab à ${last.fps?.toFixed(1) ?? '—'} images/s sur cette machine — NON QUALIFIÉ matériel (page Benchmark).` : 'Qualification : estimation statique, aucune mesure — NON QUALIFIÉ.'))),
    ];
    // The plan of the rooms, or their list without one (no plan is invented).
    if (report.hasPlan && actions.plan()) {
      const filter = el('select', {}, new Option('Toutes ressources', 'all'), ...resourceCategories.map(category => new Option(categoryLabels[category], category)));
      filter.value = state.planCategory;
      filter.dataset.resourcePlanFilter = '';
      filter.onchange = () => { state.planCategory = filter.value as typeof state.planCategory; drawMap(); };
      const fit = el('button', { type: 'button' }, 'Recadrer');
      fit.onclick = () => { view = undefined; drawMap(); };
      const wrap = el('div', { className: 'resource-plan-wrap' }, canvas, tooltip);
      nodes.push(el('h3', {}, 'Carte des salles'),
        el('div', { className: 'resource-toolbar' }, field('Coloration', filter), fit,
          el('span', { className: 'hint' }, 'Clic : choisir une salle · glisser : déplacer · molette : zoom. Pointillés : salle critique.')),
        wrap);
      if (state.room) {
        const chosen = report.rooms.find(item => item.id === state.room);
        if (chosen) nodes.push(roomDetail(report, chosen));
      }
    } else {
      nodes.push(el('h3', {}, 'Salles'), hint('Niveau sans plan d’étage : une seule salle est analysée.'),
        el('ul', {}, ...report.rooms.map(item => el('li', {}, `${item.label} — ${percentText(report, item.summary.percent)}`))));
    }
    const alerts = report.alerts.filter(alert => alert.severity === 'warning');
    nodes.push(el('h3', {}, `Alertes (${alerts.length})`),
      alerts.length ? el('ul', { className: 'level-issues' }, ...alerts.slice(0, 8).map(alert => {
        const item = el('li', {}, el('span', { className: 'level-severity' }, 'Avertissement'), ` ${alert.text}`);
        item.dataset.severity = 'warning';
        return item;
      })) : hint('Aucun dépassement : le niveau tient son budget.'));
    nodes.push(el('h3', {}, 'Recommandations'), recommendations(report));
    nodes.push(metricsDetails(level, report));
    nodes.push(hint(`Seuils v${report.budgetsVersion}, analyse en ${monitor.cost.lastMs.toFixed(1)} ms (recensement de la scène ${monitor.cost.censusMs.toFixed(1)} ms) ; ${monitor.cost.analyses} analyse(s) depuis l’ouverture du Lab.`));
    return nodes;
  }

  function roomDetail(report: ResourceReport, item: ScopeReport) {
    const see = el('button', { type: 'button' }, 'Voir ses éléments');
    see.onclick = () => { state.tab = 'elements'; state.scope = 'room'; render(); };
    return el('div', { className: 'resource-room' },
      el('h4', {}, `${item.label} — ${percentText(report, item.summary.percent)}`),
      ...categoryGauges(item, report),
      hint(item.rooms.length > 1 ? `Scénario : salle et voisines visibles par les ouvertures (${item.rooms.length} salles), plus les ressources globales.` : 'Scénario : la salle seule et les ressources globales.'),
      see);
  }

  function recommendations(report: ResourceReport) {
    if (!report.recommendations.length) return hint('Rien à optimiser en priorité (aucune métrique au-delà de 70 % de son budget).');
    return el('ul', { className: 'resource-advice' }, ...report.recommendations.slice(0, 8).map(item => {
      const row = el('li', {}, familyIcon(item.family), el('strong', {}, item.label), ` — ${metricDefinition(item.metric).label} : ${item.text} `,
        el('span', { className: 'resource-kind' }, adviceLabels[item.kind]));
      row.dataset.kind = item.kind;
      const open = el('button', { type: 'button', className: 'resource-link' }, 'Ouvrir');
      open.onclick = () => void reveal(item.element);
      row.append(' ', open);
      if (item.action && item.kind !== 'forbidden') {
        const apply = el('button', { type: 'button' }, `Appliquer (${item.gain! > 0 ? '+' : ''}${item.gain} ${metricDefinition(item.metric).unit === 'count' ? '' : metricDefinition(item.metric).unit})`);
        apply.dataset.resourceApply = item.element;
        apply.disabled = !actions.editing();
        apply.title = actions.editing() ? 'Modifie le niveau par l’éditeur (Ctrl+Z pour revenir), puis recalcule.' : 'Passez en « Éditer » pour appliquer.';
        apply.onclick = () => {
          const before = report.level.metrics.find(metric => metric.id === item.metric)?.value;
          if (!actions.apply(item.action!)) {
            state.message = 'Optimisation refusée.';
            render();
            return;
          }
          const after = monitor.analyse(true)?.level.metrics.find(metric => metric.id === item.metric)?.value;
          state.message = `Appliqué : ${metricDefinition(item.metric).label} ${before ?? '?'} → ${after ?? '?'} (Ctrl+Z pour revenir).`;
          render();
        };
        row.append(' ', apply);
      }
      return row;
    }));
  }

  function metricsDetails(scope: ScopeReport, report: ResourceReport) {
    const table = el('table', { className: 'level-engine-table resource-metrics' });
    table.createTHead().append(el('tr', {}, ...['Métrique', 'Valeur / budget', 'Utilisation', 'Contrat docs/03', 'Source'].map(text => el('th', { scope: 'col' }, text))));
    const body = table.createTBody();
    for (const metric of scope.metrics) {
      const definition = metricDefinition(metric.id);
      const percent = metricPercent(metric);
      const row = el('tr', {}, el('th', { scope: 'row', title: definition.method }, definition.label), el('td', {}, metricLine(metric)),
        el('td', {}, percent === null ? (metric.budget === undefined ? 'info' : '—') : `${formatPercent(percent)} ${stateLabels[shade(report, percent)]}`),
        el('td', {}, metric.contract === undefined ? '—' : formatValue(metric.contract, definition.unit)),
        el('td', { title: metric.note ?? definition.method }, `${provenanceLabels[metric.provenance]}${metric.note ? ' *' : ''}`));
      row.dataset.metric = metric.id;
      row.dataset.state = percent === null ? 'unknown' : shade(report, percent);
      body.append(row);
    }
    const details = el('details', { className: 'resource-details' }, el('summary', {}, 'Toutes les métriques'), table,
      hint('Survolez un nom pour sa méthode, une source marquée * pour sa limite. « inconnu » n’est jamais 0.'));
    return details;
  }

  function filteredRows(report: ResourceReport, metric: MetricId) {
    const alertMetrics = new Set(report.alerts.flatMap(alert => alert.metric ? [alert.metric] : []));
    return report.elements.filter(row => {
      if (state.scope === 'room' && state.room && !row.rooms.includes(state.room)) return false;
      if (state.scope === 'global' && row.rooms.length) return false;
      if (state.family !== 'all' && row.family !== state.family) return false;
      if (state.category !== 'all' && !Object.keys(row.values).some(id => metricDefinition(id as MetricId).category === state.category)) return false;
      if (state.alertsOnly && !Object.keys(row.values).some(id => alertMetrics.has(id as MetricId))) return false;
      return row.values[metric] !== undefined;
    }).sort((a, b) => (b.values[metric] ?? 0) - (a.values[metric] ?? 0));
  }

  function elements(report: ResourceReport): Node[] {
    const level = report.level;
    const defaultMetric = (level.summary.limiting ? level.summary.categories[level.summary.limiting].limiting : undefined) ?? 'gpu.triangles';
    const metricId = state.metric ?? defaultMetric;
    const metricOptions = METRICS.filter(item => state.category === 'all' || item.category === state.category);
    const metricSelect = el('select', {}, ...metricOptions.map(item => new Option(`${categoryLabels[item.category]} — ${item.label}`, item.id)));
    metricSelect.value = metricOptions.some(item => item.id === metricId) ? metricId : metricOptions[0]!.id;
    metricSelect.dataset.resourceMetric = '';
    metricSelect.onchange = () => { state.metric = metricSelect.value as MetricId; state.page = 1; render(); };
    const scope = el('select', {}, new Option('Niveau complet', 'level'), ...report.rooms.filter(() => report.hasPlan).map(item => new Option(`Salle : ${item.label}`, `room:${item.id}`)), new Option('Ressources globales', 'global'));
    scope.value = state.scope === 'room' && state.room ? `room:${state.room}` : state.scope === 'room' ? 'level' : state.scope;
    scope.dataset.resourceScope = '';
    scope.onchange = () => {
      const value = scope.value;
      if (value.startsWith('room:')) { state.scope = 'room'; state.room = value.slice(5); } else state.scope = value as 'level' | 'global';
      state.page = 1;
      render();
    };
    const category = el('select', {}, new Option('Toutes', 'all'), ...resourceCategories.map(item => new Option(categoryLabels[item], item)));
    category.value = state.category;
    category.onchange = () => { state.category = category.value as typeof state.category; state.metric = undefined; state.page = 1; render(); };
    const families = [...new Set(report.elements.map(row => row.family))].sort();
    const family = el('select', {}, new Option('Toutes', 'all'), ...families.map(item => new Option(familyLabels[item], item)));
    family.value = state.family;
    family.onchange = () => { state.family = family.value as typeof state.family; state.page = 1; render(); };
    const alerts = el('input', { type: 'checkbox', checked: state.alertsOnly });
    alerts.onchange = () => { state.alertsOnly = alerts.checked; state.page = 1; render(); };
    const chosen = metricSelect.value as MetricId;
    const definition = metricDefinition(chosen);
    const metric = (state.scope === 'room' && state.room ? report.rooms.find(item => item.id === state.room) : undefined)?.metrics.find(item => item.id === chosen)
      ?? level.metrics.find(item => item.id === chosen);
    const rows = filteredRows(report, chosen);
    const shown = rows.slice(0, state.page * PAGE);
    const table = el('table', { className: 'level-engine-table resource-elements' });
    table.createTHead().append(el('tr', {}, ...['', 'Élément', 'Salle', definition.label, 'Part du budget', 'Ressource', 'Recommandation', ''].map(text => el('th', { scope: 'col' }, text))));
    const body = table.createTBody();
    const advice = new Map(report.recommendations.map(item => [item.element, item]));
    for (const row of shown) {
      const value = row.values[chosen] ?? 0;
      const percent = utilisation(value, metric?.budget);
      const open = el('button', { type: 'button', className: 'resource-link' }, 'Ouvrir');
      open.disabled = row.id.includes(':') || row.family === 'robot' || row.family === 'engine';
      open.onclick = () => void reveal(row.id);
      const tr = el('tr', {}, el('td', {}, familyIcon(row.family)), el('th', { scope: 'row' }, row.label, row.critical ? el('span', { className: 'resource-kind', title: 'Élément d’énigme : jamais réduit automatiquement' }, ' énigme') : ''),
        el('td', {}, roomNames(report, row)), el('td', {}, `${formatValue(value, definition.unit)}${row.estimated ? ' (estimé)' : ''}`),
        el('td', {}, percent === null ? '—' : formatPercent(percent)), el('td', {}, row.shared ? 'partagée' : 'exclusive'),
        el('td', { className: 'hint' }, advice.get(row.id)?.text ?? ''), el('td', {}, open));
      tr.dataset.element = row.id;
      if (state.highlight === row.id) tr.dataset.highlight = 'true';
      body.append(tr);
    }
    const nodes: Node[] = [
      el('div', { className: 'resource-toolbar' }, field('Périmètre', scope), field('Famille de ressources', category), field('Famille d’éléments', family),
        field('Classer par', metricSelect), el('label', { className: 'inline' }, alerts, ' Alertes seulement')),
      hint(`${definition.method}${metric?.note ? ` — ${metric.note}` : ''} Total du périmètre : ${metric ? metricLine(metric) : '—'}. Les unités ne s’additionnent jamais entre métriques.`),
      rows.length ? table : hint('Aucun élément pour ces filtres.'),
    ];
    if (rows.length > shown.length) {
      const more = el('button', { type: 'button' }, `Afficher ${Math.min(PAGE, rows.length - shown.length)} de plus (${rows.length - shown.length} restants)`);
      more.onclick = () => { state.page++; render(); };
      nodes.push(more);
    }
    if (state.highlight) requestAnimationFrame(() => panel.querySelector(`[data-highlight="true"]`)?.scrollIntoView({ block: 'center' }));
    return nodes;
  }

  const roomNames = (report: ResourceReport, row: ElementRow) => (row.rooms.length
    ? row.rooms.map(id => report.rooms.find(item => item.id === id)?.label ?? id).join(', ')
    : 'Global');

  function measures(report: ResourceReport): Node[] {
    const samples = monitor.samples;
    const last = samples.at(-1);
    const testButton = el('button', { type: 'button', className: 'resource-primary' }, 'Tester les performances');
    testButton.dataset.resourceTest = '';
    testButton.onclick = () => {
      monitor.resetMeasures();
      actions.test();
      state.message = 'Test lancé : jouez la salle (moteur du joueur, sans outils du Lab) ; les mesures arrivent deux fois par seconde.';
      render();
    };
    const nodes: Node[] = [
      el('p', {}, testButton, ' ', el('span', { className: 'hint' }, 'Mesure le moteur du joueur dans le Lab : sans gizmo, grille, sélection ni aide d’édition. La qualification matérielle se fait dans la page Benchmark (B01–B06).')),
      ...(state.message ? [el('p', { className: 'resource-message' }, state.message)] : []),
    ];
    if (!last) {
      nodes.push(hint('Aucune mesure : lancez « Tester les performances » (ou « Tester » dans l’en-tête).'));
      return nodes;
    }
    const target = last.targetFps;
    const period = 1000 / target;
    const capped = last.fps !== null && last.fps >= target - 0.5 && (last.cpuP95 ?? Infinity) < period * 0.9;
    const slow = last.intervalP95 !== null && last.intervalP95 > period * 1.1;
    const verdict = capped ? `Cadence plafonnée volontairement à ${target} images/s : l’intervalle suit le plafond, le moteur a de la marge (travail CPU p95 ${fmt(last.cpuP95)} ms sur ${period.toFixed(1)} ms).`
      : slow ? `Ralentissement : p95 des intervalles ${fmt(last.intervalP95)} ms pour ${period.toFixed(1)} ms visés.`
        : 'Cadence dans la cible.';
    const estimate = last.room ? report.rooms.find(item => item.id === last.room) : report.rooms[0];
    const estimated = (id: MetricId) => estimate?.metrics.find(item => item.id === id)?.value ?? null;
    const rows: [string, string][] = [
      ['Images par seconde (cible)', `${last.fps?.toFixed(1) ?? '—'} (${target})`],
      ['Intervalles p50 / p95 / p99', `${fmt(last.intervalP50)} / ${fmt(last.intervalP95)} / ${fmt(last.intervalP99)} ms`],
      ['Travail CPU du rendu, p95', `${fmt(last.cpuP95)} ms`],
      ['Temps GPU', 'indisponible ici (requête de temps : page Benchmark seulement)'],
      ['Appels de rendu (toutes passes)', `${last.calls} mesurés · ${estimated('gpu.draw-calls') ?? '—'} estimés (salle et voisines, décor fusionné par matériau, sans élimination hors champ)`],
      ['Triangles dessinés', `${last.triangles.toLocaleString('fr-FR')} mesurés · ${estimated('gpu.triangles')?.toLocaleString('fr-FR') ?? '—'} estimés (salle et voisines)`],
      ['Textures résidentes (estimation)', `${(last.textureBytes / 1048576).toFixed(1)} Mio`],
      ['Géométries / textures du contexte', `${last.geometries} / ${last.textures}`],
      ['Premier état jouable · chargement', `${fmt(last.firstPlayableMs)} ms · ${fmt(last.loadMs)} ms`],
      ['Salle du robot', estimate?.label ?? '—'],
      ['Rendu logiciel', last.software === null ? 'inconnu' : last.software ? 'oui : ne qualifie rien' : 'non'],
    ];
    nodes.push(el('p', {}, verdict));
    const table = el('table', { className: 'level-engine-table' });
    const body = table.createTBody();
    for (const [label, value] of rows) body.append(el('tr', {}, el('th', { scope: 'row' }, label), el('td', {}, value)));
    nodes.push(table, el('h3', {}, `Historique court (${samples.length} mesures, 2 par seconde)`), history(samples, period));
    if (monitor.worst) {
      const worst = monitor.worst;
      nodes.push(hint(`Pire scénario observé : p95 ${fmt(worst.intervalP95)} ms, ${worst.calls} appels, ${worst.triangles.toLocaleString('fr-FR')} triangles${worst.room ? `, salle « ${report.rooms.find(item => item.id === worst.room)?.label ?? worst.room} »` : ''}.`));
    }
    nodes.push(hint('Mesures de cette machine dans le Lab : elles ne qualifient aucun matériel (docs/03). Un intervalle égal au plafond n’est pas un ralentissement.'));
    return nodes;
  }

  async function reveal(id: string) {
    dialog.close();
    state.highlight = id;
    if (!(await actions.reveal(id))) state.message = 'Élément introuvable dans le document édité.';
  }

  const unsubscribe = monitor.subscribe(() => {
    // While open only; the Mesures tab follows the measures, the others the reports.
    if (dialog.open) render();
  });
  dialog.addEventListener('close', () => { state.message = ''; tooltip.hidden = true; });
  // Ctrl+Z / Ctrl+Y must not reach the 3D view under the modal; Escape closes (native).
  dialog.addEventListener('keydown', event => event.stopPropagation());

  return {
    get open() { return dialog.open; },
    show(tab: MonitorTab = state.tab, focus?: MonitorFocus) {
      state.tab = tab;
      if (focus?.room) { state.room = focus.room; state.scope = 'room'; }
      if (focus?.element) { state.highlight = focus.element; state.scope = 'level'; state.family = 'all'; state.alertsOnly = false; }
      if (!dialog.open) dialog.showModal();
      monitor.analyse(true);
      render();
      // Dependencies and compression are measured when the analysis is asked for, not per edit.
      void monitor.measureExport();
    },
    dispose() {
      unsubscribe();
      if (dialog.open) dialog.close();
      dialog.remove();
    },
  };
}

const fmt = (value: number | null | undefined) => (value === null || value === undefined ? '—' : value.toFixed(1));

/** The p95 interval of the last samples as a static line (redrawn with a new sample only). */
function history(samples: readonly RuntimeSample[], period: number) {
  const width = 320;
  const height = 60;
  const values = samples.map(sample => sample.intervalP95 ?? 0);
  const top = Math.max(period * 1.5, ...values);
  const points = values.map((value, index) => `${(index / Math.max(1, values.length - 1)) * width},${height - (value / top) * height}`).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('class', 'resource-history');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Intervalle p95 : de ${Math.min(...values).toFixed(1)} à ${Math.max(...values).toFixed(1)} ms ; cible ${period.toFixed(1)} ms.`);
  const target = height - (period / top) * height;
  svg.innerHTML = `<line x1="0" x2="${width}" y1="${target}" y2="${target}" class="resource-history-target"/><polyline points="${points}" class="resource-history-line"/>`;
  return svg;
}
