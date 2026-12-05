import { addClip, freshId as freshClipId } from '../../content/animation/edit';
import { clipToMotion, motionEase, motionToClip, saveMotion, setEase, stretchMotion, type AnimateStep } from '../../content/motion-edit';
import { motionDuration } from '../../content/reaction-clips';
import { freshId, motionSummary, toId } from '../../content/reaction-words';
import { walkSteps, type Motion, type Reaction, type Step } from '../../content/reactions';
import type { Room } from '../../content/room';
import { button, el, glyph, iconButton, numberField, textField } from './reaction-dom';

/**
 * Saved mouvements (docs/46 § 6.7) and the bridges with « Animer » (§ 6.9): the tab « Mouvements »
 * of the reactions panel, its card, and the changes of the room behind « Enregistrer comme
 * mouvement », « Affiner dans « Animer » » and « Simplifier en action ». Every change is one
 * change of the room, validated by the schema before it is committed.
 */

/** The reactions that play a saved mouvement, and how many times. */
export function motionUsers(room: Pick<Room, 'reactions'>, id: string): { reaction: Reaction; count: number }[] {
  return (room.reactions ?? []).flatMap(reaction => {
    const count = [...walkSteps(reaction.do)].filter(({ step }) => step.do === 'motion' && step.motion === id).length;
    return count ? [{ reaction, count }] : [];
  });
}

const timingOf = (step: Step) => ({ ...(step.start ? { start: step.start } : {}), ...(step.delay ? { delay: step.delay } : {}) });

/** « Enregistrer comme mouvement »: the keys saved under a name; the action that plays them instead. */
export function saveAsMotion(room: Room, step: AnimateStep): { motion: Motion; played: Step } | { refusal: string } {
  if ((room.motions ?? []).length >= 32) return { refusal: '32 mouvements enregistrés au plus' };
  const entity = room.entities.find(item => item.id === step.entity);
  const label = `Mouvement de ${entity?.label ?? step.entity}`.slice(0, 60);
  const taken = [...(room.motions ?? []).map(item => item.id), ...room.entities.map(item => item.id)];
  const motion = saveMotion(step, freshId(toId(label) || 'mouvement', taken), label);
  return { motion, played: { do: 'motion', motion: motion.id, entity: step.entity, ...timingOf(step) } };
}

/** « Affiner dans « Animer » »: the keys as an animation of the room; the actions that play it and wait. */
export function refineInAnimer(room: Room, reaction: Pick<Reaction, 'label'>, step: AnimateStep): { animations: NonNullable<Room['animations']>; clip: string; played: Step[] } {
  const entity = room.entities.find(item => item.id === step.entity);
  const label = `${reaction.label} · ${entity?.label ?? step.entity}`.slice(0, 80);
  const id = freshClipId(label, (room.animations?.clips ?? []).map(clip => clip.id), 'mouvement');
  const animations = addClip(room.animations, motionToClip(step, id, label));
  return { animations, clip: id, played: [{ do: 'play', clip: id, ...timingOf(step) }, { do: 'wait-clip', clip: id }] };
}

/**
 * « Simplifier en action »: an animation of keys on one object, played by the reaction, becomes
 * an action « Animer » with the same keys. « Jouer » followed by « Attendre la fin » of the same
 * animation become one action; « Jouer » alone goes on at once, so the action after it starts with
 * the mouvement (exactly what « Jouer » did).
 */
