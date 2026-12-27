import { expect, test } from 'vitest';
import type { AnimationClip, AnimationTrack } from '../src/content/animation/schema';
import { roomSchema } from '../src/content/room-migrations';
import { ROOM_LIMITS } from '../src/content/room';
import { duplicateMontage, removeBlocks } from '../src/content/wiring-copy';
import { editField, sentenceAt } from '../src/content/wiring-edit';
import { ruleSentences, sentenceFields } from '../src/content/wiring-reading';
import { World } from '../src/runtime/world';
import { animatedRoom, light, logic, prop, ticks, toggle } from './animation-helpers';

const slide: AnimationTrack = { id: 'bouge', type: 'keys', enabled: true, targets: ['caisse'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [1, 0, 0] }] } as AnimationTrack;
const block = (id: string, label: string, mechanism: Record<string, unknown>) => ({ ...logic(id, mechanism), label, backstage: true });
// A plate that lights a lamp for 5 s once it has been held 2 s and a lever allows it; a second lamp follows the gate.
const room = () => roomSchema.parse(animatedRoom({
  entities: [
    { ...toggle('a'), label: 'Plaque' }, { ...toggle('b', [3, 0.5, 2]), label: 'Levier' },
    { ...light('lampe'), label: 'Lampe' }, { ...light('spot', [1, 2.6, 0]), label: 'Spot' }, prop('caisse', [1, 0.2, 1]),
    block('attente', 'Depuis 2 s · Plaque', { type: 'signal-timer', seconds: 2, mode: 'hold' }), block('et', 'Les deux', { type: 'and' }),
    block('dure', 'Pendant 5 s', { type: 'signal-timer', seconds: 5, mode: 'pulse' }),
    block('joue', 'Contrôle · Glissière', { type: 'animation', clip: 'glisse', mode: 'trigger' }),
  ],
  links: [
    { from: 'a', to: 'attente' }, { from: 'attente', to: 'et', input: 'a' }, { from: 'b', to: 'et', input: 'b' },
    { from: 'et', to: 'dure' }, { from: 'dure', to: 'lampe' }, { from: 'et', to: 'spot' }, { from: 'et', to: 'joue', input: 'start' },
  ],
  animations: { clips: [{ id: 'glisse', label: 'Glissière', duration: 1, tracks: [slide] } as AnimationClip], cameras: [] },
}));
const done = <T,>(result: T | { readonly refusal: string }) => {
  if (typeof result === 'object' && result !== null && 'refusal' in result) throw new Error(result.refusal);
  return result;
};
const sentences = (current: ReturnType<typeof room>) => ruleSentences(current).flatMap(group => group.sentences.map(item => item.text));

test('dupliquer un montage : les nœuds, les fils entre eux, les fils venus d’ailleurs ; pas les fils sortants', () => {
  const current = room();
  const result = done(duplicateMontage(current, ['attente', 'et', 'dure', 'lampe']));
  const next = roomSchema.parse(result.room);
  expect(result.copies.map(item => [item.id, item.label, item.backstage === true])).toEqual([
    ['lampe-copy-1', 'Lampe (copie)', false], ['attente-copy-1', 'Depuis 2 s · Plaque (copie)', true], ['et-copy-1', 'Les deux (copie)', true], ['dure-copy-1', 'Pendant 5 s (copie)', true],
  ]);
  // Three wires between the copies; the plate and the lever feed the copies as they feed the models; the spot and the animation keep their one wire.
  expect(result.wires).toEqual({ inside: 3, kept: 2, dropped: 2 });
  expect(next.links.slice(current.links.length)).toEqual([
    { from: 'a', to: 'attente-copy-1', input: 'in' }, { from: 'attente-copy-1', to: 'et-copy-1', input: 'a' }, { from: 'b', to: 'et-copy-1', input: 'b' },
    { from: 'et-copy-1', to: 'dure-copy-1', input: 'in' }, { from: 'dure-copy-1', to: 'lampe-copy-1', input: 'in' },
  ]);
  expect(result.text).toBe('4 nœuds dupliqués avec 3 fils entre eux ; 2 fils venus d’ailleurs sont gardés (les copies lisent les mêmes sources) ; 2 fils sortants ne sont pas copiés (l’entrée a déjà son fil). Les copies sont sélectionnées, 25 cm plus loin dans le niveau. Ctrl+Z pour revenir.');
  // The copy is a rule of its own, read like its model.
  expect(sentences(next)).toContain('Quand « Plaque » est actif depuis 2 s et « Levier » est actif : Allumer « Lampe (copie) » pendant 5 s');
  // The copy stands 25 cm further; the models did not move.
  const lamp = (id: string) => next.entities.find(item => item.id === id)!.position;
  expect(lamp('lampe-copy-1')).toEqual([lamp('lampe')[0] + 0.25, lamp('lampe')[1], lamp('lampe')[2] + 0.25]);
  expect(next.entities.slice(0, current.entities.length)).toEqual(current.entities);
  // In the game both lamps follow the same plate and the same lever.
  const world = new World(next);
  world.force('a', true);
  world.force('b', true);
  ticks(world, 30 * 2 + 4);
  expect([world.signalValue('lampe'), world.signalValue('lampe-copy-1')]).toEqual([true, true]);
});

