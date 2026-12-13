import { DEFAULT_LINK_PERCENT, type RobotBootSettings } from '../content/robot-boot-settings';
import { BATTERY_TEXTS, COMIC_LINES, LINK_TEXTS, MEMORY_TEXTS } from '../content/robot-boot-texts';
import { el, field, hint } from './dom';

type Line = 'link' | 'memory' | 'comic' | 'battery';

/**
 * Settings of R-01's boot in the « Chargement » tab (lot RB-2, greg 2026-12-13): each line shown
 * with a text drawn at each start (absent), a text chosen in greg's lists, or hidden; the percent
 * of the link; the capabilities' list; the view after the boot. `save` receives the settings
 * without their defaults.
 */
export function robotBootControls(settings: RobotBootSettings | undefined, save: (next: RobotBootSettings | undefined) => void): Node[] {
  const current: RobotBootSettings = { ...settings };
  const commit = (patch: Partial<RobotBootSettings>) => {
    Object.assign(current, patch);
    const next: Record<string, unknown> = { ...current };
    for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
    save(Object.keys(next).length ? next as RobotBootSettings : undefined);
  };
  const choice = (key: Line, list: readonly string[], random: string) => {
    const select = el('select', {}, new Option(random, ''), new Option('Masquée', 'off'),
      ...list.map(text => new Option(text.replace('|', ' ··· '), text)));
    const value = current[key];
    select.value = value === false ? 'off' : value ?? '';
    // A text of the author's own (written in the file) stays offered.
    if (typeof value === 'string' && select.value !== value) {
      select.append(new Option(value, value));
      select.value = value;
    }
    select.dataset.field = `robot-boot-${key}`;
    select.onchange = () => commit({ [key]: select.value === '' ? undefined : select.value === 'off' ? false : select.value });
    return select;
  };
  const percent = el('input', { type: 'number', min: '0', max: '100', step: '1', value: String(current.linkPercent ?? DEFAULT_LINK_PERCENT) });
  percent.dataset.field = 'robot-boot-link-percent';
  percent.onchange = () => {
    const value = Math.round(Math.min(100, Math.max(0, Number(percent.value) || 0)));
    percent.value = String(value);
    commit({ linkPercent: value === DEFAULT_LINK_PERCENT ? undefined : value });
  };
  const abilities = el('input', { type: 'checkbox', checked: current.capabilities !== false });
  abilities.dataset.field = 'robot-boot-capabilities';
  abilities.onchange = () => commit({ capabilities: abilities.checked ? undefined : false });
  const view = el('select', {}, new Option('Vue du niveau (extérieure, ou les yeux en capsule)', ''), new Option('Rester dans les yeux du robot', 'robot'));
  view.value = current.view === 'robot' ? 'robot' : '';
  view.dataset.field = 'robot-boot-view';
  view.onchange = () => commit({ view: view.value === 'robot' ? 'robot' : undefined });
  return [
    el('h3', {}, 'Démarrage de R-01'),
    hint('À chaque début de partie, R-01 s’allume par ses yeux (moins de 4 s, le joueur attend) : « Z OIS V.09.05 » en haut à gauche, les lignes ci-dessous, la batterie en haut à droite, puis l’écran s’ouvre comme une vieille télé et les icônes arrivent une à une. « Au hasard » tire un texte à chaque départ.'),
    el('div', { className: 'level-columns' },
      el('div', {},
        field('LINK QUALITY : texte', choice('link', LINK_TEXTS, 'Au hasard')),
        field('LINK QUALITY : pourcentage affiché', percent),
        field('MEMORY', choice('memory', MEMORY_TEXTS, 'Au hasard')),
        field('Ligne comique', choice('comic', COMIC_LINES, 'Au hasard'))),
      el('div', {},
        field('BATTERY LEVEL (en haut à droite, niveau avec batterie)', choice('battery', BATTERY_TEXTS, 'Selon la charge au départ')),
        el('label', { className: 'level-inline' }, abilities, 'Lister les capacités du robot dans ce niveau'),
        field('Après le démarrage', view))),
  ];
}