export function simplifyPlay(room: Room, steps: readonly Step[], index: number): { steps: Step[] } | { refusal: string } {
  const play = steps[index];
  if (play?.do !== 'play') return { refusal: 'ce n’est pas « Jouer une animation »' };
  const clip = room.animations?.clips.find(item => item.id === play.clip);
  if (!clip) return { refusal: 'cette animation n’existe plus' };
  const made = clipToMotion(clip);
  if ('refusal' in made) return made;
  const action: Step = { do: 'animate', ...made.motion, ...timingOf(play) };
  const next = steps[index + 1];
  if (next?.do === 'wait-clip' && next.clip === play.clip && !next.start && !next.delay) return { steps: [...steps.slice(0, index), action, ...steps.slice(index + 2)] };
  const after = next && !next.start ? [{ ...next, start: 'with' } as Step] : next ? [next] : [];
  return { steps: [...steps.slice(0, index), action, ...after, ...steps.slice(index + 2)] };
}

/** The card of a saved mouvement: its name, length, allure, what plays it; deleted when unused. */
export function motionCard(room: Room, motion: Motion, editing: boolean, actions: {
  change(next: Motion, what: string): void;
  remove(): void;
  open(reaction: string): void;
}): HTMLElement {
  const box = el('div', { class: 'rx-reaction', 'data-rx-card-of': motion.id });
  const fieldset = el('fieldset', { class: 'rx-fields' });
  fieldset.disabled = !editing;
  const name = textField('label', motion.label, text => { if (text) actions.change({ ...motion, label: text.slice(0, 60) }, 'Mouvement renommé.'); }, { label: 'Nom du mouvement', max: 60 });
  name.classList.add('rx-title');
  fieldset.append(el('div', { class: 'rx-head' }, glyph('move', 'motion'), name, iconButton('trash', 'Supprimer le mouvement', { 'data-key': 'delete', class: 'rx-icon-button rx-danger' }, () => actions.remove())));
  const users = motionUsers(room, motion.id);
  const shape = el('section', { class: 'rx-block', 'data-block': 'do' }, el('h5', {}, el('span', { text: 'Le geste' }), el('small', { text: 'relatif : il part de là où est l’objet qui le joue' })));
  shape.append(el('p', { class: 'rx-sentence', text: motionSummary(motion.tracks) }));
  const as: AnimateStep = { do: 'animate', entity: 'x', tracks: motion.tracks, ...(motion.pivot ? { pivot: motion.pivot } : {}), ...(motion.path ? { path: motion.path } : {}) };
  const line = el('div', { class: 'rx-row' }, el('span', { class: 'rx-lead', text: 'dure' }),
    numberField('seconds', motionDuration(motion.tracks), seconds => actions.change({ ...motion, tracks: stretchMotion(as, seconds).tracks }, 'Durée du mouvement changée : chaque réaction qui le joue suit.'), { min: 0.05, max: 600, step: 0.1, label: 'Durée (s)' }), ' s');
  const ease = motionEase(as);
  for (const [value, text] of [['linear', 'régulière'], ['ease-in-out', 'douce'], ['bounce', 'avec un rebond']] as const) {
    line.append(button(text, { class: 'rx-chip', role: 'radio', 'aria-checked': String(ease === value), 'data-key': `ease.${value}` }, () => actions.change({ ...motion, tracks: setEase(as, value).tracks }, 'Allure changée.')));
  }
  shape.append(line);
  fieldset.append(shape);
  const used = el('section', { class: 'rx-block', 'data-block': 'memory' }, el('h5', {}, el('span', { text: 'Joué par' }), el('small', { text: users.length ? `${users.length} réaction${users.length > 1 ? 's' : ''} — le modifier les change toutes` : 'aucune réaction' })));
  const links = el('div', { class: 'rx-links' });
  for (const { reaction, count } of users) links.append(button(`${reaction.label}${count > 1 ? ` (×${count})` : ''}`, { class: 'rx-link' }, () => actions.open(reaction.id)));
  used.append(links, el('p', { class: 'rx-hint', text: 'Dans une fiche : « + action », « Mouvement enregistré », puis l’objet qui le joue. L’exporter vers un autre niveau : « Affiner dans « Animer » » sur une action qui le joue, puis la bibliothèque d’« Animer ».' }));
  fieldset.append(used);
  box.append(fieldset);
  return box;
}
