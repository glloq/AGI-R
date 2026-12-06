import type { Room } from '../../content/room';
import { expandedTerms, presenceTypes, programConditions, type TerminalProgram } from '../../content/terminals';
import { TerminalSimulator, type SimAction } from '../../runtime/terminal-sim';
import { button, h } from './dom';

export interface PreviewContext {
  room(): Room | undefined;
  program(): TerminalProgram | undefined;
}

/** Time keeps going this long after the author's last action (a confirmation, a delay, a reply). */
const FOLLOW_SECONDS = 8;
const STEP_SECONDS = 0.25;
const speakers: Readonly<Record<string, string>> = { system: 'SYS', error: 'ERR' };

/**
 * The permanent preview of the page (docs/48 § 6.7, U4): the level's terminal as the player sees
 * it — same lines, same speakers, same theme as the game's screen — already connected, with the
 * room's real reactions. A change of the program replays what was done on the new version; the
 * yes / no memories of the room are set below it. Time goes on for a few seconds after each
 * action only (a timer, no frame loop): nothing runs while nobody uses it.
 */
export function mountPreview(context: PreviewContext) {
  let simulator: TerminalSimulator | undefined;
  let built = '';
  let timer = 0;
  let following = 0;

  const history = h('ol', { className: 'terminal-history' });
  history.setAttribute('aria-live', 'polite');
  history.dataset.termPreviewHistory = '';
  const choices = h('div', { className: 'term-preview-choices' });
  const input = h('input', { type: 'text', maxLength: 200, placeholder: 'Tapez comme le joueur…' });
  input.setAttribute('aria-label', 'Saisie de l’aperçu');
  input.dataset.termPreviewInput = '';
  const form = h('form', { className: 'term-preview-input' }, input);
  form.onsubmit = event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    act({ do: 'type', text });
  };
  const glass = h('div', { className: 'terminal-glass' }, history, choices, form);
  const memories = h('div', { className: 'term-preview-memories' });
  const element = h('section', { className: 'term-preview', ariaLabel: 'Aperçu du terminal' },
    h('div', { className: 'term-preview-head' }, h('h3', { textContent: 'Aperçu (comme en jeu)' }),
      button('Indice', () => act({ do: 'hint' }), 'Ce que donne la touche Indice du joueur', { termPreviewHint: '' }),
      button('Recommencer', () => reset(), 'Une nouvelle connexion, depuis le début', { termPreviewReset: '' })),
    glass, memories);
  element.dataset.termPreview = '';

  function make(actions: readonly SimAction[]) {
    const room = context.room();
    const program = context.program();
    if (!room || !program) return undefined;
    const made = new TerminalSimulator(room, program, { reactions: true });
    for (const action of actions) made.act(action);
    return made;
  }

  function reset() {
    simulator = make([{ do: 'connect' }]);
    built = JSON.stringify([context.program(), context.room()?.reactions, context.room()?.memories]);
    follow();
    render();
    input.focus({ preventScroll: true });
  }

  /** The document changed: the same session, replayed on the new version. */
  function changed() {
    if (!element.isConnected) return;
    const key = JSON.stringify([context.program(), context.room()?.reactions, context.room()?.memories]);
    if (key === built && simulator) return;
    const actions = simulator?.recorded ?? [{ do: 'connect' } as const];
    simulator = make(actions);
    built = key;
    render();
  }

  function act(action: SimAction) {
    if (!simulator) reset();
    simulator?.act(action);
    follow();
    render();
  }

  /** A few seconds of time after an action, in steps: the answers that wait arrive by themselves. */
  function follow() {
    following = FOLLOW_SECONDS / STEP_SECONDS;
    if (timer) return;
    timer = window.setInterval(() => {
      if (!simulator || following-- <= 0 || !element.isConnected) { stopTimer(); return; }
      const before = simulator.engine.revision;
      simulator.act({ do: 'wait', seconds: STEP_SECONDS });
      if (simulator.engine.revision !== before) render();
    }, STEP_SECONDS * 1000);
  }
  function stopTimer() {
    window.clearInterval(timer);
    timer = 0;
  }

  function render() {
    const program = context.program();
    const room = context.room();
    element.dataset.terminalTheme = program?.theme ?? 'phosphor';
    if (!simulator || !program || !room) { history.replaceChildren(); choices.replaceChildren(); return; }
    const view = simulator.engine.view();
    history.replaceChildren(...view.lines.map(line => {
      const item = h('li');
      item.dataset.from = line.from;
      const who = line.from === 'player' ? `${program.prompt} ` : speakers[line.from] ? `[${speakers[line.from]}] ` : '';
      if (who) item.append(h('b', { textContent: who }));
      // Text only: what was written or typed is never read as HTML.
      item.append(document.createTextNode(line.text));
      return item;
    }));
    history.scrollTop = history.scrollHeight;
    choices.replaceChildren(...view.choices.map((choice, index) => button(`${index + 1}. ${choice.label}`, () => act({ do: 'choose', choice: choice.id }), undefined, { termPreviewChoice: choice.id })));
    form.hidden = !view.typing;
    // The yes / no memories of the room: what the program may read, set as in the game.
    const flags = (room.memories ?? []).filter(memory => memory.kind === 'flag');
    const toggle = (id: string, text: string, data: 'termPreviewMemory' | 'termPreviewZone') => {
      const box = h('input', { type: 'checkbox', checked: simulator!.value(id) === true });
      box.onchange = () => act({ do: 'signal', entity: id, value: box.checked });
      const label = h('label', { className: 'term-check' }, box, ` ${text}`);
      label.dataset[data] = id;
      return label;
    };
    // The zones the program reads (docs/49): the robot put in or out of them, as in the game.
    const read = new Set<string>();
    for (const { condition } of programConditions(program)) for (const term of expandedTerms(program, condition)) if ('zone' in term) read.add(term.zone);
    const zones = room.entities.filter(entity => read.has(entity.id) && (presenceTypes as readonly string[]).includes(entity.mechanism?.type ?? ''));
    memories.replaceChildren(
      ...(flags.length ? [h('h4', { textContent: 'Mémoires de la salle' })] : []), ...flags.map(memory => toggle(memory.id, memory.label, 'termPreviewMemory')),
      ...(zones.length ? [h('h4', { textContent: 'Le robot est dans…' })] : []), ...zones.map(zone => toggle(zone.id, zone.label, 'termPreviewZone')));
  }

  return {
    element,
    /** Shown with the page: a fresh connection on the current program. */
    show() { reset(); },
    hide() { stopTimer(); },
    changed,
  };
}
