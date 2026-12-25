import { beforeAll, describe, expect, it } from 'vitest';
import { loadAllKitAssets } from '../src/rendering/kit/decor-lots';
import { Mesh, MeshStandardMaterial, BoxGeometry, Group } from 'three';
import fixture from './e2e/fixtures/veilleuse.json';
import { DARK_AMBIENT, defaultReflections } from '../src/content/engine-settings';
import { levelIssues } from '../src/content/level-checks';
import { ACTIVE_GLOW, BLACK_FLOOR, blinkOn, blinkPhase, blinks, LANGUAGE_COLORS, NIGHT_GLOW, nightGlow } from '../src/content/light-language';
import { operated, ROOM_SCHEMA_VERSION, type Entity, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { glbIndicator, KitLibrary } from '../src/rendering/kit/scene';
import { roomFingerprint } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

// The controls of « Actionneurs » are drawn by a decor lot (lot ACT-2): the game loads it with the room.
beforeAll(loadAllKitAssets);

const room = (patch: Record<string, unknown> = {}) => roomSchema.parse({ ...fixture, ...patch });
const entity = (value: Room, id: string) => value.entities.find(item => item.id === id)!;
const indicatorOf = (group: Group) => group.children.find(child => child.userData.agirIndicator) as Mesh | undefined;
const emissive = (mesh: Mesh) => {
  const material = mesh.material as MeshStandardMaterial;
  return { color: `#${material.emissive.getHexString()}`, intensity: material.emissiveIntensity };
};

describe('langage lumineux du niveau (schéma v23)', () => {
  it('migre une salle v22 sans rien changer d’autre que la version, empreinte comprise', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(23);
    const old = { ...fixture, schemaVersion: 22 };
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    expect(roomSchema.parse(old).settings).toBeUndefined();
    expect(roomFingerprint(roomSchema.parse(old))).toBe(roomFingerprint(room()));
  });

  it('veilleuse entre 0 et 0,3, clignotement oui ou non, rien d’autre', () => {
    const settings = (lightLanguage: unknown) => roomSchema.safeParse({ ...fixture, settings: { lightLanguage } }).success;
    expect(settings({})).toBe(true);
    expect(settings({ nightGlow: 0 })).toBe(true);
    expect(settings({ nightGlow: NIGHT_GLOW.max, blink: false })).toBe(true);
    expect(settings({ nightGlow: 0.31 })).toBe(false);
    expect(settings({ nightGlow: -0.01 })).toBe(false);
    expect(settings({ blink: 'slow' })).toBe(false);
    expect(settings({ colors: {} })).toBe(false);
  });

  it('sans réglage : pas de veilleuse (seul l’auteur rend une chose visible dans le noir, GR-5a) et clignotement', () => {
    expect(nightGlow()).toBe(0);
    expect(nightGlow({ nightGlow: 0.12 })).toBe(0.12);
    expect(nightGlow({ nightGlow: 0 })).toBe(0);
    expect(blinks()).toBe(true);
    expect(blinks({ blink: false })).toBe(false);
    expect(LANGUAGE_COLORS.map(token => token.id)).toEqual(['robot', 'valid', 'control', 'fault']);
  });

  it('une commande est ce que le robot actionne : ni une lampe, ni un marquage, ni un décor', () => {
    const value = room();
    expect(operated(entity(value, 'interrupteur'))).toBe(true);
    expect(operated(entity(value, 'minuterie'))).toBe(true);
    expect(operated(entity(value, 'poteau'))).toBe(false);
    const of = (mechanism: unknown) => operated({ mechanism } as Entity);
    expect(of({ type: 'light' })).toBe(false);
    expect(of({ type: 'decal' })).toBe(false);
    expect(of({ type: 'plate' })).toBe(false);
    expect(of({ type: 'lever' })).toBe(true);
  });
});

describe('horloge commune des clignotements', () => {
  it('une période par seconde, allumé pendant la première moitié', () => {
    expect([0, 0.2, 0.49, 0.5, 0.99, 1, 1.49, 1.5].map(blinkOn)).toEqual([true, true, true, false, false, true, true, false]);
  });

  it('la phase ne change qu’aux fronts : deux fois par seconde', () => {
    const phases = new Set<number>();
    for (let tick = 0; tick < 300; tick++) phases.add(blinkPhase(tick / 30));
    expect(phases.size).toBe(20);
  });
});

