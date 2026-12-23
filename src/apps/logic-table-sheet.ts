/*
 * The Lab's sheet of a components table (lot LOGIQUE-1, docs/164): difficulty, draw, title, the
 * table as the player finds it (or with its solution), and a trial in its own window. Everything
 * updates in place: the control in hand keeps its focus. CIRCUIT-2: the result may be written by
 * the author, row by row, with the components of the drawer; the sheet says whether it is possible.
 */
import { LEVEL_WORDS } from '../content/mini-games';
import { drawerFor, verdictOf, withSolution } from '../content/logic-solver';
import { GATES, GATE_WORDS, INPUT_NAMES, MAX_DRAWER, TABLE_LEVELS, resized, resultOf, rowsOf, solutionWords, tableOf, type Gate, type OwnCircuit } from '../content/logic-table';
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
  // CIRCUIT-2: drawn, or written by the author; the draw is kept, to come back to it.
  const mode = el('select', {}, el('option', { value: 'draw' }, 'Tiré au sort'), el('option', { value: 'own' }, 'Écrit par moi'));
  mode.dataset.circuitMode = '';
  mode.onchange = () => {
    const table = tableOf(stored());
    set({ own: mode.value === 'own' ? { result: resultOf(table), drawer: [...table.drawer] } : undefined });
  };
  const setOwn = (patch: Partial<OwnCircuit>) => { const { own } = stored(); if (own) set({ own: { ...own, ...patch } }); };
  const inputs = el('select', {}, ...[2, 3, 4].map(count => el('option', { value: String(count) }, `${count} (${[...INPUT_NAMES.slice(0, count)].join(', ')})`)));
  inputs.dataset.circuitInputs = '';
  inputs.onchange = () => setOwn({ result: resized(stored().own!.result, Number(inputs.value)) });
  const rows = el('div', { className: 'circuit-rows' });
  rows.setAttribute('role', 'group');
  rows.setAttribute('aria-label', 'Résultat à obtenir, ligne par ligne');
  const drawRows = (own: OwnCircuit) => {
    const count = Math.log2(own.result.length);
    if (rows.childElementCount !== own.result.length) rows.replaceChildren(...rowsOf({ inputs: count }).map((row, at) => {
      const button = el('button', { type: 'button' }, el('span', {}, Array.from({ length: count }, (_, i) => row >> i & 1).join(' ')), el('b', {}));
      button.dataset.circuitRow = String(at);
      button.onclick = () => {
        const values = [...stored().own!.result];
        values[at] = values[at] === '1' ? '0' : '1';
        setOwn({ result: values.join('') });
      };
      return button;
    }));
    [...rows.children].forEach((node, at) => {
      const button = node as HTMLButtonElement, on = own.result[at] === '1';
      button.lastElementChild!.textContent = on ? '1' : '0';
      button.setAttribute('aria-pressed', String(on));
      const states = button.firstElementChild!.textContent.split(' ').map((value, i) => `${INPUT_NAMES[i]} ${value}`).join(', ');
      button.setAttribute('aria-label', `${states} : sortie ${on ? 1 : 0}`);
    });
  };
  const sorted = (gates: readonly Gate[]) => [...gates].sort((a, b) => GATES.indexOf(a) - GATES.indexOf(b));
  const steppers = GATES.map(gate => {
    const count = el('output', {});
    const less = el('button', { type: 'button' }, '−'), more = el('button', { type: 'button' }, '+');
    less.dataset.circuitLess = more.dataset.circuitMore = gate;
    less.setAttribute('aria-label', `Retirer un composant ${GATE_WORDS[gate].name}`);
    more.setAttribute('aria-label', `Ajouter un composant ${GATE_WORDS[gate].name}`);
    less.onclick = () => { const drawer = [...stored().own!.drawer]; drawer.splice(drawer.indexOf(gate), 1); setOwn({ drawer }); };
    more.onclick = () => setOwn({ drawer: sorted([...stored().own!.drawer, gate]) });
    const line = el('div', { className: 'circuit-stock', title: `${GATE_WORDS[gate].name} ${GATE_WORDS[gate].rule}` }, el('span', {}, GATE_WORDS[gate].name), less, count, more);
    return { line, show: (drawer: readonly Gate[]) => {
      const held = drawer.filter(kind => kind === gate).length;
      count.textContent = String(held);
      less.disabled = !held || drawer.length === 1;
      more.disabled = drawer.length >= MAX_DRAWER;
    } };
  });
  const fill = el('button', { type: 'button' }, 'Composer le tiroir');
  fill.dataset.circuitFill = '';
  fill.title = 'Remplacer les composants par ceux du plus court circuit qui donne ce résultat';
  fill.onclick = () => {
    const drawer = drawerFor(tableOf(stored()));
    if (drawer?.length) setOwn({ drawer: sorted(drawer) });
    else start.textContent = 'Aucun circuit assez court trouvé pour ce résultat : simplifiez-le ou retirez une entrée.';
  };
  const drawn = el('div', {}, field('Difficulté', level), another);
  const written = el('div', { className: 'circuit-own' }, field('Entrées', inputs), el('strong', {}, 'Sortie voulue (cliquez une ligne)'), rows,
    el('strong', {}, `Composants du tiroir (${MAX_DRAWER} au plus)`), el('div', { className: 'circuit-drawer' }, ...steppers.map(({ line }) => line)), fill);

  /** What the table asks, and whether it can be done. */
  const words = (settings: Circuit) => {
    const table = tableOf(settings), done = withSolution(table);
    if (answer && done) return done.solution.length ? `Une solution : ${solutionWords(done).join(' ; ')}.` : 'Une solution : un fil d’une entrée à la sortie, sans composant.';
    const needed = (count: number) => `${count} suffi${count > 1 ? 'sent' : 't'}`;
    const has = `${table.inputs} entrées, ${table.drawer.length} composant${table.drawer.length > 1 ? 's' : ''} au tiroir`;
    if (!settings.own) return `Au départ : ${has}, ${needed(table.solution.length)}.`;
    if (done) return !done.solution.length ? 'Possible, mais trop simple : un fil d’une entrée à la sortie suffit.'
      : `Possible : ${has}, ${needed(done.solution.length)}.${/^(.)\1*$/.test(settings.own.result) ? ' La sortie ne change jamais.' : ''}`;
    return verdictOf(table).sure ? 'Impossible avec ces composants : ajoutez-en ou composez le tiroir.'
      : 'Pas de circuit trouvé, sans pouvoir tout essayer : composez le tiroir, ou vérifiez en le câblant dans l’essai.';
  };
  let answer = false;
  const solution = el('button', { type: 'button' });
  solution.dataset.circuitSolution = '';
  solution.onclick = () => { answer = !answer; refresh(); };
  let round = 0;
  function refresh() {
    const settings = stored(), ticket = ++round, { own } = settings;
    mode.value = own ? 'own' : 'draw';
    drawn.hidden = seedField.hidden = own !== undefined;
    written.hidden = !own;
    if (own) {
      inputs.value = String(Math.log2(own.result.length));
      drawRows(own);
      for (const stepper of steppers) stepper.show(own.drawer);
    }
    const possible = withSolution(tableOf(settings)) !== undefined;
    if (!possible) answer = false;
    solution.disabled = !possible;
    fill.hidden = possible;
    solution.textContent = answer ? 'Cacher la solution' : 'Voir la solution';
    solution.setAttribute('aria-pressed', String(answer));
    void import('./logic-table-game').then(({ preview }) => {
      if (ticket !== round) return;
      preview(picture, settings, answer);
      start.textContent = words(settings);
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
  const seedField = field('Graine du tirage', seed);
  const advanced = el('details', { className: 'mini-game-advanced', open: advancedOpen }, el('summary', {}, 'Réglages avancés'),
    seedField,
    check('reset', 'Repartir de zéro à chaque ouverture'),
    check('live', 'Le monde continue pendant la partie (batterie, ZIA, mécanismes)'));
  advanced.addEventListener('toggle', () => { advancedOpen = advanced.open; });

  const section = el('section', { className: 'grid-game-settings' },
    el('div', { className: 'mini-family' }, el('strong', {}, 'Circuit à câbler')),
    field('Résultat à obtenir', mode), drawn, written, start, picture,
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
