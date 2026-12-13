// Démarrage de R-01 (CX-2, RB-1, RB-2) : lignes d'amorçage réglées par le niveau, batterie, capacités.
import { describe, expect, it } from 'vitest';
import { batteryText, bootLines, type BootReport } from '../src/apps/robot-boot-sequence';
import { COMIC_LINES, LINK_TEXTS, MEMORY_TEXTS } from '../src/content/robot-boot-texts';
import { robotBootSettingsSchema } from '../src/content/robot-boot-settings';
import { roomDocumentSchema } from '../src/content/room';
import { complexeRoom } from '../src/content/maps/complexe';

const report = (patch: Partial<BootReport> = {}): BootReport => ({
  capabilities: [{ id: 'lamp', status: 'ready' }, { id: 'camera', status: 'locked' }, { id: 'jump', status: 'off' }], modes: ['compact', 'tall'], ...patch,
});

describe('lignes d’amorçage', () => {
  it('au hasard par défaut : LINK QUALITY 87 %, MEMORY, une ligne comique, puis les capacités du niveau', () => {
    const { lines, battery } = bootLines(report(), () => 0);
    expect(lines[0]).toMatch(/^LINK QUALITY \.+ 87 % {2}YOU ARE NOT ALONE$/);
    expect(lines[1]).toMatch(new RegExp(`^MEMORY \\.+ ${MEMORY_TEXTS[0]}$`));
    expect(lines[2]).toMatch(/^COMMON SENSE \.+ NOT FOUND$/);
    expect(lines.slice(3)).toEqual([
      expect.stringMatching(/^TRACK DRIVE \.+ ENABLED$/), expect.stringMatching(/^NECK EXTENSION \.+ ENABLED$/), expect.stringMatching(/^HEAD ROTATION \.+ ENABLED$/),
      expect.stringMatching(/^HEADLIGHTS \.+ ENABLED$/), expect.stringMatching(/^PHOTO CAPTURE \.+ NOT INSTALLED$/),
    ]);
    // No battery in the level: no battery line.
    expect(battery).toBeUndefined();
  });

  it('le niveau fixe un texte, masque une ligne, règle le pourcentage', () => {
    const { lines } = bootLines(report({ settings: { link: LINK_TEXTS[2], linkPercent: 12, memory: false, comic: 'TOWEL|MISSING', capabilities: false } }), () => 0.99);
    expect(lines).toEqual([expect.stringMatching(/12 % {2}CONNECTION IS MANDATORY$/), expect.stringMatching(/^TOWEL \.+ MISSING$/)]);
  });

  it('batterie en haut à droite : texte selon la charge au départ, au hasard à 100 %', () => {
    expect(batteryText(5)).toBe('UNPAID LEAVE');
    expect(batteryText(50)).toBe('HALF CHARGED, FULL SHIFT');
    expect(batteryText(95)).toBe('BREAK OVER');
    expect(batteryText(100, () => 0)).toBe('FULLY CHARGED. FULLY LIABLE.');
    expect(bootLines(report({ battery: 30 })).battery).toMatch(/^BATTERY LEVEL \.+ 30 %\nABOVE MINIMUM REQUIREMENTS$/);
    expect(bootLines(report({ battery: 30, settings: { battery: false } })).battery).toBeUndefined();
  });

  it('les listes de greg : 6 textes de lien, 13 de mémoire, plus de 200 lignes comiques LABEL|RÉPONSE', () => {
    expect(LINK_TEXTS).toHaveLength(6);
    expect(MEMORY_TEXTS).toHaveLength(13);
    expect(COMIC_LINES.length).toBeGreaterThan(200);
    for (const line of COMIC_LINES) expect(line).toMatch(/^[^|]+\|[^|]+$/);
  });
});

it('réglages facultatifs du démarrage (sans montée de schéma) : dans settings.loading.robot', () => {
  expect(robotBootSettingsSchema.safeParse({ view: 'robot', link: false, linkPercent: 40, comic: 'CAKE|UNVERIFIED' }).success).toBe(true);
  expect(robotBootSettingsSchema.safeParse({ link: true }).success).toBe(false);
  const room = complexeRoom();
  expect(roomDocumentSchema.safeParse({ ...room, settings: { ...room.settings, loading: { robot: { memory: false } } } }).success).toBe(true);
});
