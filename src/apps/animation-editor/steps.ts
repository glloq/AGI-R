import { setKey } from '../../content/animation/edit';
import type { AnimationClip } from '../../content/animation/schema';
import { trackValueAt } from '../../runtime/animation/compile';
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

/** The steps of the movement open, as cards over its tracks. */
export function stepsBar(host: { clip(): AnimationClip | undefined; time(): number; seek(time: number): void; play(): void; change(change: (clip: AnimationClip) => AnimationClip, text: string): boolean }) {
  const root = el('div', { className: 'anim-steps', hidden: true });
  root.dataset.animSteps = '';
  const seconds = (t: number) => `${tidy(Math.round(t * 100) / 100).replace('.', ',')} s`;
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
        card.append(el('strong', {}, String(index + 1)), el('small', {}, seconds(t)));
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
      root.replaceChildren(el('div', { className: 'anim-steps-head' }, see, el('strong', {}, `Les étapes de « ${clip.label} »`), el('small', {}, clip.loop === 'none' ? 'une fois' : 'en boucle')),
        el('div', { className: 'anim-steps-cards' }, ...(cards.length ? cards : [el('small', {}, 'Aucune étape encore : bougez une pièce à droite, elle fait la première.')]), add, remove));
      mark();
    },
  };
}