describe('veilleuse des commandes (kit)', () => {
  it('témoin éteint d’une commande : la couleur de l’entité, à l’intensité de la veilleuse', () => {
    const kit = new KitLibrary();
    const value = room();
    const light = indicatorOf(kit.instantiate(entity(value, 'interrupteur')).object as Group)!;
    // No level told the library to glow: thumbnails, packs and exports stay as they were.
    expect(emissive(light)).toEqual({ color: '#ffd166', intensity: 0 });
    const material = light.material;
    kit.setNightGlow(0.12);
    // Same material, one uniform changed: nothing to compile.
    expect(light.material).toBe(material);
    expect(emissive(light)).toEqual({ color: '#ffd166', intensity: 0.12 });
    kit.dispose();
  });

  it('allumé : inchangé ; éteint de nouveau : la veilleuse revient', () => {
    const kit = new KitLibrary();
    kit.setNightGlow(0.12);
    const made = kit.instantiate(entity(room(), 'minuterie'));
    const light = indicatorOf(made.object as Group)!;
    made.indicator!(true);
    // #ffb84d glows as the theme's amber (content/theme-palette.ts): one material for the near ambers.
    expect(emissive(light)).toEqual({ color: '#e1a555', intensity: ACTIVE_GLOW });
    made.indicator!(false);
    expect(emissive(light).intensity).toBe(0.12);
    kit.dispose();
  });

  it('ce qui ne s’actionne pas ne luit pas : plaque, capteur, lampe', () => {
    const kit = new KitLibrary();
    kit.setNightGlow(0.3);
    const plate = { id: 'plaque', label: 'Plaque', position: [0, 0.03, 0], size: [0.6, 0.06, 0.6], color: '#58ad91', solid: false, mechanism: { type: 'plate' } } as Entity;
    for (const child of (kit.instantiate(plate).object as Group).children) {
      const material = (child as Mesh).material as MeshStandardMaterial;
      expect(material.emissiveIntensity * material.emissive.getHex()).toBe(0);
    }
    kit.dispose();
  });

  it('un bouton à crans, sans état à montrer, garde quand même sa veilleuse', () => {
    const kit = new KitLibrary();
    kit.setNightGlow(0.12);
    const button = { id: 'crans', label: 'Bouton', position: [0, 0.4, 0], size: [0.2, 0.12, 0.2], color: '#e0524c', solid: false, mechanism: { type: 'step-button', count: 3 } } as Entity;
    const light = indicatorOf(kit.instantiate(button).object as Group)!;
    expect(emissive(light)).toEqual({ color: '#e0524c', intensity: 0.12 });
    kit.dispose();
  });
});

describe('veilleuse des commandes (modèle importé)', () => {
  const model = (marked: boolean, own = 0) => {
    const group = new Group();
    const body = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: '#444444' }));
    const led = new Mesh(new BoxGeometry(), new MeshStandardMaterial({ color: '#222222', emissive: own ? '#00ff00' : '#000000', emissiveIntensity: own || 1 }));
    led.userData.agirIndicator = marked;
    group.add(body, led);
    return { group, body, led };
  };

  it('le maillage marqué luit, le reste du modèle non', () => {
    const { group, body, led } = model(true);
    const glow = glbIndicator(group, '#ffd166', 0.12);
    expect(emissive(led)).toEqual({ color: '#ffd166', intensity: 0.12 });
    expect((body.material as MeshStandardMaterial).emissive.getHex()).toBe(0);
    glow.indicator(true);
    expect(emissive(led)).toEqual({ color: '#ffd166', intensity: ACTIVE_GLOW });
    glow.indicator(false);
    expect(emissive(led).intensity).toBe(0.12);
    glow.setIdle(0);
    expect(emissive(led).intensity).toBe(0);
    glow.dispose();
  });

  it('un modèle sans maillage marqué ne luit pas en entier ; un émissif d’origine est gardé', () => {
    const whole = model(false);
    glbIndicator(whole.group, '#ffd166', 0.12);
    expect((whole.body.material as MeshStandardMaterial).emissive.getHex()).toBe(0);
    expect(emissive(whole.led).color).toBe('#000000');
    const own = model(true, 0.5);
    glbIndicator(own.group, '#ffd166', 0.12);
    expect(emissive(own.led)).toEqual({ color: '#00ff00', intensity: 0.5 });
  });
});

