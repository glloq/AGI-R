import { consoleFaces, type FaceId } from '../content/console-faces';
import type { Entity } from '../content/room';
import { isChatTheme, terminalModeWords, type TerminalViewMode } from '../content/terminals';
import { screenFace } from '../content/terminal-screen';
import type { TerminalEngine, TerminalLine, TerminalView } from '../runtime/terminal-engine';
import { frameTerminal } from '../runtime/terminal-framing';
import type { World } from '../runtime/world';
import type { WorldAction } from '../runtime/world-snapshot';
import { paintFace } from '../rendering/console/face-painter';
import { terminalTyping } from './layout';

/** Letters a second of the progressive display (skippable, can be turned off). */
const LETTERS_PER_SECOND = 70;
/** Commands typed kept for ↑ / ↓. */
const RECALL = 20;

export interface TerminalCamera {
  readonly focus: [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  readonly fov: number;
  /** Part of the width the text covers: the picture's centre moves right by half of it. */
  readonly shift: number;
  /** Narrow window, the text a band at the bottom: the centre moves up by half of its height. */
  readonly rise: number;
  /** Where the robot's head looks: at the screen (yaw, pitch), or nowhere in particular. */
  readonly aim?: readonly [number, number];
}

/** Narrow windows put the text at the bottom (style.css, same width). */
const NARROW = '(max-width: 720px)';
const NARROW_TEXT = 0.55;
/** Side of the console's face drawn in the header of the messenger themes (CSS pixels). */
const FACE_SIZE = 44;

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

const speakerWords: Record<TerminalLine['from'], string> = { terminal: '', system: 'SYS', error: 'ERR', player: 'R-01' };

/**
 * The player's side of a programmable terminal (docs/47 § 4–6). E on a programmed console asks the
 * world to bring the robot in front of it (the world checks the way and refuses with a reason);
 * once there the session is opened and the screen splits: the text on the left, over the canvas
 * (HTML, never `innerHTML` of anything typed or authored), the terminal itself on the right,
 * drawn by the same renderer and camera. Échap, ✕, a click beside the text (docs/50), the
 * terminal closing itself or losing power give the controls and the camera back. Nothing here decides what the terminal
 * says: the engine does, this only shows its view and sends what the player types or chooses.
 */
export function mountTerminalUi(host: HTMLElement, options: TerminalUiOptions) {
  const { world } = options;
  let state: { kind: 'approaching' | 'open'; entity: Entity; engine: TerminalEngine } | undefined;
  let shownRevision = -1;
  /** Progressive display: the line being written and the letters shown so far. */
  let writing: { n: number; shown: number; since: number } | undefined;
  const recall: string[] = [];
  let recallAt = 0;
  let lastNotices = new Map<string, number>();
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  /** The view of the session (the program's, or the screen while a picture shows), and the shot framed last. */
  let chosenView: TerminalViewMode = 'shoulder';
  /** A picture appeared: the view turned to the screen by itself (and turns back when it goes). */
  let pictureView = false;
  let shownImage: string | null | undefined;
  let framedKey = '';
  /** The window changed size since the last shot (read only then: no layout read per frame). */
  let resized = true;
  const onResize = () => { resized = true; };
  if (typeof window !== 'undefined') window.addEventListener('resize', onResize);
  let bootTimer: ReturnType<typeof setTimeout> | undefined;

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
  // The header (docs/50): who speaks and ✕, nothing else. The messenger themes show the
  // console's own face in the light, drawn when it changes.
  const header = document.createElement('header');
  const led = document.createElement('span');
  led.className = 'terminal-led';
  led.setAttribute('aria-hidden', 'true');
  const avatar = document.createElement('canvas');
  avatar.className = 'terminal-avatar';
  led.append(avatar);
  let avatarFace = '';
  const title = document.createElement('h2');
  const mode = document.createElement('span');
  mode.className = 'terminal-mode';
  const quit = document.createElement('button');
  quit.type = 'button';
  quit.textContent = '✕';
  quit.dataset.terminalClose = '';
  quit.setAttribute('aria-label', 'Fermer le terminal');
  quit.title = 'Fermer (Échap, ou un clic à côté)';
  header.append(led, title, mode, quit);
  /** The glass of the screen: the history, the choices and the input, under static scanlines. */
  const glass = document.createElement('div');
  glass.className = 'terminal-glass';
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
  // The bottom bar: the hint, the field, send.
  const bar = document.createElement('div');
  bar.className = 'terminal-bar';
  const hintButton = document.createElement('button');
  hintButton.type = 'button';
  hintButton.dataset.terminalHint = '';
  hintButton.setAttribute('aria-label', 'Indice');
  hintButton.title = 'Indice';
  const hintIcon = document.createElement('span');
  hintIcon.className = 'terminal-hint-icon';
  hintIcon.setAttribute('aria-hidden', 'true');
  hintIcon.textContent = '💡';
  const hintWord = document.createElement('span');
  hintWord.className = 'terminal-hint-word';
  hintWord.textContent = 'Indice';
  hintButton.append(hintIcon, hintWord);
  const form = document.createElement('form');
  form.className = 'terminal-input';
  const prompt = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'text';
  input.maxLength = 200;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('aria-label', 'Saisie du terminal');
  input.placeholder = 'Écris un message…';
  prompt.append(input);
  const promptText = document.createElement('span');
  prompt.prepend(promptText);
  const send = document.createElement('button');
  send.type = 'submit';
  send.dataset.terminalSend = '';
  send.textContent = '➤';
  send.setAttribute('aria-label', 'Envoyer');
  send.title = 'Envoyer (Entrée)';
  form.append(prompt, send);
  bar.append(hintButton, form);
  const footer = document.createElement('footer');
  for (const [keys, words] of [[['Entrée'], 'envoyer'], [['↑', '↓'], 'commandes précédentes'], [['Espace'], 'passer'], [['Échap'], 'quitter']] as const) {
    const group = document.createElement('span');
    for (const key of keys) {
      const kbd = document.createElement('kbd');
      kbd.textContent = key;
      group.append(kbd);
    }
    group.append(` ${words}`);
    footer.append(group);
  }
  glass.append(history, waiting, choiceText, choices, bar);
  overlay.append(header, glass, footer);
  /** The other side: the terminal seen by the camera, framed like a feed (nothing drawn in 3D). */
  const feed = document.createElement('div');
  feed.className = 'terminal-feed';
  feed.setAttribute('aria-hidden', 'true');
  feed.hidden = true;
  const feedLabel = document.createElement('span');
  feed.append(feedLabel);
  host.append(overlay, feed);

  const items = new Map<number, HTMLLIElement>();

  function lineElement(line: TerminalLine) {
    const item = document.createElement('li');
    item.dataset.from = line.from;
    item.dataset.n = String(line.n);
    const who = speakerWords[line.from];
    if (who) {
      const label = document.createElement('b');
      label.textContent = line.from === 'player' ? `${state?.engine.program.prompt ?? '>'} ` : `[${who}] `;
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
      if (line.from !== 'player' && terminalTyping() && state?.engine.program.typing) {
        // A line arriving while another is written: the previous one is completed at once.
        if (writing) finishWriting();
        writing = { n: line.n, shown: 0, since: now };
        textNode(item).data = '';
        item.classList.add('is-writing');
      }
    }
    history.scrollTop = history.scrollHeight;
  }

  function finishWriting() {
    if (!writing) return;
    const item = items.get(writing.n);
    const line = state?.engine.view().lines.find(entry => entry.n === writing!.n);
    if (item && line) textNode(item).data = line.text;
    item?.classList.remove('is-writing');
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
    if (shown >= line.text.length) {
      item.classList.remove('is-writing');
      writing = undefined;
    }
  }

  /** The console's face in the header of a messenger theme: drawn only when it changes. */
  function renderAvatar(face: FaceId | undefined) {
    if (!state || !isChatTheme(state.engine.program.theme)) return;
    const id = face ?? 'friendly';
    const ink = getComputedStyle(overlay).getPropertyValue('--c-ink').trim() || '#1f3d1c';
    if (`${id}|${ink}` === avatarFace) return;
    avatarFace = `${id}|${ink}`;
    const g = avatar.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, avatar.width, avatar.height);
    const side = avatar.width;
    paintFace(g, consoleFaces[id], side / 2, side / 2, side * 0.34, ink);
  }

