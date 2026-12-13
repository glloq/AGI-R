import { ANNOUNCEMENT_VOICES, EFFECT_VOICES } from '../../audio/sound-player';
import { MAX_AUDIO_SETTINGS_KIB } from '../../content/resources/audio-cost';
import { designProfileLabels } from '../../content/resources/budgets';
import { formatPercent, formatValue, stateLabels } from '../../content/resources/metrics';
import { el } from '../dom';
import { gauge, stateMarks } from '../resource-monitor/ui';
import type { SoundBudget } from './sound-budget';

/**
 * The line « Sons » (lot SO-U5): while the atelier is open it takes the place of the level's
 * resource line, as the asset's cost does in Meshs. Same look (the classes of the level's bar),
 * its own measures; the details on hover, on click or at the keyboard, built only when shown.
 */
export function soundBudgetLine() {
  const fill = el('span', { className: 'resource-fill' });
  const track = el('button', { type: 'button', className: 'resource-track' }, fill);
  track.setAttribute('aria-haspopup', 'dialog');
  track.setAttribute('aria-expanded', 'false');
  const label = el('span', { className: 'sound-cost-label', textContent: 'Sons' });
  const summary = el('span', { className: 'resource-target sound-cost-summary' });
  const target = el('span', { className: 'resource-target' });
  const value = el('output', { className: 'resource-value' });
  const popover = el('div', { className: 'resource-popover', id: 'sound-cost-popover', hidden: true });
  popover.setAttribute('role', 'dialog');
  popover.setAttribute('aria-label', 'Budget des sons');
  track.setAttribute('aria-controls', popover.id);
  const element = el('div', { className: 'resource-bar sound-cost-line', ariaLabel: 'Budget des sons du niveau' },
    label, track, summary, target, value, popover);
  element.dataset.soundCost = '';
  let budget: SoundBudget | undefined;
  let showTimer: ReturnType<typeof setTimeout> | undefined;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  const clear = () => {
    if (showTimer !== undefined) clearTimeout(showTimer);
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    showTimer = hideTimer = undefined;
  };

  function details() {
    if (!budget) return;
    const current = budget;
    const profile = designProfileLabels[current.profile];
    const advice = current.lines.filter(line => line.advice);
    popover.replaceChildren(
      el('div', { className: 'resource-popover-head' },
        el('strong', {}, `Sons · budget « ${profile} »`),
        el('span', { className: 'resource-popover-percent' }, `${stateMarks[current.state]} ${current.state === 'free' ? 'libre' : formatPercent(current.percent)}`)),
      ...current.lines.map(line => {
        const row = gauge(line.label, line.percent, line.state, line.detail);
        row.dataset.soundMeasure = line.id;
        // The amount beside the share: « 1 / 4 » says more than « 25 % » alone.
        row.append(el('span', { className: 'sound-cost-amount' }, line.text));
        return row;
      }),
      ...(advice.length
        ? [el('ul', { className: 'sound-cost-advice' }, ...advice.map(line => el('li', {}, el('strong', {}, `${line.label} : `), line.advice ?? '')))]
        : [el('p', { className: 'hint' }, current.state === 'free' ? 'Profil libre : rien n’est limité.' : 'Rien à alléger : chaque mesure est loin de sa limite.')]),
      el('p', { className: 'hint' }, `Tous les sons sont synthétisés : aucun fichier à télécharger ni à décoder. Le lecteur mixe ${EFFECT_VOICES} voix d’effets et ${ANNOUNCEMENT_VOICES} notes d’annonce au plus ; les réglages de son d’un niveau tiennent en ${MAX_AUDIO_SETTINGS_KIB} Kio. Sons importés par l’auteur : aucun (l’import n’existe pas encore). « Sons continus » et « Voix au pire » sont des premières limites, à confirmer sur d’anciennes machines.`),
    );
  }
  function show() {
    clear();
    if (!popover.hidden) return;
    details();
    popover.hidden = false;
    track.setAttribute('aria-expanded', 'true');
  }
  function hide() {
    clear();
    popover.hidden = true;
    track.setAttribute('aria-expanded', 'false');
  }
  // As on the level's line: the pointer may go from the bar into the details without closing them.
  element.onpointerenter = event => {
    if (event.pointerType === 'touch') return;
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    showTimer ??= setTimeout(show, 160);
  };
  element.onpointerleave = () => {
    if (showTimer !== undefined) { clearTimeout(showTimer); showTimer = undefined; }
    hideTimer = setTimeout(hide, 280);
  };
  track.onclick = () => (popover.hidden ? show() : hide());
  element.onkeydown = event => {
    if (event.key !== 'Escape' || popover.hidden) return;
    event.stopPropagation();
    hide();
    track.focus();
  };
  element.addEventListener('focusout', event => {
    if (!element.contains(event.relatedTarget as Node | null)) hideTimer = setTimeout(hide, 120);
  });

  return {
    element,
    render(next: SoundBudget) {
      budget = next;
      const count = (id: SoundBudget['lines'][number]['id']) => next.lines.find(line => line.id === id)?.value ?? 0;
      const plural = (amount: number, one: string, many: string) => `${amount} ${amount === 1 ? one : many}`;
      element.dataset.state = next.state;
      element.dataset.percent = next.percent === null ? '' : String(Math.round(next.percent));
      fill.style.width = `${Math.min(100, Math.max(0, next.percent ?? 0))}%`;
      summary.textContent = [
        plural(count('continuous'), 'son continu', 'sons continus'),
        plural(count('replaced'), 'objet au son remplacé', 'objets au son remplacé'),
        plural(count('recipes'), 'son personnalisé', 'sons personnalisés'),
        formatValue(count('size'), 'KiB'),
      ].join(' · ');
      target.textContent = designProfileLabels[next.profile];
      value.textContent = `${stateMarks[next.state]} ${next.state === 'free' ? 'libre' : formatPercent(next.percent)}`;
      const text = `Budget des sons « ${designProfileLabels[next.profile]} » : ${next.state === 'free' ? 'libre' : formatPercent(next.percent)} (${stateLabels[next.state]})${next.limiting ? `, le plus chargé : ${next.limiting.label}` : ''}`;
      track.setAttribute('aria-label', `${text}. Détails`);
      track.title = text;
      if (!popover.hidden) details();
    },
    close: hide,
    dispose() { clear(); element.remove(); },
  };
}
