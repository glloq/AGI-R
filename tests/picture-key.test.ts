import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pictureKey } from '../src/apps/picture-key';
import type { Entity } from '../src/content/room';

const speaker: Entity = {
  id: 'annonce', label: 'Annonce', position: [1, 1.5, 2], size: [0.3, 0.3, 0.2], color: '#8899aa', solid: false,
  mechanism: { type: 'speaker', message: 'Bienvenue', tones: 'do mi sol', seconds: 3 },
};

describe('pictureKey: what the edit view draws of an object', () => {
  it('ignores every sound setting of « Sons »', () => {
    const key = pictureKey(speaker);
    const sounds: Partial<Entity>[] = [
      { soundGain: 0.4 }, { soundReach: 9 }, { soundTransmission: { wall: 0.5, openDoor: 1, floor: 0 } },
      { soundCues: { chime: 'click' } }, { soundPurpose: 'ambience' }, { soundDecor: true },
    ];
    for (const change of sounds) expect(pictureKey({ ...speaker, ...change }), Object.keys(change)[0]).toBe(key);
    expect(pictureKey(Object.assign({}, speaker, ...sounds) as Entity)).toBe(key);
  });

  it('changes with what is drawn: place, size, colour, mechanism, name', () => {
    const key = pictureKey(speaker);
    const drawn: Partial<Entity>[] = [
      { position: [1, 1.5, 2.5] }, { size: [0.4, 0.3, 0.2] }, { color: '#ffffff' }, { label: 'Autre' }, { angle: 30 },
      { mechanism: { type: 'speaker', message: 'Bienvenue', tones: 'do', seconds: 3 } },
    ];
    for (const change of drawn) expect(pictureKey({ ...speaker, ...change }), Object.keys(change)[0]).not.toBe(key);
  });

  it('holds because nothing that draws reads a sound setting', () => {
    const files = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? files(join(folder, entry.name)) : entry.name.endsWith('.ts') ? [join(folder, entry.name)] : []);
    const readers = files('src/rendering').filter(file => /\bsound(?:Cues|Gain|Reach|Transmission|Purpose|Decor)\b/.test(readFileSync(file, 'utf8')));
    expect(readers).toEqual([]);
  });
});
