import { chapterOf, LAB_GUIDE, ROLES_STEP, type GuideAtelier, type GuideStep } from '../content/lab-guide';
import { keyText } from '../core/keyboard';
import { TOOLS_HOME } from './route-tool';
import './lab-guide.css';

/**
 * The visit of the Lab (docs/247): the part explained stays lit, a card beside it. « Aide » plays
 * the chapter of the open atelier, then its shortcuts; « Tout le tuto » plays every chapter, opening
 * the ateliers one after the other. A modal window over the Lab: neither a click nor a key reaches
 * the level behind it. It presses only tabs, tools' tiles and fold buttons, and puts them back when it closes.
 */
const ATELIERS: Readonly<Record<GuideAtelier, string>> = {
  construire: '[data-atelier-build]', animer: '[data-animate-mode]', personnages: '[data-characters-mode]', orchestrer: '[data-automate-mode]',
  zia: '[data-terminals-mode]', meshs: '[data-meshes-mode]', sons: '[data-sounds-mode]',
};
/** Tabs a step may press, put back at the end. */
const TABS = '[data-left-tab][aria-selected="true"], [data-anim-tab][aria-selected="true"]';
const GAP = 14;
const EDGE = 5;
/** How long a part may take to come (an atelier loads on its first opening), then the card shows alone. */
const PART_WAIT = 4000;
const ATELIER_WAIT = 15_000;

interface Box { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

/** What is really seen of a part: cut by the window and by the panels that scroll it. */
function seen(element: Element): Box | undefined {
  if (!element.checkVisibility()) return undefined;
  const own = element.getBoundingClientRect();
  let box = { left: Math.max(own.left, 0), top: Math.max(own.top, 0), right: Math.min(own.right, innerWidth), bottom: Math.min(own.bottom, innerHeight) };
  for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowY === 'visible') continue;
    const cut = parent.getBoundingClientRect();
    box = { left: Math.max(box.left, cut.left), top: Math.max(box.top, cut.top), right: Math.min(box.right, cut.right), bottom: Math.min(box.bottom, cut.bottom) };
  }
  return box.right - box.left > 4 && box.bottom - box.top > 4 ? box : undefined;
}

function button(text: string, hook: string, act: () => void, className = '') {
  const made = document.createElement('button');
  made.type = 'button';
  made.textContent = text;
  made.className = className;
  made.dataset[hook] = '';
  made.onclick = act;
  return made;
}
const text = (tag: string, content: string, className = '') => Object.assign(document.createElement(tag), { textContent: content, className });
function pairs(rows: readonly (readonly [string, string])[]) {
  const list = document.createElement('dl');
  for (const [name, said] of rows) list.append(text('dt', name), text('dd', said));
  return list;
}

