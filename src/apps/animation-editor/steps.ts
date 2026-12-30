import { setKey } from '../../content/animation/edit';
import type { AnimationClip } from '../../content/animation/schema';
import { trackValueAt } from '../../runtime/animation/compile';
import { insertGestureKey } from '../../content/animation/gesture-edit';
import type { RobotGesture } from '../../content/animation/gesture';
import { button, el } from '../dom';
import { tidy } from './fields';

/*
 * A movement of a character read as steps (docs/238 § 6): an instant where at least one of its joints
 * has a key. « Personnages » shows them as cards; the tracks and their keys stay what is written.
 */
const SAME = 1e-3;
type KeysTrack = Extract<AnimationClip['tracks'][number], { type: 'keys' }>;
const joints = (clip: AnimationClip) => clip.tracks.filter((track): track is KeysTrack => track.type === 'keys');

export function stepsOf(clip: AnimationClip): number[] {
  const steps: number[] = [];
  for (const t of joints(clip).flatMap(({ keys }) => keys.map(key => key.t)).sort((a, b) => a - b)) if (!steps.length || t - steps.at(-1)! > SAME) steps.push(t);
  return steps;
}
/** The step at an instant (its place in `stepsOf`), or -1 between two of them. */
export const stepAt = (steps: readonly number[], time: number) => steps.findIndex(t => Math.abs(t - time) <= SAME);

/** Where one more step goes: at the play head between two steps, else half-way to the next one (from the last: before it). */
export function nextStep(clip: AnimationClip, time: number): number {
  const steps = stepsOf(clip), at = stepAt(steps, time);
  if (at < 0) return time;
  const [from, to] = at + 1 < steps.length ? [steps[at]!, steps[at + 1]!] : clip.duration - steps[at]! > SAME ? [steps[at]!, clip.duration] : at > 0 ? [steps[at - 1]!, steps[at]!] : [0, clip.duration];
  return Math.round((from + to) * 500) / 1000;
}

/** One more step: every joint gets a key where it already was at that instant, so nothing moves until it is changed. */
export function addStep(clip: AnimationClip, time: number): AnimationClip {
  return { ...clip, tracks: clip.tracks.map(track => {
    if (track.type !== 'keys' || track.keys.some(({ t }) => Math.abs(t - time) <= SAME)) return track;
    const value = trackValueAt(track, time), after = track.keys.find(({ t }) => t > time);
    return setKey(track, time, typeof value === 'number' ? Math.round(value * 1e4) / 1e4 : value, after?.ease);
  }) };
}

/** The clip without the step at that instant; a joint keeps its only key. */
export const removeStep = (clip: AnimationClip, time: number): AnimationClip => ({ ...clip, tracks: clip.tracks.map(track => {
  const keys = track.type === 'keys' ? track.keys.filter(({ t }) => Math.abs(t - time) > SAME) : [];
  return track.type === 'keys' && keys.length && keys.length < track.keys.length ? { ...track, keys } : track;
}) });

