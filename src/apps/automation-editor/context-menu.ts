/** One line of a menu: what it does, the key that does the same, and why it cannot be done now. */
export interface MenuItem {
  readonly id: string;
  readonly text: string;
  readonly key?: string;
  /** Said in the tip of a line that cannot be chosen now. */
  readonly disabled?: string;
  run(): void;
}

/**
 * A small menu laid over a panel at a point of the window (docs/44, B16): the things to do with
 * what was clicked, each with the key that does the same. Arrow keys walk it, Entrée chooses,
 * Échap or a press elsewhere closes it and gives the focus back.
 */
export function openContextMenu(parent: HTMLElement, at: readonly [number, number], title: string, items: readonly MenuItem[], back: HTMLElement) {
  parent.querySelector('[data-auto-context]')?.remove();
  const menu = document.createElement('div');
  menu.className = 'auto-context';
  menu.dataset.autoContext = '';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', title);
  const head = document.createElement('p');
  head.textContent = title;
  menu.append(head);
  const life = new AbortController();
  const close = (focus: boolean) => {
    if (!menu.isConnected) return;
    life.abort();
    menu.remove();
    if (focus) back.focus();
  };
  for (const item of items) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'menuitem');
    button.dataset.autoDo = item.id;
    const text = document.createElement('span');
    text.textContent = item.text;
    button.append(text);
    if (item.key) {
      const key = document.createElement('kbd');
      key.textContent = item.key;
      button.append(key);
    }
    if (item.disabled) {
      // Still reachable, so its reason can be read; it does nothing.
      button.setAttribute('aria-disabled', 'true');
      button.title = item.disabled;
    }
    button.onclick = () => {
      if (item.disabled) return;
      close(true);
      item.run();
    };
    menu.append(button);
  }
  parent.append(menu);
  // Inside the panel, whatever corner was clicked.
  const frame = parent.getBoundingClientRect();
  menu.style.left = `${Math.round(Math.max(4, Math.min(at[0] - frame.left, frame.width - menu.offsetWidth - 4)))}px`;
  menu.style.top = `${Math.round(Math.max(4, Math.min(at[1] - frame.top, frame.height - menu.offsetHeight - 4)))}px`;
  const buttons = [...menu.querySelectorAll<HTMLButtonElement>('button')];
  menu.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); return close(true); }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const now = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (now + (event.key === 'ArrowDown' ? 1 : buttons.length - 1)) % buttons.length;
    buttons[next]?.focus();
  }, { signal: life.signal });
  document.addEventListener('pointerdown', event => { if (!menu.contains(event.target as Node)) close(false); }, { capture: true, signal: life.signal });
  window.addEventListener('blur', () => close(false), { signal: life.signal });
  (buttons.find(button => button.getAttribute('aria-disabled') !== 'true') ?? buttons[0])?.focus();
  return { close: () => close(false) };
}

/**
 * A field laid over a name of the drawing, to change it where it is read (docs/44, B11). Entrée
 * or leaving the field keeps the new name, Échap gives up; `done` gets the name, or undefined.
 */
export function openRenameField(parent: HTMLElement, box: { left: number; top: number; width: number; height: number }, value: string, done: (name: string | undefined) => void, back: HTMLElement) {
  parent.querySelector('[data-auto-rename]')?.remove();
  const field = document.createElement('input');
  field.type = 'text';
  field.className = 'auto-rename';
  field.dataset.autoRename = '';
  field.maxLength = 80;
  field.value = value;
  field.setAttribute('aria-label', `Nouveau nom de « ${value} »`);
  const frame = parent.getBoundingClientRect();
  const width = Math.max(140, Math.round(box.width));
  field.style.left = `${Math.round(Math.max(2, Math.min(box.left - frame.left, frame.width - width - 2)))}px`;
  field.style.top = `${Math.round(Math.max(2, Math.min(box.top - frame.top, frame.height - 26)))}px`;
  field.style.width = `${width}px`;
  field.style.height = `${Math.max(22, Math.round(box.height))}px`;
  let over = false;
  const end = (keep: boolean, focus: boolean) => {
    if (over) return;
    over = true;
    const name = field.value.trim();
    field.remove();
    if (focus) back.focus();
    done(keep && name && name !== value ? name : undefined);
  };
  field.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Enter') { event.preventDefault(); end(true, true); }
    else if (event.key === 'Escape') { event.preventDefault(); end(false, true); }
  });
  field.addEventListener('blur', () => end(true, false));
  parent.append(field);
  field.focus();
  field.select();
}
