import { GARNISHES, arrangementsOf, dressingKeyOf, dressings, garnishOf, garnishOn, type Garnish } from '../content/dressed-prefabs';
import type { Entity, Room } from '../content/room';

/*
 * « Garniture » in the inspector (outil Déco › Garniture, greg 2026-12-21): a piece of furniture of
 * the kit that can be filled several ways. The arrangement says what is on it (a workbench for
 * mechanics, electronics, a welding station…), the style how (bare, tidy, sparse, messy). One click
 * changes the objects in the view; the furniture keeps its id, place, size, colour and links.
 */

export interface GarnishPanelHost {
  /** Puts `garnish` drawn from `arrangement` on the furniture `baseId` (one step of undo). */
  choose(baseId: string, garnish: Garnish, arrangement: number): void;
}

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

/** Draws the panel for `base` (a furniture with a dressing), or hides it. */
export function renderGarnishPanel(element: HTMLElement, room: Pick<Room, 'entities'> | undefined, base: Entity | undefined, host: GarnishPanelHost) {
  const key = dressingKeyOf(base?.model);
  element.hidden = !room || !base || !key;
  if (element.hidden) return element.replaceChildren();
  const { garnish, arrangement } = garnishOf(room!, base!);
  const arrangements = arrangementsOf(dressings[key!]!);
  const count = garnishOn(room!, base!).length;
  element.innerHTML = `
    <h4 class="garnish-title">Garniture</h4>
    ${arrangements.length > 1 ? `<div class="garnish-arrangements" role="group" aria-label="Arrangement du meuble">${arrangements.map((choice, index) =>
      `<button type="button" data-garnish-arrangement="${index}" aria-pressed="${garnish !== 'none' && arrangement === index}" title="${escape(choice.label)} : ce qui est posé sur le meuble">${escape(choice.label)}</button>`).join('')}</div>` : ''}
    <div class="garnish-choices" role="group" aria-label="Garniture du meuble">${GARNISHES.map(choice =>
      `<button type="button" data-garnish="${choice.key}" aria-pressed="${garnish === choice.key}" title="${choice.label} : ${choice.help}">${choice.label}</button>`).join('')}</div>
    <p class="hint" data-garnish-state>${garnish === 'custom' ? 'Garniture retouchée à la main : un choix ci-dessus la remplace.' : `${escape(dressings[key!]!.baseLabel)} · ${count} objet${count > 1 ? 's' : ''}`}</p>`;
  for (const button of element.querySelectorAll<HTMLButtonElement>('[data-garnish]')) button.onclick = () => {
    if (button.dataset.garnish !== garnish) host.choose(base!.id, button.dataset.garnish as Garnish, arrangement);
  };
  for (const button of element.querySelectorAll<HTMLButtonElement>('[data-garnish-arrangement]')) button.onclick = () => {
    const next = Number(button.dataset.garnishArrangement);
    // A bare or retouched furniture takes the arrangement tidy; otherwise its style is kept.
    if (next !== arrangement || garnish === 'none' || garnish === 'custom') host.choose(base!.id, garnish === 'none' || garnish === 'custom' ? 'tidy' : garnish, next);
  };
}
