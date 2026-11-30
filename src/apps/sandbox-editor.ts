import { ports, roomSchema, type Entity, type Room } from '../content/room';
import { rotateEntity } from '../content/room-edit';
import { createPiece, pieceOptions } from '../content/pieces';
import { describeError } from '../content/validation-messages';
import { hitHorizontal, pickEntity, snap } from '../runtime/editor-pick';
import { entityFieldsMarkup, mountEntityFields, type Choice } from './entity-fields';
import { download } from './layout';
import type { startSession } from './session';

type Session = ReturnType<typeof startSession>;
type Vec3 = [number, number, number];

export const sandboxEditorMarkup = `
    <section class="panel sandbox-editor" data-sandbox-editor hidden>
      <h2>Édition dans la vue 3D</h2>
      <p class="hint">Cliquez un objet pour le choisir, puis glissez-le pour le déplacer sur la grille. Glisser ailleurs tourne la vue.
        <kbd>R</kbd> quart de tour · <kbd>Suppr</kbd> supprimer · <kbd>Échap</kbd> désélectionner · flèches : déplacer d’un pas · <kbd>Ctrl</kbd>+<kbd>Z</kbd>/<kbd>Y</kbd>.</p>
      <div class="actions">
        <label>Élément <select data-edit-piece></select></label>
        <button type="button" data-edit-add>Ajouter au centre de la vue</button>
        <label>Grille <select data-edit-snap>
          <option value="0.25">25 cm</option><option value="1">1 m</option><option value="0.5">50 cm</option><option value="0.1">10 cm</option>
          <option value="0.05">5 cm</option><option value="0.01">1 cm</option><option value="0">Libre</option>
        </select></label>
        <label>Rotation <select data-edit-turn title="Le moteur ne reproduit que les quarts de tour (collisions AABB exactes) : les autres pas attendent les collisions orientées.">
          <option value="90">90°</option><option disabled>45° · collisions orientées requises</option><option disabled>15° · collisions orientées requises</option>
          <option disabled>5° · collisions orientées requises</option><option disabled>1° · collisions orientées requises</option>
        </select></label>
        <button type="button" data-edit-undo>Annuler</button>
        <button type="button" data-edit-redo>Rétablir</button>
      </div>
      <form data-edit-form>
        <label>Entité <select data-edit-entity></select></label>
        <label>Nom <input data-edit-label maxlength="80"></label>
        <div class="studio-dimensions">
          <label>X (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Y (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Z (m) <input data-edit-position type="number" step="any" min="-100" max="100"></label>
          <label>Largeur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
          <label>Hauteur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
          <label>Profondeur <input data-edit-size type="number" step="any" min="0.001" max="100"></label>
        </div>
        <label>Couleur <input data-edit-color type="color"></label>
        ${entityFieldsMarkup}
        <button type="submit">Appliquer à l’entité</button>
        <div class="actions">
          <button type="button" data-edit-rotate>Tourner ¼</button>
          <button type="button" data-edit-duplicate>Dupliquer</button>
          <button type="button" data-edit-delete>Supprimer</button>
          <button type="button" data-edit-center>Centrer la vue</button>
        </div>
      </form>
      <fieldset class="sandbox-links">
        <legend>Signaux</legend>
        <label>Source <select data-edit-from></select></label>
        <label>Destination <select data-edit-to></select></label>
        <button type="button" data-edit-link>Relier les signaux</button>
        <label>Connexion existante <select data-edit-links></select></label>
        <button type="button" data-edit-unlink>Déconnecter</button>
      </fieldset>
      <button type="button" data-edit-download>Télécharger la salle JSON</button>
      <p data-edit-message role="status"></p>
    </section>`;

export interface EditorHost {
  /** The running session (replaced by `rebuild`). */
  session(): Session;
  /** Replaces the session with this room; `editable` builds the edit view, paused. */
  rebuild(room: Room, editable: boolean): void;
}

/**
 * Sandbox edit mode (E1): the document is edited in the 3D view itself. The simulation is
 * paused; changes go through the room schema, then update the edit view in place (lighting
 * changes rebuild it). « Jouer » restarts the simulation from the edited document.
 */
