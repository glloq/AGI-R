/** The words the Lab itself numbers its things with (`nextId`, `newRouteId`). */
const GIVEN = new Set(['ascenseur', 'trappe', 'tremie', 'escalier', 'cage', 'pilier', 'mur', 'conduit', 'teleport', 'cable', 'tuyau', 'bordure', 'balisage', 'ligne', 'usure']);

/**
 * The name of a thing of the level that only has an id (docs/190): « Ascenseur 1 » for
 * `ascenseur-1`, never the id itself; an id written by hand keeps its words (« Tuyau sud-1 »), or
 * « nord-1 » and « sud-1 » would both be « Tuyau 1 ».
 */
export function numberedName(kind: string, id: string): string {
  const [, word, number] = /^([a-z]+)-(\d+)$/.exec(id) ?? [];
  return `${kind} ${word && GIVEN.has(word) ? number : id}`;
}