describe('état temporaire d’une commande', () => {
  it('un bouton temporisé est temporaire tant que son délai court, puis plus', () => {
    const world = new World(room({ spawn: [0.5, 0, 1.25] }));
    expect(world.countingDown).toBe(false);
    expect(use(world, 'minuterie')).toBe(true);
    expect(world.active('minuterie')).toBe(true);
    expect(world.temporary('minuterie')).toBe(true);
    expect(world.temporary('interrupteur')).toBe(false);
    expect(world.countingDown).toBe(true);
    for (let tick = 0; tick < 6 * 30 + 2; tick++) world.step(0, 0, 1 / 30);
    expect(world.active('minuterie')).toBe(false);
    expect(world.temporary('minuterie')).toBe(false);
    expect(world.countingDown).toBe(false);
  });
});

describe('vérification du niveau : salle sombre', () => {
  const texts = (value: Room) => levelIssues(value).map(issue => issue.text);

  it('la salle noire d’essai, veilleuse et lampe par défaut : rien à signaler', () => {
    expect(levelIssues(room())).toEqual([]);
  });

  it('veilleuse à 0 et lampe du robot absente au départ : les commandes ne se voient pas', () => {
    const glowless = { lightLanguage: { nightGlow: 0 } };
    expect(levelIssues(room({ settings: glowless }))).toEqual([]);
    const off = texts(room({ settings: { ...glowless, capabilities: { lamp: 'off' } } }));
    expect(off.some(text => text.includes('veilleuse des commandes à 0') && text.includes('2 commande(s)'))).toBe(true);
    expect(texts(room({ settings: { ...glowless, capabilities: { lamp: 'disk' } } })).some(text => text.includes('à installer'))).toBe(true);
    // The glow is enough: with it, the lamp may be missing.
    expect(texts(room({ settings: { lightLanguage: { nightGlow: 0.12 }, capabilities: { lamp: 'disk' } } })).some(text => text.includes('veilleuse'))).toBe(false);
    // Without a setting there is no glow (GR-5a): the check speaks.
    expect(texts(room({ settings: { capabilities: { lamp: 'disk' } } })).some(text => text.includes('veilleuse'))).toBe(true);
  });

  it('ambiance sous le plancher de noir : avertie, jamais corrigée', () => {
    const lighting = { ...fixture.lighting, ambient: BLACK_FLOOR - 0.01 };
    const value = room({ lighting });
    expect(value.lighting!.ambient).toBe(BLACK_FLOOR - 0.01);
    expect(texts(value).some(text => text.startsWith('Ambiance sous 0,03'))).toBe(true);
    expect(texts(room({ lighting: { ...fixture.lighting, ambient: BLACK_FLOOR } })).some(text => text.startsWith('Ambiance sous'))).toBe(false);
  });
});

describe('reflets par défaut d’une salle sombre', () => {
  it('suivent l’ambiance sous le seuil du noir, sans saut au seuil ; une salle éclairée garde la valeur du moteur', () => {
    expect(defaultReflections(undefined, 0.3)).toBe(0.3);
    // The fill suns count in the ambience: with them the room is no longer dark (ADR 0137).
    expect(defaultReflections({ ambient: 0.06, sun: false, fill: { intensity: 0.35 } }, 0.3)).toBe(0.3);
    expect(defaultReflections({ ambient: 0.1, sun: false, fill: { intensity: 0.1 } }, 0.3)).toBeCloseTo(0.15, 6);
    expect(defaultReflections({ ambient: 0.06, sun: true }, 0.3)).toBe(0.3);
    expect(defaultReflections({ ambient: 0.06, sun: false }, 0.3)).toBeCloseTo(0.045, 6);
    expect(defaultReflections({ ambient: 0, sun: false }, 0.3)).toBe(0);
    expect(defaultReflections({ ambient: DARK_AMBIENT - 1e-9, sun: false }, 0.3)).toBeCloseTo(0.3, 6);
    expect(defaultReflections({ ambient: DARK_AMBIENT, sun: false }, 0.3)).toBe(0.3);
  });
});