  function renderControls(view: TerminalView) {
    mode.textContent = terminalModeWords[view.mode];
    renderAvatar(view.face);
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
        const key = document.createElement('kbd');
        key.textContent = String(index + 1);
        button.append(key, ` ${choice.label}`);
        button.onclick = () => choose(choice.id);
        return button;
      }));
      // New choices take the focus (1–9, ↑ ↓, Entrée); the input stays one click or Tab away.
      if (view.choices.length) (choices.firstElementChild as HTMLElement | null)?.focus();
      else if (focused && view.typing) input.focus();
    }
    form.hidden = !view.typing;
    bar.hidden = form.hidden && hintButton.hidden;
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
  /**
   * A picture on the screen is read face to the screen (docs/47 § 13): when one appears the view
   * turns to the screen, and back when it goes.
   */
  function followPicture(engine: TerminalEngine) {
    if (engine.image === shownImage) return;
    shownImage = engine.image;
    const own = engine.program.approach?.camera.view ?? 'shoulder';
    if (engine.image && chosenView !== 'screen') {
      chosenView = 'screen';
      pictureView = true;
    } else if (!engine.image && pictureView) {
      chosenView = own;
      pictureView = false;
    }
  }

  /**
   * The shot of the session (docs/47 § 13): worked out from the screen of the object, the robot and
   * the free part of the window, when the session opens, the view changes or the window is
   * resized — never per frame. `manual`: the author's distance and height, as before v43.
   */
  function camera(entity: Entity, engine: TerminalEngine, view: TerminalViewMode): TerminalCamera {
    const position = world.position(entity);
    const settings = engine.program.approach?.camera ?? { view: 'shoulder', distance: 0.35, height: 0.1, fov: 55, text: 0.6 };
    const narrow = typeof matchMedia === 'function' && matchMedia(NARROW).matches;
    const text = narrow ? NARROW_TEXT : settings.text;
    const lens = { shift: narrow ? 0 : text / 2, rise: narrow ? text / 2 : 0 };
    const screen = screenFace({ ...entity, position });
    if (view === 'manual') {
      const [cx, cy, cz] = position;
      const [px, , pz] = world.player;
      const length = Math.hypot(px - cx, pz - cz) || 1;
      const [dx, dz] = [(px - cx) / length, (pz - cz) / length];
      const depth = Math.abs(dx) * entity.size[0] / 2 + Math.abs(dz) * entity.size[2] / 2 + 0.02;
      return {
        focus: [cx + dx * depth, cy + entity.size[1] * 0.15, cz + dz * depth],
        yaw: Math.atan2(dx, dz), pitch: Math.atan2(settings.height, settings.distance),
        distance: settings.distance, fov: settings.fov, ...lens,
      };
    }
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    const shot = frameTerminal({
      screen, box: { position, size: entity.size },
      robot: { position: world.player, heading: world.heading, neck: world.body.head },
      kind: view, fov: settings.fov, aspect: width / height, text, layout: narrow ? 'bottom' : 'side',
      free: (a, b) => world.obstruction([...a], [...b], 0.07, entity.id, 'camera'),
    });
    overlay.dataset.terminalRobot = shot.robotVisible ? 'shown' : 'hidden';
    return { focus: shot.focus, yaw: shot.yaw, pitch: shot.pitch, distance: shot.distance, fov: settings.fov, ...lens, aim: shot.aim };
  }

  /** Frames again when the view or the window changed (cheap: a few hundred candidates). */
  function reframe(force = false) {
    if (state?.kind !== 'open') return;
    if (!force && !resized && state.engine.image === shownImage) return;
    resized = false;
    followPicture(state.engine);
    const view = chosenView;
    const narrow = typeof matchMedia === 'function' && matchMedia(NARROW).matches;
    const key = `${view}|${host.clientWidth}x${host.clientHeight}|${narrow}`;
    // The same size and view after a resize event: the shot is not worked out again.
    if (!force && key === framedKey) return;
    framedKey = key;
    overlay.dataset.terminalView = view;
    feed.dataset.view = view;
    feedLabel.textContent = `R-01 · ${view === 'shoulder' ? 'VUE ARRIÈRE' : view === 'screen' ? 'ÉCRAN' : 'VUE FIXE'}`;
    options.frame(camera(state.entity, state.engine, view));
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
    feed.style.setProperty('--terminal-text', `${Math.round(text * 100)}%`);
    overlay.dataset.terminalTheme = engine.program.theme;
    feed.dataset.terminalTheme = engine.program.theme;
    // The face is drawn at the screen's density (once per session; then only when it changes).
    const density = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    avatar.width = avatar.height = Math.round(FACE_SIZE * density);
    avatarFace = '';
    chosenView = engine.program.approach?.camera.view ?? 'shoulder';
    pictureView = false;
    shownImage = undefined;
    history.replaceChildren();
    items.clear();
    shownRevision = -1;
    writing = undefined;
    overlay.hidden = false;
    feed.hidden = false;
    // The screen lights up once (a short CSS animation, none with reduced motion).
    overlay.classList.add('is-booting');
    clearTimeout(bootTimer);
    bootTimer = setTimeout(() => overlay.classList.remove('is-booting'), 400);
    host.dataset.terminal = `open:${entity.id}`;
    framedKey = '';
    reframe(true);
    render(performance.now());
    input.focus();
  }

  /** Back to the game: the session closes (when open), the camera and the controls come back. */
  function leave(disconnect = true) {
    const current = state;
    state = undefined;
    writing = undefined;
    overlay.hidden = true;
    feed.hidden = true;
    framedKey = '';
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
  // A click beside the text (the 3D view, the feed) closes the session, as Échap. Caught before
  // the game sees it: the same click does not also pick an object or turn the view.
  host.addEventListener('pointerdown', event => {
    if (state?.kind !== 'open' || overlay.contains(event.target as Node)) return;
    event.preventDefault();
    event.stopPropagation();
    leave();
  }, { capture: true });
  hintButton.onclick = () => {
    if (state?.kind !== 'open') return;
    options.act({ type: 'terminal', entity: state.entity.id, op: 'hint' });
    render(performance.now());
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
        else {
          render(now);
          reframe();
        }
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
      clearTimeout(bootTimer);
      if (typeof window !== 'undefined') window.removeEventListener('resize', onResize);
      overlay.remove();
      feed.remove();
      toast.remove();
    },
  };
}

export type TerminalUi = ReturnType<typeof mountTerminalUi>;
