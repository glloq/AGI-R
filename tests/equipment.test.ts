import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { equipmentOf, equipmentTie } from '../src/content/equipment';

const room = JSON.parse(readFileSync('tests/e2e/fixtures/salles/haut-parleurs.json', 'utf8'));

describe('Équipements du rail : haut-parleurs et caméras (CO-7, CO-8)', () => {
  it('liste les haut-parleurs avec leur message et ce qui les déclenche', () => {
    const speakers = equipmentOf(room, 'speaker');
    expect(speakers.map(item => item.id)).toEqual(expect.arrayContaining(['intercom-code-1-intercom', 'pa-tune-1-horn', 'welcome']));
    const welcome = speakers.find(item => item.id === 'welcome')!;
    expect(welcome.detail).toContain('Bienvenue');
    for (const item of speakers) expect(item.detail!.length).toBeLessThanOrEqual(48);
  });

  it('une caméra compte les fils qui partent d’elle', () => {
    const camera = equipmentOf(room, 'camera').find(item => item.id === 'camera-corridor-1-camera')!;
    expect(camera.wires).toBe(2);
    expect(equipmentTie(camera, 'camera')).toBe('Relié : 2 fils');
  });

  it('sans fil ni réaction, l’avertissement de la famille', () => {
    const lonely = { entities: [{ id: 'hp', label: 'HP', mechanism: { type: 'speaker', message: 'Bonjour' } }] };
    const [item] = equipmentOf(lonely, 'speaker');
    expect(equipmentTie(item!, 'speaker')).toBe('Seulement quand R-01 appuie sur E');
    const tied = { ...lonely, reactions: [{ when: [{ on: 'enter', entity: 'zone' }], do: [{ do: 'pulse', entity: 'hp', input: 'in' }] }] };
    expect(equipmentOf(tied as never, 'speaker')[0]!.reactions).toBe(1);
  });
});
