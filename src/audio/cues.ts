import type { Entity } from '../content/room';
import { ACTION_SOUNDS, type ActionSound, type Cue, type CueAssignment, type SoundKey, type VariantId } from '../content/sound-cues';

export { ACTION_SOUNDS, CUES, type ActionSound, type Cue, type CueAssignment, type SoundKey, type VariantId } from '../content/sound-cues';

type Signal = boolean | number;

/**
 * The cue of a signal change, or undefined: controls click, doors slide, exits and terminals
 * chime when they open, plates thud, sockets take their module, receivers and sensors ping. Logic
 * gates, timers, memories and decorative changes stay silent (they follow what was heard).
 */
export function cueForSignal(entity: Entity | undefined, value: Signal): Cue | undefined {
  const type = entity?.mechanism?.type;
  if (!type) return undefined;
  const on = typeof value === 'number' ? value !== 0 : value;
  switch (type) {
    case 'switch': case 'timed-button': case 'lever': case 'crank': case 'gear': case 'selector': case 'step-button': case 'keypad':
    case 'boolean-select': case 'number-select':
      return 'click';
    case 'door': case 'slider':
      return on ? 'door-open' : 'door-close';
    case 'exit':
      return on ? 'unlock' : undefined;
    case 'terminal': case 'ai-console': case 'clerk':
      return on ? 'success' : undefined;
    case 'plate': case 'weight-plate':
      return on ? 'thud' : undefined;
    case 'socket': case 'photo-projector':
      return on ? 'insert' : undefined;
    case 'elevator':
      return 'lift';
    case 'receiver': case 'light-sensor': case 'facing-sensor': case 'photo-reader': case 'security-camera':
      return on ? 'detect' : undefined;
    case 'light':
      return on ? 'lamp' : undefined;
    case 'printer':
      return on ? 'shutter' : undefined;
    case 'speaker':
      return on ? 'chime' : undefined;
    default:
      return undefined;
  }
}

type SoundedAction = { type: string; entity?: string; op?: string };

export function actionSoundEvent(action: SoundedAction, result: unknown, entity: Entity | undefined): ActionSound | undefined {
  switch (action.type) {
    case 'set-step': case 'enter-number': return result ? undefined : 'control-error';
    case 'console': return !result ? 'console-error' : action.op === 'insert' || action.op === 'eject' ? 'console-disk' : 'console-ok';
    case 'answer': return result === 'incorrect' || result === 'ghost' ? 'answer-error' : undefined;
    case 'interact':
      if (!result) return undefined;
      if (entity?.mechanism?.type === 'push-block') return 'push';
      return entity?.mechanism?.type === 'item' ? 'pickup' : undefined;
    case 'jump': return result ? 'jump' : undefined;
    case 'laser': return result === true ? 'laser' : undefined;
    case 'throw': return result === 'thrown' ? 'grip-ok' : 'grip-error';
    case 'grip': return result === 'blocked' || result === 'empty' || result === 'stowed' ? 'grip-error' : 'grip-ok';
    default: return undefined;
  }
}

/** The cue of a player action's result, when its signal alone does not say it. */
export function cueForAction(action: SoundedAction, result: unknown, entity: Entity | undefined): Cue | undefined {
  const event = actionSoundEvent(action, result, entity);
  return event && ACTION_SOUNDS[event];
}

export function isVariant(id: SoundKey): id is VariantId {
  return id.startsWith('son-');
}

export function resolveCue(original: Cue, assignment?: CueAssignment): SoundKey | undefined {
  return assignment === 'silent' ? undefined : assignment ?? original;
}
