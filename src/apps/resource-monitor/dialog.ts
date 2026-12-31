import {
  categoryPlain, designProfileCodes, designProfileHints, designProfileLabels, designProfiles, metricDefinition, METRICS, resourceCategories,
  type DesignProfile, type MetricId, type ResourceCategory,
} from '../../content/resources/budgets';
import { againstBudget, valueText, verdictOf } from '../../content/resources/verdict';
import { adviceLabels, type ElementRow, type OptimizationAction, type ResourceReport, type ScopeReport } from '../../content/resources/analysis';
import { elementShare, formatPercent, formatValue, type ElementFamily, type UsageState } from '../../content/resources/metrics';
import { planBounds, roomAt } from '../../content/floor-plan';
import type { FloorPlan } from '../../content/room';
import { drawPlan } from '../plan/render';
import { fitView, panBy, toGround, zoomAt, type PlanView } from '../plan/view';
import { planCorner } from '../plan/plan-corner';
import { el, field, hint, tabStep } from '../dom';
import type { ResourceMonitor, RuntimeSample } from './monitor';
import {
  categoryGauges, familyIcon, limitGauges, familyLabels, metricLine, metricPercent, percentText, profileFull, provenanceLabels, shade, stateLabels, stateMarks,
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
/** Rows shown first in « Éléments »: the heaviest; « Voir tout » shows the others. */
const TOP = 10;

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
  close.dataset.close = '';
  close.onclick = () => dialog.close();
  const state = {
    tab: 'summary' as MonitorTab,
    room: undefined as string | undefined,
    planCategory: 'all' as 'all' | ResourceCategory,
    scope: 'level' as 'level' | 'room' | 'global',
    family: 'all' as 'all' | ElementFamily,
    alertsOnly: false,
    /** « Plus de filtres » unfolded: kept when a report redraws the list. */
    moreOpen: false,
    metric: undefined as MetricId | undefined,
    /** « Voir tout » in Éléments. */
    all: false,
    /** The profile choice is unfolded (« Changer »). */
    profileOpen: false,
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
  // Zoom and fit: the same corner as every plan of the Lab (greg 2026-12-13); the map shows the whole level.
  const corner = planCorner({
    storey: () => undefined,
    zoom: factor => { if (view) { view = zoomAt(view, size(), factor, size().width / 2, size().height / 2); drawMap(); } },
    fit: () => { view = undefined; drawMap(); },
  });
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
    canvas.setAttribute('aria-label', `Plan des pièces colorées selon leur consommation (${state.planCategory === 'all' ? 'globale' : categoryPlain[state.planCategory]}).`);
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
      ...resourceCategories.map(category => el('div', {}, `${categoryPlain[category]} : ${formatPercent(item.summary.categories[category].percent)}`)),
      el('div', { className: 'hint' }, item.rooms.length > 1 ? `Comptée avec ce qu’on voit par ses portes : ${item.rooms.filter(room => room !== item.id).map(room => report.rooms.find(entry => entry.id === room)?.label ?? room).join(', ')}` : 'Aucune pièce voisine visible'),
      el('div', { className: 'hint' }, 'Clic : ce qui coûte dans cette pièce.'),
    );
  });
  canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; });
  canvas.addEventListener('pointerup', event => {
    const moved = drag?.moved;
    drag = undefined;
    if (moved) return;
    // A room of the map opens what costs in it (Éléments, that room).
    const id = roomUnder(event);
    if (!id) return;
    tooltip.hidden = true;
    showElements(id);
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
    heading.textContent = 'Ressources du niveau';
    if (!report) {
      panel.replaceChildren(hint('Aucune pièce à analyser : ouvrez ou créez une scène.'));
      return;
    }
    const scroll = panel.scrollTop;
    if (state.tab === 'measures') {
      // The diagnostic's section is left where it is; only what precedes it is rebuilt.
      const kept = refreshPhysics() ? [measuresBody, physicsSection] : [measuresBody];
      if (panel.childNodes.length !== kept.length || kept.some((node, index) => panel.childNodes[index] !== node)) panel.replaceChildren(...kept);
      measuresBody.replaceChildren(...measures(report));
    } else panel.replaceChildren(...(state.tab === 'summary' ? summary(report) : elements(report)));
    panel.scrollTop = scroll;
    if (state.tab === 'summary') requestAnimationFrame(drawMap);
  }

  function profileSelect(report: ResourceReport) {
    const select = el('select', {}, ...designProfiles.map(profile => new Option(
      profile === 'free' ? 'Libre — sans limite' : `${designProfileLabels[profile]} — ${designProfileCodes[profile]}`, profile)));
    select.dataset.resourceProfile = '';
    select.value = report.profile;
    select.onchange = () => {
      const chosen = select.value as DesignProfile;
      if (actions.commitProfile(chosen)) {
        monitor.preview = undefined;
        state.message = `Machine visée « ${designProfileLabels[chosen]} » enregistrée dans le niveau (Ctrl+Z pour revenir).`;
      } else {
        monitor.preview = chosen;
        state.message = 'Aperçu seulement : passez en « Éditer » pour enregistrer ce choix dans le niveau.';
      }
      monitor.analyse(true);
    };
    return select;
  }

  /** Opens the Éléments tab on a room (or the level) and a metric. */
  function showElements(room: string | undefined, metric?: MetricId) {
    state.tab = 'elements';
    state.scope = room ? 'room' : 'level';
    state.room = room;
    if (metric) state.metric = metric;
    state.all = false;
    render();
  }

  // Synthèse (docs/51 § 8): the verdict and its action first, then the gauges, the map, what to
  // do; every figure that is not needed to decide is folded in « Détails techniques ».
  function summary(report: ResourceReport): Node[] {
    const level = report.level;
    const verdict = verdictOf(report);
    const levelState = shade(report, level.summary.percent);
    const where = verdict.room ? report.rooms.find(item => item.id === verdict.room) : undefined;
    const look = el('button', { type: 'button', className: 'resource-primary' },
      where && report.hasPlan ? `Voir ce qui coûte dans « ${where.label} »` : 'Voir ce qui coûte');
    look.dataset.resourceLook = '';
    look.onclick = () => showElements(where && report.hasPlan ? where.id : undefined, verdict.metric);
    const change = el('button', { type: 'button', className: 'resource-link' }, state.profileOpen ? 'Masquer' : 'Changer');
    change.dataset.resourceChangeProfile = '';
    change.setAttribute('aria-expanded', String(state.profileOpen));
    change.onclick = () => { state.profileOpen = !state.profileOpen; render(); };
    const box = el('div', { className: 'resource-verdict-box' },
      el('p', { className: 'resource-verdict-head' }, el('span', { className: 'resource-verdict-percent' }, `${stateMarks[levelState]} ${percentText(report, level.summary.percent)}${level.summary.partial ? '*' : ''}`),
        ' ', el('span', {}, stateLabels[levelState])),
      el('p', { className: 'resource-verdict' }, verdict.detail),
      el('p', { className: 'resource-verdict-actions' }, look),
      el('p', { className: 'hint' }, `Machine visée : ${profileFull(report)} · `, change));
    box.dataset.state = levelState;
    box.dataset.resourceVerdict = '';
    const nodes: Node[] = [box];
    if (state.profileOpen) {
      nodes.push(el('div', { className: 'resource-profile' }, field('Machine visée par ce niveau', profileSelect(report)),
        hint(designProfileHints[report.profile]),
        hint('Ce choix ne change rien au niveau : seulement les limites auxquelles il est comparé. Ce n’est pas le réglage graphique du joueur.')));
    }
    if (state.message) nodes.push(el('p', { className: 'resource-message' }, state.message));
    nodes.push(el('h3', {}, 'Limites du niveau'), limitGauges(report), hint('Une vue : une pièce et ce que montrent ses ouvertures sans porte.'),
      el('h3', {}, 'Par famille'), el('div', { className: 'resource-gauges' }, ...categoryGauges(level, report)));

    // The map of the rooms, or their list without a plan (no plan is invented).
    if (report.hasPlan && actions.plan()) {
      const filter = el('select', {}, new Option('Tout', 'all'), ...resourceCategories.map(category => new Option(categoryPlain[category], category)));
      filter.value = state.planCategory;
      filter.dataset.resourcePlanFilter = '';
      filter.onchange = () => { state.planCategory = filter.value as typeof state.planCategory; drawMap(); };
      nodes.push(el('h3', {}, 'Carte des pièces'),
        el('div', { className: 'resource-toolbar' }, field('Colorer selon', filter),
          el('span', { className: 'hint' }, 'Survol : détail · clic : ce qui coûte dans le niveau · glisser, molette : déplacer, zoomer.')),
        el('div', { className: 'resource-plan-wrap' }, canvas, tooltip, corner.element),
        legend());
    } else {
      nodes.push(el('h3', {}, 'Pièce'), el('ul', { className: 'resource-rooms' }, ...report.rooms.map(item => {
        const open = el('button', { type: 'button', className: 'resource-link' }, item.label);
        open.onclick = () => showElements(undefined);
        return el('li', {}, open, ` — ${stateMarks[shade(report, item.summary.percent)]} ${percentText(report, item.summary.percent)}`);
      })), hint('Niveau sans plan d’étage : il est analysé comme une seule pièce.'));
    }
    nodes.push(el('h3', {}, 'À faire'), todo(report));

    // Everything else, folded: alerts, all the metrics, the export, the monitor's own cost.
    const alerts = report.alerts.filter(alert => alert.severity === 'warning');
    const exportMetric = level.metrics.find(item => item.id === 'export.size')!;
    const last = monitor.samples.at(-1);
    const details = el('details', { className: 'resource-details' }, el('summary', {}, `Détails techniques${alerts.length ? ` · ${alerts.length} alerte(s)` : ''}`),
      el('h4', {}, `Alertes (${alerts.length})`),
      alerts.length ? el('ul', { className: 'level-issues' }, ...alerts.slice(0, 8).map(alert => {
        const item = el('li', {}, el('span', { className: 'level-severity' }, 'Avertissement'), ` ${alert.text}`);
        item.dataset.severity = 'warning';
        return item;
      })) : hint('Aucun dépassement.'),
      el('h4', {}, 'Toutes les valeurs'), metricsTable(level, report),
      hint('Survolez un nom pour sa méthode. « ≈ » : estimation. « inconnu » n’est jamais 0.'),
      hint(`Poids à télécharger : ${valueText(exportMetric)} (${provenanceLabels[exportMetric.provenance]}).`),
      hint(last ? `Mesuré dans le Lab à ${last.fps?.toFixed(1) ?? '—'} images/s sur cette machine — NON QUALIFIÉ matériel (page Benchmark).` : 'Estimation à partir du niveau, aucune mesure — NON QUALIFIÉ matériel.'),
      hint(`Seuils v${report.budgetsVersion}, analyse en ${monitor.cost.lastMs.toFixed(1)} ms (recensement de la scène ${monitor.cost.censusMs.toFixed(1)} ms) ; ${monitor.cost.analyses} analyse(s) depuis l’ouverture du Lab.`));
    details.dataset.resourceDetails = '';
    nodes.push(details);
    return nodes;
  }

  /**
   * Diagnostics of the movement (ADR 0132): a layer drawn over the view and its read-out, kept on
   * after the modal closes. Read while shown only: nothing is computed otherwise.
   *
   * The section stays in the page between renders, like the plan: « Mesures » is rebuilt at each
   * measure (twice a second during a test), and a button replaced between press and release never
   * gets its click — on a machine too slow to click within half a second, never at all.
   */
  const physicsToggle = el('button', { type: 'button', className: 'resource-toggle' });
  physicsToggle.dataset.physicsDebug = '';
  physicsToggle.title = 'Dessine dans la vue les appuis des chenilles (vert portés, rouge dans le vide), le polygone d’appui, le centre de gravité, la vitesse demandée et la vitesse réelle, les blocs éveillés.';
  physicsToggle.onclick = () => monitor.showPhysics(!monitor.physics?.shown());
  const physicsReading = el('pre', { className: 'physics-reading' });
  physicsReading.dataset.physicsReading = '';
  const physicsSection = el('div', {}, el('h4', {}, 'Physique du déplacement'),
    el('p', {}, physicsToggle, ' ', el('span', { className: 'hint' }, 'Reste affiché dans la vue après la fermeture de cette fenêtre.')), physicsReading);
  /** What changes at each measure, before the section above. */
  const measuresBody = el('div', {});

  /** Brings the section up to date in place; false when the session offers no diagnostic. */
  function refreshPhysics() {
    const physics = monitor.physics;
    if (!physics) return false;
    const shown = physics.shown();
    const label = shown ? 'Masquer le diagnostic physique' : 'Afficher le diagnostic physique';
    if (physicsToggle.textContent !== label) physicsToggle.textContent = label;
    if (physicsToggle.getAttribute('aria-pressed') !== String(shown)) physicsToggle.setAttribute('aria-pressed', String(shown));
    const reading = shown ? physics.reading() : '';
    if (physicsReading.textContent !== reading) physicsReading.textContent = reading;
    physicsReading.hidden = !reading;
    return true;
  }

  /** What the colours and marks of the map mean (colour is never the only sign). */
  function legend() {
    const item = (state: UsageState, text: string) => {
      const node = el('span', { className: 'resource-legend-item' }, el('i', { className: 'resource-legend-swatch' }), `${stateMarks[state]} ${text}`);
      node.dataset.state = state;
      return node;
    };
    return el('p', { className: 'resource-legend' }, item('optimal', 'moins de 70 %'), item('watch', '70 à 85 %'), item('near', '85 à 100 %'), item('over', 'dépassé'),
      el('span', { className: 'resource-legend-item' }, '┄ pièce la plus chargée'));
  }

  /**
   * The recommendations an author can act on, each with what it would change; puzzle elements are
   * not « to do »: they are counted apart, never reduced.
   */
  function todo(report: ResourceReport) {
    const actionable = report.recommendations.filter(item => item.kind !== 'forbidden');
    const kept = report.recommendations.filter(item => item.kind === 'forbidden');
    if (!actionable.length) {
      return el('div', {}, hint(report.recommendations.length
        ? `Rien à faire automatiquement. ${kept.length} élément(s) d’énigme pèsent mais restent tels quels (jamais réduits).`
        : 'Rien à faire : aucune ressource au-delà de 70 % de son budget.'));
    }
    const list = el('ul', { className: 'resource-advice' }, ...actionable.slice(0, 5).map(item => {
      const row = el('li', {}, familyIcon(item.family), el('strong', {}, item.label), el('span', { className: 'resource-kind' }, adviceLabels[item.kind]),
        el('span', { className: 'resource-advice-text' }, item.text));
      row.dataset.kind = item.kind;
      const open = el('button', { type: 'button', className: 'resource-link' }, 'Ouvrir');
      open.onclick = () => void reveal(item.element);
      const buttons = el('span', { className: 'resource-advice-actions' }, open);
      if (item.action) {
        const tried = monitor.tryOptimization(item.action);
        const before = report.level.summary.percent;
        const after = tried?.level.summary.percent ?? null;
        if (tried) buttons.prepend(el('span', { className: 'resource-gain' }, `Budget : ${percentText(report, before)} → ${percentText(tried, after)}`));
        const apply = el('button', { type: 'button' }, 'Appliquer');
        apply.dataset.resourceApply = item.element;
        apply.disabled = !actions.editing() || !tried;
        apply.title = actions.editing() ? 'Modifie le niveau par l’éditeur : Ctrl+Z pour revenir.' : 'Passez en « Éditer » pour appliquer.';
        apply.onclick = () => {
          if (!actions.apply(item.action!)) {
            state.message = 'Optimisation refusée.';
            render();
            return;
          }
          const now = monitor.analyse(true);
          state.message = `Appliqué : budget ${percentText(report, before)} → ${percentText(now, now?.level.summary.percent ?? null)} (Ctrl+Z pour revenir).`;
          render();
        };
        buttons.append(apply);
      }
      row.append(buttons);
      return row;
    }));
    return el('div', {}, list, ...(kept.length ? [hint(`${kept.length} élément(s) d’énigme pèsent aussi : gardés tels quels, jamais réduits.`)] : []));
  }

  function metricsTable(scope: ScopeReport, report: ResourceReport) {
    const table = el('table', { className: 'level-engine-table resource-metrics' });
    table.createTHead().append(el('tr', {}, ...['Ressource', 'Valeur / limite', 'Utilisation', 'Contrat docs/03', 'Source'].map(text => el('th', { scope: 'col' }, text))));
    const body = table.createTBody();
    for (const metric of scope.metrics) {
      const definition = metricDefinition(metric.id);
      const percent = metricPercent(metric);
      const row = el('tr', {}, el('th', { scope: 'row', title: `${definition.label} — ${definition.method}` }, definition.plain), el('td', {}, metricLine(metric)),
        el('td', {}, percent === null ? (metric.budget === undefined ? 'info' : '—') : `${formatPercent(percent)} ${stateLabels[shade(report, percent)]}`),
        el('td', {}, metric.contract === undefined ? '—' : formatValue(metric.contract, definition.unit)),
        el('td', { title: metric.note ?? definition.method }, `${provenanceLabels[metric.provenance]}${metric.note ? ' *' : ''}`));
      row.dataset.metric = metric.id;
      row.dataset.state = percent === null ? 'unknown' : shade(report, percent);
      body.append(row);
    }
    return table;
  }

  function filteredRows(report: ResourceReport, metric: MetricId) {
    const alertMetrics = new Set(report.alerts.flatMap(alert => alert.metric ? [alert.metric] : []));
    return report.elements.filter(row => {
      if (state.scope === 'room' && state.room && !row.rooms.includes(state.room)) return false;
      if (state.scope === 'global' && row.rooms.length) return false;
      if (state.family !== 'all' && row.family !== state.family) return false;
      if (state.alertsOnly && !Object.keys(row.values).some(id => alertMetrics.has(id as MetricId))) return false;
      return row.values[metric] !== undefined;
    }).sort((a, b) => (b.values[metric] ?? 0) - (a.values[metric] ?? 0));
  }

  // Éléments: four columns, the ten heaviest first for the resource that limits the level.
  function elements(report: ResourceReport): Node[] {
    const level = report.level;
    const defaultMetric = verdictOf(report).metric ?? 'gpu.triangles';
    const metricId = state.metric ?? defaultMetric;
    const metricSelect = el('select', {}, ...resourceCategories.map(category => {
      const group = document.createElement('optgroup');
      group.label = categoryPlain[category];
      group.append(...METRICS.filter(item => item.category === category).map(item => new Option(item.plain, item.id)));
      return group;
    }));
    metricSelect.value = metricId;
    metricSelect.dataset.resourceMetric = '';
    metricSelect.onchange = () => { state.metric = metricSelect.value as MetricId; state.all = false; render(); };
    const scope = el('select', {}, new Option('Tout le niveau', 'level'), ...report.rooms.filter(() => report.hasPlan).map(item => new Option(`Pièce « ${item.label} »`, `room:${item.id}`)), new Option('Robot et moteur', 'global'));
    scope.value = state.scope === 'room' && state.room ? `room:${state.room}` : state.scope === 'room' ? 'level' : state.scope;
    scope.dataset.resourceScope = '';
    scope.onchange = () => {
      const value = scope.value;
      if (value.startsWith('room:')) { state.scope = 'room'; state.room = value.slice(5); } else state.scope = value as 'level' | 'global';
      state.all = false;
      render();
    };
    const families = [...new Set(report.elements.map(row => row.family))].sort();
    const family = el('select', {}, new Option('Toutes', 'all'), ...families.map(item => new Option(familyLabels[item], item)));
    family.value = state.family;
    family.onchange = () => { state.family = family.value as typeof state.family; state.all = false; render(); };
    const alerts = el('input', { type: 'checkbox', checked: state.alertsOnly });
    alerts.onchange = () => { state.alertsOnly = alerts.checked; state.all = false; render(); };
    const more: HTMLDetailsElement = el('details', { className: 'resource-more-filters' }, el('summary', { onclick: () => { state.moreOpen = !more.open; } }, 'Plus de filtres'),
      el('div', { className: 'resource-toolbar' }, field('Type d’objet', family), el('label', { className: 'inline' }, alerts, ' Seulement ce qui dépasse')));
    more.open = state.moreOpen || state.family !== 'all' || state.alertsOnly;
    const chosen = metricSelect.value as MetricId;
    const definition = metricDefinition(chosen);
    const scopeReport = (state.scope === 'room' && state.room ? report.rooms.find(item => item.id === state.room) : undefined) ?? level;
    const metric = scopeReport.metrics.find(item => item.id === chosen) ?? level.metrics.find(item => item.id === chosen);
    const rows = filteredRows(report, chosen);
    // The highlighted element is always shown, even past the first ten.
    const highlighted = state.highlight ? rows.findIndex(row => row.id === state.highlight) : -1;
    const count = state.all ? rows.length : Math.max(TOP, highlighted + 1);
    const shown = rows.slice(0, count);
    const table = el('table', { className: 'level-engine-table resource-elements' });
    table.createTHead().append(el('tr', {}, ...['Objet', 'Pièce', `Part du budget (${definition.plain.toLowerCase()})`, ''].map(text => el('th', { scope: 'col' }, text))));
    const body = table.createTBody();
    const advice = new Map(report.recommendations.map(item => [item.element, item]));
    for (const row of shown) {
      const value = row.values[chosen] ?? 0;
      const percent = elementShare(value, metric, row.family);
      const open = el('button', { type: 'button', className: 'resource-link' }, 'Ouvrir');
      open.disabled = row.id.includes(':') || row.family === 'robot' || row.family === 'engine';
      open.onclick = () => void reveal(row.id);
      const tip = advice.get(row.id);
      const name = el('th', { scope: 'row' }, el('span', { className: 'resource-element-name' }, familyIcon(row.family), row.label,
        row.critical ? el('span', { className: 'resource-kind', title: 'Élément d’énigme : jamais réduit automatiquement' }, 'énigme') : '',
        row.shared ? el('span', { className: 'resource-kind', title: 'Sa forme ou sa texture sert aussi ailleurs : comptée une fois en mémoire' }, 'partagée') : ''),
        ...(tip ? [el('span', { className: 'resource-element-tip' }, tip.text)] : []));
      const bar = el('span', { className: 'resource-share-track' }, el('span', { className: 'resource-share-fill' }));
      (bar.firstChild as HTMLElement).style.width = `${Math.min(100, Math.max(0, percent ?? 0))}%`;
      const share = el('td', { className: 'resource-share' },
        el('span', {}, `${row.estimated ? '≈ ' : ''}${formatValue(value, definition.unit)}`), bar,
        el('span', { className: 'hint' }, percent === null ? (row.family === 'robot' && metric?.empty ? 'compris' : '') : formatPercent(percent)));
      const tr = el('tr', {}, name, el('td', {}, roomNames(report, row)), share, el('td', {}, open));
      tr.dataset.element = row.id;
      if (state.highlight === row.id) tr.dataset.highlight = 'true';
      body.append(tr);
    }
    const nodes: Node[] = [
      el('div', { className: 'resource-toolbar' }, field('Où', scope), field('Classer par', metricSelect)),
      more,
      el('p', { className: 'hint', title: definition.method }, `${definition.plain}, ${scopeReport === level ? 'tout le niveau' : `« ${scopeReport.label} » et ses voisines`} : ${metric ? againstBudget(metric) : '—'}.`),
      rows.length ? table : hint('Aucun objet pour ces filtres.'),
    ];
    if (rows.length > shown.length) {
      const all = el('button', { type: 'button' }, `Voir tout (${rows.length})`);
      all.dataset.resourceAll = '';
      all.onclick = () => { state.all = true; render(); };
      nodes.push(all);
    }
    if (state.highlight) requestAnimationFrame(() => panel.querySelector(`[data-highlight="true"]`)?.scrollIntoView({ block: 'center' }));
    return nodes;
  }

  const roomNames = (report: ResourceReport, row: ElementRow) => (row.rooms.length
    ? row.rooms.map(id => report.rooms.find(item => item.id === id)?.label ?? id).join(', ')
    : 'Partout');

  // Mesures: the verdict of the test and three figures; the rest folded.
  function measures(report: ResourceReport): Node[] {
    const samples = monitor.samples;
    const last = samples.at(-1);
    const testButton = el('button', { type: 'button', className: 'resource-primary' }, 'Tester les performances');
    testButton.dataset.resourceTest = '';
    testButton.onclick = () => {
      monitor.resetMeasures();
      actions.test();
      state.message = 'Test lancé : jouez le niveau ; les mesures arrivent deux fois par seconde.';
      render();
    };
    const nodes: Node[] = [
      el('p', {}, testButton, ' ', el('span', { className: 'hint' }, 'Joue le niveau avec le moteur du joueur, sans les outils du Lab.')),
      ...(state.message ? [el('p', { className: 'resource-message' }, state.message)] : []),
    ];
    if (!last) {
      nodes.push(hint('Aucune mesure pour l’instant : lancez « Tester les performances » (ou « Tester » dans l’en-tête).'));
      return nodes;
    }
    const target = last.targetFps;
    const period = 1000 / target;
    const capped = last.fps !== null && last.fps >= target - 0.5 && (last.cpuP95 ?? Infinity) < period * 0.9;
    const slow = last.intervalP95 !== null && last.intervalP95 > period * 1.1;
    const robotRoom = last.room ? report.rooms.find(item => item.id === last.room) : undefined;
    const where = robotRoom && report.hasPlan ? ` dans « ${robotRoom.label} »` : '';
    const verdict = capped ? `Cadence tenue${where} : ${target} images/s, le moteur a de la marge.`
      : slow ? `Ralentissement${where} : ${fmt(last.fps)} images/s pour ${target} visées.`
        : `Cadence dans la cible${where}.`;
    const verdictNode = el('p', { className: 'resource-verdict resource-verdict-big' }, verdict);
    verdictNode.dataset.state = slow ? 'over' : 'optimal';
    const estimate = robotRoom ?? report.rooms[0];
    const estimated = estimate?.metrics.find(item => item.id === 'gpu.draw-calls');
    const figure = (label: string, value: string, detail: string) => el('div', { className: 'resource-figure' },
      el('span', { className: 'resource-figure-value' }, value), el('span', { className: 'resource-figure-label' }, label), el('span', { className: 'hint' }, detail));
    nodes.push(verdictNode, el('div', { className: 'resource-figures' },
      figure('images par seconde', fmt(last.fps), `cible ${target}`),
      figure('pire intervalle (p95)', `${fmt(last.intervalP95)} ms`, `visé ${period.toFixed(1)} ms`),
      figure('objets dessinés', String(last.calls), estimated?.value != null ? `≈ ${estimated.value} estimés avant regroupement` : 'mesurés')));
    const rows: [string, string][] = [
      ['Intervalles p50 / p95 / p99', `${fmt(last.intervalP50)} / ${fmt(last.intervalP95)} / ${fmt(last.intervalP99)} ms`],
      ['Travail CPU du rendu, p95', `${fmt(last.cpuP95)} ms`],
      ['Temps GPU', 'indisponible ici (page Benchmark seulement)'],
      ['Triangles dessinés', `${last.triangles.toLocaleString('fr-FR')} mesurés · ${estimate?.metrics.find(item => item.id === 'gpu.triangles')?.value?.toLocaleString('fr-FR') ?? '—'} estimés (en moyenne sur un tour)`],
      ['Textures résidentes (estimation)', `${(last.textureBytes / 1048576).toFixed(1)} Mio`],
      ['Géométries / textures du contexte', `${last.geometries} / ${last.textures}`],
      ['Premier état jouable · chargement', `${fmt(last.firstPlayableMs)} ms · ${fmt(last.loadMs)} ms`],
      ['Rendu logiciel', last.software === null ? 'inconnu' : last.software ? 'oui : ne qualifie rien' : 'non'],
    ];
    const table = el('table', { className: 'level-engine-table' });
    const body = table.createTBody();
    for (const [label, value] of rows) body.append(el('tr', {}, el('th', { scope: 'row' }, label), el('td', {}, value)));
    const details = el('details', { className: 'resource-details' }, el('summary', {}, 'Détails des mesures'), table,
      el('h4', {}, `Historique court (${samples.length} mesures, 2 par seconde)`), history(samples, period),
      ...(monitor.worst ? [hint(`Pire moment observé : p95 ${fmt(monitor.worst.intervalP95)} ms, ${monitor.worst.calls} objets dessinés, ${monitor.worst.triangles.toLocaleString('fr-FR')} triangles${monitor.worst.room ? `, pièce « ${report.rooms.find(item => item.id === monitor.worst!.room)?.label ?? monitor.worst.room} »` : ''}.`)] : []),
      hint('Mesures de cette machine dans le Lab : elles ne qualifient aucun matériel (docs/03, page Benchmark). Un intervalle égal au plafond n’est pas un ralentissement.'));
    nodes.push(details);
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
      if (focus?.element) {
        state.highlight = focus.element;
        if (!focus.room) state.scope = 'level';
        state.family = 'all';
        state.alertsOnly = false;
      }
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
