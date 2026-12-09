import { expect, test } from 'vitest';
import { type Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { linkSources, linkTargets, stateLinks, writeStateLink } from '../src/content/state-links';
import { animatedRoom, toggle } from './animation-helpers';

const door = (id: string) => ({ id, label: 'Porte', position: [-3, 0.45, -3], size: [0.8, 0.9, 0.13], color: '#dd8050', solid: true, mechanism: { type: 'door', travel: [0, 0.95, 0] } });
const plate = (id: string, x: number) => ({ id, label: `Plaque ${id}`, position: [x, 0.02, -1], size: [0.5, 0.04, 0.5], color: '#888888', solid: false, mechanism: { type: 'plate' } });
const base = (more: Record<string, unknown> = {}): Room =>
  roomSchema.parse({ ...animatedRoom({ entities: [toggle('s'), door('d'), plate('p', 2), plate('q', 3)], links: [] }), ...more });
const ok = <T extends object>(result: T | { readonly refusal: string }): T => {
  if ('refusal' in result) throw new Error(result.refusal);
  return result;
};

test('lien d’état : « la porte est ouverte tant que la plaque est pressée », un fil direct relu en phrase', () => {
  const room = base();
  expect(linkTargets(room).map(target => target.key)).toContain('d/in');
  expect(linkSources(room, 'd').map(source => source.key)).toEqual(expect.arrayContaining(['p', 'q', 's']));
  const written = ok(writeStateLink(room, { target: 'd/in', conditions: [{ source: 'p' }] }));
  expect(written.made).toEqual([]);
  expect(written.room.links).toEqual([{ from: 'p', to: 'd', input: 'in' }]);
  const links = stateLinks(written.room);
  expect(links.map(link => link.text)).toEqual([expect.stringMatching(/Plaque p.*Ouvrir « Porte »/)]);
  // Deux plaques, l'une ou l'autre : une porte « au moins une » en coulisses.
  const either = ok(writeStateLink(room, { target: 'd/in', conditions: [{ source: 'p' }, { source: 'q' }], join: 'or' }));
  expect(either.made.map(item => item.mechanism?.type)).toEqual(['or']);
  expect(stateLinks(either.room)).toHaveLength(1);
  // « est inactif » : un inverseur.
  const off = ok(writeStateLink(room, { target: 'd/in', conditions: [{ source: 'p', negate: true }] }));
  expect(off.made.map(item => item.mechanism?.type)).toEqual(['not']);
});

test('lien d’état : un seul maître par entrée, refus dits avant le geste', () => {
  const room = base({ reactions: [{ id: 'r', label: 'Ouvrir', when: [{ on: 'activated', entity: 's' }], do: [{ do: 'set', entity: 'd', input: 'in', value: true }] }] });
  // L'entrée commandée par une réaction n'est pas offerte.
  expect(linkTargets(room).map(target => target.key)).not.toContain('d/in');
  expect(writeStateLink(room, { target: 'd/in', conditions: [{ source: 'p' }] })).toEqual({ refusal: expect.stringContaining('aucune réaction') });
  expect(writeStateLink(base(), { target: 'd/in', conditions: [] })).toEqual({ refusal: expect.stringContaining('au moins une condition') });
  // Un fil existant : le lien prend sa place (« remplace »), la cible le dit.
  const wired = roomSchema.parse({ ...base(), links: [{ from: 'q', to: 'd', input: 'in' }] });
  expect(linkTargets(wired).find(target => target.key === 'd/in')?.taken).toBe('q');
  const replaced = ok(writeStateLink(wired, { target: 'd/in', conditions: [{ source: 'p' }] }));
  expect(replaced.room.links).toEqual([{ from: 'p', to: 'd', input: 'in' }]);
});
