import type { Entity } from './room';

/**
 * LIENS-6 (docs/140): two buttons of the same model placed in a room must not both read « Bouton
 * poussoir mural » in every list of « Orchestrer », ZIA and Animer. The second one is « … 2 ».
 */
export function freshLabel(taken: ReadonlySet<string>, label: string): string {
  if (!taken.has(label)) return label;
  const base = label.replace(/ \d+$/, '').slice(0, 75);
  let number = 2;
  while (taken.has(`${base} ${number}`)) number++;
  return `${base} ${number}`;
}

/** Objects about to join `room`, those a mechanism makes nameable under names of their own. */
export function withFreshLabels(room: { readonly entities: readonly Pick<Entity, 'label'>[] }, added: readonly Entity[]): Entity[] {
  const taken = new Set(room.entities.map(entity => entity.label));
  return added.map(entity => {
    const label = entity.mechanism ? freshLabel(taken, entity.label) : entity.label;
    taken.add(label);
    return label === entity.label ? entity : { ...entity, label };
  });
}
