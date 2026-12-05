import type { Entity } from '../content/room';
import { terminalModeWords } from '../content/terminals';
import type { TerminalEngine, TerminalLine, TerminalView } from '../runtime/terminal-engine';
import type { World } from '../runtime/world';
import type { WorldAction } from '../runtime/world-snapshot';

const TYPING_KEY = 'agi-r-terminal-typing';
/** Letters a second of the progressive display (skippable, can be turned off). */
const LETTERS_PER_SECOND = 70;
/** Commands typed kept for ↑ / ↓. */
const RECALL = 20;

export interface TerminalCamera {
  readonly focus: [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  /** Part of the width the text covers: the picture's centre moves right by half of it. */
  readonly shift: number;
}

export interface TerminalUiOptions {
  readonly world: World;
  /** Applies an action at once and logs it for the replay (as the terminal answers of the panels). */
  act(action: Extract<WorldAction, { type: 'terminal' }>): unknown;
  /** Frames the terminal (split view) or gives the camera back (undefined). */
  frame(camera: TerminalCamera | undefined): void;
  /** Driving stops while the robot walks to the terminal and while the session is open. */
  opened(): void;
  /** Focus back to the game once the terminal is left. */
  closed(): void;
}

function typingPreference(value?: boolean) {
  try {
    if (value !== undefined) localStorage.setItem(TYPING_KEY, value ? 'on' : 'off');
    return localStorage.getItem(TYPING_KEY) !== 'off';
  } catch {
    return value ?? true;
  }
}

const speakerWords: Record<TerminalLine['from'], string> = { terminal: '', system: 'SYSTÈME', error: 'ERREUR', player: 'R-01' };

/**
 * The player's side of a programmable terminal (docs/47 § 4–6). E on a programmed console asks the
 * world to bring the robot in front of it (the world checks the way and refuses with a reason);
 * once there the session is opened and the screen splits: the text on the left, over the canvas
 * (HTML, never `innerHTML` of anything typed or authored), the terminal itself on the right,
 * drawn by the same renderer and camera. Échap, « Quitter », the terminal closing itself or
 * losing power give the controls and the camera back. Nothing here decides what the terminal
 * says: the engine does, this only shows its view and sends what the player types or chooses.
 */
export function mountTerminalUi(host: HTMLElement, options: TerminalUiOptions) {
  const { world } = options;
  let state: { kind: 'approaching' | 'open'; entity: Entity; engine: TerminalEngine } | undefined;
  let typing = typingPreference();
  let shownRevision = -1;
  /** Progressive display: the line being written and the letters shown so far. */
  let writing: { n: number; shown: number; since: number } | undefined;
  const recall: string[] = [];
  let recallAt = 0;
  let lastNotices = new Map<string, number>();
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  host.dataset.terminal = '';
  const toast = document.createElement('div');
  toast.className = 'terminal-toast';
  toast.setAttribute('role', 'status');
  toast.hidden = true;
  host.append(toast);
  function say(text: string) {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
  }

  // ---- The overlay (built once, shown while a session is open) ----------------------------------
  const overlay = document.createElement('section');
  overlay.className = 'terminal-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.hidden = true;
  const header = document.createElement('header');
  const title = document.createElement('h2');
  const mode = document.createElement('span');
  mode.className = 'terminal-mode';
  const hintButton = document.createElement('button');
  hintButton.type = 'button';
  hintButton.textContent = 'Indice';
  hintButton.dataset.terminalHint = '';
  const typingButton = document.createElement('button');
  typingButton.type = 'button';
  typingButton.textContent = 'Défilement';
  typingButton.title = 'Texte lettre par lettre (mémorisé dans ce navigateur)';
  const quit = document.createElement('button');
  quit.type = 'button';
  quit.textContent = 'Quitter';
  header.append(title, mode, hintButton, typingButton, quit);
  const history = document.createElement('ol');
  history.className = 'terminal-history';
  history.setAttribute('aria-live', 'polite');
  const waiting = document.createElement('p');
  waiting.className = 'terminal-waiting';
  waiting.hidden = true;
  const choiceText = document.createElement('p');
  choiceText.className = 'terminal-choice-text';
  const choices = document.createElement('div');
  choices.className = 'terminal-choices';
  choices.setAttribute('role', 'group');
  const form = document.createElement('form');
  form.className = 'terminal-input';
  const prompt = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 200;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Saisie du terminal');
  prompt.append(input);
  const promptText = document.createElement('span');
  prompt.prepend(promptText);
  form.append(prompt);
  const footer = document.createElement('footer');
  footer.textContent = 'Entrée : envoyer · ↑ ↓ : commandes précédentes · Espace ou clic : passer · Échap : quitter';
  overlay.append(header, history, waiting, choiceText, choices, form, footer);
  host.append(overlay);
  typingButton.setAttribute('aria-pressed', String(typing));

  const items = new Map<number, HTMLLIElement>();

  function lineElement(line: TerminalLine) {
    const item = document.createElement('li');
    item.dataset.from = line.from;
    item.dataset.n = String(line.n);
    const who = speakerWords[line.from];
    if (who) {
      const label = document.createElement('b');
      label.textContent = line.from === 'player' ? '> ' : `${who} · `;
      item.append(label);
    }
    // Text only: what the author wrote or the player typed is never read as HTML.
    item.append(document.createTextNode(line.text));
    return item;
  }

  function textNode(item: HTMLLIElement) {
    return item.lastChild as Text;
  }

  /** Lines added since the last view; the newest terminal line is written letter by letter. */
  function renderLines(view: TerminalView, now: number) {
    const keep = new Set(view.lines.map(line => line.n));
    for (const [n, item] of items) if (!keep.has(n)) { item.remove(); items.delete(n); }
    for (const line of view.lines) {
      if (items.has(line.n)) continue;
      const item = lineElement(line);
      items.set(line.n, item);
      history.append(item);
      if (line.from !== 'player' && typing && state?.engine.program.typing) {
        // A line arriving while another is written: the previous one is completed at once.
        if (writing) finishWriting();
        writing = { n: line.n, shown: 0, since: now };
        textNode(item).data = '';
      }
    }
    history.scrollTop = history.scrollHeight;
  }

  function finishWriting() {
    if (!writing) return;
    const item = items.get(writing.n);
    const line = state?.engine.view().lines.find(entry => entry.n === writing!.n);
    if (item && line) textNode(item).data = line.text;
    writing = undefined;
  }

  function advanceWriting(now: number) {
    if (!writing || !state) return;
    const item = items.get(writing.n);
    const line = state.engine.view().lines.find(entry => entry.n === writing!.n);
    if (!item || !line) { writing = undefined; return; }
    const shown = Math.min(line.text.length, Math.floor((now - writing.since) / 1000 * LETTERS_PER_SECOND));
    if (shown !== writing.shown) {
      writing.shown = shown;
      textNode(item).data = line.text.slice(0, shown);
      history.scrollTop = history.scrollHeight;
    }
    if (shown >= line.text.length) writing = undefined;
  }

  function renderControls(view: TerminalView) {
    mode.textContent = terminalModeWords[view.mode];
    hintButton.hidden = !view.hints;
    waiting.hidden = !view.waiting;
    waiting.textContent = view.waiting === 'confirmation' ? 'En attente de confirmation…' : view.waiting === 'signal' ? 'En attente d’un signal…' : view.waiting === 'time' ? '…' : '';
    choiceText.hidden = !view.choices.length || !view.choiceText;
    choiceText.textContent = view.choices.length ? view.choiceText ?? '' : '';
    const current = [...choices.children].map(button => (button as HTMLElement).dataset.choice).join();
    if (current !== view.choices.map(choice => choice.id).join()) {
      const focused = choices.contains(document.activeElement) || document.activeElement === document.body;
      choices.replaceChildren(...view.choices.map((choice, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.choice = choice.id;
        button.textContent = `${index + 1}. ${choice.label}`;
        button.onclick = () => choose(choice.id);
        return button;
      }));
      // New choices take the focus (1–9, ↑ ↓, Entrée); the input stays one click or Tab away.
      if (view.choices.length) (choices.firstElementChild as HTMLElement | null)?.focus();
      else if (focused && view.typing) input.focus();
    }
    form.hidden = !view.typing;
    promptText.textContent = `${view.prompt} `;
    overlay.dataset.terminalMode = view.mode;
    overlay.dataset.terminalWaiting = view.waiting ?? '';
    if (view.typing && !choices.contains(document.activeElement) && document.activeElement !== input && overlay.contains(document.activeElement) === false) input.focus();
  }

  function render(now: number) {
    if (state?.kind !== 'open') return;
    const view = state.engine.view();
    if (view.revision !== shownRevision) {
      shownRevision = view.revision;
      renderLines(view, now);
      renderControls(view);
    }
    advanceWriting(now);
  }

  function choose(choice: string) {
    if (state?.kind !== 'open') return;
    finishWriting();
    options.act({ type: 'terminal', entity: state.entity.id, op: 'choose', choice });
    render(performance.now());
  }

  // ---- Opening and closing -----------------------------------------------------------------------
  function camera(entity: Entity, engine: TerminalEngine): TerminalCamera {
    const [cx, cy, cz] = world.position(entity);
    const [px, , pz] = world.player;
    const settings = engine.program.approach?.camera ?? { distance: 0.35, height: 0.1, fov: 55, text: 0.6 };
    // The screen: the face of the box turned towards the robot (the camera must not start inside it).
    const length = Math.hypot(px - cx, pz - cz) || 1;
    const [dx, dz] = [(px - cx) / length, (pz - cz) / length];
    const depth = Math.abs(dx) * entity.size[0] / 2 + Math.abs(dz) * entity.size[2] / 2 + 0.02;
    return {
      focus: [cx + dx * depth, cy + entity.size[1] * 0.15, cz + dz * depth],
      yaw: Math.atan2(dx, dz), pitch: Math.atan2(settings.height, settings.distance),
      distance: settings.distance,
      shift: settings.text / 2,
    };
  }

  function openSession(entity: Entity, engine: TerminalEngine) {
    const result = options.act({ type: 'terminal', entity: entity.id, op: 'connect' }) as { ok: boolean; reason?: string } | false;
    if (!result || !result.ok) {
      say((result && result.reason) || 'Terminal indisponible.');
      leave(false);
      return;
    }
    state = { kind: 'open', entity, engine };
    title.textContent = entity.label;
    overlay.setAttribute('aria-label', `Terminal : ${entity.label}`);
    overlay.dataset.terminal = entity.id;
    const text = engine.program.approach?.camera.text ?? 0.6;
    overlay.style.setProperty('--terminal-text', `${Math.round(text * 100)}%`);
    history.replaceChildren();
    items.clear();
    shownRevision = -1;
    writing = undefined;
    overlay.hidden = false;
    host.dataset.terminal = `open:${entity.id}`;
    options.frame(camera(entity, engine));
    render(performance.now());
    input.focus();
  }

  /** Back to the game: the session closes (when open), the camera and the controls come back. */
  function leave(disconnect = true) {
    const current = state;
    state = undefined;
    writing = undefined;
    overlay.hidden = true;
    host.dataset.terminal = '';
    if (!current) return;
    if (current.kind === 'approaching') options.act({ type: 'terminal', entity: current.entity.id, op: 'cancel' });
    else if (disconnect && current.engine.open) options.act({ type: 'terminal', entity: current.entity.id, op: 'disconnect' });
    options.frame(undefined);
    options.closed();
  }

  // ---- Input -----------------------------------------------------------------------------------
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (state?.kind !== 'open') return;
    finishWriting();
    const text = input.value;
    input.value = '';
    if (text.trim() && recall.at(-1) !== text) {
      recall.push(text);
      if (recall.length > RECALL) recall.shift();
    }
    recallAt = recall.length;
    options.act({ type: 'terminal', entity: state.entity.id, op: 'submit', text });
    render(performance.now());
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (!recall.length) return;
      event.preventDefault();
      recallAt = Math.max(0, Math.min(recall.length, recallAt + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = recall[recallAt] ?? '';
    }
  });
  overlay.addEventListener('keydown', event => {
    // The game never sees what is typed here.
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      leave();
      return;
    }
    const inInput = event.target === input;
    if (!inInput && (event.key === ' ' || event.key === 'Enter') && writing) {
      event.preventDefault();
      finishWriting();
      return;
    }
    if (!inInput && /^[1-9]$/.test(event.key)) {
      const button = choices.children[Number(event.key) - 1] as HTMLButtonElement | undefined;
      if (button) { event.preventDefault(); button.click(); }
    }
    if (!inInput && (event.key === 'ArrowDown' || event.key === 'ArrowUp') && choices.contains(document.activeElement)) {
      event.preventDefault();
      const list = [...choices.children] as HTMLElement[];
      const index = list.indexOf(document.activeElement as HTMLElement);
      list[(index + (event.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
    }
  });
  overlay.addEventListener('keyup', event => event.stopPropagation());
  history.addEventListener('click', () => finishWriting());
  quit.onclick = () => leave();
  hintButton.onclick = () => {
    if (state?.kind !== 'open') return;
    options.act({ type: 'terminal', entity: state.entity.id, op: 'hint' });
    render(performance.now());
  };
  typingButton.onclick = () => {
    typing = typingPreference(!typing);
    typingButton.setAttribute('aria-pressed', String(typing));
    if (!typing) finishWriting();
  };

  return {
    /** Programmed terminals take E: the robot walks there, then the session opens. */
    handles: (entity: Entity) => world.terminals?.of(entity.id) !== undefined,
    get open() { return state?.kind === 'open'; },
    /** Walking there or connected: the keys do not drive. */
    get busy() { return state !== undefined; },
    get entity() { return state?.entity; },
    activate(entity: Entity) {
      if (state?.entity.id === entity.id) { leave(); return; }
      if (state) leave();
      const engine = world.terminals?.of(entity.id);
      if (!engine) return;
      const result = options.act({ type: 'terminal', entity: entity.id, op: 'approach' }) as { ok: boolean; reason?: string } | false;
      // `false`: the world refused any action (controls taken by a sequence, empty battery).
      if (!result) { say('Le robot ne peut pas agir pour l’instant.'); return; }
      if (!result.ok) { say(result.reason ?? 'Terminal indisponible.'); return; }
      state = { kind: 'approaching', entity, engine };
      host.dataset.terminal = `approaching:${entity.id}`;
      options.opened();
    },
    /** A movement key during the walk: the player takes the robot back. */
    cancel() {
      if (state?.kind === 'approaching') leave();
    },
    close: () => leave(),
    /** At the render cadence: the walk, the session's new lines, the letters, the notices. */
    refresh(now: number) {
      // A cinematic or a reaction that takes the controls (« prend la main ») ends the session:
      // its camera and its lock come first (docs/47 § 5).
      if (state && world.controlLock !== 'none') {
        say('Session interrompue par la séquence en cours.');
        leave();
        return;
      }
      if (state?.kind === 'approaching') {
        const approach = world.approach;
        if (approach?.entity === state.entity.id && approach.status === 'arrived') openSession(state.entity, state.engine);
        else if (!approach || approach.status === 'blocked') {
          say(approach?.reason ?? 'Le robot ne peut pas atteindre le terminal.');
          leave();
        }
      } else if (state?.kind === 'open') {
        // The terminal ended the session (close, power, lock by Automatiser…): back to the game.
        if (!state.engine.open) leave(false);
        else render(now);
      }
      // Discreet notices of terminals the player is not using.
      if (world.terminals) {
        const next = new Map<string, number>();
        for (const engine of world.terminals.engines.values()) {
          const notices = engine.counters.notices;
          next.set(engine.program.id, notices);
          if (notices > (lastNotices.get(engine.program.id) ?? 0) && !engine.open) say(`Nouveau message sur « ${engine.program.label} ».`);
        }
        lastNotices = next;
      }
    },
    dispose() {
      leave();
      clearTimeout(toastTimer);
      overlay.remove();
      toast.remove();
    },
  };
}

export type TerminalUi = ReturnType<typeof mountTerminalUi>;
