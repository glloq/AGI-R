import { h } from '../terminal-editor/dom';

/**
 * The atelier's own question box (docs/59 § 3.2), in place of the browser's `confirm`: a title, a
 * sentence and two to four answers, the safe one focused. Échap or a click outside answer
 * `undefined` (nothing happens). One box at a time.
 */
export interface AskChoice<T extends string> {
  readonly id: T;
  readonly label: string;
  /** `primary`: the expected answer; `danger`: loses work. */
  readonly tone?: 'primary' | 'danger';
  readonly title?: string;
}

export function ask<T extends string>(host: HTMLElement, question: { title: string; text: string; choices: readonly AskChoice<T>[]; focus?: T }): Promise<T | undefined> {
  host.querySelector('dialog[data-mesh-ask]')?.remove();
  const dialog = h('dialog', { className: 'mesh-ask' });
  dialog.dataset.meshAsk = '';
  dialog.setAttribute('aria-labelledby', 'mesh-ask-title');
  return new Promise(resolve => {
    let answer: T | undefined;
    const buttons = question.choices.map(choice => {
      const control = h('button', { type: 'button', textContent: choice.label });
      control.dataset.meshAskChoice = choice.id;
      if (choice.tone) control.classList.add(choice.tone);
      if (choice.title) control.title = choice.title;
      control.onclick = () => { answer = choice.id; dialog.close(); };
      return control;
    });
    const title = h('h3', { textContent: question.title });
    title.id = 'mesh-ask-title';
    dialog.append(title, h('p', { textContent: question.text }), h('div', { className: 'mesh-ask-choices' }, ...buttons));
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
    // The atelier's shortcuts stay quiet while the box is open.
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('close', () => { dialog.remove(); resolve(answer); });
    host.append(dialog);
    dialog.showModal();
    const focus = buttons[question.choices.findIndex(choice => choice.id === question.focus)] ?? buttons.find(button => !button.classList.contains('danger')) ?? buttons[0];
    focus?.focus();
  });
}
