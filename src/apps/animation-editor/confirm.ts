/**
 * A confirmation asked where the gesture was made (docs/39 § 10.5), instead of the browser's
 * dialog: the page keeps running, the consequences are listed one per line, « Annuler » has the
 * focus, Échap or a press elsewhere gives up. Only asked for what a deletion takes with it:
 * Ctrl+Z brings everything back either way.
 */
export interface Confirmation {
  readonly title: string;
  /** What goes with it, one consequence per line. */
  readonly lines: readonly string[];
  /** Name of the button that goes ahead. */
  readonly action: string;
  run(): void;
}

export function confirmNear(anchor: HTMLElement, ask: Confirmation) {
  document.querySelector('[data-anim-confirm]')?.remove();
  const box = document.createElement('div');
  box.className = 'anim-confirm';
  box.dataset.animConfirm = '';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-label', ask.title);
  const title = document.createElement('p');
  title.className = 'anim-confirm-title';
  title.textContent = ask.title;
  const list = document.createElement('ul');
  for (const line of ask.lines) {
    const item = document.createElement('li');
    item.textContent = line;
    list.append(item);
  }
  const note = document.createElement('p');
  note.className = 'anim-confirm-note';
  note.textContent = 'Ctrl+Z annule la suppression.';
  const life = new AbortController();
  const close = (focus: boolean) => {
    if (!box.isConnected) return;
    life.abort();
    box.remove();
    if (focus && anchor.isConnected) anchor.focus();
  };
  const cancel = document.createElement('button');
  cancel.type = 'button';
  cancel.textContent = 'Annuler';
  cancel.dataset.animConfirmNo = '';
  cancel.onclick = () => close(true);
  const go = document.createElement('button');
  go.type = 'button';
  go.className = 'danger';
  go.textContent = ask.action;
  go.dataset.animConfirmYes = '';
  go.onclick = () => { close(false); ask.run(); };
  const buttons = document.createElement('div');
  buttons.className = 'anim-confirm-buttons';
  buttons.append(cancel, go);
  box.append(title, list, note, buttons);
  document.body.append(box);
  // Under the button that asked, inside the window whatever corner it is in.
  const at = anchor.getBoundingClientRect();
  const left = Math.max(8, Math.min(at.left, window.innerWidth - box.offsetWidth - 8));
  const below = at.bottom + 6;
  const top = below + box.offsetHeight + 8 <= window.innerHeight ? below : Math.max(8, at.top - box.offsetHeight - 6);
  box.style.left = `${Math.round(left)}px`;
  box.style.top = `${Math.round(top)}px`;
  box.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); return close(true); }
    if (event.key !== 'Tab') return;
    // Two buttons: Tab goes from one to the other and stays in the box.
    event.preventDefault();
    (document.activeElement === cancel ? go : cancel).focus();
  }, { signal: life.signal });
  document.addEventListener('pointerdown', event => { if (!box.contains(event.target as Node)) close(false); }, { capture: true, signal: life.signal });
  window.addEventListener('blur', () => close(false), { signal: life.signal });
  cancel.focus();
  return { close: () => close(false) };
}
