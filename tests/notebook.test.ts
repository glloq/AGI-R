import { expect, it } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { Journey } from '../src/runtime/journey';
import { diskNote, Notebook, NOTEBOOK_LIMIT, photoNote, terminalNotes } from '../src/runtime/notebook';
import { photographedClues } from '../src/runtime/photo-match';
import { World } from '../src/runtime/world';

type Vec3 = [number, number, number];
const terminal = {
  id: 'terminal', label: 'Terminal', position: [0, 0.2, 0], size: [0.3, 0.3, 0.2], color: '#58ad91', solid: false,
  mechanism: { type: 'terminal', prompt: 'Combien de voyants ?', answers: ['3'], hint: 'Comptez ceux de la salle des relais.' },
} as Entity;

it('note la question, puis l’indice déplié et la réponse acceptée, sans doublon', () => {
  const notebook = new Notebook();
  for (const note of terminalNotes('vault', terminal)) notebook.add(note);
  expect(notebook.entries.map(note => note.kind)).toEqual(['question']);
  // Seeing the same terminal again changes nothing.
  for (const note of terminalNotes('vault', terminal)) expect(notebook.add(note)).toBe(false);
  for (const note of terminalNotes('vault', terminal, { hint: true, answer: ' 3 ' })) notebook.add(note);
  expect(notebook.entries.map(note => note.kind)).toEqual(['question', 'hint', 'answer']);
  expect(notebook.entries[2]!.text).toBe('Réponse acceptée : 3');
  // A terminal without hint never notes one.
  const plain = { ...terminal, mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['1'] } } as Entity;
  expect(terminalNotes('vault', plain, { hint: true }).map(note => note.kind)).toEqual(['question']);
});

it('note une disquette lue et le texte d’un indice photographié, jamais un simple décor', () => {
  const disk = { id: 'disk', label: 'Disquette', position: [0, 0, 0], size: [0.1, 0.02, 0.1], color: '#000000', solid: false,
    mechanism: { type: 'item', disk: { kind: 'memory', label: 'Plan', text: 'La salle forte est au nord.' } } } as Entity;
  expect(diskNote('core', disk)).toMatchObject({ kind: 'disk', title: 'Disquette « Plan »', text: 'La salle forte est au nord.' });
  const marking = (mechanism: object) => ({ id: 'm', label: 'Panneau', position: [0, 1, 0], size: [0.4, 0.3, 0.01], color: '#fff', solid: false,
    mechanism: { type: 'decal', facing: '+z', frame: 'none', reveal: 'always', clue: true, ...mechanism } }) as Entity;
  expect(photoNote('r', marking({ content: 'text', text: 'B-12' }))?.text).toBe('B-12');
  expect(photoNote('r', marking({ content: 'document', document: { title: 'Ordre', lines: ['rouge', 'vert'] } }))?.text).toBe('Ordre\nrouge\nvert');
  expect(photoNote('r', marking({ content: 'symbol', symbol: 'eye' }))?.text).toBe('Symbole : œil');
  expect(photoNote('r', { ...marking({ content: 'artwork', artwork: 'landscape' }) })).toBeUndefined();
  expect(photoNote('r', marking({ content: 'text', text: 'décor', clue: false }))).toBeUndefined();
});

it('garde les notes les plus récentes et refuse une sauvegarde de carnet invalide', () => {
  const notebook = new Notebook();
  for (let i = 0; i < NOTEBOOK_LIMIT + 5; i++) notebook.add({ id: `n${i}`, room: 'r', kind: 'photo', title: 'Photo', text: String(i) });
  expect(notebook.entries).toHaveLength(NOTEBOOK_LIMIT);
  expect(notebook.entries[0]!.text).toBe('5');
  expect(() => notebook.load([{ id: 'x', room: 'r', kind: 'secret', title: 't', text: '' }])).toThrow();
});

it('le carnet de la campagne est sauvegardé et restauré avec la visite', () => {
  const journey = new Journey(campaignRooms, campaignManifest);
  for (const note of terminalNotes('vault', terminal, { hint: true })) journey.notebook.add(note);
  const saved = JSON.parse(JSON.stringify(journey.checkpoint()));
  expect(saved.notes).toHaveLength(2);
  const restored = new Journey(campaignRooms, campaignManifest);
  expect(restored.restore(saved)).toBe(true);
  expect(restored.notebook.entries).toEqual(journey.notebook.entries);
  expect(restored.roomTitle('vault')).toBe('Chambre forte');
  // Older saves without a notebook still load, with an empty one.
  const { notes: _notes, ...older } = saved;
  void _notes;
  expect(new Journey(campaignRooms, campaignManifest).restore(older)).toBe(true);
});

it('repère les indices visibles dans la photo : plaque photo et panneau peint révélé', () => {
  const room = insertPrefab({ ...createClosedRoom('clues', 'Indices', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] }, 'photo-lock', [0, 0, 0]);
  const panel = { id: 'code', label: 'Code peint', position: [0.6, 0.6, -1.9], size: [0.4, 0.2, 0.01], color: '#ffffff', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', text: '7-3', frame: 'none', clue: true, reveal: 'always' } } as Entity;
  const world = new World({ ...room, entities: [...room.entities, panel] });
  const eye: Vec3 = [0, 0.34, 0.8];
  const tan = Math.tan(26 * Math.PI / 180);
  const project = (point: Vec3): [number, number] | undefined => {
    const depth = eye[2] - point[2];
    if (depth <= 0) return undefined;
    return [0.5 + (point[0] - eye[0]) / depth / tan / (2 * 0.8 * 4 / 3), 0.5 - (point[1] - eye[1]) / depth / tan / 1.6];
  };
  expect(photographedClues(world, eye, project).map(entity => entity.id).sort()).toEqual(['code', 'photo-lock-1-clue']);
});
