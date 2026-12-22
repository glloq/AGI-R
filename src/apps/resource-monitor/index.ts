import './resource-monitor.css';
import { applyOptimization } from '../../content/resources/analysis';
import { designProfileLabels, type DesignProfile } from '../../content/resources/budgets';
import { elementCost, impactText, verdictOf } from '../../content/resources/verdict';
import { sceneCensus, type CensusRoots } from '../../rendering/resource-census';
import { formatValue, stateLabels } from '../../content/resources/metrics';
import type { Entity, Room } from '../../content/room';
import { el, hint } from '../dom';
import { mountBar } from './bar';
import { createDialog, type MonitorFocus, type MonitorTab } from './dialog';
import { ResourceMonitor, type MonitorSources } from './monitor';
import { percentText, shade, stateMarks } from './ui';

/** The part of the 3D editor the monitor uses: its document and its undoable commits. */
interface EditorLike {
  readonly editing: boolean;
  readonly document: Room | undefined;
  readonly selection: { readonly id: string } | undefined;
  commit(candidate: unknown, id?: string): boolean;
}

export interface ResourceMonitorHost {
  readonly sources: MonitorSources;
  /** The editor once its tools are loaded (undefined before « Éditer »). */
  editor(): EditorLike | undefined;
  /** Loads the editing tools if needed and shows an element in them. */
  reveal(id: string): Promise<boolean>;
  /** Leaves edit mode to play the level in the Lab (the player's runtime). */
  test(): void;
}

/**
 * The Resource Monitor of the Lab (docs/51, ADR 0095): a permanent bar under the header, its
 * popover, one modal and a check before the export. Loaded by the Lab only, in its own chunk: the
 * Player never imports it (docs/51 § 12). Returns its refresh, opening and disposal.
 */
