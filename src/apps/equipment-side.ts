/**
 * Speakers, cameras, objects and sockets in the rail of « Tracés » (lots CO-7 to CO-9, docs/67; greg 2026-12-10:
 * the families to come share the rail). Their models add the object as the catalogue does; the
 * list shows each one in the room, how it is tied to the logic, and opens « Orchestrer » on it.
 */
import { drawnPictures } from './drawn-pictures';
import { EQUIPMENT, equipmentOf, equipmentTie, type EquipmentFamily } from '../content/equipment';

/**
 * A tile clicked (POSE-1, docs/250): with the pointer, its object follows it until a click in the
 * view; with the keyboard (Entrée), which aims at nothing, it goes at the view centre.
 */
export function clickTile(host: Pick<EquipmentHost, 'add' | 'pick'>, event: MouseEvent, value: string, label: string) {
  if (event.detail && host.pick) host.pick(value, label);
  else host.add?.(value);
}

export interface EquipmentHost {
  /** Adds a catalogue item at the view centre, as Entrée on a tile of the catalogue does. */
  add?(value: string): void;
  /** Its object follows the pointer until a click in the view places it. */
  pick?(value: string, label: string): void;
  /** A model dragged towards the 3D view (lot PF-3): dropped where the pointer lets go, as from the catalogue. */
  dragStart?(value: string): void;
  dragEnd?(): void;
  /** Chooses an object of the room in the view and the inspector. */
  select?(id: string): void;
  /** Chooses it, then starts a reaction in « Orchestrer »: what commands it, or what it commands. */
  automate?(id: string, next: 'do' | 'when'): void;
  /** A belt drawn by points, chosen in the list: its points show in the view (TAPIS-3). */
  chooseLine?(line: string): void;
}

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&${({ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' } as Record<string, string>)[char]};`);

/** Pictures of the models (lot PF-3), drawn once per visit with the catalogue's thumbnails. */
const pictures = new Map<string, string>();
const PICTURE_SIZE = 40;
for (const [value, url] of drawnPictures) pictures.set(value, url);

export function mountEquipmentSide(host: EquipmentHost) {
  const element = document.createElement('div');
  element.className = 'route-equipment';
  element.dataset.equipmentSide = '';
  /** The list of the game's posters stays open from one render to the next. */
  let postersOpen = false;
  /** A tile dragged into the view: a model or a poster of the game. */
  function carry(button: HTMLButtonElement, value: string) {
    button.ondragstart = event => {
      event.dataTransfer?.setData('application/x-agir', value);
      event.dataTransfer?.setData('text/plain', button.textContent ?? value);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'copy';
        const image = button.querySelector('img');
        if (image?.complete && image.naturalWidth) event.dataTransfer.setDragImage(image, PICTURE_SIZE / 2, PICTURE_SIZE / 2);
      }
      host.dragStart?.(value);
    };
    button.ondragend = () => host.dragEnd?.();
  }
  function render(room: Parameters<typeof equipmentOf>[0], family: EquipmentFamily) {
    const spec = EQUIPMENT[family];
    const items = equipmentOf(room, family);
    element.innerHTML = `
      <p class="route-equipment-help" title="${escape(spec.help)}">${spec.short}</p>
      ${[...new Set(spec.models.map(model => model.group ?? 'Modèles'))].map(group => `<section class="route-models"${group === 'Modèles' ? '' : ` data-equipment-group="${escape(group)}"`}><h4>${escape(group)}</h4><div class="route-presets route-model-tiles" role="group" aria-label="${escape(group)}">${spec.models.filter(model => (model.group ?? 'Modèles') === group).map(model =>
        `<button type="button" draggable="true" data-equipment-model="${model.value}" title="${escape(model.label)}${model.hint ? ` (${escape(model.hint)})` : ''} : cliquer, puis cliquer sa place dans la vue ; ou glisser"><img alt="" width="${PICTURE_SIZE}" height="${PICTURE_SIZE}" draggable="false"${pictures.has(model.value) ? ` src="${pictures.get(model.value)}"` : ''}><span>${escape(model.label)}${model.detail ? `<small>${escape(model.detail)}</small>` : ''}</span></button>`).join('')}</div></section>`).join('')}${family === 'display' ? `
      <details class="route-posters" data-equipment-posters${postersOpen ? ' open' : ''}><summary>Affiches du jeu</summary><div class="route-poster-grid" role="group" aria-label="Affiches du jeu"></div></details>` : ''}
${family === 'light' ? `
      <section class="route-models"><h4>Tracés lumineux</h4><div class="route-presets" role="group" aria-label="Tracés lumineux">
        <button type="button" data-equipment-glow="veilleuses" title="Points lumineux le long d’un tracé, au sol ou sur un mur : brillent sans éclairer">Veilleuses</button>
        <button type="button" data-equipment-glow="bandeau" title="Bande lumineuse continue le long d’un tracé : brille sans éclairer">Bandeau LED</button></div>
        <div class="route-presets" role="group" aria-label="Formes lumineuses">
        <button type="button" data-equipment-glow="cercle" title="Un anneau de lumière, posé d’un clic sur un mur, le sol ou le plafond">Cercle</button>
        <button type="button" data-equipment-glow="contour-porte" title="Une porte ou un passage entouré de lumière, d’un clic">Contour de porte</button>
        <button type="button" data-equipment-glow="tour-piece" title="Le tour d’une pièce, d’un clic ; hauteur et murs se règlent ensuite">Tour de pièce</button></div></section>` : ''}
      <section class="route-list"><h4 data-equipment-title>${spec.name} du niveau (${items.length})</h4><ul>${items.length ? items.map(item => `<li class="route-equipment-item">
        <button type="button" class="route-item" data-equipment-item="${item.id}"${item.line ? ` data-conveyor-line="${escape(item.line)}"` : ''} title="Choisir « ${escape(item.label)} » dans la vue">
          <span class="route-item-name">${escape(item.label)}${item.detail ? `<small>${escape(item.detail)}</small>` : ''}${item.pair ? `<small data-equipment-pair${item.lonely ? ' data-warn' : ''}>${escape(item.pair)}</small>` : ''}${item.tags?.length ? `<small data-equipment-tags>${item.tags.join(' · ')}</small>` : ''}${item.kind === 'item' || !spec.next ? '' : `<small data-equipment-tie${item.wires + item.reactions ? '' : ' data-warn'}>${equipmentTie(item, family)}</small>`}</span></button>
        ${spec.next ? `<button type="button" class="route-equipment-automate" data-equipment-automate="${item.id}" title="${spec.next === 'do' ? 'Ouvrir « Orchestrer » : ce qui le déclenche' : 'Ouvrir « Orchestrer » : ce qu’il déclenche'}">⚡</button>` : ''}</li>`).join('')
        : `<li class="route-empty">Aucun encore : ajoutez un modèle ci-dessus.</li>`}</ul></section>`;
    // The posters already in the game (greg 2026-12-10), loaded only once the list is opened.
    const library = element.querySelector<HTMLDetailsElement>('[data-equipment-posters]');
    if (library) library.ontoggle = () => {
      postersOpen = library.open;
      const grid = library.querySelector<HTMLElement>('.route-poster-grid')!;
      if (!library.open || grid.childElementCount) return;
      void import('../content/poster-library').then(({ posters, posterUrl }) => {
        library.querySelector('summary')!.textContent = `Affiches du jeu (${posters.length})`;
        grid.innerHTML = posters.map(poster => `<button type="button" draggable="true" data-equipment-poster="poster:${poster.id.replace(/^img-poster-/, '')}:${poster.width}x${poster.height}" title="${escape(poster.label)} : cliquer, puis cliquer sa place dans la vue ; ou glisser"><img draggable="false" src="${posterUrl(poster.id) ?? ''}" alt="${escape(poster.label)}" loading="lazy" width="40" height="${Math.round(40 * poster.height / poster.width)}"></button>`).join('');
        for (const button of grid.querySelectorAll<HTMLButtonElement>('[data-equipment-poster]')) {
          button.onclick = event => clickTile(host, event, button.dataset.equipmentPoster!, button.querySelector('img')!.alt);
          carry(button, button.dataset.equipmentPoster!);
        }
      });
    };
    const models = [...element.querySelectorAll<HTMLButtonElement>('[data-equipment-model]')];
    for (const button of models) {
      const value = button.dataset.equipmentModel!;
      button.onclick = event => clickTile(host, event, value, spec.models.find(model => model.value === value)!.label);
      carry(button, value);
    }
    // The pictures the catalogue draws, for the models still without one (lazily, the Studio only).
    const missing = models.map(button => button.dataset.equipmentModel!).filter(value => !pictures.has(value));
    if (missing.length && typeof document !== 'undefined') void drawPictures(missing);
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-equipment-item]')) button.onclick = () => {
      host.select?.(button.dataset.equipmentItem!);
      if (button.dataset.conveyorLine) host.chooseLine?.(button.dataset.conveyorLine);
    };
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-equipment-automate]')) button.onclick = () => host.automate?.(button.dataset.equipmentAutomate!, spec.next ?? 'when');
  }
  let drawing: AbortController | undefined;
  async function drawPictures(values: readonly string[]) {
    drawing?.abort();
    const controller = drawing = new AbortController();
    const { renderThumbnails, pictureOf } = await import('../rendering/thumbnails');
    const show = (value: string, url: string) => {
      pictures.set(value, url);
      for (const image of element.querySelectorAll<HTMLImageElement>(`[data-equipment-model="${CSS.escape(value)}"] img`)) image.src = url;
    };
    for (const value of values) {
      const known = pictureOf(value);
      if (known) show(value, known);
    }
    await renderThumbnails(values.filter(value => !pictures.has(value)), show, controller.signal).catch(() => undefined);
  }
  return { element, render };
}
