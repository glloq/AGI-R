import type { Entity } from '../content/room';

/**
 * Sound cues of the engine, chosen by mechanism type (never by room): what the robot touches
 * answers with a short synthesized sound. Pure: the session decides when, the player how.
 */
export type Cue = 'click' | 'door-open' | 'door-close' | 'unlock' | 'success' | 'error' | 'thud' | 'insert' | 'lift' | 'detect' | 'shutter' | 'lamp' | 'hop' | 'chime';

export const CUES: readonly Cue[] = ['click', 'door-open', 'door-close', 'unlock', 'success', 'error', 'thud', 'insert', 'lift', 'detect', 'shutter', 'lamp', 'hop', 'chime'];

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
    case 'terminal': case 'ai-console':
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

/** The cue of a player action's result, when the signal alone does not say it. */
export function cueForAction(action: { type: string; entity?: string; op?: string }, result: unknown, entity: Entity | undefined): Cue | undefined {
  // Focus panels: a refused step or console operation says so; a floppy slides in or out.
  if (action.type === 'set-step' || action.type === 'enter-number') return result ? undefined : 'error';
  if (action.type === 'console') return !result ? 'error' : action.op === 'insert' || action.op === 'eject' ? 'insert' : 'click';
  if (action.type === 'answer') return result === 'incorrect' || result === 'ghost' ? 'error' : undefined;
  if (action.type === 'interact' && result && entity?.mechanism?.type === 'push-block') return 'thud';
  if (action.type === 'interact' && result && entity?.mechanism?.type === 'item') return 'insert';
  if (action.type === 'jump') return result ? 'hop' : undefined;
  if (action.type === 'grip') return result === 'blocked' || result === 'empty' ? 'error' : 'click';
  return undefined;
}
