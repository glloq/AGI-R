import { describe, expect, it } from 'vitest';
import { controlPresence } from '../src/apps/robot-view-hud';
import { keyHints } from '../src/apps/key-hints-hud';
import { RobotCapabilities } from '../src/runtime/capabilities';

describe('commandes de la vue robot selon le niveau (docs/69)', () => {
  it('cachée si interdite ou pas encore donnée, cadenas si connue mais inutilisable, sinon utilisable', () => {
    expect(controlPresence('off', true)).toBe('hidden');
    expect(controlPresence('ready', false)).toBe('hidden');
    expect(controlPresence('locked', false)).toBe('hidden');
    expect(controlPresence('locked', true)).toBe('locked');
    expect(controlPresence('faulty', true)).toBe('locked');
    expect(controlPresence('suspended', true)).toBe('locked');
    expect(controlPresence('ready', true)).toBe('ready');
    // Left at the engine default: usable as before, though out of the bar.
    expect(controlPresence('ready', false, true)).toBe('ready');
    expect(controlPresence('off', false, true)).toBe('hidden');
  });

  it('une capacité que ni le niveau ni la campagne ne règle reste « par défaut »', () => {
    const capabilities = new RobotCapabilities({
      sources: { camera: 'disk', zoom: 'start', projector: 'off' }, start: { zoom: { hidden: true } }, acquired: new Set(),
    });
    const presence = (id: 'camera' | 'zoom' | 'projector' | 'lamp') => controlPresence(capabilities.status(id), capabilities.isKnown(id), capabilities.isDefault(id));
    expect(presence('camera')).toBe('locked');
    expect(presence('zoom')).toBe('hidden');
    expect(presence('projector')).toBe('hidden');
    expect(presence('lamp')).toBe('ready');
  });
});

describe('touches PC dans les coins de la vue robot (docs/69)', () => {
  const labels = (hints: readonly { label: string }[]) => hints.map(hint => hint.label);
  it('à gauche rouler et regarder, à droite les actions que le niveau permet', () => {
    const all = keyHints({ modes: true, neck: true, turn: true, lean: true, photo: true, can: () => true });
    expect(labels(all.left)).toEqual(['Rouler', 'Vue extérieure', 'Mode du robot · clic molette : compact', 'Monter, baisser la tête', 'Tourner la tête', 'Pencher la tête']);
    expect(labels(all.right)).toEqual(['Photo', 'Saisir', 'Tourner l’objet', 'Lampe', 'Puissance de la lampe', 'Zoom · molette', 'Projecteur', 'Carnet']);
    // Compact tank of a level without photo: no mode, no neck, no turn; the projector waits for a photo.
    const bare = keyHints({ modes: false, neck: false, turn: false, lean: false, photo: false, can: id => id === 'projector' || id === 'lamp' });
    expect(labels(bare.left)).toEqual(['Rouler', 'Vue extérieure']);
    expect(labels(bare.right)).toEqual(['Lampe', 'Puissance de la lampe']);
  });
});
