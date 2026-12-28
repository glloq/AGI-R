import type { AutomationEditorHost } from './index';
import { previewScope } from './preview-scope';

/** What the view goes to hold for a while (docs/174): the objects lit, the point to turn round, from how far. */
export interface PreviewAim { readonly ids: readonly string[]; readonly focus: [number, number, number]; readonly distance: number }

/** The Lab keeps a single stage and camera. Only their DOM parent changes. */
/**
 * `below`: shown under the view in the right panel while it is there (AUTO-2, docs/97): what the
 * selected object does, what drives it and what it drives — the inspector of « Orchestrer ».
 */
export function roomPreview(shell: HTMLElement, lab: AutomationEditorHost, signal: AbortSignal, below?: HTMLElement) {
  const stage = shell.querySelector<HTMLElement>('.studio-center .stage')!;
  const home = document.createComment('Vue du Lab');
  stage.before(home);
  const inspector = shell.querySelector<HTMLElement>('.studio-right')!;
  const preview = document.createElement('section');
  preview.className = 'auto-preview';
  preview.innerHTML = '<button type="button">Agrandir la vue 3D</button><button type="button" data-frame>Cadrer</button>';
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
  // AUTO-2 (greg, 2026-12-17): no floating window; « Agrandir » makes the view taller in place.
  const big = preview.querySelector<HTMLButtonElement>('button:not([data-frame])')!;
  function grow(on: boolean) {
    preview.toggleAttribute('data-big', on);
    big.textContent = on ? 'Réduire la vue 3D' : 'Agrandir la vue 3D';
    big.setAttribute('aria-pressed', String(on));
  }
  grow(false);
  const frame = preview.querySelector<HTMLButtonElement>('[data-frame]')!;
  frame.title = 'Cadrer la sélection ou recentrer le niveau';
  frame.onclick = () => lab.editor.frame();
  let active = false;
  const { editor } = lab;
  let follow = true;
  let lastRoom: typeof editor.document;
  let lastId: string | undefined;
  let lastSession = editor.documentSession;
  let scope: ReturnType<typeof previewScope>;
  let restore: (() => void) | undefined;
  /** Where the view was before it went to the objects of a sentence. */
  let away: { readonly session: ReturnType<typeof lab.session>; readonly focus: [number, number, number] | undefined; readonly orbit: ReturnType<typeof lab.session>['orbit'] } | undefined;
  /** Goes to hold these objects, whatever the piece shown alone; none: back to where the view was. */
  function aim(target?: PreviewAim) {
    const session = lab.session();
    if (away && (away.session !== session || !editor.editing)) away = undefined;
    if (!target) {
      if (!away) return;
      const { focus, orbit } = away;
      away = undefined;
      editor.previewMask(scope && follow ? scope.hidden : undefined);
      session.edit.focus(focus);
      session.orbit = orbit;
      return;
    }
    if (!active) return;
    const point = session.edit.focusPoint;
    away ??= { session, focus: point && [...point], orbit: { ...session.orbit } };
    editor.previewMask(scope && follow && !target.ids.some(id => scope!.hidden.has(id)) ? scope.hidden : undefined);
    session.edit.focus(target.focus);
    session.orbit = { yaw: away.orbit.yaw, pitch: Math.max(0.75, away.orbit.pitch), distance: target.distance, tilt: 0 };
  }
  const switches = [preview].map(() => {
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.className = 'auto-scope';
    button.onclick = () => { follow = !follow; refresh(true); };
    preview.append(button);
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
    aim();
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
  big.onclick = () => {
    const folded = preview.hasAttribute('data-folded');
    fold(false);
    grow(folded || !preview.hasAttribute('data-big'));
  };
  function set(enabled: boolean) {
    if (enabled === active) return;
    aim();
    active = enabled;
    refresh(true);
    if (active) {
      inspector.prepend(preview);
      preview.prepend(stage);
      if (below) preview.after(below);
    } else {
      home.after(stage);
      preview.remove();
      below?.remove();
    }
  }
  signal.addEventListener('abort', () => { stop(); set(false); home.remove(); }, { once: true });
  return { set, aim };
}
