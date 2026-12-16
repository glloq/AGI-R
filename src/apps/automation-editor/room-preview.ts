import type { AutomationEditorHost } from './index';
import { previewScope } from './preview-scope';

/** The Lab keeps a single stage and camera. Only their DOM parent changes. */
export function roomPreview(shell: HTMLElement, open: HTMLButtonElement, lab: AutomationEditorHost, signal: AbortSignal) {
  const stage = shell.querySelector<HTMLElement>('.studio-center .stage')!;
  const home = document.createComment('Vue du Lab');
  stage.before(home);
  const inspector = shell.querySelector<HTMLElement>('.studio-right')!;
  const preview = document.createElement('section');
  preview.className = 'auto-preview';
  preview.innerHTML = '<button type="button" aria-haspopup="dialog">Agrandir la vue 3D</button><button type="button" data-frame>Cadrer</button>';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  function fold(folded: boolean) {
    preview.toggleAttribute('data-folded', folded);
    toggle.setAttribute('aria-expanded', String(!folded));
    toggle.setAttribute('aria-label', folded ? 'Afficher l’aperçu 3D' : 'Replier l’aperçu 3D');
    toggle.textContent = folded ? 'Afficher l’aperçu' : 'Replier';
  }
  fold(false);
  toggle.onclick = () => fold(!preview.hasAttribute('data-folded'));
  preview.append(toggle);
  const dialog = document.createElement('dialog');
  dialog.className = 'auto-camera';
  dialog.setAttribute('aria-label', 'Vue 3D de la salle');
  dialog.innerHTML = `<header><button type="button" title="Glisser ou utiliser les flèches">Déplacer la fenêtre</button>
    <button type="button" data-frame>Cadrer</button><button type="button">Fermer</button></header>
    <p>Clic pour sélectionner · Glisser pour tourner · Clic droit pour déplacer · Molette pour zoomer</p>`;
  for (const root of [preview, dialog]) {
    const button = root.querySelector<HTMLButtonElement>('[data-frame]')!;
    button.title = 'Cadrer la sélection ou recentrer la salle';
    button.onclick = () => lab.editor.frame();
  }
  shell.append(dialog);
  const handle = dialog.querySelector('button')!;
  const close = dialog.querySelector('button:last-child') as HTMLButtonElement;
  let active = false;
  const { editor } = lab;
  let follow = true;
  let lastRoom: typeof editor.document;
  let lastId: string | undefined;
  let lastSession = editor.documentSession;
  let scope: ReturnType<typeof previewScope>;
  let restore: (() => void) | undefined;
  const switches = [preview, dialog].map(root => {
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.className = 'auto-scope';
    button.onclick = () => { follow = !follow; refresh(true); };
    if (root === dialog) dialog.querySelector('header')!.after(button);
    else preview.append(button);
    return button;
  });
  function refresh(force = false) {
    const room = active ? editor.document : undefined;
    const selected = editor.selection;
    const id = room ? selected?.id : undefined;
    if (lastSession !== editor.documentSession) {
      lastSession = editor.documentSession;
      restore = undefined;
      follow = true;
      force = true;
    }
    if (!force && lastRoom === room && lastId === id) return;
    lastRoom = room;
    lastId = id;
    const previous = scope;
    scope = room && previewScope(room, selected);
    const session = lab.session();
    if (scope && follow) {
      if (!restore) {
        const point = session.edit.focusPoint;
        const focus: [number, number, number] | undefined = point && [...point];
        const orbit = { ...session.orbit };
        restore = () => {
          if (editor.editing && lab.session() === session) {
            session.edit.focus(focus);
            session.orbit = orbit;
          }
        };
      }
      editor.previewMask(scope.hidden);
      if (force || scope.id !== previous?.id) {
        session.edit.focus(scope.camera.focus);
        session.orbit = scope.camera.orbit;
      }
    } else {
      editor.previewMask(undefined);
      restore?.();
      restore = undefined;
    }
    for (const button of switches) {
      button.hidden = !scope;
      if (scope) {
        button.textContent = follow ? scope.label + ' · Voir tout' : 'Isoler ' + scope.label;
        button.title = 'Filtre uniquement la vue 3D. Toutes les cibles restent disponibles.';
      }
    }
  }
  const stop = editor.onChange(() => refresh());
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
    refresh(true);
    if (active) {
      inspector.prepend(preview);
      preview.prepend(stage);
    } else {
      dialog.close();
      home.after(stage);
      preview.remove();
    }
  }
  signal.addEventListener('abort', () => { stop(); set(false); dialog.remove(); home.remove(); }, { once: true });
  return set;
}
