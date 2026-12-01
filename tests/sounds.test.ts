import { describe, expect, it } from 'vitest';
import { cueForAction, cueForSignal } from '../src/audio/cues';
import { SoundPlayer } from '../src/audio/sound-player';
import type { Entity } from '../src/content/room';
import { mechanismTraits } from '../src/content/mechanism-traits';

const entity = (type: string, extra: object = {}) => ({ id: type, label: type, position: [0, 0, 0], size: [1, 1, 1], color: '#fff', solid: false, mechanism: { type, ...extra } }) as unknown as Entity;

describe('sons par type de mécanisme', () => {
  it('commandes, portes, sorties, plaques et terminaux ont leur son ; la logique reste muette', () => {
    expect(cueForSignal(entity('switch'), true)).toBe('click');
    expect(cueForSignal(entity('switch'), false)).toBe('click');
    expect(cueForSignal(entity('door'), true)).toBe('door-open');
    expect(cueForSignal(entity('door'), false)).toBe('door-close');
    expect(cueForSignal(entity('exit'), true)).toBe('unlock');
    expect(cueForSignal(entity('exit'), false)).toBeUndefined();
    expect(cueForSignal(entity('weight-plate'), true)).toBe('thud');
    expect(cueForSignal(entity('terminal'), true)).toBe('success');
    expect(cueForSignal(entity('crank'), 0.52)).toBe('click');
    for (const silent of ['and', 'or', 'xor', 'not', 'latch', 'signal-timer', 'tick-delay', 'sequence', 'counter', 'threshold', 'angle-sum', 'zone', 'decal']) {
      expect(cueForSignal(entity(silent), true), silent).toBeUndefined();
    }
    expect(cueForSignal(undefined, true)).toBeUndefined();
  });

  it('chaque type du moteur a une décision explicite (aucune exception)', () => {
    for (const type of Object.keys(mechanismTraits)) expect(() => cueForSignal(entity(type), true)).not.toThrow();
  });

  it('résultats d’actions : mauvaise réponse, bloc poussé, module ramassé, pince', () => {
    expect(cueForAction({ type: 'answer', entity: 't' }, 'incorrect', entity('terminal'))).toBe('error');
    expect(cueForAction({ type: 'answer', entity: 't' }, 'accepted', entity('terminal'))).toBeUndefined();
    expect(cueForAction({ type: 'interact', entity: 'b' }, true, entity('push-block'))).toBe('thud');
    expect(cueForAction({ type: 'interact', entity: 'b' }, false, entity('push-block'))).toBeUndefined();
    expect(cueForAction({ type: 'interact', entity: 'm' }, true, entity('item'))).toBe('insert');
    // Focus panels: a refused step, a floppy in or out, the power switch.
    expect(cueForAction({ type: 'set-step', entity: 'c' }, false, entity('crank'))).toBe('error');
    expect(cueForAction({ type: 'set-step', entity: 'c' }, true, entity('crank'))).toBeUndefined();
    expect(cueForAction({ type: 'console', entity: 'k', op: 'insert' }, true, entity('ai-console'))).toBe('insert');
    expect(cueForAction({ type: 'console', entity: 'k', op: 'power-on' }, true, entity('ai-console'))).toBe('click');
    expect(cueForAction({ type: 'console', entity: 'k', op: 'eject' }, false, entity('ai-console'))).toBe('error');
    expect(cueForAction({ type: 'grip' }, 'blocked', undefined)).toBe('error');
  });

  it('le lecteur fusionne les sons proches, respecte le réglage et reste muet sans Web Audio', () => {
    let on = true;
    const player = new SoundPlayer(() => on);
    expect(player.play('click', 0)).toBe(true);
    expect(player.play('click', 50)).toBe(false);
    expect(player.play('door-open', 60)).toBe(true);
    expect(player.play('click', 200)).toBe(true);
    on = false;
    expect(player.play('success', 400)).toBe(false);
    expect(player.played).toBe(3);
    expect(player.lastCue).toBe('click');
    player.dispose();
  });
});
