import { standIns } from '../../content/own-moves';
import { ownClips } from '../../content/characters';
import type { Entity, Room } from '../../content/room';
import { kitTriangles } from '../collision-geometry';
import { el } from '../dom';

/** « Son coût » (docs/238 § 8): what its body and its movements ask of the computer and of the file of the level. */
export interface CharacterCost { readonly triangles: number | undefined; readonly clips: number; readonly keys: number; readonly bytes: number }
/** Above these, a word says so: a character is one of many things a level draws. */
const MANY = 6000, HEAVY = 15000, LONG = 12000;
export function costOf(entity: Entity, room: Room): CharacterCost {
  const stands = standIns(entity), ids = new Set([...stands, ...ownClips(room, entity.id).map(({ id }) => id)]);
  const clips = (room.animations?.clips ?? []).filter(({ id }) => ids.has(id));
  const points = kitTriangles(entity);
  return {
    // The kit gives one place per corner.
    triangles: points && Math.round(points.length / 9), clips: clips.length,
    keys: clips.reduce((sum, { tracks }) => sum + tracks.reduce((all, track) => all + (track.type === 'keys' ? track.keys.length : 1), 0), 0),
    bytes: clips.length ? JSON.stringify(clips).length : 0,
  };
}
export const costWord = ({ triangles = 0, bytes }: CharacterCost) => (triangles > HEAVY ? 'lourd' : triangles > MANY || bytes > LONG * 4 ? 'moyen' : 'léger');
const whole = (value: number) => value.toLocaleString('fr-FR');

export function costSection(entity: Entity, room: Room): HTMLElement {
  const cost = costOf(entity, room), box = el('section', { className: 'char-cost' });
  box.dataset.characterCost = String(cost.triangles ?? '');
  const line = (label: string, value: string) => el('p', {}, el('span', {}, label), el('strong', {}, value));
  box.append(
    line('Son corps', entity.slime ? 'dessiné avec les autres slimes' : cost.triangles === undefined ? 'voir Meshs' : `${whole(cost.triangles)} triangles`),
    line('Ses mouvements à lui', cost.clips ? `${cost.clips}, ${whole(cost.keys)} clés` : 'aucun'),
    line('Dans le fichier', cost.bytes ? `${String(Math.round(cost.bytes / 102.4) / 10).replace('.', ',')} ko` : 'rien de plus'),
  );
  return box;
}