const seconds = (t: number) => `${tidy(Math.round(t * 100) / 100).replace('.', ',')} s`;
/** The steps of the movement open, as cards over its tracks. */
export function stepsBar(host: { clip(): AnimationClip | undefined; time(): number; seek(time: number): void; play(): void; change(change: (clip: AnimationClip) => AnimationClip, text: string): boolean; /** The character at an instant of the movement. */ picture?(clip: AnimationClip, time: number): HTMLElement | undefined; fine(): boolean; setFine(open: boolean): void }) {
  const root = el('div', { className: 'anim-steps', hidden: true });
  root.dataset.animSteps = '';
  function mark() {
    const clip = host.clip(), at = clip ? stepAt(stepsOf(clip), host.time()) : -1;
    root.querySelectorAll<HTMLElement>('[data-anim-step]').forEach((card, index) => card.setAttribute('aria-pressed', String(index === at)));
    const remove = root.querySelector<HTMLButtonElement>('[data-anim-step-remove]');
    if (remove) remove.disabled = at < 0 || root.querySelectorAll('[data-anim-step]').length < 3;
  }
  return {
    root,
    mark,
    render(shown: boolean) {
      const clip = shown ? host.clip() : undefined;
      root.hidden = !clip;
      if (!clip) return root.replaceChildren();
      const see = button('▶ Voir', () => host.play(), 'Jouer le mouvement (Espace)');
      see.dataset.animStepsPlay = '';
      const cards = stepsOf(clip).map((t, index) => {
        const card = button('', () => host.seek(t), `Étape ${index + 1}, à ${seconds(t)} : sa pose se règle à droite`);
        const picture = host.picture?.(clip, t);
        card.append(...(picture ? [picture] : []), el('strong', {}, String(index + 1)), el('small', {}, seconds(t)));
        card.dataset.animStep = String(index);
        return card;
      });
      const add = button('+ Étape', () => {
        const now = host.clip();
        if (!now) return;
        // An empty movement starts with the pose at rest: the first joint moved is its first step.
        const t = nextStep(now, host.time());
        if (host.change(one => addStep(one, t), `Étape ajoutée à ${seconds(t)} : réglez sa pose à droite.`)) host.seek(t);
      }, 'Une étape de plus à la tête de lecture, ou à mi-chemin de la suivante');
      add.dataset.animStepAdd = '';
      add.disabled = !cards.length;
      const remove = button('Retirer', () => {
        const t = host.time();
        host.change(one => removeStep(one, t), `Étape à ${seconds(t)} retirée.`);
      }, 'Retirer l’étape choisie : le mouvement passe directement de la précédente à la suivante');
      remove.dataset.animStepRemove = '';
      const more = button(host.fine() ? 'Masquer la timeline' : 'Timeline', () => host.setFine(!host.fine()), 'Chaque pièce sur sa ligne, avec ses clés, pour régler plus finement');
      more.dataset.animStepsFine = '';
      more.setAttribute('aria-expanded', String(host.fine()));
      root.replaceChildren(el('div', { className: 'anim-steps-head' }, see, el('strong', {}, `Les étapes de « ${clip.label} »`), el('small', {}, clip.loop === 'none' ? 'une fois' : 'en boucle'), more),
        el('div', { className: 'anim-steps-cards' }, ...(cards.length ? cards : [el('small', {}, 'Aucune étape encore : bougez une pièce à droite, elle fait la première.')]), add, remove));
      mark();
    },
  };
}

/** The same cards for a gesture of R-01: its keys are its steps, its whole pane folded under them. */
export function gestureBar(host: { seek(key: number): void; play(): void; change(next: RobotGesture | string, text: string, key: number): void; picture?(gesture: RobotGesture, time: number): HTMLElement | undefined; fine(): boolean; setFine(open: boolean): void }) {
  const root = el('div', { className: 'anim-steps', hidden: true });
  root.dataset.animSteps = 'gesture';
  return {
    root,
    render(gesture: RobotGesture | undefined, key: number) {
      root.hidden = !gesture;
      if (!gesture) return root.replaceChildren();
      const { keys } = gesture, at = Math.min(key, keys.length - 1);
      const see = button('▶ Voir', () => host.play(), 'Jouer le geste (Espace)');
      see.dataset.animStepsPlay = '';
      const more = button(host.fine() ? 'Moins de réglages' : 'Réglages fins', () => host.setFine(!host.fine()), 'Les courbes, les sons, « Viser » et « Poser » dans la vue, l’échange de gestes');
      more.dataset.animStepsFine = '';
      more.setAttribute('aria-expanded', String(host.fine()));
      const cards = keys.map(({ t, sound }, index) => {
        const card = button('', () => host.seek(index), `Étape ${index + 1}, à ${seconds(t)} : sa pose se règle à droite`);
        const picture = host.picture?.(gesture, t);
        card.append(...(picture ? [picture] : []), el('strong', {}, `${index + 1}${sound ? ' ♪' : ''}`), el('small', {}, seconds(t)));
        card.dataset.animStep = String(index);
        card.setAttribute('aria-pressed', String(index === at));
        return card;
      });
      const add = button('+ Étape', () => { const made = insertGestureKey(gesture, at); if (typeof made === 'string') host.change(made, '', at); else host.change(made.gesture, `Étape ajoutée à ${seconds(made.gesture.keys[made.index]!.t)} : réglez sa pose à droite.`, made.index); }, 'Une étape de plus après celle-ci, dans la même pose');
      add.dataset.animStepAdd = '';
      const remove = button('Retirer', () => host.change({ ...gesture, keys: keys.filter((_, index) => index !== at) }, `Étape à ${seconds(keys[at]!.t)} retirée.`, Math.max(0, at - 1)), 'Retirer l’étape choisie');
      remove.dataset.animStepRemove = '';
      remove.disabled = keys.length < 3;
      root.replaceChildren(el('div', { className: 'anim-steps-head' }, see, el('strong', {}, `Les étapes de « ${gesture.label} »`), more), el('div', { className: 'anim-steps-cards' }, ...cards, add, remove));
    },
  };
}
