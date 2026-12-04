import type { Room } from '../../content/room';
import { ruleSentences, wiringWarnings, type Sentence, type WiringWarning } from '../../content/wiring-reading';

export interface RulesViewHost {
  /** A sentence was chosen: its wire is shown in the graph. */
  pick(sentence: Sentence): void;
  /** A warning was chosen: its block is shown in the graph. */
  node(id: string): void;
}
export type RulesView = ReturnType<typeof mountRulesView>;

/**
 * The view « Règles » of the atelier « Automatiser » (docs/44, A7 and D2): the wiring of the
 * room read back as whole sentences, puzzle by puzzle, with what looks unfinished on top. Plain
 * HTML: it reads on a small screen and with the keyboard. It is built only while it is shown;
 * the warnings are counted at every change of the room, for the badge of its button.
 */
export function mountRulesView(root: HTMLElement, host: RulesViewHost) {
  let room: Room | undefined;
  let built: Room | undefined;
  let warnings: WiringWarning[] = [];
  let lines: { readonly sentence: Sentence; readonly item: HTMLElement }[] = [];

  const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
    const item = document.createElement(tag);
    if (text) item.textContent = text;
    if (className) item.className = className;
    return item;
  };
  function build() {
    if (!room || built === room || root.hidden) return;
    built = room;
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
    const groups = ruleSentences(room);
    for (const group of groups) {
      const section = element('section');
      const list = element('ul');
      for (const sentence of group.sentences) {
        const button = element('button');
        button.type = 'button';
        button.dataset.autoSentence = `${sentence.edge.to}/${sentence.edge.input ?? 'in'}`;
        button.title = 'Montrer le fil de cette règle dans le graphe';
        button.append(element('b', sentence.when), ` : ${sentence.does}`);
        button.onclick = () => host.pick(sentence);
        const row = element('li');
        row.append(button);
        list.append(row);
        lines.push({ sentence, item: button });
      }
      section.append(element('h4', group.label), list);
      out.push(section);
    }
    if (!groups.length) out.push(element('p', 'Aucune règle : rien ne commande encore un objet de la salle. Écrivez-en une avec « Quand… alors… », ou tirez un fil dans le graphe.', 'auto-rules-empty'));
    root.replaceChildren(...out);
  }

  return {
    /** What looks unfinished in the room shown. */
    get warnings(): readonly WiringWarning[] { return warnings; },
    /** The number of sentences listed (0 while the view was never shown for this room). */
    get count() { return lines.length; },
    get shown() { return !root.hidden; },
    /** The room changed. */
    set(next: Room) {
      if (next === room) return;
      room = next;
      warnings = wiringWarnings(next);
      build();
    },
    show(value: boolean) {
      root.hidden = !value;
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
