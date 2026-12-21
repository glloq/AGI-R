import { GARNISHES, dressingKeyOf, dressings, garnishOf, type Garnish } from '../content/dressed-prefabs';
import type { Entity, Room } from '../content/room';

/*
 * « Garniture » in the inspector (outil Déco › Garniture, greg 2026-12-21): a piece of furniture of
 * the kit that can be filled several ways (bare, tidy, sparse, messy). One click changes the
 * objects on it in the view; the furniture keeps its id, place, size, colour and links.
 */

export interface GarnishPanelHost {
  /** Puts `garnish` on the furniture `baseId` (one step of undo). */
  choose(baseId: string, garnish: Garnish): void;
}

/** Draws the panel for `base` (a furniture with a dressing), or hides it. */
export function renderGarnishPanel(element: HTMLElement, room: Pick<Room, 'entities'> | undefined, base: Entity | undefined, host: GarnishPanelHost) {
  const key = dressingKeyOf(base?.model);
  element.hidden = !room || !base || !key;
  if (element.hidden) return element.replaceChildren();
  const current = garnishOf(room!, base!);
  const count = room!.entities.filter(entity => entity.parent === base!.id && entity.assembly === base!.assembly && entity.solid === false).length;
  element.innerHTML = `
    <h4 class="garnish-title">Garniture</h4>
    <div class="garnish-choices" role="group" aria-label="Garniture du meuble">${GARNISHES.map(garnish =>
      `<button type="button" data-garnish="${garnish.key}" aria-pressed="${current === garnish.key}" title="${garnish.label} : ${garnish.help}">${garnish.label}</button>`).join('')}</div>
    <p class="hint" data-garnish-state>${current === 'custom' ? 'Garniture retouchée à la main : un choix ci-dessus la remplace.' : `${dressings[key!]!.baseLabel} · ${count} objet${count > 1 ? 's' : ''} dessus`}</p>`;
  for (const button of element.querySelectorAll<HTMLButtonElement>('[data-garnish]')) button.onclick = () => {
    if (button.dataset.garnish !== current) host.choose(base!.id, button.dataset.garnish as Garnish);
  };
}
