import type { Entity } from '../content/room';
import type { Affordance, Reading } from '../runtime/affordance';
import { consoleScreen, insertedDisk, screenKey } from '../runtime/console-screen';
import type { World } from '../runtime/world';
import type { WorldAction } from '../runtime/world-snapshot';
import { paintConsoleScreen } from '../rendering/console/paint';
import { paintArtwork, paintDocument } from '../rendering/surfaces/artworks';
import { decalExtent, paintMarking } from '../rendering/surfaces/marking';
import type { artworkIds } from '../content/surface-materials';
import { detentsWidget, dialWidget, type StepWidget } from './focus-widgets';
import { el } from './dom';

/**
 * Contents of the focus panels (docs/22), loaded on first use. A panel shows what the world
 * describes (`Affordance`, `Reading`) and only ever acts through typed world actions.
 */
export interface PanelContext {
  readonly entity: Entity;
  readonly world: World;
  /** Queues a world action for the next tick (logged, replayable). */
  emit(action: WorldAction): void;
  /** Terminal answer, applied at once like the former terminal dialog (logged before the next tick). */
  answer(text: string): ReturnType<World['apply']>;
  /** Terminal notes for the notebook (question seen, hint unfolded, accepted answer). */
  seen(seen: { hint?: boolean; answer?: string }): void;
  /** Writes what is read here into the notebook; false when there is nothing to note. */
  noteReading(): boolean;
  /** The single action of a direct control (switch, socket, exit…) that also has something to read. */
  direct(): void;
  /** Redraws at once what depends on the world (after a display option changed). */
  refresh(): void;
}

export interface Panel {
  readonly element: HTMLElement;
  update(affordance: Affordance): void;
  /** Called at the render cadence (20/30 Hz): only redraws what changed (console screen). */
  frame?(world: World): void;
  result?(action: WorldAction, result: unknown): void;
  focus(): void;
}

const statusLine = () => el('p', { className: 'focus-status' }, '');

/** The reading view: sharp text and the marking or picture painted again at full resolution. */
function readingSection(entity: Entity, reading: Reading, context: PanelContext) {
  const section = el('section', { className: 'focus-reading' });
  section.dataset.focusReading = '';
  if (reading.title !== entity.label) section.append(el('h3', {}, reading.title));
  const decal = reading.decal;
  let picture: HTMLCanvasElement | undefined;
  if (decal) {
    const extent = decalExtent(entity, decal.facing);
    if (decal.content === 'document' && decal.document) picture = paintDocument(decal.document, extent, 512);
    else if (decal.content === 'artwork' && decal.artwork) picture = paintArtwork(decal.artwork, extent, decal.frame, 512);
    else if (decal.content === 'text' || decal.content === 'symbol') picture = paintMarking(decal, entity.color, extent, 512);
    else if (decal.content === 'texture' && decal.texture) {
      const slot = el('div', { className: 'focus-picture' });
      section.append(slot);
      void import('../loading/pictures').then(pictures => pictures.pictureImage(decal.texture!)).then(image => {
        if (image) slot.append(Object.assign(image, { role: 'img', ariaLabel: entity.label }));
        else slot.textContent = 'Image absente de ce navigateur.';
      });
    }
  }
  if (reading.artwork) picture = paintArtwork(reading.artwork as (typeof artworkIds)[number], [1.4, 1], 'none', 512);
  if (picture) {
    picture.setAttribute('role', 'img');
    picture.setAttribute('aria-label', reading.title);
    section.append(el('div', { className: 'focus-picture' }, picture));
  }
  const text = reading.text ?? (decal?.content === 'document' && decal.document
    ? [decal.document.title, ...decal.document.lines].join('\n') : decal?.content === 'text' ? decal.text : undefined);
  // Text painted on the picture stays in the DOM for screen readers, without showing it twice.
  if (text) section.append(el('p', { className: !reading.text && picture ? 'focus-text visually-hidden' : 'focus-text' }, text));
  const noteButton = el('button', { type: 'button' }, 'Noter dans le carnet');
  noteButton.onclick = () => {
    noteButton.textContent = context.noteReading() ? 'Noté dans le carnet' : 'Déjà noté';
  };
  section.append(noteButton);
  return section;
}

