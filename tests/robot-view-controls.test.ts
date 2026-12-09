import { describe, expect, it } from 'vitest';
import { controlPresence } from '../src/apps/robot-view-hud';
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
