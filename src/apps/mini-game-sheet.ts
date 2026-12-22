import { cabinetBox, compactCabinets } from '../content/arcade-variants';
/*
 * The Studio sheet of a mini-game (lots E-7a, MJ-1 to MJ-12, docs/86; JEUX-1 to JEUX-3, docs/115).
 * Moved out of object-panel.ts with JEUX-1 so that the mini-games' fil touches one file of its own.
 *
 * JEUX-1: the sheet updates in place after each setting (the preview, the line « Au départ », the
 * themes, the multi-game summary, and the game being played here), without being rebuilt: the
 * control in hand keeps its focus. Choosing another game rebuilds only this section.
 * JEUX-2: « Jouer ici » plays the game itself in the sheet, small (winning changes nothing);
 * each setting restarts it with the new values.
 */
import { CABINET_COLORS, catalogue, defaultGame, MINI_GAME_SIZES, MINI_GAMES, inkOn, sizeWords, gameLook, WINDOW_DEFAULTS, WINDOW_FRAMES, WINDOW_FRAME_WORDS, WINDOW_SIZES, WINDOW_SIZE_WORDS } from '../content/mini-games';
import { GENERATIONS, PROFILES, type Generation } from '../content/mini-game-generations';
import { MINI_GAME_THEMES, themeOf } from './mini-game-themes';
import { miniGameIcon } from '../content/mini-game-icons';
import { MINI_GAME_RULES } from '../content/mini-game-rules';
import type { Entity, Mechanism } from '../content/room';
import type { MiniGameWindow } from './mini-game-modal';
import type { MiniGame } from './mini-games/stage';
import { el, field } from './dom';
// Lab only: nothing in the game's first CSS.
import './mini-game-sheet.css';

type Terminal = Extract<Mechanism, { type: 'terminal' }>;
type Grid = NonNullable<Terminal['grid']>;

export interface MiniGameSheetHost {
  /** The level being edited now. */
  document(): { readonly entities: readonly Entity[] } | undefined;
  /** Applies a change to one entity (one undo step). */
  update(id: string, change: (entity: Entity) => Entity): void;
}

/** MJ-10: « Réglages avancés » stays open once opened (for the whole session). */
let advancedOpen = false;
let windowOpen = false;