function stepPanel(affordance: Extract<Affordance, { kind: 'dial' | 'detents' }>, context: PanelContext): Panel {
  const status = statusLine();
  const label = `Cran de ${context.entity.label}`;
  const choose = (index: number) => {
    status.textContent = '';
    context.emit({ type: 'set-step', entity: context.entity.id, index });
  };
  const widget: StepWidget = affordance.kind === 'dial'
    ? dialWidget({ label, stops: affordance.stops, index: affordance.index, choose })
    : detentsWidget({ label, angles: affordance.angles, index: affordance.index, choose });
  const element = el('div', { className: 'focus-control' }, widget.element,
    el('p', { className: 'hint' }, `Axe ${affordance.axis.toUpperCase()} · flèches, glisser ou clic sur un cran`), status);
  let shown = affordance.index;
  return {
    element,
    update(next) {
      if (next.kind !== affordance.kind) return;
      shown = next.index;
      widget.set(shown);
    },
    result(action, result) {
      if (action.type !== 'set-step' || result) return;
      status.textContent = 'Mouvement refusé : le mécanisme est bloqué.';
      // Back to the step the world kept.
      widget.set(shown);
    },
    focus: () => widget.focus(),
  };
}

/**
 * Rotary selector (v18, docs/35): its named positions as a group of buttons; a click, or the
 * arrows, goes straight to a position (set-step, validated by the world).
 */
function choicesPanel(affordance: Extract<Affordance, { kind: 'choices' }>, context: PanelContext): Panel {
  const status = statusLine();
  const group = el('div', { className: 'focus-choice-list' });
  group.setAttribute('role', 'radiogroup');
  group.setAttribute('aria-label', `Position de ${context.entity.label}`);
  let shown = affordance.index;
  const buttons = affordance.labels.map((label, index) => {
    const button = el('button', { type: 'button' }, `${index + 1}. ${label}`);
    button.setAttribute('role', 'radio');
    button.dataset.choice = String(index);
    button.onclick = () => choose(index);
    return button;
  });
  const choose = (index: number) => {
    if (index < 0 || index >= buttons.length) return;
    status.textContent = '';
    context.emit({ type: 'set-step', entity: context.entity.id, index });
  };
  const show = (index: number) => {
    shown = index;
    buttons.forEach((button, i) => {
      button.setAttribute('aria-checked', String(i === index));
      button.tabIndex = i === index ? 0 : -1;
    });
  };
  group.addEventListener('keydown', event => {
    const step = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    choose(shown + step);
  });
  group.append(...buttons);
  show(shown);
  return {
    element: el('div', { className: 'focus-control' }, group, el('p', { className: 'hint' }, 'Clic ou flèches pour choisir une position'), status),
    update(next) {
      if (next.kind !== 'choices') return;
      const focused = group.contains(document.activeElement);
      show(next.index);
      if (focused) buttons[next.index]?.focus();
    },
    result(action, result) {
      if (action.type === 'set-step' && !result) status.textContent = 'Position refusée : le mécanisme est bloqué.';
    },
    focus: () => buttons[shown]?.focus(),
  };
}

/** Keypad (v18): digits typed (buttons or keyboard), then « Valider » sends the number to the world. */
function keypadPanel(affordance: Extract<Affordance, { kind: 'keypad' }>, context: PanelContext): Panel {
  const status = statusLine();
  let typed = '';
  const display = el('output', { className: 'focus-keypad-display' }, '');
  display.setAttribute('aria-live', 'polite');
  const sent = el('p', { className: 'hint' }, `Nombre envoyé : ${affordance.value}`);
  const showTyped = () => { display.textContent = typed || '—'; };
  const press = (digit: string) => {
    if (typed.length >= affordance.digits) {
      status.textContent = `${affordance.digits} chiffre(s) au plus.`;
      return;
    }
    status.textContent = '';
    typed = typed === '0' ? digit : typed + digit;
    showTyped();
  };
  const erase = () => {
    typed = typed.slice(0, -1);
    status.textContent = '';
    showTyped();
  };
  const confirm = () => {
    if (!typed) {
      status.textContent = 'Tapez un nombre, puis validez.';
      return;
    }
    context.emit({ type: 'enter-number', entity: context.entity.id, value: Number(typed) });
  };
  const keys = el('div', { className: 'focus-keypad-keys' });
  for (const digit of ['7', '8', '9', '4', '5', '6', '1', '2', '3']) {
    const button = el('button', { type: 'button' }, digit);
    button.dataset.digit = digit;
    button.onclick = () => press(digit);
    keys.append(button);
  }
  const eraseButton = el('button', { type: 'button', title: 'Effacer le dernier chiffre' }, '⌫');
  eraseButton.setAttribute('aria-label', 'Effacer');
  eraseButton.onclick = erase;
  const zero = el('button', { type: 'button' }, '0');
  zero.dataset.digit = '0';
  zero.onclick = () => press('0');
  const ok = el('button', { type: 'button', className: 'focus-keypad-ok' }, 'Valider');
  ok.onclick = confirm;
  keys.append(eraseButton, zero, ok);
  const element = el('div', { className: 'focus-control' }, display, keys, sent, status);
  element.addEventListener('keydown', event => {
    if (/^[0-9]$/.test(event.key)) press(event.key);
    else if (event.key === 'Backspace') erase();
    else if (event.key === 'Enter') confirm();
    else return;
    event.preventDefault();
  });
  showTyped();
  return {
    element,
    update(next) {
      if (next.kind === 'keypad') sent.textContent = `Nombre envoyé : ${next.value}`;
    },
    result(action, result) {
      if (action.type !== 'enter-number') return;
      status.textContent = result ? `Envoyé : ${action.value}.` : 'Refusé.';
      if (result) {
        typed = '';
        showTyped();
      }
    },
    focus: () => ok.focus(),
  };
}

