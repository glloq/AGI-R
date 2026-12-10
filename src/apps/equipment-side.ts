/**
 * Speakers, cameras, objects and sockets in the rail of « Tracés » (lots CO-7 to CO-9, docs/67; greg 2026-12-10:
 * the families to come share the rail). Their models add the object as the catalogue does; the
 * list shows each one in the room, how it is tied to the logic, and opens « Automatiser » on it.
 */
import { EQUIPMENT, equipmentOf, equipmentTie, type EquipmentFamily } from '../content/equipment';

export interface EquipmentHost {
  /** Adds a catalogue item at the view centre, as a click in the catalogue does. */
  add?(value: string): void;
  /** Chooses an object of the room in the view and the inspector. */
  select?(id: string): void;
  /** Chooses it, then starts a reaction in « Automatiser »: what commands it, or what it commands. */
  automate?(id: string, next: 'do' | 'when'): void;
}

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&${({ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' } as Record<string, string>)[char]};`);

export function mountEquipmentSide(host: EquipmentHost) {
  const element = document.createElement('div');
  element.className = 'route-equipment';
  element.dataset.equipmentSide = '';
  /** The list of the game's posters stays open from one render to the next. */
  let postersOpen = false;
  function render(room: Parameters<typeof equipmentOf>[0], family: EquipmentFamily) {
    const spec = EQUIPMENT[family];
    const items = equipmentOf(room, family);
    element.innerHTML = `
      <p class="route-equipment-help">${spec.help}</p>
      <section class="route-models"><h4>Modèles</h4><div class="route-presets" role="group" aria-label="Modèle">${spec.models.map(model =>
        `<button type="button" data-equipment-model="${model.value}" title="${model.label} : ajouter au centre de la vue">${escape(model.label)}</button>`).join('')}</div></section>${family === 'display' ? `
      <details class="route-posters" data-equipment-posters${postersOpen ? ' open' : ''}><summary>Affiches du jeu</summary><div class="route-poster-grid" role="group" aria-label="Affiches du jeu"></div></details>` : ''}
      <section class="route-list"><h4 data-equipment-title>${spec.name} de la salle (${items.length})</h4><ul>${items.length ? items.map(item => `<li class="route-equipment-item">
        <button type="button" class="route-item" data-equipment-item="${item.id}" title="Choisir « ${escape(item.label)} » dans la vue">
          <span class="route-item-name">${escape(item.label)}${item.detail ? `<small>${escape(item.detail)}</small>` : ''}${item.pair ? `<small data-equipment-pair${item.lonely ? ' data-warn' : ''}>${escape(item.pair)}</small>` : ''}${item.tags?.length ? `<small data-equipment-tags>${item.tags.join(' · ')}</small>` : ''}${item.kind === 'item' || !spec.next ? '' : `<small data-equipment-tie${item.wires + item.reactions ? '' : ' data-warn'}>${equipmentTie(item, family)}</small>`}</span></button>
        ${spec.next ? `<button type="button" class="route-equipment-automate" data-equipment-automate="${item.id}" title="${spec.next === 'do' ? 'Ouvrir « Automatiser » : ce qui le déclenche' : 'Ouvrir « Automatiser » : ce qu’il déclenche'}">⚡</button>` : ''}</li>`).join('')
        : `<li class="route-empty">Aucun encore : ajoutez un modèle ci-dessus.</li>`}</ul></section>`;
    // The posters already in the game (greg 2026-12-10), loaded only once the list is opened.
    const library = element.querySelector<HTMLDetailsElement>('[data-equipment-posters]');
    if (library) library.ontoggle = () => {
      postersOpen = library.open;
      const grid = library.querySelector<HTMLElement>('.route-poster-grid')!;
      if (!library.open || grid.childElementCount) return;
      void import('../content/poster-library').then(({ posters, posterUrl }) => {
        library.querySelector('summary')!.textContent = `Affiches du jeu (${posters.length})`;
        grid.innerHTML = posters.map(poster => `<button type="button" data-equipment-poster="poster:${poster.id.replace(/^img-poster-/, '')}:${poster.width}x${poster.height}" title="${escape(poster.label)} : ajouter au centre de la vue"><img src="${posterUrl(poster.id) ?? ''}" alt="${escape(poster.label)}" loading="lazy" width="40" height="${Math.round(40 * poster.height / poster.width)}"></button>`).join('');
        for (const button of grid.querySelectorAll<HTMLButtonElement>('[data-equipment-poster]')) button.onclick = () => host.add?.(button.dataset.equipmentPoster!);
      });
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-equipment-model]')) button.onclick = () => host.add?.(button.dataset.equipmentModel!);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-equipment-item]')) button.onclick = () => host.select?.(button.dataset.equipmentItem!);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-equipment-automate]')) button.onclick = () => host.automate?.(button.dataset.equipmentAutomate!, spec.next ?? 'when');
  }
  return { element, render };
}
