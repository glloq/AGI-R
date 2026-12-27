/*
 * The Lab's sheet of a puzzle table (lot TABLES-1, docs/194): which table, its
 * difficulty and draw, the table as the player finds it (or with a solution), and a trial in its own
 * window. As the sheet of the components table (docs/164): everything updates in place.
 */
import { LEVEL_WORDS } from '../content/mini-games';
import type { Entity, Mechanism } from '../content/room';
import { CYCLE_MACHINES, TABLE_KINDS, TABLE_KIND_LEVELS, type CycleMachine, type TableKind } from '../content/tables/kinds';
import { MACHINE_CYCLES } from '../content/tables/machine-cycles';
import { TABLE_WORDS } from '../content/tables/words';
import { el, field } from './dom';
import type { MiniGameSheetHost } from './mini-game-sheet';

type Terminal = Extract<Mechanism, { type: 'terminal' }>;
type Table = NonNullable<Terminal['table']>;

/** Kept for the whole session, as the folds of the arcade sheet. */
let advancedOpen = false;

export function tableSheet(host: MiniGameSheetHost, entity: Entity, mechanism: Terminal, title: HTMLTextAreaElement): HTMLElement {
  const terminal = () => {
    const now = host.document()?.entities.find(item => item.id === entity.id)?.mechanism;
    return now?.type === 'terminal' && now.table ? now : mechanism;
  };
  const stored = (): Table => terminal().table!;
  const set = (patch: Partial<Record<keyof Table, unknown>>) => {
    const before = stored();
    const next = Object.fromEntries(Object.entries({ ...before, ...patch }).filter(([, value]) => value !== undefined)) as Table;
    host.update(entity.id, item => {
      const now = item.mechanism as Terminal;
      // A title and a name left as those of the table before follow the new one.
      const from = TABLE_WORDS[before.kind], to = TABLE_WORDS[next.kind];
      return { ...item, label: item.label === from.label ? to.label : item.label,
        mechanism: { ...now, prompt: now.prompt === from.prompt ? to.prompt : now.prompt, table: next } } as Entity;
    });
    title.value = terminal().prompt;
    refresh();
  };

  const kind = el('select', {}, ...TABLE_KINDS.map(id => el('option', { value: id, selected: id === stored().kind }, TABLE_WORDS[id].label)));
  kind.dataset.tableKind = '';
  kind.onchange = () => { answer = false; set({ kind: kind.value as TableKind, ...(kind.value === 'grafcet' ? {} : { cycle: undefined }) }); };
  // TABLES-2: the cycle of a machine of a line, in place of a drawn one.
  const cycle = el('select', {}, el('option', { value: '' }, 'Tiré au sort'), ...CYCLE_MACHINES.map(id => el('option', { value: id }, MACHINE_CYCLES[id].label)));
  cycle.dataset.tableCycle = '';
  cycle.onchange = () => { answer = false; set({ cycle: cycle.value ? cycle.value as CycleMachine : undefined }); };
  const cycleField = field('Cycle demandé', cycle);
  cycleField.title = 'Celui d’une machine de production : reliez la table à « marche » de la machine, ou posez-la depuis la fiche de la machine (« + Table Grafcet »).';
  const level = el('select', {}, ...Array.from({ length: TABLE_KIND_LEVELS }, (_, at) => el('option', { value: String(at), selected: at === stored().level }, LEVEL_WORDS[at]!)));
  level.dataset.tableLevel = '';
  level.onchange = () => set({ level: Number(level.value) });
  const seed = el('input', { type: 'number', min: '0', max: '999999', step: '1', value: String(stored().seed) });
  seed.dataset.tableSeed = '';
  seed.onchange = () => {
    if (seed.value === '' || !seed.validity.valid) seed.value = String(stored().seed);
    else set({ seed: Number(seed.value) });
  };
  const another = el('button', { type: 'button' }, 'Autre tirage');
  another.dataset.tableDraw = '';
  another.title = 'Tirer une autre table de la même difficulté';
  another.onclick = () => {
    seed.value = String(Math.floor(Math.random() * 1000000));
    set({ seed: Number(seed.value) });
  };

  const picture = el('canvas', { className: 'grid-game-canvas grid-game-preview', width: 860, height: 500 });
  picture.style.maxWidth = '100%';
  picture.dataset.tablePreview = '';
  const start = el('p', { className: 'hint mini-game-start' });
  start.dataset.tableStart = '';
  start.setAttribute('aria-live', 'polite');
  const rule = el('p', {});
  const hint = el('p', { className: 'hint' });

  let answer = false;
  const solution = el('button', { type: 'button' });
  solution.dataset.tableSolution = '';
  solution.onclick = () => { answer = !answer; refresh(); };
  let round = 0;
  function refresh() {
    const settings = stored(), ticket = ++round, words = TABLE_WORDS[settings.kind];
    kind.value = settings.kind;
    level.value = String(settings.level);
    seed.value = String(settings.seed);
    cycle.value = settings.cycle ?? '';
    cycleField.hidden = settings.kind !== 'grafcet';
    rule.textContent = words.rule;
    hint.textContent = `${words.hint}.`;
    solution.textContent = answer ? 'Cacher la solution' : 'Voir une solution';
    solution.setAttribute('aria-pressed', String(answer));
    void import('./tables/views').then(({ loadTable }) => loadTable(settings.kind)).then(({ shell, view }) => {
      if (ticket !== round) return;
      start.textContent = `${answer ? 'Une solution' : 'Au départ'} : ${shell.preview(picture, settings, view, answer)}`;
      picture.setAttribute('aria-label', `${words.label}, ${LEVEL_WORDS[settings.level]!.toLowerCase()}. ${start.textContent}`);
    }).catch(() => { start.textContent = 'Aperçu indisponible : rechargez la page.'; });
  }

  const trial = el('button', { type: 'button', className: 'primary' }, 'Essayer dans sa fenêtre');
  trial.dataset.miniTrial = '';
  trial.onclick = () => void import('./mini-game-modal').then(({ tableGame, openMiniGameWindow }) => {
    if (!section.isConnected) return;
    openMiniGameWindow({ id: `trial:${entity.id}`, label: entity.label, title: title.value, settings: tableGame(stored()), solved: false, trial: true, win: () => true, closed: () => trial.focus() });
  }).catch(() => { start.textContent = 'Chargement impossible. Réessayez.'; });

  const check = (key: 'reset' | 'live', words: string) => {
    const box = el('input', { type: 'checkbox', checked: stored()[key] === true });
    box.dataset.tableCheck = key;
    box.onchange = () => set({ [key]: box.checked ? true : undefined });
    return el('label', { className: 'settings-check' }, box, words);
  };
  const advanced = el('details', { className: 'mini-game-advanced', open: advancedOpen }, el('summary', {}, 'Réglages avancés'),
    field('Graine du tirage', seed),
    check('reset', 'Repartir de zéro à chaque ouverture'),
    check('live', 'Le monde continue pendant la partie (batterie, ZIA, mécanismes)'));
  advanced.addEventListener('toggle', () => { advancedOpen = advanced.open; });

  const section = el('section', { className: 'grid-game-settings' },
    el('div', { className: 'mini-family' }, el('strong', {}, 'Table d’énigme')),
    field('Table', kind), hint, cycleField, el('div', {}, field('Difficulté', level), another), start, picture,
    el('div', { className: 'mini-game-here-bar' }, solution, trial),
    el('details', { className: 'mini-controls' }, el('summary', {}, 'Règle et commandes'),
      rule,
      el('p', {}, 'Glisser, ou cliquer ce que l’on prend puis où il va. Une pièce reposée sur sa place tourne. Au clavier : flèches, Entrée, R pour tourner, Suppr pour retirer.'),
      el('p', {}, 'La table juste active son signal.')),
    field('Titre affiché', title), advanced);
  section.dataset.tableSettings = '';
  refresh();
  return section;
}
