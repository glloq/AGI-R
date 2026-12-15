/** The Lab keeps a single stage and camera. Only their DOM parent changes. */
export function roomPreview(shell: HTMLElement, open: HTMLButtonElement, frame: () => void, signal: AbortSignal) {
  const stage = shell.querySelector<HTMLElement>('.studio-center .stage')!;
  const home = document.createComment('Vue du Lab');
  stage.before(home);
  const inspector = shell.querySelector<HTMLElement>('.studio-right')!;
  const preview = document.createElement('section');
  preview.className = 'auto-preview';
  preview.innerHTML = '<button type="button" aria-haspopup="dialog">Agrandir la vue 3D</button><button type="button" data-frame>Cadrer</button>';
  const dialog = document.createElement('dialog');
  dialog.className = 'auto-camera';
  dialog.setAttribute('aria-label', 'Vue 3D de la salle');
  dialog.innerHTML = `<header><button type="button" title="Glisser ou utiliser les flèches">Déplacer la fenêtre</button>
    <button type="button" data-frame>Cadrer</button><button type="button">Fermer</button></header>
    <p>Clic pour sélectionner · Glisser pour tourner · Clic droit pour déplacer · Molette pour zoomer</p>`;
  for (const root of [preview, dialog]) {
    const button = root.querySelector<HTMLButtonElement>('[data-frame]')!;
    button.title = 'Cadrer la sélection ou recentrer la salle';
    button.onclick = frame;
  }
  shell.append(dialog);
  const handle = dialog.querySelector('button')!;
  const close = dialog.querySelector('button:last-child') as HTMLButtonElement;
  let active = false;
  function place(x: number, y: number) {
    dialog.style.left = Math.max(0, Math.min(innerWidth - dialog.offsetWidth, x)) + 'px';
    dialog.style.top = Math.max(0, Math.min(innerHeight - dialog.offsetHeight, y)) + 'px';
  }
  let drag: { id: number; x: number; y: number; left: number; top: number } | undefined;
  handle.onpointerdown = event => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: dialog.offsetLeft, top: dialog.offsetTop };
    handle.setPointerCapture(event.pointerId);
  };
  handle.onpointermove = event => {
    if (drag?.id === event.pointerId) place(drag.left + event.clientX - drag.x, drag.top + event.clientY - drag.y);
  };
  handle.onpointercancel = event => {
    if (drag?.id === event.pointerId) place(drag.left, drag.top);
  };
  handle.onlostpointercapture = () => { drag = undefined; };
  handle.onkeydown = event => {
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (!dx && !dy) return;
    event.preventDefault();
    event.stopPropagation();
    place(dialog.offsetLeft + dx * 24, dialog.offsetTop + dy * 24);
  };
  window.addEventListener('resize', () => {
    if (dialog.open) place(dialog.offsetLeft, dialog.offsetTop);
  }, { signal });
  open.onclick = preview.querySelector('button')!.onclick = () => {
    dialog.append(stage);
    dialog.showModal();
    place((innerWidth - dialog.offsetWidth) / 2, (innerHeight - dialog.offsetHeight) / 2);
    handle.focus();
  };
  close.onclick = () => dialog.close();
  dialog.onclose = () => {
    drag = undefined;
    if (active && !dialog.open) preview.prepend(stage);
  };
  function set(enabled: boolean) {
    if (enabled === active) return;
    active = enabled;
    if (active) {
      inspector.prepend(preview);
      preview.prepend(stage);
    } else {
      dialog.close();
      home.after(stage);
      preview.remove();
    }
  }
  signal.addEventListener('abort', () => { set(false); dialog.remove(); home.remove(); }, { once: true });
  return set;
}