export function openLabGuide(shell: HTMLElement, robotCommands: () => void) {
  if (document.querySelector('[data-lab-guide]')) return;
  const find = (selector: string) => shell.querySelector<HTMLElement>(selector);
  const openAtelier = () => (Object.keys(ATELIERS) as GuideAtelier[]).find(name => find(ATELIERS[name])?.getAttribute('aria-pressed') === 'true') ?? 'construire';
  let whole = false;
  let at = LAB_GUIDE.indexOf(chapterOf(openAtelier()));
  let index = 0;
  let keysShown = false;
  let asked = 0;
  let boxes: Box[] = [];
  const pressedBefore = [...shell.querySelectorAll<HTMLElement>(TABS)];
  const unfolded = new Set<HTMLElement>();
  const toolOpen = () => find('[data-tool-tile][aria-pressed="true"]')?.dataset.toolTile;
  const toolBefore = toolOpen();
  /** The tool the visit opened itself. */
  let toolShown: string | undefined;
  let toolsUsed = false;
  /** Opens a tool of « Outils » (none: closes the one the visit opened), its family first. */
  function useTool(key: string | undefined) {
    if (!key) {
      if (toolShown) find('[data-left-tools]')?.dispatchEvent(new Event(TOOLS_HOME));
      toolShown = undefined;
      return;
    }
    find('[data-left-tab="tools"]')?.click();
    const tile = find(`[data-tool-tile="${key}"]`);
    if (!tile || toolOpen() === key) return;
    toolShown = key;
    toolsUsed = true;
    tile.click();
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'lab-guide';
  dialog.dataset.labGuide = '';
  dialog.tabIndex = -1;
  dialog.setAttribute('aria-label', 'Aide du Lab');
  const veil = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  veil.setAttribute('aria-hidden', 'true');
  const card = text('section', '', 'lab-guide-card');
  card.setAttribute('aria-live', 'polite');
  dialog.append(veil, card);

  const chapter = () => LAB_GUIDE[at]!;
  const lastStep = () => index === chapter().steps.length - 1;
  const partsOf = (step: GuideStep) => step.show.flatMap(selector => {
    const part = [...shell.querySelectorAll(selector)].map(seen).find(box => box);
    return part ? [part] : [];
  });
  const until = async (done: () => boolean, wait: number, token: number) => {
    for (const end = performance.now() + wait; !done() && performance.now() < end && token === asked;) await new Promise(next => setTimeout(next, 40));
    return token === asked;
  };

  /** Lights the parts and puts the card beside them; read again while open, since a panel may still be filling. */
  function place() {
    boxes = keysShown || dialog.dataset.waiting !== undefined ? [] : partsOf(chapter().steps[index]!);
    dialog.dataset.found = String(boxes.length);
    const holes = boxes.map(box => ({ x: box.left - EDGE, y: box.top - EDGE, width: box.right - box.left + 2 * EDGE, height: box.bottom - box.top + 2 * EDGE }));
    const shape = `M0 0H${innerWidth}V${innerHeight}H0Z${holes.map(hole => `M${hole.x} ${hole.y}v${hole.height}h${hole.width}v${-hole.height}Z`).join('')}`;
    if (veil.dataset.shape !== shape) {
      veil.dataset.shape = shape;
      veil.innerHTML = `<path fill-rule="evenodd" d="${shape}"/>${holes.map(hole => `<rect x="${hole.x}" y="${hole.y}" width="${hole.width}" height="${hole.height}" rx="7"/>`).join('')}`;
    }
    const { offsetWidth: width, offsetHeight: height } = card;
    const within = (value: number, size: number, room: number) => Math.max(8, Math.min(room - size - 8, value));
    let x = (innerWidth - width) / 2, y = (innerHeight - height) / 2;
    if (boxes.length) {
      const left = Math.min(...boxes.map(box => box.left)), top = Math.min(...boxes.map(box => box.top));
      const right = Math.max(...boxes.map(box => box.right)), bottom = Math.max(...boxes.map(box => box.bottom));
      if (right + GAP + width + 8 < innerWidth) [x, y] = [right + GAP, top];
      else if (left - GAP - width > 8) [x, y] = [left - GAP - width, top];
      else if (bottom + GAP + height + 8 < innerHeight) [x, y] = [left, bottom + GAP];
      else if (top - GAP - height > 8) [x, y] = [left, top - GAP - height];
      // A part as large as the page: over its foot.
      else y = innerHeight - height - 28;
    }
    card.style.left = `${Math.round(within(x, width, innerWidth))}px`;
    card.style.top = `${Math.round(within(y, height, innerHeight))}px`;
  }

  function draw() {
    const now = chapter(), step = now.steps[index]!;
    dialog.dataset.step = keysShown ? `${now.id}/raccourcis` : `${now.id}/${step.id}`;
    card.replaceChildren();
    if (keysShown) card.append(text('p', `Aide · ${now.title}`, 'lab-guide-where'), text('h2', 'Raccourcis'), pairs((now.keys ?? []).map(([keys, does]) => [keyText(keys).replace(/[[\]]/g, ''), does])));
    else {
      card.append(text('p', `${whole ? '' : 'Aide · '}${now.title} · ${index + 1} sur ${now.steps.length}`, 'lab-guide-where'), text('h2', step.title));
      if (index === 0 && now.role) card.append(text('p', now.role, 'lab-guide-role'));
      if (step.id === ROLES_STEP) card.append(pairs(LAB_GUIDE.flatMap(item => item.role ? [[item.title, item.role] as const] : [])));
      else card.append(text('p', step.text));
    }
    const end = whole ? at === LAB_GUIDE.length - 1 && lastStep() : keysShown;
    const back = button('Précédent', 'guideBack', () => go(-1));
    back.disabled = !keysShown && index === 0 && (!whole || at === 0);
    const next = button(end ? 'Terminer' : 'Suivant', 'guideNext', () => go(1), 'lab-guide-next');
    const row = text('div', '', 'lab-guide-row');
    row.append(back, next);
    if (!whole && !keysShown) row.append(button('Raccourcis', 'guideKeys', () => { keysShown = true; void show(); }));
    if (!end) row.append(button(whole ? 'Passer le tuto' : 'Fermer', 'guideClose', () => dialog.close(), 'lab-guide-quiet'));
    card.append(row);
    if (keysShown) {
      const more = text('div', '', 'lab-guide-row');
      more.append(button('Tout le tuto', 'guideAll', () => { whole = true; at = 0; index = 0; keysShown = false; void show(); }, 'lab-guide-quiet'),
        button('Commandes de R-01', 'guideRobot', () => { dialog.close(); robotCommands(); }, 'lab-guide-quiet'));
      card.append(more);
    }
    if (whole) {
      const chapters = text('div', '', 'lab-guide-chapters');
      for (const [i, item] of LAB_GUIDE.entries()) {
        const jump = button('', 'guideChapter', () => { at = i; index = 0; void show(); });
        jump.title = item.title;
        jump.setAttribute('aria-label', `Aller à : ${item.title}`);
        if (i === at) jump.setAttribute('aria-current', 'step');
        jump.toggleAttribute('data-done', i < at);
        chapters.append(jump);
      }
      card.append(chapters);
    }
    place();
    next.focus({ preventScroll: true });
  }

  /** Opens the atelier and the tab of the step, then lights it; a later request replaces this one. */
  async function show() {
    const token = ++asked;
    const step = chapter().steps[index]!;
    dialog.dataset.waiting = '';
    draw();
    if (!keysShown) {
      if (!step.tool) useTool(undefined);
      const atelier = chapter().atelier;
      if (openAtelier() !== atelier) {
        find(ATELIERS[atelier])?.click();
        if (!await until(() => openAtelier() === atelier, ATELIER_WAIT, token)) return;
      }
      for (const edge of shell.querySelectorAll<HTMLElement>('.panel-edge[aria-pressed="false"]')) if (edge.checkVisibility()) {
        unfolded.add(edge);
        edge.click();
      }
      if (step.tool) useTool(step.tool);
      if (step.open) {
        if (!await until(() => !!find(step.open!)?.checkVisibility(), PART_WAIT, token)) return;
        find(step.open)?.click();
      }
      if (step.show.length && !await until(() => partsOf(step).length === step.show.length, PART_WAIT, token)) return;
    }
    delete dialog.dataset.waiting;
    place();
  }

  function go(by: 1 | -1) {
    if (keysShown) {
      if (by > 0) return dialog.close();
      keysShown = false;
    } else if (by < 0 && index === 0) {
      if (!whole || at === 0) return;
      index = LAB_GUIDE[--at]!.steps.length - 1;
    } else if (by > 0 && lastStep()) {
      if (!whole) keysShown = true;
      else if (at === LAB_GUIDE.length - 1) return dialog.close();
      else { at++; index = 0; }
    } else index += by;
    void show();
  }

  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'ArrowRight') go(1);
    else if (event.key === 'ArrowLeft') go(-1);
    else return;
    event.preventDefault();
  });
  const follow = setInterval(place, 250);
  addEventListener('resize', place);
  dialog.addEventListener('close', () => {
    asked++;
    clearInterval(follow);
    removeEventListener('resize', place);
    dialog.remove();
    if (toolsUsed) useTool(toolBefore);
    for (const tab of pressedBefore) if (tab.isConnected && tab.getAttribute('aria-selected') !== 'true') tab.click();
    for (const edge of unfolded) if (edge.isConnected && edge.getAttribute('aria-pressed') === 'true') edge.click();
    // The whole visit ends where a level begins.
    if (whole && openAtelier() !== 'construire') find(ATELIERS.construire)?.click();
  });
  document.body.append(dialog);
  dialog.showModal();
  void show();
}
