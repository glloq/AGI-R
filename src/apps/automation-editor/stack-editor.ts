import type { Room } from '../../content/room';
import { readStack, STACK, type Stack, type StackStep } from '../../content/wiring-stack';
import { nextStackLabel, stackGroupLabels, stackOptions, stackSignals, stepKey, type StackOption, type StackOptionGroup } from '../../content/wiring-stack-write';

/** What the atelier gives the panel « Suite d’actions ». */
export interface StackEditorHost {
  room(): Room | undefined;
  editing(): boolean;
  report(text: string): void;
  /** Rewrites the stack carried by `clip` as one undo step; true once it is in the room. */
  save(clip: string, stack: Stack): boolean;
  /** The author closed the panel of a stack not written yet: the sentence gives up the stack. */
  dropped(): void;
}
export type StackEditor = ReturnType<typeof mountStackEditor>;

/** One line of the panel: the choice of the list, and what a wait asks besides. */
interface Row { key: string; seconds: number; signal: string; value: boolean }

const markup = `
  <header class="auto-stack-head">
    <b data-auto-stack-title></b>
    <label class="auto-field">Nom <input type="text" data-auto-stack-name maxlength="60" title="Le nom de la suite : elle le porte aussi dans « Animer », où elle est une séquence"></label>
    <button type="button" class="auto-drop" data-auto-stack-close aria-label="Fermer la suite" title="Fermer (Échap)">×</button>
  </header>
  <ol class="auto-stack-steps" data-auto-stack-steps aria-label="Étapes de la suite, de haut en bas"></ol>
  <div class="auto-stack-foot">
    <button type="button" data-auto-stack-add title="Ajouter une étape à la fin : une action, une attente, un son">+ Étape</button>
    <label class="auto-field">Répéter <select data-auto-stack-repeat title="Combien de fois la suite entière se joue. Chaque tour repart de sa première étape">
      <option value="once">une fois</option><option value="times">plusieurs fois…</option><option value="forever">sans fin</option>
    </select></label>
    <label class="auto-field auto-amount" data-auto-stack-turns hidden><input type="number" data-auto-stack-count min="2" max="${STACK.maxRepeat}" step="1" value="3" aria-label="Nombre de tours"> fois</label>
    <span class="auto-spring"></span>
    <button type="button" class="primary" data-auto-stack-save hidden title="Réécrit la suite dans la salle : la même séquence, la même règle qui la lance">Enregistrer la suite</button>
  </div>
  <small data-auto-stack-hint></small>`;

/**
 * The panel « Suite d’actions » of the atelier « Automatiser » (docs/44 § 9, A13): steps done
 * from top to bottom — actions, waits, sounds — and how many times. It only gathers a `Stack`;
 * writing it is `writeStack` or `rewriteStack`, and a stack opened again is read back from the
 * room (`readStack`): the panel remembers nothing.
 */
