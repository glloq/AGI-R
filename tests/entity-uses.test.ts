import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { entityUses, withoutEntities } from '../src/content/entity-uses';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';

const read = (name: string) => roomSchema.parse(JSON.parse(readFileSync(`tests/e2e/fixtures/salles/${name}.json`, 'utf8')));

test('tout objet des salles d’essai : supprimé avec ses liens, la salle reste valide et ne le cite plus', () => {
  const refused: string[] = [];
  for (const name of ['reactions', 'portes', 'switch', 'suites', 'terminals', 'anim-enigme', 'mouvements', 'socket']) {
    const room = read(name);
    for (const entity of room.entities.filter(item => item.mechanism)) {
      const ids = new Set([entity.id]);
      if (entityUses(room, ids).some(use => use.blocks)) continue;
      const next = withoutEntities(room, ids);
      expect(entityUses(next, ids), `${name}/${entity.id}`).toEqual([]);
      if (!roomSchema.safeParse(JSON.parse(JSON.stringify(next))).success) refused.push(`${name}/${entity.id}`);
    }
  }
  // Les programmes de terminal (ancien format) et un lecteur qui commande sa console tiennent encore
  // leurs objets : le schéma refuse, et la fenêtre dit pourquoi au lieu de proposer la suppression.
  expect(refused).toEqual(['terminals/console-main', 'terminals/center-plate', 'terminals/maint-disk', 'socket/console-1-disk-access']);
});

test('une réaction garde ses autres actions ; sans déclencheur, ou sans sa condition, elle disparaît', () => {
  const base = read('reactions');
  const [a, b] = ['hall-switch', 'free-door'];
  const set = (entity: string) => ({ do: 'set' as const, entity, input: 'in', value: true });
  const room: Room = { ...base, reactions: [
    { id: 'garde', label: 'Garde', when: [{ on: 'level-starts' }], do: [set(b!), { do: 'wait', seconds: 1 }], rerun: 'ignore' },
    { id: 'sans-quand', label: 'Sans quand', when: [{ on: 'activated', entity: a! }], do: [{ do: 'wait', seconds: 1 }], rerun: 'ignore' },
    { id: 'sans-si', label: 'Sans si', when: [{ on: 'level-starts' }], if: { mode: 'all', terms: [{ entity: a!, is: true }] }, do: [{ do: 'wait', seconds: 1 }], rerun: 'ignore' },
  ] };
  const ids = new Set([a!, b!]);
  expect(entityUses(room, ids).filter(use => use.open?.at === 'reaction').map(use => use.text)).toEqual([
    'La réaction « Garde » s’en sert : elle garde le reste.',
    'La réaction « Sans quand » s’en sert : elle disparaîtrait.',
    'La réaction « Sans si » s’en sert : elle disparaîtrait.',
  ]);
  expect(withoutEntities(room, ids).reactions).toEqual([{ id: 'garde', label: 'Garde', when: [{ on: 'level-starts' }], do: [{ do: 'wait', seconds: 1 }], rerun: 'ignore' }]);
});
