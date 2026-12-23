import type { Room } from '../../content/room';
import { ruleConversion } from '../../content/rule-conversion';
import { deleteRule, editField, fieldBounds, retarget, retargets, type Retouch } from '../../content/wiring-edit';
import { stepWords } from '../../content/mechanism-traits';
import { comparisonModes, ruleSentences, sentenceFields, wiringWarnings, type FieldKind, type Piece, type Sentence, type SentenceField, type SentenceGroup, type WiringWarning } from '../../content/wiring-reading';
import { ruleGroupLabels, type RuleGroup } from '../../content/wiring-rules';
import { icon } from '../icons';

type Edge = Pick<Sentence['edge'], 'to' | 'input'>;
/** What a retouch gives back: the room to commit, or why it is refused. */
export type RetouchResult = (Retouch<Room> & { readonly made?: readonly Room['entities'][number][] }) | { readonly refusal: string };

export interface RulesViewHost {
  /** A sentence was chosen: its wire is shown in the graph. */
  pick(sentence: Sentence): void;
  /** A warning was chosen: its block is shown in the graph. */
  node(id: string): void;
  /** Rules are retouched while the room is edited, read only while the level plays. */
  editing(): boolean;
  /** Commits a retouch as one undo step (or says why it is refused); true once it is in the room. */
  commit(result: RetouchResult): boolean;
  /** Opens the stack of actions carried by this clip, to change its steps. */
  stack(clip: string): void;
  /** Opens a reaction written by « Convertir en réaction » (docs/62, PM-3). */
  reaction?(id: string): void;
}
export type RulesView = ReturnType<typeof mountRulesView>;

const keyOf = (edge: Edge) => `${edge.to}/${edge.input ?? 'in'}`;
const fieldNames: Readonly<Record<FieldKind, string>> = {
  seconds: 'Durée en secondes', value: 'Valeur à atteindre', max: 'Valeur haute', mode: 'Comparaison', times: 'Nombre de fois',
  'at-least': 'Nombre de conditions demandées', high: 'Valeur quand la condition est vraie', low: 'Valeur le reste du temps',
};

/**
 * The view « Règles » of the atelier « Orchestrer » (docs/44, A7, A8 and D2): the wiring of the
 * room read back as whole sentences, puzzle by puzzle, with what looks unfinished on top. While
 * the room is edited a sentence opens into its own form: the settings it says (durations,
 * thresholds, values) are changed where they are said, what it commands is chosen again, or the
 * rule is deleted — each one an ordinary change of the room. Plain HTML: it reads on a small
 * screen and with the keyboard. It is built only while it is shown; the warnings are counted at
 * every change of the room, for the badge of its button.
 */