export function mountResourceMonitor(host: HTMLElement, stage: HTMLElement, lab: ResourceMonitorHost) {
  const monitor = new ResourceMonitor(lab.sources);
  const editable = () => {
    const editor = lab.editor();
    return editor?.editing && editor.document ? editor : undefined;
  };
  let dialog: ReturnType<typeof createDialog> | undefined;
  const open = (tab?: MonitorTab, focus?: MonitorFocus) => {
    dialog ??= createDialog(host, monitor, {
      editing: () => Boolean(editable()),
      commitProfile: (profile: DesignProfile) => {
        const editor = editable();
        if (!editor) return false;
        const room = editor.document!;
        return editor.commit({ ...room, settings: { ...room.settings, resources: { target: profile } } });
      },
      apply: action => {
        const editor = editable();
        const next = editor ? applyOptimization(editor.document!, action) : undefined;
        return Boolean(editor && next && editor.commit(next));
      },
      reveal: lab.reveal,
      test: lab.test,
      plan: () => lab.sources.room()?.floorPlan,
    });
    dialog.show(tab, focus);
  };
  const bar = mountBar(host.querySelector<HTMLElement>('[data-resource-bar]')!, monitor, { open });

  const lifetime = new AbortController();
  const { signal } = lifetime;
  // Measures of the running engine (2 Hz while it draws); a changed room or view is analysed.
  stage.addEventListener('diagnostic', () => {
    monitor.record();
    monitor.invalidate();
    renderPhysics();
  }, { signal });
  // Read-out of the movement's debug layer (ADR 0132), over the view: written at the pace of the
  // diagnostics (2 Hz), and only while the layer is shown.
  let readout: HTMLElement | undefined;
  function renderPhysics() {
    const physics = lab.sources.physics;
    const text = physics?.shown() ? physics.reading() : '';
    if (!physics?.shown()) {
      readout?.remove();
      readout = undefined;
      return;
    }
    if (!readout) {
      readout = el('pre', { className: 'physics-readout' });
      readout.dataset.physicsReadout = '';
      stage.append(readout);
    }
    if (readout.textContent !== text) readout.textContent = text;
  }
  const unsubscribePhysics = monitor.subscribe(renderPhysics);

  // Before the export (docs/51 § 11): a compact report, and a conscious confirmation of a level
  // over its design budget. Technical refusals of the export stay where they are.
  const exportDialog = host.querySelector<HTMLDialogElement>('[data-export]');
  const exportReport = host.querySelector<HTMLElement>('[data-resource-export]');
  const gameExport = host.querySelector<HTMLButtonElement>('[data-room-game-export]');
  let acknowledged = false;
  const gameLabel = gameExport?.textContent ?? '';
  function renderExport() {
    const report = monitor.report;
    if (!exportReport) return;
    if (!report) {
      exportReport.replaceChildren();
      return;
    }
    const summary = report.level.summary;
    const state = shade(report, summary.percent);
    const size = report.level.metrics.find(item => item.id === 'export.size')!;
    const warnings = report.alerts.filter(alert => alert.severity === 'warning');
    exportReport.dataset.state = state;
    const analyse = el('button', { type: 'button', className: 'resource-link' }, 'Analyser et optimiser');
    analyse.onclick = () => { exportDialog?.close(); open('summary'); };
    exportReport.replaceChildren(
      el('p', {}, el('strong', {}, `Budget « ${designProfileLabels[report.profile]} » : ${stateMarks[state]} ${percentText(report, summary.percent)} (${stateLabels[state]})`)),
      el('p', {}, verdictOf(report).text),
      hint(`Poids à télécharger ${size.provenance === 'measured' ? 'mesuré' : 'estimé'} : ${formatValue(size.value, 'MB')} · ${warnings.length} alerte(s) technique(s) · ${monitor.samples.length ? 'mesures de test disponibles' : 'aucune mesure de test'}${summary.partial ? ' · analyse partielle' : ''}.`),
      el('p', {}, analyse),
    );
  }
  exportDialog?.addEventListener('close', () => {
    acknowledged = false;
    if (gameExport) gameExport.textContent = gameLabel;
  }, { signal });
  host.querySelector<HTMLButtonElement>('[data-open-export]')?.addEventListener('click', () => {
    monitor.analyse(true);
    renderExport();
    void monitor.measureExport().then(renderExport);
  }, { signal });
  // A level over its design budget: the first click warns, the second exports (Libre: never).
  // Caught on the dialog, before the button's own handler (capture phase of an ancestor).
  exportDialog?.addEventListener('click', event => {
    const report = monitor.report;
    if (!gameExport || event.target !== gameExport) return;
    if (acknowledged || !report || shade(report, report.level.summary.percent) !== 'over') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    acknowledged = true;
    gameExport.textContent = 'Exporter malgré le dépassement';
    exportReport?.prepend(el('p', { className: 'resource-message' }, 'Le niveau dépasse son budget de conception. L’export reste possible : cliquez encore pour confirmer.'));
  }, { capture: true, signal });

  // The inspector (docs/51 § 9): the cost of the selected object in one line, and a way to its row.
  const costLine = host.querySelector<HTMLElement>('[data-resource-cost]');
  function renderCost() {
    if (!costLine) return;
    const id = editable()?.selection?.id;
    const report = monitor.report;
    const cost = id && report ? elementCost(report, id) : undefined;
    if (!id || !cost) {
      costLine.hidden = true;
      costLine.replaceChildren();
      return;
    }
    const element = report!.elements.find(row => row.id === id);
    const see = el('button', { type: 'button', className: 'resource-link' }, 'Voir');
    see.title = 'Ce qui coûte autour de cet objet (Analyser et optimiser)';
    see.onclick = () => open('elements', { element: id, ...(element?.rooms[0] ? { room: element.rooms[0] } : {}) });
    costLine.hidden = false;
    costLine.dataset.state = cost.percent === null ? 'unknown' : cost.percent >= 25 ? 'watch' : 'optimal';
    costLine.title = cost.text;
    costLine.replaceChildren(el('span', {}, cost.short ?? cost.text), ' ', see);
  }
  const unsubscribeCost = monitor.subscribe(renderCost);

  monitor.analyse();
  return {
    monitor,
    /** The document, the selection, the session or the scene changed: analysed again shortly. */
    refresh: () => {
      monitor.invalidate();
      renderCost();
    },
    /** What adding entities would cost, in one line (catalogue); their objects are never drawn. */
    impact(entities: readonly Entity[], roots: CensusRoots, label: string) {
      const value = monitor.impact(entities, sceneCensus(roots));
      return value ? impactText(label, value) : undefined;
    },
    open,
    dispose() {
      unsubscribeCost();
      unsubscribePhysics();
      readout?.remove();
      if (costLine) costLine.hidden = true;
      lifetime.abort();
      bar.dispose();
      dialog?.dispose();
      monitor.dispose();
      exportReport?.replaceChildren();
    },
  };
}

export type ResourceMonitorHandle = ReturnType<typeof mountResourceMonitor>;
