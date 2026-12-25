import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import { levelLogic } from '../src/content/level-logic';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';

test('logique intégrée (docs/97, AUTO-1) : les objets posés de Complexe disent ce qu’ils font seuls', () => {
  const room = roomSchema.parse(complexeValidesRoom());
  const logic = levelLogic(room);
  const builtin = logic.sections.find(section => section.system === 'builtin')!;
  expect(builtin.title).toBe('Intégré aux objets');
  const line = (id: string) => builtin.lines.find(item => item.key === id)!;
  // The trap tile follows the switch: both appear, and the switch is said to drive it.
  expect(line('zia-piege-signal').detail).toBe('Tant que « Interrupteur de la dalle » est actif : tombe, puis revient quand il ne l’est plus');
  expect([...line('zia-piege-signal').objects.get('zia-interrupteur-piege')!]).toEqual(['listens']);
  expect(line('zia-piege-apparait').detail).toContain('est là');
  expect(line('zia-piege-effondre').detail).toMatch(/^Quand R-01 reste 1 s dessus/);
  expect(line('zia-plateforme-mobile').detail).toMatch(/^Quand R-01 monte dessus/);
  expect(line('zia-tremplin').detail).toBe('Quand R-01 arrive dessus : le projette à 1 m');
  expect(builtin.lines.some(item => item.group === 'Capsule')).toBe(true);
  expect(builtin.lines.some(item => item.group === 'Convoyeur')).toBe(true);
  expect(builtin.lines.every(item => item.open.at === 'object')).toBe(true);
  expect(logic.warnings.some(warning => warning.text.includes('n’existe plus'))).toBe(false);
});