export function mountRulesView(root: HTMLElement, host: RulesViewHost) {
  let room: Room | undefined;
  let built: Room | undefined;
  let builtEditing = false;
  let warnings: WiringWarning[] = [];
  let groups: SentenceGroup[] | undefined;
  let lines: { readonly sentence: Sentence; readonly item: HTMLElement }[] = [];
  /** The rule whose form is open, by the input it commands. */
  let open: string | undefined;
  /** Where the keyboard was in the form before the room changed: found again once it is rebuilt. */
  let focus: number | undefined;

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  };
  const sentences = () => (groups ??= room ? ruleSentences(room) : []);
  const find = (edge: Edge): Sentence | undefined => {
    const key = keyOf(edge);
    return sentences().flatMap(group => group.sentences).find(sentence => keyOf(sentence.edge) === key);
  };
  const controls = (form: HTMLElement) => [...form.querySelectorAll<HTMLElement>('[data-auto-field], [data-auto-target]:not(:disabled)')];

  /**
   * One retouch. The form is told where the rule will stand before the change is committed: the
   * room that comes back — at once or a moment later — is drawn with the form at its new place
   * and the keyboard where it was. Refused (the host says why), the form says the room again.
   */
  function apply(result: RetouchResult, from?: HTMLElement) {
    const form = from?.closest<HTMLElement>('[data-auto-form]');
    const at = form && from ? controls(form).indexOf(from) : -1;
    const before = open;
    if (!('refusal' in result)) {
      open = result.edge ? keyOf(result.edge) : undefined;
      focus = at >= 0 && open !== undefined ? at : undefined;
    }
    if (host.commit(result)) return true;
    open = before;
    focus = at >= 0 ? at : undefined;
    built = undefined;
    build();
    return false;
  }

  function control(field: SentenceField, sentence: Sentence, shared: number) {
    let item: HTMLInputElement | HTMLSelectElement;
    if (field.kind === 'mode') {
      // « vaut autant que… » keeps its ending: only the comparison changes.
      const ending = field.text.endsWith('autant que') ? ' autant que' : '';
      item = element('select');
      item.append(...Object.entries(field.steps ? stepWords : comparisonModes).map(([value, text]) => new Option(text + ending, value)));
      item.value = String(field.value);
    } else {
      const bounds = fieldBounds[field.kind];
      item = element('input');
      item.type = 'number';
      item.min = String(bounds.min);
      item.max = String(bounds.max);
      item.step = String(bounds.step);
      item.value = String(field.value);
      // Where the box cannot size itself to what it holds, it is given the room of its number.
      item.style.width = `${Math.max(2, String(field.value).length) + 3.2}ch`;
    }
    item.dataset.autoField = field.kind;
    item.dataset.block = field.block;
    item.setAttribute('aria-label', fieldNames[field.kind]);
    item.title = shared > 0 ? `${fieldNames[field.kind]} — ce réglage sert aussi à ${shared > 1 ? `${shared} autres règles` : 'une autre règle'} : ${shared > 1 ? 'elles changent' : 'elle change'} avec lui` : fieldNames[field.kind];
    if (shared > 0) item.dataset.shared = String(shared);
    item.onchange = () => { if (room) apply(editField(room, sentence.edge, field, item.value), item); };
    return item;
  }
  const pieces = (list: readonly Piece[], sentence: Sentence, shared: (block: string) => number) =>
    list.map(piece => (typeof piece === 'string' ? piece : control(piece, sentence, shared(piece.block))));

  /** A rule as its own form: the same words, with its settings and what it commands to change in place. */
  function formOf(sentence: Sentence, current: Room, shared: (block: string) => number) {
    const form = element('div', '', 'auto-rule-form');
    form.dataset.autoForm = keyOf(sentence.edge);
    form.setAttribute('role', 'group');
    form.setAttribute('aria-label', `Modifier la règle : ${sentence.text}`);
    const when = element('b');
    when.append(...pieces(sentence.pieces.when, sentence, shared));
    const target = element('select');
    target.dataset.autoTarget = '';
    target.setAttribute('aria-label', 'Ce que la règle commande');
    target.title = 'Faire commander autre chose à cette règle : seules les entrées libres qui conviennent à son signal sont proposées';
    target.append(new Option(sentence.pieces.action, ''));
    const byGroup = new Map<RuleGroup, HTMLOptGroupElement>();
    for (const action of retargets(current, sentence.edge)) {
      let group = byGroup.get(action.group);
      if (!group) {
        group = element('optgroup');
        group.label = ruleGroupLabels[action.group][1];
        byGroup.set(action.group, group);
        target.append(group);
      }
      group.append(new Option(action.label, action.key));
    }
    if (target.options.length === 1) {
      // Nothing else to command: the list says so rather than opening on one line.
      target.disabled = true;
      target.title = 'Aucune autre entrée libre ne convient à cette règle : libérez-en une (supprimez la règle qui la commande) ou posez l’objet depuis « Construire »';
    }
    target.onchange = () => { if (room && target.value) apply(retarget(room, sentence.edge, target.value), target); };
    const tools = element('span', '', 'auto-rule-tools');
    const show = element('button', 'Montrer');
    show.type = 'button';
    show.dataset.autoShow = '';
    show.title = 'Montrer le fil de cette règle dans le graphe';
    show.onclick = () => host.pick(sentence);
    const remove = element('button', 'Supprimer la règle', 'danger');
    remove.type = 'button';
    remove.dataset.autoDelete = '';
    remove.title = 'Coupe le fil de cette règle et retire les blocs en coulisses qui ne servaient qu’à elle (Ctrl+Z pour revenir)';
    remove.onclick = () => { if (room) apply(deleteRule(room, sentence.edge)); };
    const done = element('button', 'Terminé');
    done.type = 'button';
    done.dataset.autoDone = '';
    done.onclick = () => close(true);
    if (sentence.stack !== undefined) {
      // The steps of a stack of actions (docs/44, A13) are changed in their own panel.
      const stack = element('button', 'Modifier la suite…');
      stack.type = 'button';
      stack.dataset.autoStackEdit = sentence.stack;
      stack.title = 'Changer les étapes de la suite, leur ordre, ses attentes, le nombre de tours';
      stack.onclick = () => host.stack(sentence.stack!);
      tools.append(stack);
    }
    // A rule that means an event (« et le garder », « en l'inversant », « pendant », a stack) becomes the reaction it meant (docs/62, PM-3).
    const conversion = room ? ruleConversion(room, sentence.edge) : undefined;
    if (conversion && !('refusal' in conversion)) {
      const convert = element('button', 'Convertir en réaction');
      convert.type = 'button';
      convert.dataset.autoConvert = '';
      convert.title = `Devient la réaction « ${conversion.reaction.label} » : ${conversion.reaction.when.length} déclencheur, ${conversion.reaction.do.length} action(s), écrite telle quelle et sans bloc en coulisses (Ctrl+Z pour revenir)`;
      convert.onclick = () => {
        const fresh = room ? ruleConversion(room, sentence.edge) : undefined;
        if (!fresh) return;
        if (apply('refusal' in fresh ? fresh : { room: fresh.room, text: fresh.text }) && !('refusal' in fresh)) host.reaction?.(fresh.reaction.id);
      };
      tools.append(convert);
    }
    tools.append(show, remove, done);
    form.append(when, ' : ', target, ...pieces(sentence.pieces.tail, sentence, shared), tools);
    const fields = sentenceFields(sentence);
    const others = Math.max(0, ...fields.map(field => shared(field.block)));
    form.append(element('small', !fields.length ? 'Cette règle n’a ni durée ni valeur à régler : vous pouvez changer ce qu’elle commande, ou la supprimer.'
      : others > 0 ? 'Un réglage souligné sert aussi à d’autres règles : elles changent avec lui.' : 'Chaque changement est appliqué tout de suite (Ctrl+Z pour revenir).'));
    form.onkeydown = event => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      close(true);
    };
    return form;
  }
  function close(refocus = false) {
    const key = open;
    open = undefined;
    focus = undefined;
    built = undefined;
    build();
    if (refocus && key !== undefined) root.querySelector<HTMLElement>(`[data-auto-edit="${CSS.escape(key)}"]`)?.focus();
  }

  function build() {
    const editing = host.editing();
    if (!room || root.hidden || (built === room && builtEditing === editing)) return;
    built = room;
    builtEditing = editing;
    const current = room;
    lines = [];
    const out: HTMLElement[] = [];
    if (warnings.length) {
      const section = element('section', '', 'auto-warnings');
      const list = element('ul');
      for (const warning of warnings) {
        const button = element('button', warning.text);
        button.type = 'button';
        button.dataset.autoWarn = warning.id;
        button.title = 'Montrer ce bloc dans le graphe';
        button.onclick = () => host.node(warning.id);
        const row = element('li');
        row.append(button);
        list.append(row);
      }
      section.append(element('h4', `À vérifier (${warnings.length})`), list);
      out.push(section);
    }
    const listed = sentences();
    // How many sentences read each block: a setting shared says so before it is changed.
    const readers = new Map<string, number>();
    for (const sentence of listed.flatMap(group => group.sentences)) {
      for (const block of new Set(sentenceFields(sentence).map(field => field.block))) readers.set(block, (readers.get(block) ?? 0) + 1);
    }
    const shared = (block: string) => (readers.get(block) ?? 1) - 1;
    if (!editing || !listed.some(group => group.sentences.some(sentence => keyOf(sentence.edge) === open))) open = undefined;
    let opened: HTMLElement | undefined;
    for (const group of listed) {
      const section = element('section');
      const list = element('ul');
      for (const sentence of group.sentences) {
        const key = keyOf(sentence.edge);
        const row = element('li');
        if (key === open) {
          opened = formOf(sentence, current, shared);
          row.append(opened);
          lines.push({ sentence, item: opened });
        } else {
          const button = element('button');
          button.type = 'button';
          button.dataset.autoSentence = key;
          button.title = 'Montrer le fil de cette règle dans le graphe';
          button.append(element('b', sentence.when), ` : ${sentence.does}`);
          button.onclick = () => host.pick(sentence);
          row.append(button);
          lines.push({ sentence, item: button });
          if (editing) {
            const edit = element('button', '', 'auto-rule-edit');
            edit.type = 'button';
            edit.dataset.autoEdit = key;
            edit.innerHTML = icon('edit');
            edit.setAttribute('aria-label', `Modifier la règle : ${sentence.text}`);
            edit.title = 'Modifier cette règle : ses durées, ses seuils, ce qu’elle commande — ou la supprimer';
            edit.onclick = () => { open = key; focus = 0; built = undefined; build(); };
            row.append(edit);
          }
        }
        list.append(row);
      }
      section.append(element('h4', group.label), list);
      out.push(section);
    }
    if (!listed.length) out.push(element('p', 'Aucune règle : rien ne commande encore un objet de la salle. Écrivez-en une avec « Quand… alors… », ou tirez un fil dans le graphe.', 'auto-rules-empty'));
    root.replaceChildren(...out);
    if (opened && focus !== undefined) {
      const items = controls(opened);
      (items[Math.min(focus, items.length - 1)] ?? opened.querySelector<HTMLElement>('[data-auto-done]'))?.focus();
      opened.scrollIntoView({ block: 'nearest' });
    }
    focus = undefined;
  }

  return {
    /** What looks unfinished in the room shown. */
    get warnings(): readonly WiringWarning[] { return warnings; },
    /** The number of sentences listed (0 while the view was never shown for this room). */
    get count() { return lines.length; },
    get shown() { return !root.hidden; },
    /** The rule whose form is open, if any (`entity/input` of what it commands). */
    get open() { return open; },
    /** The sentence that ends at this wire, when the wire commands something of the room. */
    sentence: find,
    /** Opens the form of the rule that ends at `edge`; false when no sentence ends there. */
    edit(edge: Edge) {
      if (!find(edge) || !host.editing()) return false;
      open = keyOf(edge);
      focus = 0;
      built = undefined;
      build();
      return true;
    },
    /** The room changed, or the atelier went from editing to playing. */
    set(next: Room) {
      if (next !== room) {
        room = next;
        groups = undefined;
        warnings = wiringWarnings(next);
      }
      build();
    },
    show(value: boolean) {
      root.hidden = !value;
      if (!value) open = undefined;
      build();
    },
    /** While the level plays: the sentences whose condition holds are marked. */
    live(active: ((id: string) => boolean) | undefined) {
      if (root.hidden) return;
      for (const line of lines) {
        const on = active ? active(line.sentence.source) : false;
        if ((line.item.dataset.active === 'true') !== on) line.item.dataset.active = String(on);
      }
    },
  };
}
