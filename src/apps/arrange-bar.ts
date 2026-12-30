import './arrange-bar.css';
import type { Entity } from '../content/room';
import { replaceChoices, replaceRefusal, valueOf, withReplaced, type ReplaceChoice } from '../runtime/replace-object';
import { overlapping } from '../runtime/placement';
import { isShell, tidy, tidyUnits, withPlaces, type TidyMode } from '../runtime/tidy-objects';
import { createFloatingWindow } from './floating-window';
import type { mountSandboxEditor } from './sandbox-editor';
import type { startSession } from './session';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

const PICTURES: Record<TidyMode, string> = {
  spread: '<svg viewBox="0 0 22 16" aria-hidden="true"><path d="M0 4h4v8H0zM9 4h4v8H9zM18 4h4v8h-4z"/></svg>',
  pack: '<svg viewBox="0 0 22 16" aria-hidden="true"><path d="M3 4h5v8H3zM8.7 4h5v8h-5zM14.4 4h5v8h-5z"/></svg>',
};
/** Tiles shown before a search narrows them. */
const SHOWN = 80;

/**
 * docs/233 (greg, 2026-12-29: « une ui et ux très simple d'utilisation »): « À égale
 * distance », « Côte à côte » and « Remplacer… » appear under the view once several objects are
 * chosen; « Remplacer… » alone, in the inspector, for one. Maj + drag chooses with a frame.
 */
