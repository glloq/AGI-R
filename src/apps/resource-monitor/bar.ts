import { categoryLabels } from '../../content/resources/budgets';
import { formatValue } from '../../content/resources/metrics';
import { metricDefinition } from '../../content/resources/budgets';
import { el } from '../dom';
import { icon } from '../icons';
import type { ResourceMonitor } from './monitor';
import { categoryGauges, familyIcon, metricLabel, percentText, profileName, shade, stateLabels, stateMarks } from './ui';

export interface BarActions {
  /** Opens the modal, on a tab and optionally a room or an element. */
  open(tab?: 'summary' | 'elements' | 'measures', focus?: { room?: string; element?: string }): void;
}

/**
 * The permanent line under the Lab's header (docs/51 § 5): one thin bar, the global percentage
 * and the button of the modal. Its popover (§ 6) is built only when shown, from the last report.
 * Redrawn when the monitor publishes a new report, never per frame.
 */
export function mountBar(node: HTMLElement, monitor: ResourceMonitor, actions: BarActions) {
  node.replaceChildren();
  const track = el('button', { type: 'button', className: 'resource-track' });
  track.dataset.resourceTrack = '';
  track.setAttribute('aria-haspopup', 'dialog');
  track.setAttribute('aria-expanded', 'false');
  const fill = el('span', { className: 'resource-fill' });
  track.append(fill);
  const value = el('output', { className: 'resource-value' });
  value.dataset.resourceValue = '';
  const open = el('button', { type: 'button', className: 'icon-button has-icon resource-open', title: 'Analyser et optimiser le niveau' });
  open.innerHTML = icon('gauge');
  open.setAttribute('aria-label', 'Analyser et optimiser le niveau');
  open.dataset.openResources = '';
  open.onclick = () => actions.open('summary');
  const popover = el('div', { className: 'resource-popover', id: 'resource-popover' });
  popover.dataset.resourcePopover = '';
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'Budget du niveau');
  popover.hidden = true;
  track.setAttribute('aria-controls', popover.id);
  node.append(track, value, open, popover);

  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    if (showTimer !== undefined) clearTimeout(showTimer);
    hideTimer = showTimer = undefined;
  };
  function show() {
    clear();
    if (!popover.hidden) return;
    renderPopover();
    popover.hidden = false;
    track.setAttribute('aria-expanded', 'true');
  }
  function hide() {
    clear();
    popover.hidden = true;
    track.setAttribute('aria-expanded', 'false');
  }
  // The pointer may go from the bar to the popover (inside the same line): no gap closes it.
  const lifetime = new AbortController();
  const { signal } = lifetime;
  node.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch') return;
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    showTimer ??= setTimeout(show, 160);
  }, { signal });
  node.addEventListener('pointerleave', () => {
    if (showTimer !== undefined) { clearTimeout(showTimer); showTimer = undefined; }
    hideTimer = setTimeout(hide, 280);
  }, { signal });
  track.onclick = () => (popover.hidden ? show() : hide());
  node.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !popover.hidden) {
      event.stopPropagation();
      hide();
      track.focus();
    }
  }, { signal });
  node.addEventListener('focusout', event => {
    if (!node.contains(event.relatedTarget as Node | null)) hideTimer = setTimeout(hide, 120);
  }, { signal });

  function render() {
    const report = monitor.report;
    const percent = report?.level.summary.percent ?? null;
    const state = shade(report, percent);
    node.dataset.state = state;
    node.dataset.percent = percent === null ? '' : String(Math.round(percent));
    fill.style.width = `${Math.min(100, Math.max(0, percent ?? 0))}%`;
    const partial = report?.level.summary.partial ? '*' : '';
    value.textContent = report ? `${stateMarks[state]} ${percentText(report, percent)}${partial}` : '—';
    const limiting = report?.level.summary.limiting;
    const label = report
      ? `Budget ${profileName(report)} : ${percentText(report, percent)} (${stateLabels[state]})${limiting ? `, limité par ${categoryLabels[limiting]}` : ''}${partial ? ', analyse partielle' : ''}`
      : 'Budget du niveau : aucune salle analysée';
    track.setAttribute('aria-label', `${label}. Détails`);
    track.title = label;
    if (!popover.hidden) renderPopover();
  }

  function renderPopover() {
    const report = monitor.report;
    if (!report) {
      popover.replaceChildren(el('p', { className: 'hint' }, 'Aucune salle à analyser.'));
      return;
    }
    const summary = report.level.summary;
    const worst = report.rooms.find(item => item.id === report.worst);
    const limiting = summary.limiting ? summary.categories[summary.limiting].limiting : undefined;
    const top = limiting ? report.level.metrics.find(item => item.id === limiting)?.contributors.filter(item => item.family !== 'engine').slice(0, 3) ?? [] : [];
    const measured = monitor.samples.at(-1);
    const analyse = el('button', { type: 'button', className: 'resource-primary' }, 'Analyser et optimiser');
    analyse.onclick = () => { hide(); actions.open('summary'); };
    const head = el('div', { className: 'resource-popover-head' },
      el('strong', {}, `Budget niveau — ${profileName(report)}`), el('span', { className: 'resource-popover-percent' }, percentText(report, summary.percent)));
    const lines: Node[] = [head, ...categoryGauges(report.level, report)];
    if (summary.limiting) lines.push(el('p', {}, `Facteur limitant : ${categoryLabels[summary.limiting]}${limiting ? ` — ${metricLabel(limiting)}` : ''}`));
    if (worst && report.hasPlan) {
      const link = el('button', { type: 'button', className: 'resource-link' }, worst.label);
      link.onclick = () => { hide(); actions.open('summary', { room: worst.id }); };
      lines.push(el('p', {}, 'Salle critique : ', link, ` (${percentText(report, worst.summary.percent)})`));
    }
    if (top.length && limiting) {
      const unit = metricDefinition(limiting).unit;
      lines.push(el('ul', { className: 'resource-top' }, ...top.map(item => {
        const link = el('button', { type: 'button', className: 'resource-link' }, item.label);
        link.onclick = () => { hide(); actions.open('elements', { element: item.id }); };
        return el('li', {}, familyIcon(item.family), link, el('span', { className: 'hint' }, formatValue(item.value, unit)));
      })));
    }
    lines.push(el('p', { className: 'hint' }, [
      summary.partial ? 'Analyse partielle (valeurs inconnues).' : 'Estimation statique.',
      measured?.fps != null ? `Mesuré en test : ${measured.fps.toFixed(1)} images/s.` : 'Aucune mesure de test.',
      'Ne garantit aucune cadence.',
    ].join(' ')));
    lines.push(analyse);
    popover.replaceChildren(...lines);
  }

  const unsubscribe = monitor.subscribe(render);
  render();
  return {
    hide,
    dispose() {
      clear();
      lifetime.abort();
      unsubscribe();
      node.replaceChildren();
    },
  };
}
