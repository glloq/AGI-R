import type { Room } from '../../content/room';
import { lintCounts, lintTerminals, type LintItem } from '../../content/terminal-lint';
import { messageTable } from '../../content/terminal-edit';
import type { ScenarioStep, TerminalProgram, TerminalScenario } from '../../content/terminals';
import type { Diagnostic } from '../../runtime/terminal-engine';
import { runScenario, TerminalSimulator, type SimAction, type SimEvent, type SimSave } from '../../runtime/terminal-sim';

export interface TestContext {
  room(): Room | undefined;
  program(): TerminalProgram | undefined;
  commit(room: Room): boolean;
  navigate(path: readonly (string | number)[]): void;
  report(text: string): void;
}

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { dataset?: Record<string, string> } = {}, ...children: (Node | string)[]) => {
  const node = document.createElement(tag);
  const { dataset, ...rest } = props;
  Object.assign(node, rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
};
const button = (text: string, onclick: () => void, data?: string, title?: string) => h('button', { type: 'button', textContent: text, onclick, ...(title ? { title } : {}), ...(data ? { dataset: { [data]: '' } } : {}) });

type Entry = { time: number; kind: string; text: string; correlation?: number; detail?: string };

/**
 * The « Test » tab (docs/47 § 14–17): the program in the light simulator — the real engine and,
 * if wanted, the room's real reactions — without the 3D room. The author connects, types,
 * chooses, injects messages and signal values, moves time, saves and restores a state, replays
 * the session after a change; the timeline joins what the engine and the simulator did, filtered
 * by kind or by correlation id. The scenarios of the terminal run here (one or all); the checker
 * lists what to fix, each item opening the element concerned.
 */
export function mountTestPanel(container: HTMLElement, context: TestContext) {
  let simulator: TerminalSimulator | undefined;
  let built = '';
  let reactions = true;
  let saved: SimSave | undefined;
  let playing = 0;
  let filterKind = '';
  let filterCorrelation = '';
  let results = new Map<string, ReturnType<typeof runScenario>>();
  let stale = false;

  const transcript = h('ol', { className: 'term-transcript', ariaLive: 'polite' });
  transcript.dataset.termTranscript = '';
  const choices = h('div', { className: 'term-sim-choices' });
  const input = h('input', { type: 'text', placeholder: 'Saisie du joueur…', maxLength: 200 });
  input.setAttribute('aria-label', 'Saisie simulée');
  input.dataset.termSimInput = '';
  const state = h('dl', { className: 'term-sim-state' });
  const timeline = h('ol', { className: 'term-timeline' });
  timeline.dataset.termTimeline = '';
  const scenarios = h('div', { className: 'term-scenarios' });
  const checks = h('ol', { className: 'term-checks' });
  checks.dataset.termChecks = '';
  const staleNote = h('p', { className: 'term-stale', hidden: true, textContent: 'Le programme a changé : « Rejouer » relance la session enregistrée sur la nouvelle version.' });
  const messageSelect = h('select');
  messageSelect.setAttribute('aria-label', 'Message à injecter');
  const signalSelect = h('select');
  signalSelect.setAttribute('aria-label', 'Signal ou mémoire à régler');
  const signalValue = h('input', { type: 'text', value: 'oui', size: 5 });
  signalValue.setAttribute('aria-label', 'Valeur (oui, non ou un nombre)');
  const kindSelect = h('select');
  kindSelect.setAttribute('aria-label', 'Filtrer le journal par type');
  for (const [value, label] of [['', 'Tout'], ['input', 'Saisies'], ['command', 'Commandes'], ['response', 'Réponses'], ['rejected', 'Rejets'], ['effect', 'Effets'], ['signal-out', 'Signaux émis'], ['signal-in', 'Signaux reçus'], ['await', 'Attentes'], ['confirm', 'Confirmations'], ['node', 'Nœuds'], ['inbound', 'Réactions'], ['queue', 'File'], ['hint', 'Indices'], ['sim', 'Simulateur']]) kindSelect.append(h('option', { value: value!, textContent: label! }));
  const correlationInput = h('input', { type: 'search', placeholder: 'n° de corrélation', size: 8 });
  correlationInput.setAttribute('aria-label', 'Filtrer par corrélation');
  const playButton = button('▶ Lecture', () => setPlaying(!playing), 'termSimPlay', 'Le temps avance tout seul (10 pas par seconde)');
  const reactionsBox = h('input', { type: 'checkbox', checked: true });
  reactionsBox.onchange = () => { reactions = reactionsBox.checked; reset(); };
  const clock = h('span', { className: 'term-sim-clock' });

  function program() {
    return context.program();
  }

  function make(actions: readonly SimAction[] = []) {
    const room = context.room();
    const current = program();
    if (!room || !current) return undefined;
    const made = new TerminalSimulator(room, current, { reactions });
    for (const action of actions) made.act(action);
    return made;
  }

  /** « Réinitialiser »: the terminal alone is rebuilt from the document, nothing else reloads. */
  function reset() {
    simulator = make();
    built = JSON.stringify(program());
    stale = false;
    saved = undefined;
    render();
  }

  function act(action: SimAction) {
    if (!simulator || built !== JSON.stringify(program())) {
      // A changed program: the session goes on with the new version (what was done is replayed).
      simulator = make(simulator?.recorded ?? []);
      built = JSON.stringify(program());
    }
    simulator?.act(action);
    stale = false;
    render();
  }

  function setPlaying(on: boolean) {
    clearInterval(playing);
    playing = on ? window.setInterval(() => { if (simulator) { simulator.advance(0.1); render(); } }, 100) : 0;
    playButton.textContent = on ? '⏸ Pause' : '▶ Lecture';
    playButton.setAttribute('aria-pressed', String(on));
  }

  function parseValue(text: string): boolean | number {
    const value = text.trim().toLowerCase();
    if (['oui', 'true', 'vrai', '1'].includes(value)) return true;
    if (['non', 'false', 'faux', '0'].includes(value)) return false;
    const number = Number(value.replace(',', '.'));
    return Number.isFinite(number) ? number : true;
  }

  const controls = h('div', { className: 'term-sim-controls', role: 'toolbar' },
    button('Réinitialiser', reset, 'termSimReset', 'Repart du document : seul ce terminal est reconstruit'),
    button('Connecter', () => act({ do: 'connect' }), 'termSimConnect'),
    button('Déconnecter', () => act({ do: 'disconnect' })),
    button('Indice', () => act({ do: 'hint' })),
    button('Pas', () => { simulator?.tick(); render(); }, undefined, 'Un pas de simulation (1/30 s)'),
    button('+1 s', () => act({ do: 'wait', seconds: 1 }), 'termSimWait'),
    playButton,
    button('Événement suivant', () => { if (simulator) { const at = simulator.nextEvent(); render(); context.report(at === undefined ? 'Aucun événement en attente.' : `Temps avancé jusqu’à ${at.toFixed(2)} s.`); } }, undefined, 'Avance jusqu’au prochain délai (attente, minuterie, expiration)'),
    button('Sauver l’état', () => { if (simulator) { saved = simulator.save(); context.report(`État du test sauvé à ${simulator.time.toFixed(1)} s.`); } }),
    button('Restaurer', () => { if (simulator && saved) { simulator.load(saved); render(); context.report('État du test restauré.'); } }),
    button('Rejouer', () => { simulator = make(simulator?.recorded ?? []); built = JSON.stringify(program()); stale = false; render(); context.report('Session rejouée sur la version actuelle du programme.'); }, 'termSimReplay', 'Rejoue les actions enregistrées sur la version actuelle du programme'),
    h('label', { className: 'term-check' }, reactionsBox, ' Automatiser'),
    clock);
  const form = h('form', { className: 'term-sim-input' }, input, h('button', { type: 'submit', textContent: 'Envoyer' }));
  form.onsubmit = event => {
    event.preventDefault();
    act({ do: 'type', text: input.value });
    input.value = '';
    input.focus();
  };
  const inject = h('div', { className: 'term-sim-inject' },
    messageSelect, button('Envoyer le message', () => { if (messageSelect.value) act({ do: 'message', message: messageSelect.value }); }, 'termSimMessage'),
    signalSelect, signalValue, button('Régler', () => { if (signalSelect.value) act({ do: 'signal', entity: signalSelect.value, value: parseValue(signalValue.value) }); }, 'termSimSignal'));
  kindSelect.onchange = () => { filterKind = kindSelect.value; renderTimeline(); };
  correlationInput.oninput = () => { filterCorrelation = correlationInput.value.trim(); renderTimeline(); };
  const scenarioBar = h('div', { className: 'term-sim-controls' },
    button('Lancer tous les scénarios', () => runAll(), 'termRunAll'),
    button('Enregistrer la session comme scénario', () => saveScenario(), 'termSaveScenario', 'Les actions faites ici, avec ce que le terminal a dit en dernier comme attente'));

  container.replaceChildren(
    h('div', { className: 'term-test-grid' },
      h('section', { className: 'term-test-sim', ariaLabel: 'Simulateur' }, h('h3', { textContent: 'Simulateur (sans la salle 3D)' }), controls, staleNote, transcript, choices, form, inject),
      h('section', { className: 'term-test-state', ariaLabel: 'État' }, h('h3', { textContent: 'État' }), state),
      h('section', { className: 'term-test-timeline', ariaLabel: 'Diagnostic' }, h('h3', { textContent: 'Diagnostic' }), h('div', { className: 'term-sim-controls' }, kindSelect, correlationInput), timeline),
      h('section', { className: 'term-test-scenarios', ariaLabel: 'Scénarios' }, h('h3', { textContent: 'Scénarios de test' }), scenarioBar, scenarios),
      h('section', { className: 'term-test-checks', ariaLabel: 'Validation' }, h('h3', { textContent: 'Validation' }), checks)));

  function renderTranscript() {
    if (!simulator) { transcript.replaceChildren(h('li', { textContent: 'Choisissez un terminal.' })); return; }
    transcript.replaceChildren(...simulator.lines.map(line => h('li', { textContent: line.from === 'player' ? `> ${line.text}` : line.text, dataset: { from: line.from } })));
    transcript.scrollTop = transcript.scrollHeight;
    const view = simulator.engine.view();
    choices.replaceChildren(...view.choices.map((choice, index) => button(`${index + 1}. ${choice.label}`, () => act({ do: 'choose', choice: choice.id }))));
    input.disabled = !view.typing;
    clock.textContent = `t = ${simulator.time.toFixed(1)} s`;
  }

  function renderState() {
    state.replaceChildren();
    if (!simulator) return;
    const row = (key: string, value: string) => state.append(h('dt', { textContent: key }), h('dd', { textContent: value }));
    const view = simulator.engine.view();
    row('Session', view.open ? 'ouverte' : 'fermée');
    row('Mode', view.mode);
    row('Expression', view.face ?? '—');
    row('Attente', view.waiting ?? '—');
    row('File', `${view.stored} en attente, ${view.notices} notification(s)`);
    for (const variable of program()?.variables ?? []) row(`var ${variable.id}`, String(simulator.engine.variable(variable.id)));
    for (const memory of context.room()?.memories ?? []) row(`mémoire ${memory.id}`, String(simulator.value(memory.id)));
    row('Signaux émis', simulator.sent.join(', ') || '—');
  }

  function entries(): Entry[] {
    if (!simulator) return [];
    const engine: Entry[] = simulator.engine.diagnostics.map((item: Diagnostic) => ({
      time: item.time, kind: item.kind, text: item.text,
      ...(item.correlation !== undefined ? { correlation: item.correlation } : {}),
      ...(item.condition ? { detail: item.condition.terms.map(term => `${JSON.stringify(term.term)} = ${JSON.stringify(term.value)} → ${term.holds ? 'vrai' : 'faux'}`).join(' ; ') } : {}),
      ...(item.cost !== undefined ? { detail: `${item.cost} µs` } : {}),
    }));
    const sim: Entry[] = simulator.timeline.map((item: SimEvent) => ({ time: item.time, kind: 'sim', text: item.text, ...(item.correlation !== undefined ? { correlation: item.correlation } : {}) }));
    return [...engine, ...sim].sort((a, b) => a.time - b.time);
  }

  function renderTimeline() {
    const shown = entries().filter(entry => (!filterKind || entry.kind === filterKind) && (!filterCorrelation || String(entry.correlation ?? '') === filterCorrelation)).slice(-200);
    timeline.replaceChildren(...shown.map(entry => {
      const item = h('li', { dataset: { kind: entry.kind } },
        h('span', { className: 'term-time', textContent: `${entry.time.toFixed(2)} s` }), ' ',
        h('span', { className: 'term-kind', textContent: entry.kind }), ' ', entry.text);
      if (entry.correlation !== undefined) {
        const tag = button(`#${entry.correlation}`, () => { correlationInput.value = String(entry.correlation); filterCorrelation = String(entry.correlation); renderTimeline(); }, undefined, 'Ne montrer que ce qui découle de la même demande');
        tag.className = 'term-correlation';
        item.append(' ', tag);
      }
      if (entry.detail) item.append(h('small', { textContent: ` — ${entry.detail}` }));
      return item;
    }));
    timeline.scrollTop = timeline.scrollHeight;
  }

  function scenarioList(): TerminalScenario[] {
    const id = program()?.id;
    return (context.room()?.terminalScenarios ?? []).filter(scenario => scenario.terminal === id);
  }

  function run(scenario: TerminalScenario) {
    const room = context.room();
    if (!room) return;
    const started = performance.now();
    const result = runScenario(room, scenario);
    results.set(scenario.id, result);
    context.report(`Scénario « ${scenario.label} » : ${result.pass ? 'PASS' : 'FAIL'} (${(performance.now() - started).toFixed(1)} ms).`);
    renderScenarios();
  }

  function runAll() {
    const list = scenarioList();
    for (const scenario of list) run(scenario);
    const failed = list.filter(scenario => !results.get(scenario.id)?.pass).length;
    context.report(list.length ? `${list.length - failed}/${list.length} scénario(s) PASS.` : 'Aucun scénario pour ce terminal.');
  }

  function renderScenarios() {
    const list = scenarioList();
    scenarios.replaceChildren(...(list.length ? list.map(scenario => {
      const result = results.get(scenario.id);
      const status = h('b', { className: 'term-verdict', textContent: result ? (result.pass ? 'PASS' : 'FAIL') : '—', dataset: { verdict: result ? (result.pass ? 'pass' : 'fail') : '' } });
      const block = h('div', { className: 'term-scenario', dataset: { termScenario: scenario.id } },
        status, ' ', h('span', { textContent: scenario.label }), ' ',
        button('Lancer', () => run(scenario)),
        button('Supprimer', () => {
          const room = context.room();
          if (room && context.commit({ ...room, terminalScenarios: (room.terminalScenarios ?? []).filter(item => item.id !== scenario.id) })) results.delete(scenario.id);
        }));
      const failed = result?.steps.filter(step => !step.ok) ?? [];
      if (failed.length) block.append(h('ul', {}, ...failed.map(step => h('li', { textContent: `étape ${step.index + 1} (${step.step.do}) : ${step.detail ?? 'échec'}` }))));
      return block;
    }) : [h('p', { textContent: 'Aucun scénario : jouez une session ci-dessus puis « Enregistrer la session comme scénario ».' })]));
  }

  function saveScenario() {
    const room = context.room();
    const current = program();
    if (!room || !current || !simulator?.recorded.length) return context.report('Jouez d’abord quelques actions dans le simulateur.');
    const steps: ScenarioStep[] = [];
    for (const action of simulator.recorded) {
      if (action.do === 'power') continue;
      steps.push(action as ScenarioStep);
    }
    const last = simulator.lines.filter(line => line.from !== 'player').at(-1);
    if (last) steps.push({ do: 'expect-text', contains: last.text.slice(0, 200) });
    for (const message of new Set(simulator.sent)) steps.push({ do: 'expect-sent', message });
    const taken = new Set((room.terminalScenarios ?? []).map(scenario => scenario.id));
    let index = 1;
    while (taken.has(`session-${index}`)) index++;
    const scenario = { id: `session-${index}`, label: `Session ${index}`, terminal: current.id, setup: { signals: {}, carries: [], capabilities: [], visits: 0 }, steps: steps.slice(0, 64) };
    if (context.commit({ ...room, terminalScenarios: [...(room.terminalScenarios ?? []), scenario] })) context.report(`Scénario « ${scenario.label} » enregistré (${scenario.steps.length} étapes).`);
  }

  function renderChecks() {
    const room = context.room();
    const items: LintItem[] = room ? lintTerminals(room) : [];
    const id = program()?.id;
    const mine = items.filter(item => !item.terminal || item.terminal === id);
    const counts = lintCounts(mine);
    checks.replaceChildren(
      h('li', { className: 'term-check-summary', textContent: `${counts.errors} erreur(s), ${counts.warnings} avertissement(s), ${counts.suggestions} suggestion(s)` }),
      ...mine.map(item => {
        const entry = h('li', { dataset: { level: item.level } });
        entry.append(button(item.message, () => context.navigate(item.path), undefined, 'Ouvrir l’élément concerné'));
        return entry;
      }));
  }

  function renderPickers() {
    const room = context.room();
    const messages = room ? messageTable(room).map(entry => entry.message) : [];
    const keepMessage = messageSelect.value;
    messageSelect.replaceChildren(...messages.map(message => h('option', { value: message, textContent: message })));
    if (messages.includes(keepMessage)) messageSelect.value = keepMessage;
    const keepSignal = signalSelect.value;
    const options = [
      ...(room?.memories ?? []).map(memory => ({ id: memory.id, label: `mémoire : ${memory.label}` })),
      ...(room?.entities ?? []).filter(entity => entity.mechanism && !['decal', 'item', 'lamp', 'light'].includes(entity.mechanism.type)).map(entity => ({ id: entity.id, label: entity.label })),
    ];
    signalSelect.replaceChildren(...options.map(option => h('option', { value: option.id, textContent: option.label })));
    if (options.some(option => option.id === keepSignal)) signalSelect.value = keepSignal;
  }

  function render() {
    renderTranscript();
    renderState();
    renderTimeline();
    renderScenarios();
    staleNote.hidden = !stale;
  }

  return {
    /** The tab is shown: a simulator for the program, the pickers and checks of the document. */
    show() {
      if (!simulator || simulator.program.id !== program()?.id) reset();
      renderPickers();
      renderChecks();
      render();
    },
    /** The document changed: checks again; the session is replayed on the next action (or « Rejouer »). */
    changed() {
      stale = simulator !== undefined && built !== JSON.stringify(program());
      results = new Map();
      renderPickers();
      renderChecks();
      render();
    },
    get simulator() { return simulator; },
    hide() { setPlaying(false); },
    dispose() { setPlaying(false); },
  };
}
