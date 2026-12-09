import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { filterLogic, levelLogic, objectLogic } from '../src/content/level-logic';
import { withLabObjectives } from '../src/content/sandbox-objectives';
import { reactionsLabRoom } from '../src/content/reactions-lab';
import { terminalsLabRoom } from '../src/content/terminals-lab';
import { animatedRoom, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const plate = (id: string, x: number) => ({ id, label: `Plaque ${id}`, position: [x, 0.02, -1], size: [0.5, 0.04, 0.5], color: '#888888', solid: false, mechanism: { type: 'plate' } });
const lamp = (id: string) => ({ id, label: 'Lampe', position: [1, 1, 1], size: [0.2, 0.2, 0.2], color: '#ffffff', solid: false, mechanism: { type: 'light', kind: 'point' } });
const base = (more: Record<string, unknown> = {}, links: unknown[] = []): Room =>
  roomSchema.parse({ ...animatedRoom({ entities: [toggle('s'), door('d'), plate('p', 2), plate('q', 3), lamp('l')], links }), ...more });

test('logique du niveau : chaque système est lu, chaque ligne dit les objets qu’elle nomme', () => {
  const room = base({
    memories: [{ id: 'n', label: 'Appuis', kind: 'counter', max: 3 }],
    reactions: [
      { id: 'r1', label: 'Ouvrir', group: 'Sas', when: [{ on: 'activated', entity: 's' }], if: { mode: 'all', terms: [{ entity: 'q', is: true }] },
        do: [{ do: 'set', entity: 'd', input: 'in', value: true }, { do: 'add-memory', memory: 'n', value: 1 }, { do: 'send', message: 'alarme' }] },
      { id: 'r2', label: 'Alarme', when: [{ on: 'message', message: 'alarme' }], do: [{ do: 'sound', cue: 'click' }] },
    ],
    objectives: { order: 'any', steps: [{ id: 'o1', label: 'Trois appuis', signal: 'n', expected: 3 }] },
  }, [{ from: 'p', to: 'l', input: 'in' }]);
  const logic = levelLogic(room);
  expect(logic.sections.map(section => section.system)).toEqual(['reaction', 'rule', 'memory', 'message', 'objective']);
  const [reactions, rules, memories, messages] = logic.sections;
  expect(reactions!.lines.map(line => [line.label, line.group])).toEqual([['Ouvrir', 'Sas'], ['Alarme', undefined]]);
  const open = reactions!.lines[0]!;
  expect([...open.objects.get('s')!]).toEqual(['listens']);
  expect([...open.objects.get('q')!]).toEqual(['reads']);
  expect([...open.objects.get('d')!]).toEqual(['commands']);
  expect(rules!.lines).toHaveLength(1);
  expect(rules!.lines[0]!.open).toEqual({ at: 'rule', to: 'l', input: 'in' });
  expect(rules!.lines[0]!.detail).toContain('Plaque p');
  expect(memories!.lines[0]!.detail).toBe('Compteur · écrite par réaction « Ouvrir » · lue par les objectifs');
  expect(messages!.lines[0]!.detail).toBe('envoyé par réaction « Ouvrir » · reçu par réaction « Alarme »');
  expect(logic.warnings).toEqual([]);

  // « Qu'est-ce qui ouvre cette porte ? » ; et ce que déclenche l'interrupteur.
  const porte = objectLogic(logic, 'd');
  expect(porte.commanded.map(line => line.label)).toEqual(['Ouvrir']);
  expect(objectLogic(logic, 's').starts.map(line => line.label)).toEqual(['Ouvrir']);
  expect(objectLogic(logic, 'q').read.map(line => line.label)).toEqual(['Ouvrir']);
  expect(objectLogic(logic, 'l').commanded.map(line => line.system)).toEqual(['rule']);

  // Le filtre sur un objet garde aussi la mémoire et le message que ses lignes utilisent.
  expect(filterLogic(logic, { object: 'd' }).map(section => [section.system, section.lines.map(line => line.key)])).toEqual([
    ['reaction', ['r1']], ['memory', ['n']], ['message', ['alarme']],
  ]);
  expect(filterLogic(logic, { words: 'alarme' }).flatMap(section => section.lines.map(line => line.key))).toEqual(['r1', 'r2', 'alarme']);
});

test('logique du niveau : contrôles croisés entre ateliers', () => {
  const room = base({
    memories: [{ id: 'f', label: 'Fait', kind: 'flag' }, { id: 'g', label: 'Jamais écrite', kind: 'flag' }],
    reactions: [
      { id: 'r1', label: 'Envoie', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'send', message: 'perdu' }, { do: 'set-memory', memory: 'f', value: true }] },
      { id: 'r2', label: 'Attend', when: [{ on: 'message', message: 'fantome' }], if: { mode: 'all', terms: [{ memory: 'g', is: true }] }, do: [{ do: 'sound', cue: 'click' }] },
    ],
    animations: { clips: [
      { id: 'c1', label: 'Porte qui glisse', duration: 1, tracks: [{ id: 't', type: 'keys', targets: ['l'], property: 'light.intensity', keys: [{ t: 0, v: 0 }, { t: 1, v: 1 }] }] },
    ], cameras: [] },
  }, [{ from: 'p', to: 'l', input: 'in' }]);
  const logic = levelLogic(room);
  expect(logic.warnings.map(warning => warning.text)).toEqual([
    'Le message « fantome » est attendu, mais rien ne l’envoie.',
    'Le message « perdu » est envoyé, mais rien ne l’attend.',
    'La mémoire « Fait » est écrite, mais rien ne la lit.',
    'La mémoire « Jamais écrite » est lue, mais rien ne l’écrit : elle garde sa valeur de départ.',
    'L’animation « Porte qui glisse » (mécanisme) n’est lancée par rien.',
    '« Lampe » est commandé par un fil et animé par « Porte qui glisse » : ce qui écrit en dernier l’emporte.',
  ]);
  const animation = logic.sections.find(section => section.system === 'animation')!.lines[0]!;
  expect(animation.detail).toBe('Mécanisme · rien ne la lance');
  expect(objectLogic(logic, 'l').commanded.map(line => line.system)).toEqual(['rule', 'animation']);
});

test('logique du niveau : la scène « Réactions » et le terminal du Lab', () => {
  const rx = levelLogic(roomSchema.parse(withLabObjectives('reactions', reactionsLabRoom())));
  expect(rx.sections.find(section => section.system === 'reaction')!.lines).toHaveLength(6);
  expect(rx.sections.find(section => section.system === 'memory')!.lines).toHaveLength(2);
  // La scène est cohérente : aucun message perdu, aucune mémoire orpheline.
  expect(rx.warnings).toEqual([]);
  const terminals = terminalsLabRoom();
  const logic = levelLogic(terminals);
  const lines = logic.sections.find(section => section.system === 'terminal')?.lines ?? [];
  expect(lines.length).toBe(terminals.terminals?.length ?? 0);
  for (const line of lines) {
    expect(line.open.at).toBe('terminal');
    expect(line.detail.startsWith('Sur « ')).toBe(true);
  }
});
