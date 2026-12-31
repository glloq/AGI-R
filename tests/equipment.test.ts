import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EQUIPMENT, equipmentOf, equipmentTie, type EquipmentFamily } from '../src/content/equipment';
import { createPiece, pieceMount } from '../src/content/pieces';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';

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

describe('Objets et socles, dans « Actionneurs » (CO-9, AC-4)', () => {
  const inventory = JSON.parse(readFileSync('tests/e2e/fixtures/salles/inventory.json', 'utf8'));
  it('un objet dit dans quel socle il se pose, un socle quel objet il attend', () => {
    const items = equipmentOf(inventory, 'actuator');
    const amber = items.find(item => item.id === 'inventory-1-amber')!;
    expect(amber.kind).toBe('item');
    expect(amber.pair).toMatch(/^Se pose dans « .+ »$/);
    expect(amber.lonely).toBe(false);
    const socket = items.find(item => item.id === 'inventory-1-amber-socket')!;
    // AC-4: the actuators of the room, never the volumes of the plan (a door's approach, a duct).
    expect(items.every(item => !item.id.startsWith('plan-'))).toBe(true);
    expect(socket.kind).toBe('socket');
    expect(socket.pair).toMatch(/^Attend « .+ »$/);
  });

  it('un objet sans socle et un socle sans objet sont signalés', () => {
    const room = { entities: [
      { id: 'carte', label: 'Carte', mechanism: { type: 'item' } },
      { id: 'lecteur', label: 'Lecteur', mechanism: { type: 'socket', item: 'perdue' } },
    ] };
    const [card, reader] = equipmentOf(room, 'actuator');
    expect(card).toMatchObject({ pair: 'Aucun socle ne l’attend', lonely: true });
    expect(reader).toMatchObject({ pair: 'Son objet est introuvable', lonely: true });
  });
});

it('une disquette se lit dans une console : pas d’avertissement de socle (CO-9)', () => {
  const [disk] = equipmentOf({ entities: [{ id: 'd', label: 'Disquette', mechanism: { type: 'item', disk: {} } }] }, 'actuator');
  expect(disk).toMatchObject({ pair: 'Se lit dans une console', lonely: false });
});

describe('Affiches et papiers (CO-1)', () => {
  it('chaque affichage dit ce qu’il montre et s’il est un indice', () => {
    const items = equipmentOf(room, 'display');
    const sheet = items.find(item => item.id === 'printer-code-1-sheet')!;
    expect(sheet.detail).toBe('CODE · 2718');
    expect(sheet.tags).toEqual(['Indice']);
    expect(items.find(item => item.id === 'printer-code-1-hint')!.tags).toEqual([]);
  });

  it('les nouvelles affiches de texte sont prêtes à remplir, leur texte à la couleur de la pièce', async () => {
    const { createPiece } = await import('../src/content/pieces');
    for (const kind of ['poster-title', 'poster-notice', 'poster-sign', 'post-it']) {
      const entity = createPiece({ entities: [] }, kind) as unknown as { color: string; mechanism: { type: string; content: string; text: string } };
      expect(entity.mechanism).toMatchObject({ type: 'decal', content: 'text' });
      expect(entity.color).not.toBe('#d8a45f');
      for (const line of entity.mechanism.text.split('\n')) expect(line.length).toBeLessThanOrEqual(40);
    }
  });

  it('le texte simple sans fond vient en premier, posé sur n’importe quelle surface (greg 2026-12-13)', async () => {
    const { createPiece, pieceMount } = await import('../src/content/pieces');
    const { EQUIPMENT } = await import('../src/content/equipment');
    expect(EQUIPMENT.display.models[0]!.value).toBe('text-plain');
    const entity = createPiece({ entities: [] }, 'text-plain') as unknown as { mechanism: { type: string; content: string; frame: string; textStyle: { background?: string } } };
    expect(entity.mechanism).toMatchObject({ type: 'decal', content: 'text', frame: 'none' });
    expect(entity.mechanism.textStyle.background).toBeUndefined();
    expect(pieceMount('text-plain')).toBe('any');
  });
});

