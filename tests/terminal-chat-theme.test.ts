// Thèmes « messagerie » du terminal (docs/50, ADR 0094, salle v46) : valeurs du schéma,
// migration additive, thème des terminaux créés à partir de maintenant, anciens inchangés.
import { describe, expect, it } from 'vitest';
import { ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { isChatTheme, NEW_TERMINAL_THEME, terminalsSchema, terminalThemes, terminalThemeWords } from '../src/content/terminals';
import { fromTemplate, passwordProgram, terminalTemplates } from '../src/content/terminal-templates';
import { terminalsLabRoom } from './fixtures/scenes/terminals-lab';

describe('thèmes messagerie (v46)', () => {
  it('deux thèmes de plus, nommés en français ; les quatre anciens restent', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(46);
    expect(terminalThemes).toEqual(['phosphor', 'amber', 'ice', 'paper', 'chat-green', 'chat-brown']);
    expect(terminalThemeWords['chat-green']).toBe('Messagerie (en-tête vert)');
    expect(terminalThemeWords['chat-brown']).toBe('Messagerie (en-tête marron)');
    expect(terminalThemes.filter(isChatTheme)).toEqual(['chat-green', 'chat-brown']);
  });

  it('v45 → v46 ne change que la version ; un terminal sans thème reste en phosphore', () => {
    const room = terminalsLabRoom();
    const old = { ...room, schemaVersion: 45, terminals: room.terminals!.map(program => {
      const copy: Record<string, unknown> = { ...program };
      delete copy.theme;
      return copy;
    }) };
    const migrated = migrateRoom(old) as Room;
    expect(migrated).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    expect(roomSchema.parse(migrated).terminals![0]!.theme).toBe('phosphor');
  });

  it('un thème inconnu est refusé ; les deux messageries sont acceptées', () => {
    const [program] = terminalsLabRoom().terminals!;
    for (const theme of ['chat-green', 'chat-brown']) expect(terminalsSchema.safeParse([{ ...program, theme }]).success).toBe(true);
    expect(terminalsSchema.safeParse([{ ...program, theme: 'chat-pink' }]).success).toBe(false);
  });

  it('un terminal créé maintenant (modèle ou mot de passe) prend la messagerie verte', () => {
    expect(NEW_TERMINAL_THEME).toBe('chat-green');
    for (const template of terminalTemplates) expect(fromTemplate(template.key, 't', 'console').theme).toBe('chat-green');
    const password = terminalsSchema.parse([passwordProgram('mdp', 'console', 'Porte', { prompt: 'Mot de passe ?', answers: ['aurore'] })])[0]!;
    expect(password.theme).toBe('chat-green');
  });

  it('la démo des terminaux montre la messagerie verte', () => {
    expect(terminalsLabRoom().terminals![0]!.theme).toBe('chat-green');
  });
});