function answerPanel(affordance: Extract<Affordance, { kind: 'answer' }>, context: PanelContext): Panel {
  if (affordance.grid) return gridPanel(affordance, context);
  const form = el('form', { className: 'focus-terminal' });
  form.innerHTML = `
    <p data-question></p>
    <label>Réponse <input type="text" maxlength="80" required autocomplete="off"></label>
    <button type="submit">Valider</button>
    <details><summary>Indice</summary><p data-hint></p></details>
    <p data-answer-result role="status"></p>`;
  form.querySelector('[data-question]')!.textContent = affordance.prompt;
  const hint = form.querySelector('details')!;
  hint.hidden = !affordance.hint;
  form.querySelector('[data-hint]')!.textContent = affordance.hint ?? '';
  const result = form.querySelector('[data-answer-result]')!;
  const input = form.querySelector('input')!;
  context.seen({});
  hint.addEventListener('toggle', () => { if (hint.open) context.seen({ hint: true }); });
  if (affordance.solved) result.textContent = 'Terminal déjà validé.';
  form.onsubmit = event => {
    event.preventDefault();
    const value = input.value;
    const response = context.answer(value);
    if (response === 'accepted') {
      result.textContent = 'Réponse acceptée.';
      context.seen({ answer: value });
    } else if (response === 'incorrect') result.textContent = 'Réponse incorrecte.';
    // Ghost Protocol: a decoy code (archives of a former installation) gets its own reaction, as text.
    else if (response === 'ghost') result.textContent = context.world.ghostMessage(context.entity.id);
    else result.textContent = 'Commande indisponible.';
  };
  return { element: form, update: () => undefined, focus: () => input.focus() };
}

/**
 * A mini-game seen from above (lot E-7a): its grid is drawn by a module loaded on the first one
 * opened (`grid-game-panel.ts`); solved, it gives the terminal's answer.
 */
function gridPanel(affordance: Extract<Affordance, { kind: 'answer' }>, context: PanelContext): Panel {
  const box = el('div', { className: 'focus-grid' });
  box.append(el('p', { className: 'hint' }, 'Chargement du mini-jeu…'));
  let focus = () => box.focus();
  context.seen({});
  void import('./grid-game-panel').then(({ gridGame }) => {
    const game = gridGame(context.entity.id, affordance.prompt, affordance.grid!, affordance.solved, () => {
      const response = context.answer(affordance.grid!.answer);
      if (response === 'accepted') context.seen({ answer: affordance.grid!.answer });
      return response === 'accepted';
    });
    box.replaceChildren(game.element);
    focus = game.focus;
    game.focus();
  });
  return { element: box, update: () => undefined, focus: () => focus() };
}