test('dupliquer : un nom libre à chaque copie, un seul nœud, et ce qui est refusé', () => {
  let current = room();
  // A backstage block is copied backstage, under the name of its model and « (copie) ».
  const one = done(duplicateMontage(current, ['dure']));
  expect(one.copies[0]).toMatchObject({ id: 'dure-copy-1', label: 'Pendant 5 s (copie)', backstage: true });
  expect(one.text).toBe('« Pendant 5 s » dupliqué ; 1 fil venu d’ailleurs est gardé (la copie lit les mêmes sources) ; 1 fil sortant n’est pas copié (l’entrée a déjà son fil). La copie est sélectionnée, 25 cm plus loin dans le niveau. Ctrl+Z pour revenir.');
  // The name of the copy still follows its setting when the rule is retouched from its sentence (docs/44, A8).
  const timed = roomSchema.parse(done(duplicateMontage(current, ['attente', 'et', 'dure', 'lampe'])).room);
  const copied = sentenceAt(timed, { to: 'lampe-copy-1', input: 'in' })!;
  const longer = editField(timed, copied.edge, sentenceFields(copied).find(field => field.block === 'attente-copy-1')!, 3);
  expect('room' in longer && [longer.room.entities.find(item => item.id === 'attente-copy-1')!.label, longer.room.entities.find(item => item.id === 'attente')!.label]).toEqual(['Depuis 3 s · Plaque (copie)', 'Depuis 2 s · Plaque']);
  // A copy of the copy, and a second copy of the model, each under a free name.
  current = roomSchema.parse(done(duplicateMontage(current, ['lampe'])).room);
  expect(done(duplicateMontage(current, ['lampe-copy-1'])).copies[0]!.label).toBe('Lampe (copie 2)');
  expect(done(duplicateMontage(current, ['lampe'], 0.5))).toMatchObject({ copies: [{ id: 'lampe-copy-2', label: 'Lampe (copie 2)' }], text: '« Lampe » dupliqué ; 1 fil venu d’ailleurs est gardé (la copie lit les mêmes sources). La copie est sélectionnée, 50 cm plus loin dans le niveau. Ctrl+Z pour revenir.' });
  // What is attached below a node goes with it, as « Coller » does in « Construire ».
  const shaded = roomSchema.parse({ ...current, entities: [...current.entities, { ...prop('abat', [0, 2.4, 0]), label: 'Abat-jour', parent: 'spot' }] });
  const pair = done(duplicateMontage(shaded, ['spot']));
  expect(pair.copies.map(item => [item.id, item.label, item.parent])).toEqual([['spot-copy-1', 'Spot (copie)', undefined], ['abat-copy-1', 'Abat-jour (copie)', 'spot-copy-1']]);
  expect(pair.text).toBe('« Spot » dupliqué (et 1 pièce attachée) ; 1 fil venu d’ailleurs est gardé (les copies lisent les mêmes sources). La copie est sélectionnée, 25 cm plus loin dans le niveau. Ctrl+Z pour revenir.');
  // A plain object of the room, wired to nothing: copied as « Coller » would, and said so.
  const crate = current.entities.find(item => item.id === 'caisse')!.label;
  expect(done(duplicateMontage(current, ['caisse'])).text).toBe(`« ${crate} » dupliqué. La copie est sélectionnée, 25 cm plus loin dans le niveau. Ctrl+Z pour revenir.`);
  // The lever feeds the gate: that wire goes out of the selection, and is not copied.
  expect(done(duplicateMontage(current, ['b'])).text).toBe('« Levier » dupliqué ; 1 fil sortant n’est pas copié (l’entrée a déjà son fil). La copie est sélectionnée, 25 cm plus loin dans le niveau. Ctrl+Z pour revenir.');
  const refusal = (ids: string[]) => { const result = duplicateMontage(current, ids); return 'refusal' in result ? result.refusal : 'accepté'; };
  expect(refusal([])).toBe('Sélectionnez d’abord les nœuds à dupliquer.');
  expect(refusal(['inconnu'])).toBe('Sélectionnez d’abord les nœuds à dupliquer.');
  // An animation has one controller: the room would be refused.
  expect(refusal(['et', 'joue'])).toBe('« Contrôle · Glissière » commande une animation : une animation n’a qu’un contrôleur. Retirez-le de la sélection (Maj+clic), ou dupliquez l’animation dans « Animer ».');
  // The ceiling of the format is said before the room is refused.
  const many = roomSchema.parse({ ...current, entities: [...current.entities, ...Array.from({ length: ROOM_LIMITS.entities - 2 - current.entities.length }, (_, index) => prop(`p${index}`, [0, 0.2, 0]))] });
  const full = duplicateMontage(many, ['attente', 'et', 'dure', 'lampe']);
  expect('refusal' in full && full.refusal).toBe(`Le niveau passerait à ${ROOM_LIMITS.entities + 2} objets : le plafond est de ${ROOM_LIMITS.entities}, blocs en coulisses compris.`);
});

test('retirer plusieurs blocs : chacun comme un seul, les objets de la salle restent', () => {
  const current = room();
  // The timer stood on one wire: it is sewn back. The gate had two inputs: its wires go with it.
  const result = done(removeBlocks(current, ['attente', 'dure', 'lampe']));
  const next = roomSchema.parse(result.room);
  expect(result.removed).toBe(2);
  expect(next.entities.some(item => item.id === 'attente' || item.id === 'dure')).toBe(false);
  expect(next.links).toEqual(expect.arrayContaining([{ from: 'a', to: 'et', input: 'a' }, { from: 'et', to: 'lampe', input: 'in' }]));
  expect(result.text).toBe('2 blocs retirés, 2 fils de moins (2 fils recousus). 1 objet du niveau est gardé : ils se suppriment depuis « Construire ». Ctrl+Z pour revenir.');
  expect(sentences(next)).toContain('Quand « Plaque » est actif et « Levier » est actif : Allumer « Lampe »');
  const none = removeBlocks(current, ['lampe', 'a']);
  expect('refusal' in none && none.refusal).toBe('Aucun bloc logique dans la sélection : un objet du niveau se supprime depuis « Construire ».');
});
