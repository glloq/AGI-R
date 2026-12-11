import { TOOL_GROUPS, railSelector } from './route-tool';

/*
 * The « Outils » tab of the left panel (lot OU-1, greg 2026-12-11, questions 300 to 307): the guided
 * tools that build a level (routes, displays, speakers and cameras, platforms, objects and their
 * sockets), apart from the catalogue of raw objects and assemblies. Its home is a grid of named
 * tiles by group; a tile opens the tool's panel (the rail of the route tool, its models and the list
 * of the room), with « ← Tous les outils » to come back.
 */

const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

export function mountToolsTab(root: HTMLElement, panel: () => HTMLElement | undefined) {
  const home = document.createElement('div');
  home.className = 'tools-home';
  home.dataset.toolsHome = '';
  home.innerHTML = `<p class="tools-help">Un outil pose, relie et règle pour vous, puis liste ce qu’il a fait dans la salle. Les objets bruts restent dans le Catalogue.</p>${TOOL_GROUPS.map(group => `
    <section class="tools-group"><h4>${escape(group.label)}</h4><div class="tools-grid">${group.tools.map(tool => tool.kind === 'soon'
      ? `<button type="button" class="tools-tile tools-soon" data-tool-tile="${tool.key}" disabled title="Bientôt : ${escape(tool.help)}">${tool.picture}<span>${escape(tool.name)}</span><small>bientôt</small></button>`
      : `<button type="button" class="tools-tile" data-tool-tile="${tool.key}" title="${escape(tool.name)} : ${escape(tool.help)}">${tool.picture}<span>${escape(tool.name)}</span></button>`).join('')}</div></section>`).join('')}`;
  const open = document.createElement('div');
  open.className = 'tools-open';
  open.dataset.toolsOpen = '';
  open.hidden = true;
  const back = document.createElement('button');
  back.type = 'button';
  back.className = 'tools-back';
  back.dataset.toolsBack = '';
  back.textContent = '← Tous les outils';
  back.onclick = () => showHome();
  open.append(back);
  root.append(home, open);

  /** The panel of the tools (the route tool's side), or a hint without the editor (tests). */
  function attach() {
    if (open.childElementCount > 1) return open.lastElementChild as HTMLElement;
    const side = panel();
    if (side) {
      open.append(side);
      return side;
    }
    const hint = document.createElement('p');
    hint.className = 'hint';
    hint.textContent = 'Passez en « Éditer » pour utiliser les outils.';
    open.append(hint);
    return undefined;
  }
  function showPanel() {
    attach();
    home.hidden = true;
    open.hidden = false;
  }
  function showHome() {
    home.hidden = false;
    open.hidden = true;
  }
  for (const group of TOOL_GROUPS) for (const tool of group.tools) {
    if (tool.kind === 'soon') continue;
    home.querySelector<HTMLButtonElement>(`[data-tool-tile="${tool.key}"]`)!.onclick = () => {
      const side = attach();
      showPanel();
      side?.querySelector<HTMLButtonElement>(railSelector(tool))?.click();
    };
  }
  return { showPanel, showHome };
}