function consolePanel(affordance: Extract<Affordance, { kind: 'console' }>, context: PanelContext): Panel {
  const { entity } = context;
  const screen = el('canvas', { className: 'focus-screen', width: 256, height: 176 });
  screen.setAttribute('role', 'img');
  screen.setAttribute('aria-label', `Écran de ${entity.label}`);
  const sharp = el('input', { type: 'checkbox' });
  const actions = el('div', { className: 'focus-actions' });
  const readout = el('div', { className: 'focus-disk' });
  readout.setAttribute('aria-live', 'polite');
  const status = statusLine();
  const element = el('div', { className: 'focus-console' },
    el('div', { className: 'focus-screen-frame' }, screen),
    el('label', { className: 'inline' }, sharp, ' Lecture nette (sans balayage)'), readout, actions, status);
  let screenShown = '';
  sharp.onchange = () => {
    screenShown = '';
    context.refresh();
  };
  const op = (name: string, action: WorldAction, disabled?: string) => {
    const button = el('button', { type: 'button', disabled: disabled !== undefined }, name);
    if (disabled) button.title = disabled;
    button.dataset.op = JSON.stringify(action);
    button.onclick = () => {
      status.textContent = '';
      context.emit(action);
    };
    return button;
  };
  function render(state: Extract<Affordance, { kind: 'console' }>) {
    const id = entity.id;
    const buttons = [state.power
      ? op('Éteindre', { type: 'console', entity: id, op: 'power-off' })
      : op('Allumer', { type: 'console', entity: id, op: 'power-on' })];
    if (state.disk) {
      buttons.push(op(`Éjecter « ${state.disk.label} »`, { type: 'console', entity: id, op: 'eject' },
        !state.power ? 'Allumez la console pour éjecter.' : state.handsFull ? 'Mains pleines : posez un objet.' : undefined));
    }
    for (const disk of state.carried) {
      buttons.push(op(`Insérer « ${disk.label} »`, { type: 'console', entity: id, op: 'insert', item: disk.id },
        !state.power ? 'Allumez la console pour insérer une disquette.' : state.disk ? 'Lecteur occupé : éjectez d’abord.' : undefined));
    }
    // Rebuilding the buttons must not drop the keyboard focus: the same operation keeps it,
    // otherwise the first available one takes it.
    const focused = actions.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.op : undefined;
    actions.replaceChildren(...buttons);
    if (focused !== undefined) (buttons.find(button => button.dataset.op === focused && !button.disabled) ?? buttons.find(button => !button.disabled))?.focus();
    const reasons = buttons.flatMap(button => button.disabled && button.title ? [button.title] : []);
    const hints = [...new Set(reasons)];
    if (!state.carried.length && !state.disk) hints.push('Aucune disquette portée.');
    actions.append(...hints.map(text => el('p', { className: 'hint' }, text)));
    readout.replaceChildren(...(state.disk ? [
      el('strong', {}, `Disquette « ${state.disk.label} »${state.disk.accepted && state.power ? ' · acceptée' : ''}`),
      el('p', {}, state.power ? state.disk.text ?? 'Contenu sans texte.' : 'Console éteinte : rien n’est lu.'),
    ] : [el('p', { className: 'hint' }, 'Lecteur vide.')]));
  }
  render(affordance);
  return {
    element,
    update(next) { if (next.kind === 'console') render(next); },
    frame(current) {
      const state = current.consoles.get(entity.id);
      if (entity.mechanism?.type !== 'ai-console' || !state) return;
      const view = consoleScreen(entity.mechanism, state, insertedDisk(current.room.entities, state), current.seconds);
      const key = screenKey(view) + (sharp.checked ? '|sharp' : '');
      if (key === screenShown) return;
      screenShown = key;
      paintConsoleScreen(screen, view, !sharp.checked);
    },
    result(action, result) {
      if (action.type === 'console' && !result) status.textContent = 'Opération refusée.';
    },
    focus: () => (actions.querySelector<HTMLButtonElement>('button:not(:disabled)') ?? sharp).focus(),
  };
}

/** Builds the panel of a focused entity: its reading (if any) then its control. */
export function buildPanel(affordance: Affordance, reading: Reading | undefined, context: PanelContext): Panel {
  const parts: HTMLElement[] = [];
  if (reading) parts.push(readingSection(context.entity, reading, context));
  let control: Panel | undefined;
  if (affordance.kind === 'dial' || affordance.kind === 'detents') control = stepPanel(affordance, context);
  else if (affordance.kind === 'answer') control = answerPanel(affordance, context);
  else if (affordance.kind === 'choices') control = choicesPanel(affordance, context);
  else if (affordance.kind === 'keypad') control = keypadPanel(affordance, context);
  else if (affordance.kind === 'console') control = consolePanel(affordance, context);
  else if (affordance.kind === 'direct') {
    const button = el('button', { type: 'button', className: 'focus-direct' }, 'Actionner');
    button.onclick = () => context.direct();
    control = { element: button, update: () => undefined, focus: () => button.focus() };
  }
  if (control) parts.push(control.element);
  const element = el('div', { className: 'focus-body' }, ...parts);
  return {
    element,
    update: next => control?.update(next),
    frame: world => control?.frame?.(world),
    result: (action, result) => control?.result?.(action, result),
    focus: () => control ? control.focus() : element.querySelector<HTMLElement>('button')?.focus(),
  };
}
