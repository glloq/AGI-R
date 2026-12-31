import { categoryPlain } from '../../content/resources/budgets';
import { limitLines, valueText, verdictOf } from '../../content/resources/verdict';
import { el } from '../dom';
import { icon } from '../icons';
import type { ResourceMonitor } from './monitor';
import { familyIcon, limitGauges, percentText, profileName, shade, stateLabels, stateMarks } from './ui';

/** How long the bar shows the move of the last edit (« +3 depuis 78 % »): fixed text, no animation. */
const CHANGE_MS = 6000;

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
  const limits = el('span', { className: 'resource-counts' });
  limits.dataset.resourceCounts = '';
  const target = el('span', { className: 'resource-target' });
  target.dataset.resourceTarget = '';
  const value = el('output', { className: 'resource-value' });
  value.dataset.resourceValue = '';
  const delta = el('span', { className: 'resource-delta' });
  delta.dataset.resourceDelta = '';
  delta.hidden = true;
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
  node.append(track, limits, target, value, delta, open, popover);

  let changeTimer: ReturnType<typeof setTimeout> | undefined;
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
    limits.replaceChildren(...(report ? limitLines(report).map(line => {
      const count = el('span', { title: line.room ? `${line.name}, au plus haut dans « ${line.room} »` : line.name }, line.short);
      count.dataset.state = shade(report, line.percent);
      return count;
    }) : []));
    const partial = report?.level.summary.partial ? '*' : '';
    target.textContent = report ? profileName(report) : '';
    target.title = report ? 'Machine visée par ce niveau (profil de conception). À changer dans « Analyser et optimiser ».' : '';
    value.textContent = report ? `${stateMarks[state]} ${percentText(report, percent)}${partial}` : '—';
    const limiting = report?.level.summary.limiting;
    const label = report
      ? `Budget « ${profileName(report)} » : ${percentText(report, percent)} (${stateLabels[state]})${limiting ? `, le plus chargé : ${categoryPlain[limiting]}` : ''}${partial ? ', analyse partielle' : ''}`
      : 'Budget du niveau : aucune pièce analysée';
    track.setAttribute('aria-label', `${label}. Détails`);
    track.title = label;
    renderChange();
    if (!popover.hidden) renderPopover();
  }

  /** The move of the last edit, shown a few seconds after it, then removed (one timer). */
  function renderChange() {
    const change = monitor.change;
    const age = change ? performance.now() - change.at : Infinity;
    if (changeTimer !== undefined) clearTimeout(changeTimer);
    changeTimer = undefined;
    if (!change || age >= CHANGE_MS || change.before === null || change.after === null) {
      delta.hidden = true;
      delta.textContent = '';
      return;
    }
    const diff = Math.round(change.after) - Math.round(change.before);
    delta.hidden = false;
    delta.dataset.direction = diff > 0 ? 'up' : 'down';
    delta.textContent = `${diff > 0 ? '+' : '−'}${Math.abs(diff)} depuis ${Math.round(change.before)} %`;
    delta.title = `Dernière modification : ${Math.round(change.before)} % → ${Math.round(change.after)} %.`;
    changeTimer = setTimeout(renderChange, CHANGE_MS - age);
  }

  function renderPopover() {
    const report = monitor.report;
    if (!report) {
      popover.replaceChildren(el('p', { className: 'hint' }, 'Aucune pièce à analyser.'));
      return;
    }
    const summary = report.level.summary;
    const verdict = verdictOf(report);
    const room = verdict.room ? report.rooms.find(item => item.id === verdict.room) : undefined;
    const metric = verdict.metric ? (room ?? report.level).metrics.find(item => item.id === verdict.metric) : undefined;
    // Nothing weighs in an empty room.
    const top = !Math.round(summary.percent ?? 0) ? [] : metric?.contributors.filter(item => item.family !== 'engine').slice(0, 3) ?? [];
    const measured = monitor.samples.at(-1);
    const analyse = el('button', { type: 'button', className: 'resource-primary' }, 'Analyser et optimiser');
    analyse.onclick = () => { hide(); actions.open('summary'); };
    const head = el('div', { className: 'resource-popover-head' },
      el('strong', {}, `Budget « ${profileName(report)} »`), el('span', { className: 'resource-popover-percent' }, `${stateMarks[shade(report, summary.percent)]} ${percentText(report, summary.percent)}`));
    const lines: Node[] = [head, el('p', { className: 'resource-verdict' }, verdict.text), limitGauges(report)];
    if (top.length && metric) {
      lines.push(el('p', { className: 'resource-top-title' }, room && report.hasPlan ? `Ce qui pèse le plus dans « ${room.label} » :` : 'Ce qui pèse le plus :'));
      lines.push(el('ul', { className: 'resource-top' }, ...top.map(item => {
        const link = el('button', { type: 'button', className: 'resource-link' }, item.label);
        link.onclick = () => { hide(); actions.open('elements', { element: item.id, ...(room ? { room: room.id } : {}) }); };
        return el('li', {}, familyIcon(item.family), link, el('span', { className: 'hint' }, valueText({ ...metric, provenance: item.estimated ? 'estimated' : metric.provenance }, item.value)));
      })));
    }
    lines.push(el('p', { className: 'hint' }, [
      summary.partial ? 'Analyse partielle (valeurs inconnues).' : 'Estimation à partir du niveau.',
      measured?.fps != null ? `Mesuré en test : ${measured.fps.toFixed(1)} images/s.` : '',
    ].filter(Boolean).join(' ')));
    lines.push(analyse);
    popover.replaceChildren(...lines);
  }

  const unsubscribe = monitor.subscribe(render);
  render();
  return {
    hide,
    dispose() {
      clear();
      if (changeTimer !== undefined) clearTimeout(changeTimer);
      lifetime.abort();
      unsubscribe();
      node.replaceChildren();
    },
  };
}
