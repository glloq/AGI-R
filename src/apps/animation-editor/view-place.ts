/**
 * Where the 3D view stands while an animation is edited (docs/127, ANIMER-11): at the top of the
 * inspector (the timeline has the whole centre), or in the centre over the timeline. The Lab keeps
 * a single stage and camera: only its parent changes, as in « Orchestrer » (room-preview.ts).
 */
export type ViewPlace = 'side' | 'centre';

export function mountViewPlace(stage: HTMLElement, bar: HTMLElement, inspector: HTMLElement, placed: () => void) {
  const home = document.createComment('Vue du Lab');
  stage.before(home);
  const preview = document.createElement('section');
  preview.className = 'anim-preview';
  preview.dataset.animPreview = '';
  preview.setAttribute('aria-label', 'Vue 3D');
  const big = document.createElement('button');
  big.type = 'button';
  big.dataset.animPreviewBig = '';
  const grow = (on: boolean) => {
    preview.toggleAttribute('data-big', on);
    big.textContent = on ? 'Réduire' : 'Agrandir';
    big.title = on ? 'Rendre de la place aux réglages' : 'Une vue 3D plus haute, sans quitter l’inspecteur';
    big.setAttribute('aria-pressed', String(on));
  };
  grow(false);
  big.onclick = () => { grow(!preview.hasAttribute('data-big')); placed(); };
  let place: ViewPlace = 'centre';
  function set(next: ViewPlace) {
    if (next === place) return;
    place = next;
    if (next === 'side') {
      inspector.before(preview);
      preview.append(stage, bar, big);
    } else {
      home.after(stage);
      stage.append(bar);
      preview.remove();
    }
  }
  return {
    get place() { return place; },
    set,
    dispose() { set('centre'); home.remove(); },
  };
}