export function miniGameSheet(host: MiniGameSheetHost, entity: Entity, mechanism: Terminal, title: HTMLTextAreaElement, draft?: Grid, draftTitle?: string): HTMLElement {
  const grid = draft ?? mechanism.grid!;
  const terminalOf = () => host.document()?.entities.find(item => item.id === entity.id)?.mechanism as Terminal | undefined;
  // Each change starts from the screen's grid as stored now (MJ-10).
  const stored = (): Grid => draft ?? terminalOf()?.grid ?? grid;
  const setGrid = (patch: Partial<Grid>) => {
    const next = { ...stored(), ...patch };
    if (next.reset !== true) delete (next as { reset?: true }).reset;
    if (next.live !== true) delete (next as { live?: true }).live;
    for (const key of ['lives', 'goal', 'choice', 'strict'] as const) if (next[key] === undefined) delete next[key];
    if (next.window) {
      const window = Object.fromEntries(Object.entries(next.window).filter(([, value]) => value !== undefined));
      if (Object.keys(window).length) next.window = window; else delete (next as { window?: unknown }).window;
    }
    if (draft) draft = next;
    else host.update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as Terminal), grid: next } }) as Entity);
    refresh();
  };
  const ids = catalogue(grid.generation);
  const about = MINI_GAMES[grid.game], rules = MINI_GAME_RULES[grid.game];

  // Keep labels visible on touch screens too.
  const game = el('div', { className: 'mini-game-picker' });
  game.setAttribute('role', 'group');
  game.setAttribute('aria-label', 'Jeu');
  game.dataset.gridKind = '';
  game.innerHTML = ids.map(id => `<button type="button" data-grid-game="${id}" title="${MINI_GAMES[id].label} (${MINI_GAMES[id].group.toLowerCase()})" aria-pressed="${id === grid.game}">${miniGameIcon(id, 20)}<span>${MINI_GAMES[id].label}</span></button>`).join('');
  // A proposed catalogue drives all controls, including trial and preview. Only
  // confirmation replaces the author's previous catalogue in the document.
  const replace = (proposal?: Grid, focus = mechanism.grid!.generation ? '[data-generation-id][aria-pressed=true]' : '[data-generation-id]:first-child') => {
    stop();
    const now = terminalOf();
    if (!now?.grid) return;
    title.value = now.prompt;
    const next = miniGameSheet(host, entity, now, title, proposal, proposal ? draftTitle : undefined);
    section.replaceWith(next);
    next.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
    if (proposal || draft) next.scrollIntoView({ block: 'start' });
  };
  const commit = (next: Grid) => {
    const before = terminalOf()!.grid!.game;
    host.update(entity.id, item => {
      const terminal = item.mechanism as Terminal;
      const prompt = draftTitle ?? (terminal.prompt === MINI_GAMES[before].prompt ? MINI_GAMES[next.game].prompt : terminal.prompt);
      const auto = item.model === 'arcade-cabinet' && (!next.generation || item.color === CABINET_COLORS[before]);
      return { ...item, ...(next.generation ? cabinetBox(item, next.generation) : {}), ...(auto ? { color: CABINET_COLORS[next.game] } : {}), mechanism: { ...terminal, prompt, grid: next } } as Entity;
    });
    replace(undefined, `[data-grid-game="${next.game}"]`);
  };
  const choose = (chosen: Grid['game']) => {
    if (!ids.includes(chosen) || chosen === stored().game) return;
    const next = { ...stored(), game: chosen };
    if (next.generation && next.choice && !next.choice.includes(chosen)) {
      next.choice = ids.filter(id => id === chosen || next.choice!.includes(id));
    }
    if (next.generation) {
      const previous = MINI_GAMES[stored().game];
      if (previous.goal !== MINI_GAMES[chosen].goal) delete next.goal;
      if (previous.lives !== MINI_GAMES[chosen].lives) delete next.lives;
    }
    if (draft) replace(next, `[data-grid-game="${chosen}"]`);
    else commit(next);
  };
  const propose = (generation: Generation) => {
    if (grid.generation === generation) return;
    const focus = `[data-generation-id="${generation}"]`;
    if (generation === mechanism.grid!.generation) return replace(undefined, focus);
    const previous = terminalOf()?.grid ?? mechanism.grid!;
    const eligible = catalogue(generation);
    const next = { ...stored(), generation, game: eligible.includes(previous.game) ? previous.game : defaultGame(generation) };
    const compatible = eligible.filter(id => id === next.game || previous.choice?.includes(id));
    if (compatible.length > 1) next.choice = compatible;
    else delete next.choice;
    delete next.goal;
    delete next.lives;
    if (next.game === previous.game) {
      if (previous.goal) next.goal = previous.goal;
      if (previous.lives) next.lives = previous.lives;
    }
    if (next.window?.size) next.window = { size: next.window.size };
    else delete next.window;
    replace(next, focus);
  };
  const generationFields: HTMLElement[] = [];
  if (grid.generation || entity.model === 'arcade-cabinet') {
    const bar = el('div', { className: 'mini-generations' });
    bar.dataset.miniGeneration = grid.generation ?? '';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Génération');
    for (const id of GENERATIONS) {
      const count = catalogue(id).length;
      const tab = el('button', { type: 'button', title: PROFILES[id].label },
        el('strong', {}, id.toUpperCase()), el('span', {}, count + ' jeux'));
      tab.dataset.generationId = id;
      tab.setAttribute('aria-label', PROFILES[id].label + ' · ' + count + ' jeux');
      tab.setAttribute('aria-pressed', String(id === grid.generation));
      tab.onclick = () => propose(id);
      bar.append(tab);
    }
    generationFields.push(el('div', { className: 'mini-family' },
      el('strong', {}, 'Génération'), el('span', {}, grid.generation ? PROFILES[grid.generation].label : 'Historique · ' + catalogue().length + ' jeux')), bar);
  }
  if (entity.model === 'arcade-cabinet' && !entity.importedModel) {
    const id = grid.generation;
    const variant = id === 'g0' || id === 'g2' ? compactCabinets[id] : undefined;
    const name = variant ? variant.label + ' · ' + variant.size.map(n => Math.round(100 * n)).join('×') + ' cm' : 'Borne classique';
    const shell = el('div', { className: 'hint' }, (draft ? 'Châssis proposé · ' : 'Châssis · ') + name);
    shell.dataset.miniShell = id ?? 'legacy';
    generationFields.push(shell);
  }
  if (draft) {
    const apply = el('button', { type: 'button', className: 'primary' }, 'Appliquer ' + draft.generation!.toUpperCase());
    apply.dataset.miniApply = '';
    apply.onclick = () => commit(stored());
    const cancel = el('button', { type: 'button' }, 'Annuler');
    cancel.onclick = () => replace(undefined, `[data-generation-id="${mechanism.grid!.generation ?? grid.generation}"]`);
    const source = mechanism.grid!;
    const removed = (source.choice ?? [source.game]).filter(id => !ids.includes(id)).map(id => MINI_GAMES[id].label);
    const warning = el('div', { className: 'mini-proposal' },
      el('strong', {}, 'Aperçu · ' + about.label),
      el('span', {}, 'Remplacer le catalogue et le thème ?' + (removed.length ? ' Retrait de ' + removed.join(', ') + '.' : '')
        + ((source.goal || source.lives) && source.game !== grid.game ? ' Objectifs et vies réinitialisés.' : '')), apply, cancel);
    warning.setAttribute('role', 'status');
    generationFields.push(warning);
  }
  const suggested = mechanism.prompt === MINI_GAMES[mechanism.grid!.game].prompt ? about.prompt : mechanism.prompt;
  const displayTitle = draft ? el('textarea', { rows: 2, maxLength: 240, value: draftTitle ?? suggested }) : title;
  if (draft) displayTitle.onchange = () => {
    draftTitle = displayTitle.value.trim() || undefined;
    displayTitle.value = draftTitle ?? suggested;
  };
  for (const button of game.querySelectorAll<HTMLButtonElement>('[data-grid-game]')) button.onclick = () => choose(button.dataset.gridGame as Grid['game']);

  // JEUX-3: six sizes, from « Découverte » (2) to « Maître » (7).
  const size = el('select', {}, ...MINI_GAME_SIZES.map(n => {
    const option = el('option', { value: String(n) }, sizeWords(grid.game, n));
    option.selected = n === grid.size;
    return option;
  }));
  size.dataset.gridSize = '';
  size.onchange = () => setGrid({ size: Number(size.value) });
  const draw = el('button', { type: 'button' }, about.kind === 'grid' ? 'Nouvelle grille' : 'Nouveau tirage');
  draw.dataset.gridDraw = '';
  const seed = el('input', { type: 'number', min: '0', max: '999999', step: '1', value: String(grid.seed) });
  seed.dataset.gridSeed = '';
  seed.onchange = () => {
    if (seed.value === '' || !seed.validity.valid) seed.value = String(stored().seed);
    else setGrid({ seed: Number(seed.value) });
  };
  draw.onclick = () => {
    seed.value = String(Math.floor(Math.random() * 1000000));
    setGrid({ seed: Number(seed.value) });
  };
  const reset = el('input', { type: 'checkbox', checked: grid.reset === true });
  reset.dataset.gridReset = '';
  reset.onchange = () => setGrid({ reset: reset.checked ? true : undefined });
  // MJ-3 (greg answers 563, 566): the world waits during the game unless kept running; lives and
  // score to reach, when the game has them (empty = the level's).
  const strict = el('input', { type: 'checkbox', checked: grid.strict !== true });
  strict.dataset.gridStrict = '';
  strict.onchange = () => setGrid({ strict: strict.checked ? undefined : true });
  const live = el('input', { type: 'checkbox', checked: grid.live === true });
  live.dataset.gridLive = '';
  live.onchange = () => setGrid({ live: live.checked ? true : undefined });
  const tuned = (key: 'lives' | 'goal', label: string | undefined, max: number) => {
    if (!label) return [];
    const input = el('input', { type: 'number', min: '1', max: String(max), step: '1', placeholder: 'Selon le niveau', value: grid[key] === undefined ? '' : String(grid[key]) });
    input.dataset.gridTune = key;
    input.onchange = () => {
      const value = Math.round(Number(input.value));
      const bounded = input.value === '' || !Number.isFinite(value) ? undefined : Math.min(max, Math.max(1, value));
      input.value = bounded === undefined ? '' : String(bounded);
      setGrid({ [key]: bounded });
    };
    return [field(label, input)];
  };

  // The window (MJ-1): type, size, colours.
  const look = gameLook(grid);
  const choice = <T extends string>(values: readonly T[], words: Record<T, string>, current: T, key: 'frame' | 'size') => {
    const select = el('select', {}, ...values.map(value => {
      const option = el('option', { value }, words[value]);
      option.selected = value === current;
      return option;
    }));
    select.dataset.miniWindow = key;
    select.onchange = () => setGrid({ window: { ...stored().window, [key]: select.value === WINDOW_DEFAULTS[key] ? undefined : select.value } });
    return select;
  };
  const colour = (key: 'background' | 'frameColor' | 'accent') => {
    const input = el('input', { type: 'color', value: look[key] });
    input.dataset.miniWindow = key;
    input.onchange = () => setGrid({ window: { ...stored().window, [key]: input.value === WINDOW_DEFAULTS[key] ? undefined : input.value } });
    return input;
  };

  // MJ-3: a multi-game borne: the player chooses among the games ticked here (two or more).
  const chosen = new Set(grid.choice ?? (grid.generation ? [grid.game] : []));
  const choicesWords = () => (chosen.size >= 2 ? `Borne multi-jeux : ${chosen.size} jeux` : 'Borne multi-jeux (le joueur choisit son jeu)');
  const choicesSummary = el('summary', {}, choicesWords());
  const choices = el('details', { className: 'mini-game-choice' }, choicesSummary, el('div', { className: 'mini-game-choice-grid' },
    ...ids.map(id => {
      const box = el('input', { type: 'checkbox', checked: chosen.has(id) });
      box.dataset.gridChoice = id;
      if (grid.generation && id === grid.game) box.disabled = true;
      box.onchange = () => {
        if (box.checked) chosen.add(id); else chosen.delete(id);
        setGrid({ choice: chosen.size >= 2 ? ids.filter(item => chosen.has(item)) : undefined });
      };
      const icon = el('span', { className: 'mini-game-choice-icon' });
      icon.innerHTML = miniGameIcon(id, 20);
      return el('label', { className: 'mini-game-choice-item', title: MINI_GAMES[id].label }, box, icon, el('span', {}, MINI_GAMES[id].label));
    })));

  const trial = el('button', { type: 'button', className: 'primary' }, 'Essayer dans sa fenêtre');
  trial.dataset.miniTrial = '';
  trial.onclick = () => {
    stop();
    const current = beginLoad();
    void import('./mini-game-modal').then(({ openMiniGameWindow }) => {
      if (!current()) return;
      trialWindow = openMiniGameWindow({
        id: `trial:${entity.id}`, label: entity.label, title: displayTitle.value,
        settings: stored(), solved: false, trial: true, win: () => true,
        closed: () => {
          trialWindow = undefined;
          removal.disconnect();
          if (current()) { refresh(); trial.focus(); }
        },
      });
      document.removeEventListener('keydown', cancelLoad);
    }).catch(() => failed(current));
  };
  const rule = el('details', { className: 'mini-controls' }, el('summary', {}, 'Règle et commandes'),
    el('p', {}, rules.rule), el('p', {}, rules.hint), el('p', {}, 'Face à la borne, E ouvre le jeu. Une victoire active le signal.'));

  // MJ-10: one click gives the window a whole look (type and colours); the size stays.
  const themes = el('div', { className: 'mini-game-themes' }, ...MINI_GAME_THEMES.map(theme => {
    const swatch = el('button', { type: 'button', className: 'mini-game-theme', title: theme.label }, el('span', {}, theme.label));
    swatch.style.setProperty('--theme-bg', theme.look.background);
    swatch.style.setProperty('--theme-frame', theme.look.frameColor);
    swatch.style.setProperty('--theme-accent', theme.look.accent);
    swatch.style.setProperty('--theme-ink', inkOn(theme.look.background));
    swatch.dataset.miniTheme = theme.id;
    swatch.onclick = () => {
      for (const [key, value] of Object.entries(theme.look)) {
        const input = windowFold.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-mini-window="${key}"]`);
        if (input) input.value = value;
      }
      setGrid({ window: { size: stored().window?.size, ...Object.fromEntries(Object.entries(theme.look).map(([key, value]) => [key, value === WINDOW_DEFAULTS[key as keyof typeof WINDOW_DEFAULTS] ? undefined : value])) } });
    };
    return swatch;
  }));
  if (grid.generation) {
    const profile = (label: string, accent?: string) => {
      const button = el('button', { type: 'button' }, label);
      button.dataset.profileAccent = accent ?? '';
      button.onclick = () => setGrid({ window: { size: stored().window?.size, accent } });
      return button;
    };
    themes.replaceChildren(profile('Vert'));
    if (grid.generation === 'g0') themes.append(profile('Ambre', '#ffb000'));
  }
  themes.setAttribute('role', 'group');
  themes.setAttribute('aria-label', 'Thème de la fenêtre');

  // MJ-4: every game shows its board a moment after it starts. JEUX-2: or is played here.
  const preview = el('canvas', { className: 'grid-game-canvas grid-game-preview', width: 240, height: 180 });
  preview.setAttribute('aria-label', 'Aperçu du jeu au départ');
  preview.dataset.miniPreview = grid.game;
  const stage = el('div', { className: 'mini-game-here' }, preview);
  stage.dataset.miniStage = '';
  const start = el('p', { className: 'hint mini-game-start' });
  start.dataset.miniStart = '';
  start.setAttribute('aria-live', 'polite');
  const play = el('button', { type: 'button' }, '▶ Jouer ici');
  play.dataset.miniPlay = '';
  play.title = 'Jouer au jeu dans la fiche, avec ses réglages (gagner ne change rien)';
  // A settings change can arrive before either import resolves.
  let wantsPlay = false;
  let playing: MiniGame | undefined;
  let trialWindow: MiniGameWindow | undefined;
  let round = 0;
  function nextRequest() {
    const ticket = ++round;
    return () => ticket === round && section.isConnected;
  }
  function failed(current: () => boolean) {
    if (!current()) return;
    stop();
    start.textContent = 'Chargement impossible. Cliquez sur Jouer ici pour réessayer.';
  }
  const removal = new MutationObserver(() => { if (!section.isConnected) stop(); });
  function cancelLoad(event: KeyboardEvent) {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    showPreview();
  }
  function beginLoad() {
    removal.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('keydown', cancelLoad);
    return nextRequest();
  }
  function disposeGame() {
    removal.disconnect();
    document.removeEventListener('keydown', cancelLoad);
    round++;
    // A trial belongs to this sheet, even though its dialog lives in document.body.
    trialWindow?.close();
    playing?.dispose();
    playing = undefined;
    if (!stage.contains(preview)) stage.replaceChildren(preview);
    stage.dataset.miniPlaying = 'false';
  }
  function stop() {
    disposeGame();
    wantsPlay = false;
    play.textContent = '▶ Jouer ici';
    play.setAttribute('aria-pressed', 'false');
  }
  async function playHere(focus: boolean) {
    disposeGame();
    wantsPlay = true;
    play.textContent = '■ Arrêter';
    play.setAttribute('aria-pressed', 'true');
    start.textContent = 'Chargement…';
    const current = beginLoad();
    const settings = stored();
    const mounted = await import('./mini-game-modal').then(({ playMiniGameHere }) =>
      playMiniGameHere(settings, `sheet:${entity.id}`, text => { if (current()) start.textContent = text; }, current)
    ).catch(() => failed(current));
    if (!mounted) return;
    if (!current()) { mounted.dispose(); return; }
    document.removeEventListener('keydown', cancelLoad);
    playing = mounted;
    stage.replaceChildren(mounted.element);
    stage.dataset.miniPlaying = 'true';
    if (focus) mounted.focus();
  }
  play.onclick = () => { if (wantsPlay) showPreview(); else void playHere(true); };

  /** JEUX-1: everything that shows the settings follows them, in place. */
  function refresh() {
    const now = stored();
    const nowLook = gameLook(now);
    const theme = themeOf(nowLook);
    for (const swatch of themes.querySelectorAll<HTMLElement>('[data-mini-theme]')) swatch.setAttribute('aria-pressed', String(swatch.dataset.miniTheme === theme?.id));
    for (const button of themes.querySelectorAll<HTMLElement>('[data-profile-accent]')) {
      button.setAttribute('aria-pressed', String((button.dataset.profileAccent || PROFILES.g0.accent) === nowLook.accent));
    }
    choicesSummary.textContent = choicesWords();
    const style = now.generation === 'g0' ? (nowLook.accent === '#ffb000' ? 'Ambre' : 'Vert')
      : now.generation ? PROFILES[now.generation].label : theme?.label ?? 'à la main';
    windowSummary.textContent = `Fenêtre du jeu · ${style}`;
    section.dataset.gridSize = String(now.size);
    if (wantsPlay) void playHere(false);
    else showPreview();
  }

  function showPreview() {
    stop();
    start.textContent = '';
    const current = nextRequest();
    const settings = stored();
    void import('./mini-game-modal').then(({ previewMiniGame }) => previewMiniGame(preview, settings, current)).then(line => {
      if (current()) start.textContent = line ? `Au départ : ${line}` : '';
    }).catch(() => failed(current));
  }

  // MJ-10: what most authors never change waits in « Réglages avancés » (kept open once opened).
  const advanced = el('details', { className: 'mini-game-advanced' }, el('summary', {}, 'Réglages avancés'),
    field('Graine du tirage', seed), draw,
    el('label', { className: 'settings-check' }, reset, 'Repartir de zéro à chaque ouverture'),
    el('label', { className: 'settings-check' }, live, 'Le monde continue pendant la partie (batterie, ZIA, mécanismes)'),
    ...(about.kind === 'arcade' ? [el('label', { className: 'settings-check' }, strict, 'Proposer « Plus facile » après deux échecs')] : []));
  advanced.dataset.miniAdvanced = '';
  advanced.open = advancedOpen;
  advanced.addEventListener('toggle', () => { advancedOpen = advanced.open; });

  // Everything about the window in one fold, its theme said in the title.
  const windowSummary = el('summary');
  const windowFold = el('details', { className: 'mini-game-advanced' }, windowSummary,
    ...(!grid.generation || grid.generation === 'g0' ? [themes] : []),
    field('Taille', choice(WINDOW_SIZES, WINDOW_SIZE_WORDS, look.size, 'size')),
    ...(grid.generation ? [] : [field('Type', choice(WINDOW_FRAMES, WINDOW_FRAME_WORDS, look.frame, 'frame')),
    field('Fond', colour('background')), field('Cadre', colour('frameColor')), field('Couleur du jeu', colour('accent'))]));
  windowFold.dataset.miniWindowFold = '';
  windowFold.open = windowOpen;
  windowFold.addEventListener('toggle', () => { windowOpen = windowFold.open; });

  const tuning = [...tuned('lives', about.lives, 9), ...tuned('goal', about.goal, 99)];
  const section: HTMLElement = el('section', { className: 'grid-game-settings' },
    ...generationFields, el('div', { className: 'mini-family' }, el('strong', {}, 'Jeu principal'), el('span', {}, about.label)), game,
    field(about.kind === 'grid' ? 'Taille de grille' : 'Difficulté', size),
    ...(tuning.length ? [el('div', { className: 'mini-tuning' }, ...tuning)] : []),
    stage, start, el('div', { className: 'mini-game-here-bar' }, play, trial), rule, field('Titre affiché', displayTitle),
    windowFold,
    ...(ids.length > 1 ? [choices] : []), advanced);
  section.dataset.gridSettings = mechanism.grid!.game;
  if (draft) section.dataset.proposal = grid.game;
  section.dataset.gridGeneration = mechanism.grid!.generation ?? '';
  refresh();
  return section;
}
