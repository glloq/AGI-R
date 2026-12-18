import { describe, expect, it } from 'vitest';
import { equipmentOf } from '../src/content/equipment';
import { createPiece } from '../src/content/pieces';
import { roomSchema } from '../src/content/room-migrations';
import { consoleRoom } from './fixtures/scenes/console-lab';

describe('AMBIANCES-1 : points de son continu posés depuis Outils', () => {
  it('un modèle donne un point de son continu valide, rangé dans Ambiances et pas dans Haut-parleurs', () => {
    const room = consoleRoom();
    const point = createPiece(room, 'ambience:eau', 1, 2);
    expect(point.soundLoop).toEqual({ kind: 'eau', gain: 0.6 });
    expect(point.soundPurpose).toBe('ambience');
    expect(point.backstage).toBe(true);
    const next = roomSchema.parse({ ...room, entities: [...room.entities, point] });
    expect(equipmentOf(next, 'ambience').map(item => item.id)).toEqual([point.id]);
    expect(equipmentOf(next, 'speaker').map(item => item.id)).not.toContain(point.id);
    expect(() => createPiece(room, 'ambience:inconnu')).toThrow();
  });
});

import { ACTION_SOUNDS } from '../src/content/sound-cues';
import { ROBOT_NOISES, SYSTEM_NOISES } from '../src/apps/sound-editor/material-sounds-pane';

describe('note 69 : bruits du robot et du système dans Matières', () => {
  it('chaque son du robot et du système est dans une des deux listes, une seule fois', () => {
    const listed = [...ROBOT_NOISES, ...SYSTEM_NOISES];
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(Object.keys(ACTION_SOUNDS).sort());
  });
});
