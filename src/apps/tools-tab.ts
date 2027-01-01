import { TOOLS_HOME, TOOL_GROUPS, railSelector, type ToolEntry, type ToolFamily } from './route-tool';

/*
 * The « Outils » tab of the left panel (lot OU-1, greg 2026-12-11; lot OUTILS-2, greg 2026-12-18):
 * the 4 families always on the left, in a vertical rail, for quick access; a family shows its tools
 * in a row on top; the tool chosen fills the rest of the panel below with what it creates (its
 * models, its settings, what it made in the room). A tool reached from another one (the glowing
 * lines, from « Lampes ») has no button of its own: its host stays lit while it is open.
 */

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const visible = (tool: ToolEntry) => tool.under === undefined;
const familyOf = (tool: ToolEntry) => TOOL_GROUPS.find(group => group.tools.includes(tool))!.key;
/** The button that stands for a tool in its family's row: itself, or the tool it is reached from. */
const tileOf = (tool: ToolEntry) => tool.under ?? tool.key;

export function mountToolsTab(root: HTMLElement, panel: () => HTMLElement | undefined, about?: (tool: ToolEntry | undefined) => void) {
  const layout = document.createElement('div');
  layout.className = 'tools-layout';
  layout.innerHTML = `
    <div class="tools-families" role="group" aria-label="Familles d’outils">${TOOL_GROUPS.map(group =>
      `<button type="button" class="tools-family" data-tool-family="${group.key}" aria-pressed="false" title="${escape(group.label)}" aria-label="${escape(group.label)}">${group.picture}<span>${escape(group.short)}</span></button>`).join('')}</div>
    <div class="tools-body">
      <div class="tools-home" data-tools-home>${TOOL_GROUPS.map(group => `
        <section class="tools-group" data-tools-group="${group.key}" hidden><h4>${escape(group.label)}</h4><div class="tools-grid" role="group" aria-label="${escape(group.label)}">${group.tools.filter(visible).map(tool => tool.kind === 'soon'
          ? `<button type="button" class="tools-tile tools-soon" data-tool-tile="${tool.key}" data-tool-of="${group.key}" disabled title="Bientôt : ${escape(tool.help)}">${tool.picture}<span>${escape(tool.name)}</span><small>bientôt</small></button>`
          : `<button type="button" class="tools-tile" data-tool-tile="${tool.key}" data-tool-of="${group.key}" aria-pressed="false" title="${escape(tool.name)} : ${escape(tool.help)}">${tool.picture}<span>${escape(tool.name)}</span></button>`).join('')}</div></section>`).join('')}
      </div>
      <p class="tools-help" data-tools-hint>Choisissez un outil ci-dessus : ce qu’il crée s’affiche ici. Les objets bruts restent dans le Catalogue.</p>
      <div class="tools-open" data-tools-open hidden></div>
    </div>`;
  // The open tool takes the tab's whole width, under the families and their tools.
  const open = layout.querySelector<HTMLElement>('[data-tools-open]')!;
  root.append(layout, open);
  const home = layout.querySelector<HTMLElement>('[data-tools-home]')!;
  const hint = layout.querySelector<HTMLElement>('[data-tools-hint]')!;
  let family: ToolFamily = TOOL_GROUPS[0]!.key;
  /** The tool last opened in each family, opened again when the family is chosen. */
  const last = new Map<ToolFamily, ToolEntry>();
  /** The tool that closed as the tab was left: the author finds it open on coming back. */
  let again: ToolEntry | undefined;
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
    if (!again || !layout.getClientRects().length) return;
    const tool = again;
    again = undefined;
    openTool(tool);
  }).observe(layout);
  const tools = TOOL_GROUPS.flatMap(group => group.tools);

  /** The panel of the tools (the route tool's side), or a hint without the editor (tests). */
  function attach() {
    if (open.firstElementChild?.matches('[data-route-side]')) return open.firstElementChild as HTMLElement;
    const side = panel();
    if (side) {
      open.replaceChildren(side);
      watch(side);
      return side;
    }
    if (!open.childElementCount) {
      const none = document.createElement('p');
      none.className = 'hint';
      none.textContent = 'Passez en « Éditer » pour utiliser les outils.';
      open.append(none);
    }
    return undefined;
  }
  function showFamily(next: ToolFamily) {
    family = next;
    for (const button of layout.querySelectorAll<HTMLElement>('[data-tool-family]')) button.setAttribute('aria-pressed', String(button.dataset.toolFamily === next));
    for (const group of home.querySelectorAll<HTMLElement>('[data-tools-group]')) group.hidden = group.dataset.toolsGroup !== next;
  }
  function showPanel() {
    attach();
    hint.hidden = true;
    open.hidden = false;
  }
  function openTool(tool: ToolEntry) {
    last.set(familyOf(tool), tool);
    showFamily(familyOf(tool));
    const side = attach();
    showPanel();
    side?.querySelector<HTMLButtonElement>(railSelector(tool))?.click();
  }
  /** The tool open in the panel (pressed in its hidden rail), lit in its family's row. */
  function sync(side: HTMLElement) {
    const shown = tools.find(tool => side.querySelector(railSelector(tool))?.getAttribute('aria-pressed') === 'true');
    for (const tile of home.querySelectorAll<HTMLElement>('[data-tool-tile]')) tile.setAttribute('aria-pressed', String(shown !== undefined && tile.dataset.toolTile === tileOf(shown)));
    about?.(shown);
    if (!shown) {
      // Closed with its panel (« Tester », another atelier, another tab): never the panel of a tool
      // nobody chose in its place. It opens again when the tab is back.
      // A line tool keeps its panel, and draws again only when the author asks for it.
      const closed = last.get(family);
      if (open.hidden || closed?.kind === 'route') return;
      if (!layout.getClientRects().length) again = closed;
      showHome();
      return;
    }
    again = undefined;
    // Opened from elsewhere (key T, « Éditer en 3D » of a duct): its family follows.
    const owner = familyOf(shown);
    last.set(owner, tools.find(tool => tool.key === tileOf(shown))!);
    if (owner !== family) showFamily(owner);
    showPanel();
  }
  function watch(side: HTMLElement) {
    const rail = side.querySelector<HTMLElement>('.route-rail');
    if (!rail || typeof MutationObserver === 'undefined') return;
    new MutationObserver(() => sync(side)).observe(rail, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    sync(side);
  }
  for (const button of layout.querySelectorAll<HTMLButtonElement>('[data-tool-family]')) button.onclick = () => {
    const next = button.dataset.toolFamily as ToolFamily;
    // The family already shown with its tool open: nothing to change (a drawing under way goes on).
    if (next === family && !open.hidden) return;
    showFamily(next);
    // The family's tool last used opens again; the first time, its row waits for a choice.
    const used = last.get(next);
    if (used) openTool(used);
    else showHome();
  };
  for (const tool of tools) {
    if (tool.kind === 'soon' || !visible(tool)) continue;
    home.querySelector<HTMLButtonElement>(`[data-tool-tile="${tool.key}"]`)!.onclick = () => openTool(tool);
  }
  /** The family's row with nothing open below (the tool open before leaves with its panel). */
  function showHome() {
    hint.hidden = false;
    open.hidden = true;
  }
  root.addEventListener(TOOLS_HOME, () => {
    again = undefined;
    showHome();
    open.firstElementChild?.dispatchEvent(new Event(TOOLS_HOME));
  });
  showFamily(family);
  return { showPanel, showHome };
}