export function mountSandboxEditor(root: HTMLElement, stage: HTMLElement, toggle: HTMLButtonElement, host: EditorHost) {
  const panel = root.querySelector<HTMLElement>('[data-sandbox-editor]')!;
  const q = <T extends Element>(selector: string) => panel.querySelector<T>(selector)!;
  const form = q<HTMLFormElement>('[data-edit-form]');
  const selection = q<HTMLSelectElement>('[data-edit-entity]');
  const label = q<HTMLInputElement>('[data-edit-label]');
  const positions = [...panel.querySelectorAll<HTMLInputElement>('[data-edit-position]')];
  const sizes = [...panel.querySelectorAll<HTMLInputElement>('[data-edit-size]')];
  const color = q<HTMLInputElement>('[data-edit-color]');
  const gridStep = q<HTMLSelectElement>('[data-edit-snap]');
  const message = q<HTMLElement>('[data-edit-message]');
  const undoButton = q<HTMLButtonElement>('[data-edit-undo]');
  const redoButton = q<HTMLButtonElement>('[data-edit-redo]');
  const piece = q<HTMLSelectElement>('[data-edit-piece]');
  const sources = q<HTMLSelectElement>('[data-edit-from]');
  const destinations = q<HTMLSelectElement>('[data-edit-to]');
  const existing = q<HTMLSelectElement>('[data-edit-links]');
  const unlink = q<HTMLButtonElement>('[data-edit-unlink]');
  for (const [value, text] of pieceOptions()) piece.add(new Option(text, value));
  let textures: Choice[] = [];
  const fields = mountEntityFields(form, () => textures, () => (draft?.entities ?? [])
    .filter(entity => entity.mechanism?.type === 'light').map(entity => ({ id: entity.id, label: entity.label })));

  let draft: Room | undefined;
  let selected: string | undefined;
  const past: Room[] = [];
  const future: Room[] = [];
  let drag: { pointer: number; id: string; offset: [number, number]; height: number; preview?: Vec3 } | undefined;
  const controller = new AbortController();
  const { signal } = controller;

  const entity = (id = selected) => draft?.entities.find(item => item.id === id);
  const editing = () => draft !== undefined;

  function roomCentre(room: Room): Vec3 {
    const xs = room.entities.flatMap(({ position, size }) => [position[0] - size[0] / 2, position[0] + size[0] / 2]);
    const zs = room.entities.flatMap(({ position, size }) => [position[2] - size[2] / 2, position[2] + size[2] / 2]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, 0.8, (Math.min(...zs) + Math.max(...zs)) / 2];
  }

  function showSelection() {
    const current = entity();
    host.session().edit.select(current ? { position: current.position, size: current.size } : undefined);
    selection.replaceChildren(new Option('— Aucune —', ''), ...(draft?.entities ?? []).map(item => new Option(item.label, item.id)));
    selection.value = current?.id ?? '';
    label.value = current?.label ?? '';
    positions.forEach((field, i) => { field.value = current ? String(current.position[i]) : ''; });
    sizes.forEach((field, i) => { field.value = current ? String(current.size[i]) : ''; });
    color.value = current?.color ?? '#000000';
    fields.load(current);
    for (const control of form.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')) control.disabled = !current;
    undoButton.disabled = !past.length;
    redoButton.disabled = !future.length;
    showLinks();
    stage.querySelector('canvas')?.setAttribute('data-edit-selection', current?.id ?? '');
  }

  /** Same wiring rules as the Studio: typed ports, one link per input. */
  function showLinks() {
    sources.replaceChildren();
    destinations.replaceChildren();
    for (const item of draft?.entities ?? []) {
      if (!item.mechanism) continue;
      const descriptor = ports[item.mechanism.type];
      if (descriptor.output) sources.add(new Option(item.label, item.id));
      for (const [name, type] of Object.entries(descriptor.inputs ?? {})) {
        if (!draft!.links.some(link => link.to === item.id && link.input === name)) {
          destinations.add(new Option(`${item.label} / ${name} (${type})`, `${item.id}/${name}`));
        }
      }
    }
    existing.replaceChildren(...(draft?.links ?? []).map((link, index) => new Option(`${link.from} → ${link.to} / ${link.input}`, String(index))));
    unlink.disabled = !existing.options.length;
  }

  function select(id: string | undefined) {
    selected = id;
    showSelection();
  }

  /** Lighting, battery and lights are built once per view: those changes need a new edit view. */
  function needsRebuild(before: Room, after: Room) {
    const lightIds = (room: Room) => room.entities.filter(item => item.mechanism?.type === 'light').map(item => JSON.stringify(item)).join();
    return JSON.stringify(before.lighting) !== JSON.stringify(after.lighting) || JSON.stringify(before.battery) !== JSON.stringify(after.battery) ||
      JSON.stringify(before.spawn) !== JSON.stringify(after.spawn) ||
      lightIds(before) !== lightIds(after);
  }

  function show(next: Room, previous: Room) {
    if (needsRebuild(previous, next)) {
      host.rebuild(next, true);
      host.session().edit.focus(roomCentre(next));
      return;
    }
    const edit = host.session().edit;
    const before = new Map(previous.entities.map(item => [item.id, JSON.stringify(item)]));
    const after = new Set(next.entities.map(item => item.id));
    for (const id of before.keys()) if (!after.has(id)) edit.remove(id);
    for (const item of next.entities) if (before.get(item.id) !== JSON.stringify(item)) edit.upsert(item);
  }

  /** Validates a candidate document; on success it becomes the draft (undoable). */
  function commit(candidate: unknown, keepSelection = selected) {
    if (!draft) return false;
    const parsed = roomSchema.safeParse(candidate);
    if (!parsed.success) {
      message.textContent = describeError(parsed.error);
      return false;
    }
    past.push(draft);
    if (past.length > 50) past.shift();
    future.length = 0;
    const previous = draft;
    draft = parsed.data;
    show(draft, previous);
    message.textContent = 'Salle modifiée. « Jouer » relance la simulation depuis cette version.';
    select(draft.entities.some(item => item.id === keepSelection) ? keepSelection : undefined);
    return true;
  }

  function replaceEntity(id: string, change: (item: Entity) => Entity) {
    if (!draft) return;
    commit({ ...draft, entities: draft.entities.map(item => item.id === id ? change(item) : item) });
  }

  function travel(previous: Room[], next: Room[]) {
    const target = previous.pop();
    if (!target || !draft) return;
    next.push(draft);
    const before = draft;
    draft = target;
    show(draft, before);
    select(draft.entities.some(item => item.id === selected) ? selected : undefined);
  }

  async function enter(start?: Room) {
    const room = structuredClone(start ?? host.session().world.room);
    host.rebuild(room, true);
    draft = room;
    past.length = future.length = 0;
    panel.hidden = false;
    toggle.textContent = 'Jouer';
    toggle.setAttribute('aria-pressed', 'true');
    host.session().edit.focus(roomCentre(room));
    message.textContent = 'Mode édition : simulation en pause.';
    select(undefined);
    const { listTextures } = await import('../loading/texture-store');
    textures = (await listTextures()).map(texture => ({ id: texture.id, label: texture.label }));
    if (editing()) fields.load(entity());
  }

  function leave(play = true) {
    const room = draft;
    draft = undefined;
    drag = undefined;
    selected = undefined;
    panel.hidden = true;
    toggle.textContent = 'Éditer';
    toggle.setAttribute('aria-pressed', 'false');
    if (play && room) host.rebuild(room, false);
  }

  toggle.onclick = () => { if (editing()) leave(); else void enter(); };

  // Pointer: capture phase on the stage, before the session's orbit handler on the canvas.
  stage.addEventListener('pointerdown', event => {
    if (!editing() || event.button !== 0 || !(event.target instanceof HTMLCanvasElement)) return;
    const session = host.session();
    const { origin, direction } = session.edit.ray(event.clientX, event.clientY);
    const hit = pickEntity(draft!, origin as Vec3, direction as Vec3);
    if (!hit) return;
    event.stopPropagation();
    event.preventDefault();
    event.target.focus();
    if (hit.id !== selected) {
      select(hit.id);
      return;
    }
    const point = hitHorizontal(origin as Vec3, direction as Vec3, hit.position[1]);
    if (!point) return;
    drag = { pointer: event.pointerId, id: hit.id, offset: [hit.position[0] - point[0], hit.position[2] - point[2]], height: hit.position[1] };
    event.target.setPointerCapture(event.pointerId);
  }, { capture: true, signal });

  stage.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.pointer) return;
    event.stopPropagation();
    const { origin, direction } = host.session().edit.ray(event.clientX, event.clientY);
    const point = hitHorizontal(origin as Vec3, direction as Vec3, drag.height);
    const current = entity(drag.id);
    if (!point || !current) return;
    const step = Number(gridStep.value);
    drag.preview = [snap(point[0] + drag.offset[0], step), drag.height, snap(point[2] + drag.offset[1], step)];
    host.session().edit.preview(drag.id, drag.preview);
    host.session().edit.select({ position: drag.preview, size: current.size });
    positions[0]!.value = String(drag.preview[0]);
    positions[2]!.value = String(drag.preview[2]);
  }, { capture: true, signal });

  const endDrag = (event: PointerEvent, keep: boolean) => {
    if (!drag || event.pointerId !== drag.pointer) return;
    event.stopPropagation();
    const { id, preview } = drag;
    drag = undefined;
    host.session().edit.preview(id);
    const current = entity(id);
    if (keep && preview && current && preview.some((value, i) => value !== current.position[i])) {
      replaceEntity(id, item => ({ ...item, position: preview }));
    } else showSelection();
  };
  stage.addEventListener('pointerup', event => endDrag(event, true), { capture: true, signal });
  stage.addEventListener('pointercancel', event => endDrag(event, false), { capture: true, signal });

  // Diagnostic for tests and tooling: where the selection appears on screen.
  stage.addEventListener('diagnostic', () => {
    const current = entity();
    const canvas = stage.querySelector('canvas');
    if (!canvas) return;
    if (!current) delete canvas.dataset.editAnchor;
    else canvas.dataset.editAnchor = host.session().edit.project(current.position).map(value => value.toFixed(0)).join(',');
  }, { signal });

  // Keyboard: capture on window so the paused session never sees edit shortcuts.
  window.addEventListener('keydown', event => {
    if (!editing() || (event.target !== document.body && !(event.target instanceof HTMLCanvasElement))) return;
    const key = event.key.toLowerCase();
    const current = entity();
    let handled = true;
    if ((event.ctrlKey || event.metaKey) && key === 'z') travel(past, future);
    else if ((event.ctrlKey || event.metaKey) && key === 'y') travel(future, past);
    else if (key === 'escape') select(undefined);
    else if (current && (key === 'delete' || key === 'backspace')) removeSelected();
    else if (current && key === 'r' && !event.repeat) replaceEntity(current.id, item => rotateEntity(item, 1));
    else if (current && key.startsWith('arrow')) {
      const step = Number(gridStep.value) || 0.01;
      const dx = Number(key === 'arrowright') - Number(key === 'arrowleft');
      const dz = Number(key === 'arrowdown') - Number(key === 'arrowup');
      const [x, y, z] = current.position;
      replaceEntity(current.id, item => ({ ...item, position: [snap(x + dx * step, 0.001), y, snap(z + dz * step, 0.001)] }));
    } else if (current && (key === 'pageup' || key === 'pagedown')) {
      const step = Number(gridStep.value) || 0.01;
      const [x, y, z] = current.position;
      replaceEntity(current.id, item => ({ ...item, position: [x, snap(y + (key === 'pageup' ? step : -step), 0.001), z] }));
    } else handled = false;
    if (handled) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, { capture: true, signal });

  function removeSelected() {
    const current = entity();
    if (!draft || !current) return;
    if (draft.links.some(link => link.from === current.id || link.to === current.id) ||
        draft.entities.some(item => item.mechanism?.type === 'socket' && item.mechanism.item === current.id) ||
        draft.entities.some(item => item.mechanism?.type === 'decal' && item.mechanism.light === current.id)) {
      message.textContent = 'Cet élément est encore référencé (signal, socle ou marquage) : retirez d’abord la référence.';
      return;
    }
    commit({ ...draft, entities: draft.entities.filter(item => item.id !== current.id) }, undefined);
  }

  selection.onchange = () => select(selection.value || undefined);
  form.onsubmit = event => {
    event.preventDefault();
    const current = entity();
    if (!current) return;
    const position = positions.map(field => field.valueAsNumber);
    const size = sizes.map(field => field.valueAsNumber);
    if (![...position, ...size].every(Number.isFinite)) {
      message.textContent = 'Position et dimensions doivent être des nombres.';
      return;
    }
    replaceEntity(current.id, item => fields.apply({ ...item, label: label.value.trim() || item.label, position, size, color: color.value } as Entity));
  };
  q<HTMLButtonElement>('[data-edit-rotate]').onclick = () => { if (selected) replaceEntity(selected, item => rotateEntity(item, 1)); };
  q<HTMLButtonElement>('[data-edit-delete]').onclick = removeSelected;
  q<HTMLButtonElement>('[data-edit-duplicate]').onclick = () => {
    const current = entity();
    if (!draft || !current || current.mechanism?.type === 'socket') return;
    let serial = 1;
    while (draft.entities.some(item => item.id === `${current.id.slice(0, 50)}-copy-${serial}`)) serial++;
    const id = `${current.id.slice(0, 50)}-copy-${serial}`;
    const [x, y, z] = current.position;
    commit({ ...draft, entities: [...draft.entities, { ...structuredClone(current), id, position: [x + 0.25, y, z + 0.25] }] }, id);
  };
  q<HTMLButtonElement>('[data-edit-center]').onclick = () => {
    const current = entity();
    if (!draft) return;
    const session = host.session();
    if (!current) {
      session.edit.focus(roomCentre(draft));
      return;
    }
    // Frame the object: aim at its top (from its centre the camera would start inside a solid),
    // from a distance that fits its size and a view looking down on it.
    const [x, y, z] = current.position;
    const span = Math.max(...current.size);
    session.edit.focus([x, y + current.size[1] / 2 + 0.12, z]);
    session.orbit = { yaw: session.orbit.yaw, pitch: 0.65, distance: Math.min(3, Math.max(1, 1.8 * span + 0.6)), tilt: 0 };
  };
  q<HTMLButtonElement>('[data-edit-add]').onclick = () => {
    if (!draft) return;
    const [x, , z] = roomCentre(draft);
    try {
      const created = createPiece(draft, piece.value, snap(x, 0.05), snap(z, 0.05));
      commit({ ...draft, entities: [...draft.entities, created] }, created.id);
    } catch (error) {
      message.textContent = describeError(error);
    }
  };
  q<HTMLButtonElement>('[data-edit-link]').onclick = () => {
    const [to, input] = destinations.value.split('/');
    if (draft && sources.value && to && input) commit({ ...draft, links: [...draft.links, { from: sources.value, to, input }] });
  };
  unlink.onclick = () => {
    const index = existing.selectedIndex;
    if (draft && index >= 0) commit({ ...draft, links: draft.links.filter((_, i) => i !== index) });
  };
  undoButton.onclick = () => travel(past, future);
  redoButton.onclick = () => travel(future, past);
  q<HTMLButtonElement>('[data-edit-download]').onclick = () => {
    if (draft) download(`${draft.id}.json`, JSON.stringify(draft, null, 2), 'application/json');
  };

  return {
    /** The edited document while editing (Studio export uses it rather than the paused world). */
    get document() { return draft; },
    get editing() { return editing(); },
    /** Grid step in metres (0 = free), shared with the Studio tools. */
    get grid() { return Number(gridStep.value); },
    /** Enters edit mode on a given room (a new room from a model) or on the running one. */
    edit(room?: Room) { return enter(room); },
    /** Validates and applies a whole document change (one undo step); selects `id` when given. */
    commit(candidate: unknown, id?: string) { return commit(candidate, id ?? selected); },
    select(id: string | undefined) { select(id); },
    report(text: string) { message.textContent = text; },
    get selection() { return entity(); },
    /** Leaves edit mode without restarting (scene change). */
    cancel() { leave(false); },
    dispose() { controller.abort(); },
  };
}
