import { expect, test } from 'vitest';
import { levelReview } from '../src/content/level-review';
import { usineRoom } from '../src/content/maps/usine';
import { roomSchema } from '../src/content/room-migrations';

test('« À vérifier » n’a rien à redire à la halle de l’Usine', () => {
  const issues = levelReview(roomSchema.parse(usineRoom())).filter(item => item.severity !== 'todo');
  expect(issues.map(item => item.text)).toEqual([]);
});
