/*
 * The Lab's sheet of a components table (lot LOGIQUE-1, docs/164): difficulty, draw, title, the
 * table as the player finds it (or with its solution), and a trial in its own window. Everything
 * updates in place: the control in hand keeps its focus.
 */
import { LEVEL_WORDS } from '../content/mini-games';
import { TABLE_LEVELS, logicTable, solutionWords } from '../content/logic-table';
import type { Entity, Mechanism } from '../content/room';
import { el, field } from './dom';
import type { MiniGameSheetHost } from './mini-game-sheet';

type Terminal = Extract<Mechanism, { type: 'terminal' }>;
type Circuit = NonNullable<Terminal['circuit']>;

/** Kept for the whole session, as the folds of the arcade sheet. */
let advancedOpen = false;

export function logicTableSheet(host: MiniGameSheetHost, entity: Entity, mechanism: Terminal, title: HTMLTextAreaElement): HTMLElement {
  const stored = (): Circuit => {
    const now = host.document()?.entities.find(item => item.id === entity.id)?.mechanism;
    return (now?.type === 'terminal' ? now.circuit : undefined) ?? mechanism.circuit!;
  };
  const set = (patch: Partial<Record<keyof Circuit, unknown>>) => {
    const next = Object.fromEntries(Object.entries({ ...stored(), ...patch }).filter(([, value]) => value !== undefined));
    host.update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as Terminal), circuit: next } }) as Entity);
    refresh();
  };

  const level = el('select', {}, ...Array.from({ length: TABLE_LEVELS }, (_, at) => el('option', { value: String(at), selected: at === stored().level }, LEVEL_WORDS[at]!)));
  level.dataset.circuitLevel = '';
  level.onchange = () => set({ level: Number(level.value) });
  const seed = el('input', { type: 'number', min: '0', max: '999999', step: '1', value: String(stored().seed) });
  seed.dataset.circuitSeed = '';
  seed.onchange = () => {
    if (seed.value === '' || !seed.validity.valid) seed.value = String(stored().seed);
    else set({ seed: Number(seed.value) });
  };
  const another = el('button', { type: 'button' }, 'Autre circuit');
  another.dataset.circuitDraw = '';
  another.title = 'Tirer un autre résultat à obtenir, de la même difficulté';
  another.onclick = () => {
    seed.value = String(Math.floor(Math.random() * 1000000));
    set({ seed: Number(seed.value) });
  };

  const picture = el('canvas', { className: 'grid-game-canvas grid-game-preview', width: 860, height: 500 });
  picture.style.maxWidth = '100%';
  picture.dataset.circuitPreview = '';
  const start = el('p', { className: 'hint mini-game-start' });
  start.dataset.circuitStart = '';
  start.setAttribute('aria-live', 'polite');
  let answer = false;
  const solution = el('button', { type: 'button' });
  solution.dataset.circuitSolution = '';
  solution.onclick = () => { answer = !answer; refresh(); };
  let round = 0;
  function refresh() {
    const settings = stored(), ticket = ++round;
    solution.textContent = answer ? 'Cacher la solution' : 'Voir la solution';
    solution.setAttribute('aria-pressed', String(answer));
    void import('./logic-table-game').then(({ preview }) => {
      if (ticket !== round) return;
      const words = preview(picture, settings, answer);
      start.textContent = answer ? `Une solution : ${solutionWords(logicTable(settings.level, settings.seed)).join(' ; ')}.` : `Au départ : ${words}.`;
      picture.setAttribute('aria-label', start.textContent);
    }).catch(() => { start.textContent = 'Aperçu indisponible : rechargez la page.'; });
  }

  const trial = el('button', { type: 'button', className: 'primary' }, 'Essayer dans sa fenêtre');
  trial.dataset.miniTrial = '';
  trial.onclick = () => void import('./mini-game-modal').then(({ circuitGame, openMiniGameWindow }) => {
    if (!section.isConnected) return;
    openMiniGameWindow({ id: `trial:${entity.id}`, label: entity.label, title: title.value, settings: circuitGame(stored()), solved: false, trial: true, win: () => true, closed: () => trial.focus() });
  }).catch(() => { start.textContent = 'Chargement impossible. Réessayez.'; });

  const check = (key: 'reset' | 'live', words: string) => {
    const box = el('input', { type: 'checkbox', checked: stored()[key] === true });
    box.dataset.circuitCheck = key;
    box.onchange = () => set({ [key]: box.checked ? true : undefined });
    return el('label', { className: 'settings-check' }, box, words);
  };
  const advanced = el('details', { className: 'mini-game-advanced', open: advancedOpen }, el('summary', {}, 'Réglages avancés'),
    field('Graine du tirage', seed),
    check('reset', 'Repartir de zéro à chaque ouverture'),
    check('live', 'Le monde continue pendant la partie (batterie, ZIA, mécanismes)'));
  advanced.addEventListener('toggle', () => { advancedOpen = advanced.open; });

  const section = el('section', { className: 'grid-game-settings' },
    el('div', { className: 'mini-family' }, el('strong', {}, 'Circuit à câbler')),
    field('Difficulté', level), another, picture, start,
    el('div', { className: 'mini-game-here-bar' }, solution, trial),
    el('details', { className: 'mini-controls' }, el('summary', {}, 'Règle et commandes'),
      el('p', {}, 'Le joueur pose des portes logiques sur la plaque et tire les fils. La sortie doit donner la colonne « voulu » pour chaque état des entrées.'),
      el('p', {}, 'Glisser, ou cliquer ce que l’on prend puis où il va. Au clavier : flèches, Entrée, Suppr. Un clic sur une ligne du résultat, ou sur une entrée, montre le signal dans les fils.'),
      el('p', {}, 'Le circuit juste active le signal de la table.')),
    field('Titre affiché', title), advanced);
  section.dataset.circuitSettings = '';
  refresh();
  return section;
}