export function mountStackEditor(root: HTMLElement, host: StackEditorHost) {
  root.innerHTML = markup;
  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const title = q('[data-auto-stack-title]');
  const name = q<HTMLInputElement>('[data-auto-stack-name]');
  const list = q<HTMLOListElement>('[data-auto-stack-steps]');
  const addButton = q<HTMLButtonElement>('[data-auto-stack-add]');
  const repeat = q<HTMLSelectElement>('[data-auto-stack-repeat]');
  const turns = q('[data-auto-stack-turns]');
  const count = q<HTMLInputElement>('[data-auto-stack-count]');
  const saveButton = q<HTMLButtonElement>('[data-auto-stack-save]');
  const hint = q('[data-auto-stack-hint]');

  let open = false;
  /** The clip of the stack being changed; undefined while a new one is written. */
  let clip: string | undefined;
  let rows: Row[] = [];
  let options: StackOption[] = [];
  let signals: { readonly id: string; readonly label: string }[] = [];

  const blank = (): Row => ({ key: '', seconds: 2, signal: signals[0]?.id ?? '', value: true });
  const rowOf = (step: StackStep): Row => ({
    ...blank(), key: stepKey(step),
    ...(step.do === 'wait' ? { seconds: step.seconds } : {}), ...(step.do === 'wait-signal' ? { signal: step.entity, value: step.value } : {}),
  });

  function draw(focus?: number) {
    const editing = host.editing();
    const items = rows.map((row, index) => {
      const item = document.createElement('li');
      item.dataset.autoStackStep = String(index);
      const what = document.createElement('select');
      what.dataset.autoStackWhat = '';
      what.setAttribute('aria-label', `Étape ${index + 1}`);
      what.append(new Option('Choisir…', ''));
      const groups = new Map<StackOptionGroup, HTMLOptGroupElement>();
      for (const option of options) {
        let group = groups.get(option.group);
        if (!group) {
          group = document.createElement('optgroup');
          group.label = stackGroupLabels[option.group];
          groups.set(option.group, group);
          what.append(group);
        }
        group.append(new Option(`${option.label}${option.taken !== undefined ? ` — déjà : ${option.taken}` : ''}`, option.key));
      }
      // A step whose object or animation left the room: said, and to choose again.
      if (row.key && !options.some(option => option.key === row.key)) what.append(new Option('(n’existe plus)', row.key));
      what.value = row.key;
      what.disabled = !editing;
      what.onchange = () => { row.key = what.value; draw(index); };
      item.append(what);
      if (row.key === 'wait') {
        const label = document.createElement('label');
        label.className = 'auto-field auto-amount';
        const seconds = document.createElement('input');
        seconds.type = 'number';
        seconds.min = String(STACK.minWait);
        seconds.max = String(STACK.maxWait);
        seconds.step = '0.5';
        seconds.value = String(row.seconds);
        seconds.dataset.autoStackSeconds = '';
        seconds.setAttribute('aria-label', 'Secondes à attendre');
        seconds.disabled = !editing;
        seconds.onchange = () => { row.seconds = Number(seconds.value); };
        label.append(seconds, ' s');
        item.append(label);
      }
      if (row.key === 'wait-signal') {
        const from = document.createElement('select');
        from.dataset.autoStackSignal = '';
        from.setAttribute('aria-label', 'Signal attendu');
        from.append(...signals.map(signal => new Option(signal.label, signal.id)));
        from.value = row.signal;
        from.disabled = !editing;
        from.onchange = () => { row.signal = from.value; };
        const state = document.createElement('select');
        state.dataset.autoStackValue = '';
        state.setAttribute('aria-label', 'État attendu');
        state.append(new Option('soit actif', '1'), new Option('soit inactif', '0'));
        state.value = row.value ? '1' : '0';
        state.disabled = !editing;
        state.onchange = () => { row.value = state.value === '1'; };
        item.append(from, state);
      }
      const tools = document.createElement('span');
      tools.className = 'auto-stack-tools';
      const tool = (text: string, label: string, act: string, run: () => void, off = false) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.className = 'auto-drop';
        button.dataset.autoStackAct = act;
        button.setAttribute('aria-label', `${label} l’étape ${index + 1}`);
        button.title = label;
        button.disabled = off || !editing;
        button.onclick = run;
        tools.append(button);
      };
      const swap = (other: number) => { [rows[index], rows[other]] = [rows[other]!, rows[index]!]; draw(other); };
      tool('↑', 'Monter', 'up', () => swap(index - 1), index === 0);
      tool('↓', 'Descendre', 'down', () => swap(index + 1), index === rows.length - 1);
      tool('×', 'Retirer', 'drop', () => { rows.splice(index, 1); if (!rows.length) rows.push(blank()); draw(Math.min(index, rows.length - 1)); }, rows.length === 1 && !row.key);
      item.append(tools);
      return item;
    });
    list.replaceChildren(...items);
    addButton.disabled = !editing || rows.length >= STACK.steps;
    turns.hidden = repeat.value !== 'times';
    name.disabled = repeat.disabled = count.disabled = !editing;
    saveButton.hidden = clip === undefined;
    saveButton.disabled = !editing;
    title.textContent = clip === undefined ? 'Nouvelle suite d’actions' : 'Suite d’actions';
    hint.textContent = clip === undefined
      ? 'Les étapes se font de haut en bas ; une action ne prend pas de temps, seule une attente en prend. « Relier » écrit la suite et la règle qui la lance.'
      : 'Les étapes se font de haut en bas. La suite est aussi une séquence dans « Animer » : la changer là-bas à la main en fait une séquence ordinaire.';
    if (focus !== undefined) list.querySelector<HTMLElement>(`[data-auto-stack-step="${focus}"] [data-auto-stack-what]`)?.focus();
  }

  function load(room: Room) {
    options = stackOptions(room, clip);
    signals = stackSignals(room, clip);
  }
  function show(stack: Stack) {
    name.value = stack.label;
    rows = stack.steps.length ? stack.steps.map(rowOf) : [blank()];
    repeat.value = stack.repeat === 'forever' ? 'forever' : stack.repeat !== undefined && stack.repeat > 1 ? 'times' : 'once';
    if (typeof stack.repeat === 'number' && stack.repeat > 1) count.value = String(stack.repeat);
    open = true;
    root.hidden = false;
    draw(0);
  }
  function close() {
    open = false;
    clip = undefined;
    root.hidden = true;
    list.replaceChildren();
  }
  /** The stack as it is typed, or what is missing to write it. */
  function read(): Stack | string {
    const steps: StackStep[] = [];
    for (const row of rows) {
      const option = options.find(item => item.key === row.key);
      if (!option) return row.key ? 'Une étape nomme un objet ou une animation qui n’existe plus : choisissez autre chose, ou retirez-la (×).' : 'Choisissez ce que fait chaque étape, ou retirez celle qui est vide (×).';
      if (option.step.do === 'wait') {
        if (!(row.seconds > 0)) return 'Donnez la durée de l’attente, en secondes.';
        steps.push({ do: 'wait', seconds: Math.round(row.seconds * 100) / 100 });
      } else if (option.step.do === 'wait-signal') {
        if (!row.signal) return '« Attendre que… » : choisissez le signal attendu.';
        steps.push({ do: 'wait-signal', entity: row.signal, value: row.value });
      } else steps.push(option.step);
    }
    const times = Number(count.value);
    if (repeat.value === 'times' && !(Number.isInteger(times) && times >= 2 && times <= STACK.maxRepeat)) return `« Répéter » : de 2 à ${STACK.maxRepeat} fois, ou sans fin.`;
    return { label: name.value.trim(), steps, ...(repeat.value === 'forever' ? { repeat: 'forever' as const } : repeat.value === 'times' ? { repeat: times } : {}) };
  }

  addButton.onclick = () => { rows.push(blank()); draw(rows.length - 1); };
  repeat.onchange = () => { turns.hidden = repeat.value !== 'times'; if (repeat.value === 'times') count.focus(); };
  saveButton.onclick = () => {
    if (clip === undefined) return;
    const stack = read();
    if (typeof stack === 'string') return host.report(stack);
    if (host.save(clip, stack)) close();
  };
  q<HTMLButtonElement>('[data-auto-stack-close]').onclick = () => {
    const fresh = clip === undefined;
    close();
    if (fresh) host.dropped();
  };
  root.onkeydown = event => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    q<HTMLButtonElement>('[data-auto-stack-close]').click();
  };

  return {
    get open() { return open; },
    /** The clip of the stack being changed (undefined: a new one, or the panel is closed). */
    get clip() { return clip; },
    /** A new stack, written with the sentence. */
    create() {
      const room = host.room();
      if (!room) return;
      clip = undefined;
      load(room);
      show({ label: nextStackLabel(room), steps: [] });
    },
    /** Opens the stack carried by `id`; false when the clip is not one (changed by hand in « Animer »). */
    edit(id: string) {
      const room = host.room();
      const found = room && readStack(room, id);
      if (!room || !found) return false;
      clip = id;
      load(room);
      show(found.stack);
      return true;
    },
    close,
    read,
    /** The room changed, or the atelier went from editing to playing: the lists follow, what is typed is kept. */
    fill(room: Room) {
      if (!open) return;
      // The stack being changed left the room (undone, deleted): nothing to change any more.
      if (clip !== undefined && !readStack(room, clip)) return close();
      load(room);
      draw();
    },
  };
}
