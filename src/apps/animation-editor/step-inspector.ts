import { behaviour as findBehaviour } from '../../content/animation/behaviours';
import type { AnimationCue } from '../../content/animation/cues';
import type { AnimationClip } from '../../content/animation/schema';
import type { ZPetGesture } from '../../content/z-pet';
import { button, el, hint } from '../dom';
import { section, selectField, spoken, textField } from './fields';
import { paramField, type BehaviourTrack } from './params';
import { paceOf, pauseOf, readSteps, renameStep, setPace, setPause, setTravel, stepName, STEP_LIMITS, stepTarget, travelOf, type Pace } from './step-edit';
import { setSound, soundAt, soundPick } from './steps';
import type { StepsPanel } from './steps-pane';
import type { Workbench } from './workbench';

/** Half a second at a time, or the exact number typed. */
function stepper(key: string, label: string, value: number, min: number, change: (value: number) => void) {
  const input = el('input', { type: 'number', value: String(value), min: String(min), max: String(STEP_LIMITS.seconds), step: '0.1' });
  input.dataset.key = `step.${key}`;
  input.setAttribute('aria-label', `${label} (s)`);
  const set = (next: number) => change(Math.max(min, Math.min(STEP_LIMITS.seconds, Math.round(next * 1000) / 1000)));
  input.onchange = () => { if (Number.isFinite(input.valueAsNumber)) set(input.valueAsNumber); else input.value = String(value); };
  const less = button('−', () => set(value - 0.5), 'Une demi-seconde de moins'), more = button('+', () => set(value + 0.5), 'Une demi-seconde de plus');
  less.disabled = value <= min + 1e-6;
  less.dataset.key = `step.${key}.less`;
  more.dataset.key = `step.${key}.more`;
  less.setAttribute('aria-label', `${label} : moins`);
  more.setAttribute('aria-label', `${label} : plus`);
  const line = el('div', { className: 'steps-number' }, el('span', {}, label), less, el('label', {}, input, ' s'), more);
  line.dataset.stepsNumber = key;
  return line;
}

/** Its number and its name, over its pose; what to do when no step is open. */
export function stepHead(bench: Workbench, step: StepsPanel, clip: AnimationClip | undefined): HTMLElement[] {
  if (step.mode === 'create') return [hint('Les réglages de la nouvelle animation viendront ici.')];
  if (step.mode === 'choose' || !clip) return [hint('Choisissez une animation pour régler ses étapes ici.')];
  const steps = readSteps(clip), index = Math.min(step.index, steps.length - 1), now = steps[index];
  if (!now) return [];
  const box = section(`Étape ${index + 1} sur ${steps.length}`, textField('step.name', 'Nom', stepName(now, index), 40, name => step.change(current => renameStep(current, now, name), `Étape ${index + 1} : « ${name} ».`)));
  box.dataset.stepsStep = String(index);
  return [box];
}

/** Its times, how it is reached, its sound; the ready-made movements of the animation after them. */
export function stepSettings(bench: Workbench, step: StepsPanel, clip: AnimationClip): HTMLElement[] {
  if (step.mode !== 'edit') return [];
  const steps = readSteps(clip), index = Math.min(step.index, steps.length - 1), now = steps[index], out: HTMLElement[] = [];
  if (now) {
    const box = section('Ses temps et son allure');
    box.dataset.stepsTimes = '';
    if (index) box.append(stepper('travel', 'Temps pour y arriver', travelOf(steps, index), STEP_LIMITS.travel, value => step.change(current => setTravel(current, index, value), `${spoken(value)} s pour arriver à cette étape : la suite suit.`)));
    box.append(stepper('pause', 'Pause avant la suite', pauseOf(now), 0, value => step.change(current => setPause(current, index, value), value ? `Pause de ${spoken(value)} s : la suite suit.` : 'Sans pause.')));
    const pace = index ? paceOf(clip, now) : undefined;
    if (pace) box.append(selectField<Pace>('step.pace', 'Mouvement', pace, [['soft', 'Doux'], ['even', 'Régulier'], ['sharp', 'Brusque'], ...(pace === 'other' ? [['other', 'Autre (timeline détaillée)'] as const] : [])],
      value => { if (value !== 'other') step.change(current => setPace(current, now, value), `Mouvement ${value === 'soft' ? 'doux' : value === 'even' ? 'régulier' : 'brusque'} vers cette étape.`); }, 'Doux : part et arrive lentement. Régulier : même vitesse tout du long. Brusque : part d’un coup.'));
    const heard = soundAt(clip, now.t), voiced = bench.entity(stepTarget(clip) ?? '')?.mechanism?.type === 'z-pet';
    const pick = soundPick(!heard ? '' : heard.do === 'sound' ? `s:${heard.cue}` : `v:${heard.says}`, voiced, value => {
      const id = value.slice(2), voice = value.startsWith('v:');
      const done = step.change(current => setSound(current, now.t, !value ? undefined : voice ? { says: id as ZPetGesture } : { cue: id as AnimationCue }), value ? 'Son de l’étape changé.' : 'Étape sans son.');
      if (done && value) { if (voice) bench.voice(id as ZPetGesture); else bench.sound(id as AnimationCue); }
    });
    pick.dataset.key = 'step.sound';
    box.append(el('label', { className: 'anim-field' }, el('span', {}, 'Son'), pick));
    const remove = button('Retirer cette étape', () => step.removeStep(), steps.length < 2 ? 'Une animation garde au moins une étape' : 'La précédente mène directement à la suivante');
    remove.disabled = steps.length < 2;
    remove.dataset.stepsRemove = '';
    box.append(remove);
    out.push(box);
  }
  for (const track of clip.tracks.filter((item): item is BehaviourTrack => item.type === 'behaviour')) {
    const definition = findBehaviour(track.behaviour);
    if (!definition) continue;
    const box = section(`Mouvement tout prêt : ${definition.label}`, ...definition.params.map(param => paramField(bench, track, param, false)));
    box.dataset.stepsBehaviour = track.id;
    out.push(box);
  }
  return out;
}