export function mountArrangeBar(stage: HTMLElement, inspector: HTMLElement, editor: Editor, session: () => Session) {
  const controller = new AbortController();
  const { signal } = controller;
  const bar = document.createElement('div');
  bar.className = 'arrange-bar';
  bar.dataset.arrangeBar = '';
  bar.hidden = true;
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'Ranger la sélection');
  const count = document.createElement('strong');
  const button = (text: string, title: string, key: string, picture = '') => {
    const made = document.createElement('button');
    made.type = 'button';
    made.title = title;
    made.dataset.arrange = key;
    made.innerHTML = picture;
    made.append(text);
    return made;
  };
  const spread = button('À égale distance', 'Le premier et le dernier restent en place, les autres se rangent entre eux', 'spread', PICTURES.spread);
  const pack = button('Côte à côte', 'Les uns contre les autres, à partir du premier', 'pack', PICTURES.pack);
  const swap = button('Remplacer…', 'Mettre un autre objet à la même place : ses liens et sa logique restent', 'replace');
  bar.append(count, spread, pack, swap);
  stage.append(bar);
  bar.addEventListener('pointerdown', event => event.stopPropagation());

  const single = button('Remplacer…', swap.title, 'replace-one');
  single.classList.add('replace-open');
  single.hidden = true;
  // On the line of the kind, before the way to Meshs.
  inspector.parentElement!.append(single);

  const chosen = (): Entity[] => {
    const room = editor.document;
    if (!room || !editor.editing) return [];
    const ids = new Set(editor.selectedIds);
    return room.entities.filter(entity => ids.has(entity.id));
  };
  const loose = () => {
    const room = editor.document;
    return room ? tidyUnits(room, editor.selectedIds) : [];
  };

  // ---- In a line -----------------------------------------------------------------------------
  const outlines = (mode: TidyMode | undefined) => {
    const room = editor.document;
    if (!room || !mode) return session().edit.guides([]);
    const { boxes, reason } = tidy(room, editor.selectedIds, mode);
    const color = reason ? [0.9, 0.35, 0.25] as const : [0.3, 0.85, 1] as const;
    session().edit.guides(boxes.map(({ min, max }) => {
      const x = [min[0], max[0]], y = [min[1], max[1]], z = [min[2], max[2]];
      const points: number[] = [];
      for (const a of [0, 1]) for (const b of [0, 1]) {
        points.push(x[0]!, y[a]!, z[b]!, x[1]!, y[a]!, z[b]!, x[a]!, y[0]!, z[b]!, x[a]!, y[1]!, z[b]!, x[a]!, y[b]!, z[0]!, x[a]!, y[b]!, z[1]!);
      }
      return { points, color };
    }));
  };
  for (const [control, mode] of [[spread, 'spread'], [pack, 'pack']] as const) {
    control.addEventListener('pointerenter', () => outlines(mode));
    control.addEventListener('pointerleave', () => outlines(undefined));
    control.onclick = () => {
      const room = editor.document;
      if (!room) return;
      const ids = [...editor.selectedIds];
      const { places, reason } = tidy(room, ids, mode);
      outlines(undefined);
      if (reason) return editor.refuse(reason);
      if (!editor.movable) return editor.refuse('Un des objets est bloqué : « Bloquer le déplacement » le libère.');
      if (!editor.commit(withPlaces(room, places))) return;
      editor.selectGroup(ids);
      editor.report('Rangés (Ctrl+Z pour revenir).');
    };
  }

  // ---- Another object in its place --------------------------------------------------------------
  let replacing: { ids: string[]; room: NonNullable<Editor['document']>; shown: NonNullable<Editor['document']>; choices: ReplaceChoice[]; value: string } | undefined;
  let pictures: AbortController | undefined;
  let watcher: IntersectionObserver | undefined;
  let drawing: ReturnType<typeof setTimeout> | undefined;
  const stopPictures = () => {
    watcher?.disconnect();
    pictures?.abort();
    clearTimeout(drawing);
  };
  /** Draws the pictures of the tiles in sight, then those scrolled to; a word being typed draws nothing yet. */
  function watchPictures(images: ReadonlyMap<string, HTMLImageElement>) {
    stopPictures();
    const mine = (pictures = new AbortController()).signal;
    const waiting = new Set<string>();
    let busy = false;
    const draw = async () => {
      if (busy) return;
      busy = true;
      const { renderThumbnails } = await import('../rendering/thumbnails');
      while (waiting.size && !mine.aborted) {
        const values = [...waiting];
        waiting.clear();
        await renderThumbnails(values, (value, url) => { const image = images.get(value); if (image) image.src = url; }, mine);
      }
      busy = false;
    };
    const values = new Map<Element, string>([...images].map(([value, image]) => [image, value]));
    watcher = new IntersectionObserver(entries => {
      for (const { isIntersecting, target } of entries) if (isIntersecting) {
        waiting.add(values.get(target)!);
        watcher?.unobserve(target);
      }
      if (!waiting.size) return;
      clearTimeout(drawing);
      drawing = setTimeout(() => void draw(), 150);
    }, { root: list });
    for (const image of images.values()) watcher.observe(image);
  }
  const close = () => {
    replacing = undefined;
    stopPictures();
    window_.show(false);
  };
  const window_ = createFloatingWindow(stage, { key: 'replace', title: 'Remplacer', label: 'Remplacer un objet', x: 16, y: 56, onClose: close });
  const search = document.createElement('input');
  search.type = 'search';
  search.className = 'replace-search';
  search.placeholder = 'Chercher un autre objet…';
  search.setAttribute('aria-label', 'Chercher un autre objet');
  const list = document.createElement('div');
  list.className = 'replace-list';
  const note = document.createElement('p');
  note.className = 'hint';
  note.textContent = 'Un clic essaie l’objet à sa place. Sa logique ne change pas.';
  window_.body.append(note, search, list);
  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  function tiles() {
    if (!replacing) return;
    const state = replacing;
    const query = plain(search.value.trim());
    const old = state.room.entities.find(entity => entity.id === state.ids[0])!;
    const near = state.choices.filter(choice => choice.near);
    const found = query ? state.choices.filter(choice => plain(choice.label).includes(query)) : near.length ? near : state.choices;
    const own = { value: '', label: `${old.label} (d’origine)`, near: true };
    const shown = [own, ...found.slice(0, SHOWN)];
    const images = new Map<string, HTMLImageElement>();
    list.replaceChildren(...shown.map(choice => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.dataset.replaceWith = choice.value;
      tile.setAttribute('aria-pressed', String(choice.value === state.value));
      tile.title = choice.label;
      const image = document.createElement('img');
      image.alt = '';
      images.set(choice.value || valueOf(old), image);
      const caption = document.createElement('span');
      caption.textContent = choice.value ? choice.label : 'D’origine';
      tile.append(image, caption);
      tile.onclick = () => attempt(choice);
      return tile;
    }));
    if (query && !found.length) list.append(Object.assign(document.createElement('p'), { className: 'hint replace-none', textContent: 'Aucun objet de ce nom ne peut aller à cette place.' }));
    watchPictures(images);
  }
  /** Always from the object the window opened on: trying ten of them loses nothing. */
  function attempt(choice: ReplaceChoice) {
    if (!replacing) return;
    const state = replacing;
    const { room, done } = choice.value ? withReplaced(state.room, state.ids, choice.value) : { room: state.room, done: state.ids };
    if (!done.length || !editor.commit(room, state.ids[0])) return;
    state.value = choice.value;
    state.shown = editor.document!;
    editor.selectGroup(state.ids);
    const now = editor.document!;
    if (state.ids.some(id => { const item = now.entities.find(entity => entity.id === id); return item && overlapping(now, item); })) {
      editor.report(state.ids.length > 1 ? 'Ils se chevauchent, car ils sont plus larges : « Côte à côte » les écarte.' : 'Il touche ce qui l’entoure : déplacez-le un peu.');
    } else editor.report(done.length < state.ids.length ? `${done.length} objets remplacés sur ${state.ids.length}.` : 'Remplacé, liens et logique gardés (Ctrl+Z pour revenir).');
    for (const tile of list.querySelectorAll<HTMLButtonElement>('button')) tile.setAttribute('aria-pressed', String(tile.dataset.replaceWith === choice.value));
  }
  function open() {
    const room = editor.document;
    // What stands on a chosen object is not replaced with it.
    const heads = new Set(loose().flatMap(unit => unit.ids));
    const all = chosen();
    const items = all.length > 1 ? all.filter(item => heads.has(item.id)) : all;
    if (!room || !items.length) return;
    const refusal = items.map(replaceRefusal).find(Boolean) ?? (items.some(item => item.assembly) ? 'Un assemblage se change pièce par pièce : double-cliquez sur la pièce à remplacer.' : undefined);
    if (refusal && items.length > 1) return editor.refuse(refusal);
    replacing = { ids: items.map(item => item.id), room, shown: room, choices: replaceChoices(room, items), value: '' };
    window_.title.textContent = items.length > 1 ? `Remplacer ${items.length} objets` : `Remplacer « ${items[0]!.label} »`;
    search.value = '';
    if (items.length !== all.length) editor.selectGroup(replacing.ids);
    window_.show(true);
    tiles();
  }
  search.oninput = tiles;
  swap.onclick = open;
  single.onclick = open;

  // ---- A frame drawn with Maj ----------------------------------------------------------------
  const frame = document.createElement('div');
  frame.className = 'arrange-frame';
  frame.hidden = true;
  document.body.append(frame);
  let framing: { pointer: number; x: number; y: number; moved: boolean; down: PointerEvent } | undefined;
  let replaying = false;
  const host = stage.parentElement ?? stage;
  host.addEventListener('pointerdown', event => {
    if (replaying || framing || !editor.editing || !event.shiftKey || event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
    if (event.target.dataset.editTool && event.target.dataset.editTool !== 'select') return;
    if (stage.closest('.studio-shell')?.matches('[data-animate], [data-automate], [data-terminals]')) return;
    event.stopImmediatePropagation();
    event.preventDefault();
    event.target.focus();
    event.target.setPointerCapture(event.pointerId);
    framing = { pointer: event.pointerId, x: event.clientX, y: event.clientY, moved: false, down: event };
  }, { capture: true, signal });
  host.addEventListener('pointermove', event => {
    if (!framing || event.pointerId !== framing.pointer) return;
    event.stopImmediatePropagation();
    if (!framing.moved && Math.hypot(event.clientX - framing.x, event.clientY - framing.y) < 6) return;
    framing.moved = true;
    frame.hidden = false;
    frame.style.left = `${Math.min(framing.x, event.clientX)}px`;
    frame.style.top = `${Math.min(framing.y, event.clientY)}px`;
    frame.style.width = `${Math.abs(event.clientX - framing.x)}px`;
    frame.style.height = `${Math.abs(event.clientY - framing.y)}px`;
  }, { capture: true, signal });
  const end = (event: PointerEvent) => {
    if (!framing || event.pointerId !== framing.pointer) return;
    event.stopImmediatePropagation();
    const { x, y, moved, down } = framing;
    framing = undefined;
    frame.hidden = true;
    const canvas = event.target as HTMLCanvasElement;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (event.type === 'pointercancel') return;
    if (!moved) {
      // A plain Maj + click: the editor adds or removes the object, as before.
      replaying = true;
      for (const type of ['pointerdown', 'pointerup']) canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: down.pointerId, clientX: x, clientY: y, button: 0, shiftKey: true }));
      replaying = false;
      return;
    }
    const room = editor.document;
    if (!room) return;
    const left = Math.min(x, event.clientX), right = Math.max(x, event.clientX), top = Math.min(y, event.clientY), bottom = Math.max(y, event.clientY);
    const edit = session().edit;
    const { origin, direction } = edit.ray((left + right) / 2, (top + bottom) / 2);
    const cut = edit.cutaway;
    const byId = new Map(room.entities.map(entity => [entity.id, entity]));
    const inside = room.entities.filter(entity => {
      // What stands on a piece of furniture goes with it.
      const under = entity.parent === undefined ? undefined : byId.get(entity.parent);
      if (under && !isShell(under)) return false;
      if (isShell(entity) || entity.mechanism?.type === 'zone' || editor.isHidden(entity.id) || editor.isZoneAway(entity.id) || cut.has(entity.id)) return false;
      if (entity.position.reduce((sum, value, k) => sum + (value - origin[k]!) * direction[k]!, 0) <= 0) return false;
      // Wholly in the frame: what it only cuts through stays out.
      return [-1, 1].every(i => [-1, 1].every(j => [-1, 1].every(k => {
        const [px, py] = edit.project([i, j, k].map((side, axis) => entity.position[axis]! + side * entity.size[axis]! / 2) as Vec3);
        return px >= left && px <= right && py >= top && py <= bottom;
      })));
    });
    const ids = [...new Set([...editor.selectedIds, ...inside.map(entity => entity.id)])];
    if (ids.length) editor.selectGroup(ids);
  };
  host.addEventListener('pointerup', end, { capture: true, signal });
  host.addEventListener('pointercancel', end, { capture: true, signal });

  function sync() {
    const items = chosen();
    const units = items.length > 1 ? loose() : [];
    bar.hidden = units.length < 2;
    count.textContent = `${units.length} objets`;
    single.hidden = items.length !== 1 || Boolean(replaceRefusal(items[0]!));
    // Another selection, or the level changed elsewhere: the window has nothing left to try on.
    if (replacing && (editor.document !== replacing.shown || replacing.ids.length !== items.length || !items.every(item => replacing!.ids.includes(item.id)))) close();
  }
  const stop = editor.onChange(sync);
  sync();
  return { dispose() { controller.abort(); stop(); stopPictures(); bar.remove(); single.remove(); frame.remove(); window_.root.remove(); } };
}
