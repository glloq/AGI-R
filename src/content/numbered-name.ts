/**
 * The name of a thing of the level that only has an id (docs/190): « Ascenseur 1 » for
 * `ascenseur-1`, never the id itself; an id written by hand stays readable (« Câble arrivee »).
 */
export function numberedName(kind: string, id: string): string {
  const number = /^[a-z]+(?:-[a-z]+)*-(\d+)$/.exec(id)?.[1];
  return `${kind} ${number ?? id}`;
}