describe('Écrans (CO-2, EC-1)', () => {
  it('les écrans plats du kit et les écrans à texte, sans le projecteur à disquette (EC-1) ; un écran à texte n’est pas une affiche', async () => {
    const { createPiece } = await import('../src/content/pieces');
    const screen = createPiece({ entities: [] }, 'screen-text');
    const lab = { entities: [
      screen,
      { id: 'pc', label: 'Écran', model: 'monitor' },
      { id: 'proj', label: 'Projecteur', mechanism: { type: 'photo-projector' } },
      { id: 'note', label: 'Note', mechanism: { type: 'decal', content: 'text', text: 'Bonjour' } },
    ] };
    expect(equipmentOf(lab as never, 'machine').map(item => item.id)).toEqual([screen.id, 'pc']);
    expect(equipmentOf(lab as never, 'display').map(item => item.id)).toEqual(['note']);
    expect(equipmentOf(lab as never, 'machine')[0]!.detail).toBe('SYSTÈME PRÊT · > attente du badge_');
  });
});

describe('Industrie et plateformes (CO-5, CO-4)', () => {
  it('un convoyeur dit sa vitesse et son axe, un ascenseur sa course ; les commandes comptent', () => {
    const shop = {
      entities: [
        { id: 'belt', label: 'Convoyeur', mechanism: { type: 'conveyor', axis: 'z', speed: -0.6, on: false } },
        { id: 'arm', label: 'Bras', model: 'robot-arm' },
        { id: 'lift', label: 'Ascenseur', mechanism: { type: 'elevator', mode: 'signal', travel: 1.2 } },
        { id: 'grate', label: 'Caillebotis', model: 'floor-grating' },
        { id: 'switch', label: 'Interrupteur', mechanism: { type: 'switch' } },
      ],
      links: [{ from: 'switch', to: 'lift' }],
    };
    // TAPIS-3 (greg 2026-12-23): the belts are under « Plateformes », no longer in « Industrie ».
    expect(equipmentOf(shop as never, 'industry').map(item => item.id)).toEqual(['arm']);
    const [belt, ...rest] = equipmentOf(shop as never, 'belt');
    expect(rest).toEqual([]);
    expect(belt!.detail).toBe('0,6 m/s selon z, arrêté');
    expect(equipmentTie(belt!, 'belt')).toBe('À l’arrêt, sans commande');
    // INSPECTEUR-7: a decor arm moves by nothing, a stair's treadmill and a sloped belt belong to their own tool.
    expect(equipmentTie(equipmentOf(shop as never, 'industry')[0]!, 'industry')).toBe('');
    const belts = { entities: [
      { id: 'volee', label: 'Volée', structure: 'floor', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } },
      { id: 'pente', label: 'Tronçon', shape: 'ramp', mechanism: { type: 'conveyor', axis: 'x', speed: 0.6 } },
      { id: 'trou', label: 'Trou noir', mechanism: { type: 'zone', pit: true } },
    ] };
    expect(equipmentOf(belts as never, 'belt').map(item => item.id)).toEqual(['pente']);
    expect(equipmentTie(equipmentOf(belts as never, 'belt')[0]!, 'belt')).toBe('Tourne seul, sans commande');
    expect(equipmentOf(belts as never, 'stairs')).toEqual([]);
    expect(equipmentTie(equipmentOf(belts as never, 'platform')[0]!, 'platform')).toBe('');
    // OUTILS-2 (greg 2026-12-18): the lifts in « Escaliers et ascenseurs » of « Architecture ».
    expect(equipmentOf(shop as never, 'platform').map(item => item.id)).toEqual(['grate']);
    const lifts = equipmentOf(shop as never, 'stairs');
    expect(lifts.map(item => item.id)).toEqual(['lift']);
    expect(lifts[0]!.detail).toBe('Monte de 1,2 m, sur commande');
    expect(equipmentTie(lifts[0]!, 'stairs')).toBe('Relié : 1 fil');
  });

  it('un tapis de plusieurs tronçons est une seule ligne de la liste (TAPIS-3)', () => {
    const belt = { type: 'conveyor', axis: 'x', speed: 0.6 };
    const hall = {
      conveyorLines: [{ id: 'convoyeur-1' }],
      entities: [
        { id: 'convoyeur-1-1', mechanism: belt }, { id: 'convoyeur-1-2', mechanism: belt }, { id: 'convoyeur-10-1', label: 'Seul', mechanism: belt },
        { id: 'floor-belt', label: 'Tapis', mechanism: belt }, { id: 'tapis-1', parent: 'floor-belt', mechanism: belt }, { id: 'tapis-2', parent: 'tapis-1', mechanism: belt },
        { id: 'bouton', mechanism: { type: 'switch' } },
      ],
      links: [{ from: 'bouton', to: 'convoyeur-1-2' }, { from: 'bouton', to: 'tapis-2' }],
    };
    const items = equipmentOf(hall as never, 'belt');
    expect(items.map(item => item.id)).toEqual(['convoyeur-1-1', 'convoyeur-10-1', 'floor-belt']);
    expect(items[0]).toMatchObject({ line: 'convoyeur-1', detail: '2 tronçons, 0,6 m/s', wires: 1 });
    expect(items[1]!.line).toBeUndefined();
    expect(items[2]).toMatchObject({ label: 'Tapis', pieces: ['floor-belt', 'tapis-1', 'tapis-2'], wires: 1 });
  });

  it('les robots mobiles disent leur trajet, sous « Plateformes » (TAPIS-3)', () => {
    const hall = { entities: [
      { id: 'chien', model: 'quadruped' },
      { id: 'agv', model: 'agv', route: { mode: 'cycle', points: [[1, 0, 0], [2, 0, 0]] } },
      { id: 'bras', model: 'robot-arm' },
    ] };
    const items = equipmentOf(hall as never, 'robot');
    expect(items.map(item => [item.id, item.detail])).toEqual([['chien', 'À l’arrêt, sans trajet'], ['agv', 'Roule tout seul, 2 points']]);
    expect(equipmentOf(hall as never, 'industry').map(item => item.id)).toEqual(['bras']);
  });

  it('« Escaliers et ascenseurs » : escaliers et rampes posés, pas ceux du plan (OUTILS-2)', () => {
    const room = { entities: [
      { id: 'marches', shape: 'stairs' },
      { id: 'pente', shape: 'ramp' },
      { id: 'plan-stairs-a', shape: 'stairs', structure: 'floor' },
      { id: 'bloc' },
    ] };
    expect(equipmentOf(room as never, 'stairs').map(item => item.id)).toEqual(['marches', 'pente']);
  });
});

