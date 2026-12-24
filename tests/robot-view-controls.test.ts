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

describe('touches PC dans les coins de la vue robot (docs/69, clavier HJ-3)', () => {
  const caps = (hints: readonly { key: string; label: string }[]) => hints.map(hint => `${hint.key} ${hint.label}`);
  it('à gauche forme, vue et conduite à leur place sur le clavier, à droite les actions que le niveau permet', () => {
    const all = keyHints({ modes: ['compact', 'tall', 'humanoid'], neck: true, turn: true, lean: true, photo: true, can: () => true });
    expect(caps(all.left)).toEqual(['1 Compact', '2 Tank', '3 Humanoïde', 'A Vue', 'Z Avancer', 'E Photo', 'Q Gauche', 'S Reculer', 'D Droite', 'X Laser']);
    expect(caps(all.right)).toEqual(['R Bras', 'F Lampe', 'H Tête ↑', 'B Tête ↓', 'V Tête ←', 'N Tête →']);
    // RIG-12: G only once the arms are out; R and T turn the thing held.
    const hands = (state: { arms: boolean; holding: boolean }) => caps(keyHints({ modes: [], neck: false, turn: false, lean: false, photo: false, can: id => id === 'gripper', ...state }).right);
    expect(hands({ arms: true, holding: false })).toEqual(['R Ranger', 'G Saisir']);
    expect(hands({ arms: true, holding: true })).toEqual(['R ↺ objet', 'T ↻ objet', 'G Poser, maintenu : lancer']);
    expect(all.notes).toEqual(['P : projeter', 'F maintenu : boost 8 m', 'X maintenu : viser, lâché : tirer (ou clic)', 'Maj maintenue : boost moteur', '+ − ou molette : zoom (curseur à droite)']);
    // Z above S, 1 above A and Z, A left of Z: the keyboard's own places.
    const at = (key: string) => all.left.find(hint => hint.key === key)!;
    expect([at('Z').row, at('S').row, at('1').row]).toEqual([1, 2, 0]);
    expect(at('Z').col).toBeLessThan(at('S').col);
    expect(at('A').col).toBeLessThan(at('Z').col);
    // Compact tank of a level without lamp nor photo: no mode key, no neck, no turn, no lamp key.
    const bare = keyHints({ modes: ['compact'], neck: false, turn: false, lean: false, photo: false, can: id => id === 'projector' });
    expect(caps(bare.left)).toEqual(['A Vue', 'Z Avancer', 'Q Gauche', 'S Reculer', 'D Droite']);
    expect(bare.right).toEqual([]);
    expect(bare.notes).toEqual([]);
    // Two modes: only their keys.
    expect(caps(keyHints({ modes: ['compact', 'tall'], neck: true, turn: true, lean: false, photo: false, can: () => false }).left).slice(0, 2)).toEqual(['1 Compact', '2 Tank']);
  });
});
