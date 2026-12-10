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

describe('Objets et socles (CO-9)', () => {
  const inventory = JSON.parse(readFileSync('tests/e2e/fixtures/salles/inventory.json', 'utf8'));
  it('un objet dit dans quel socle il se pose, un socle quel objet il attend', () => {
    const items = equipmentOf(inventory, 'item');
    const amber = items.find(item => item.id === 'inventory-1-amber')!;
    expect(amber.kind).toBe('item');
    expect(amber.pair).toMatch(/^Se pose dans « .+ »$/);
    expect(amber.lonely).toBe(false);
    const socket = items.find(item => item.id === 'inventory-1-amber-socket')!;
    expect(socket.kind).toBe('socket');
    expect(socket.pair).toMatch(/^Attend « .+ »$/);
  });

  it('un objet sans socle et un socle sans objet sont signalés', () => {
    const room = { entities: [
      { id: 'carte', label: 'Carte', mechanism: { type: 'item' } },
      { id: 'lecteur', label: 'Lecteur', mechanism: { type: 'socket', item: 'perdue' } },
    ] };
    const [card, reader] = equipmentOf(room, 'item');
    expect(card).toMatchObject({ pair: 'Aucun socle ne l’attend', lonely: true });
    expect(reader).toMatchObject({ pair: 'Son objet est introuvable', lonely: true });
  });
});

it('une disquette se lit dans une console : pas d’avertissement de socle (CO-9)', () => {
  const [disk] = equipmentOf({ entities: [{ id: 'd', label: 'Disquette', mechanism: { type: 'item', disk: {} } }] }, 'item');
  expect(disk).toMatchObject({ pair: 'Se lit dans une console', lonely: false });
});