describe('Tout ce qu’un outil pose est dans sa liste (CONTROLE-1)', () => {
  const empty = createClosedRoom('vide', 'Vide', { width: 8, depth: 8, height: 3 });
  const posed = (key: string) => insertPrefab(empty, key, [0, 0, 0]).entities.filter(item => !item.structure);
  for (const [family, spec] of Object.entries(EQUIPMENT) as [EquipmentFamily, (typeof EQUIPMENT)[EquipmentFamily]][]) {
    it(spec.name, () => {
      const missing = spec.models.filter(({ value }) => {
        if (/^(?:ambience|projector|zia|form):/.test(value)) return false;
        const entities = value.startsWith('prefab:') ? posed(value.slice(7)) : [createPiece(empty, value)];
        return !equipmentOf({ entities } as never, family).length;
      }).map(model => model.label);
      expect(missing).toEqual([]);
    });
  }
  it('le toboggan est une plateforme, pas un escalier', () => {
    const slide = { entities: posed('slide') } as never;
    expect(equipmentOf(slide, 'stairs')).toEqual([]);
    expect(equipmentOf(slide, 'platform')).toHaveLength(1);
  });
  it('affiches, panneaux et écran à texte se posent aussi sur un mur', () => {
    for (const choice of ['poster-title', 'poster-notice', 'poster-sign', 'post-it', 'sheet-a4', 'screen-text']) expect(pieceMount(choice), choice).toBe('any');
    expect(pieceMount('kit:ceiling-speaker')).toBe('ceiling');
  });
});
