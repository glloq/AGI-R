import { mountCatalog } from './studio-catalog';
import { mountStudioTools } from './studio-tools';
import { mountObjectPanel } from './object-panel';
import { mountFloorPlan } from './floor-plan-dialog';
import { applyFloorPlan, floorPlanRoom } from '../content/floor-plan';
import { mountSceneTree } from './scene-tree';
import { inferParents } from '../content/hierarchy';
import { mountLightingPanel } from './lighting-panel';
import { buildTemplate, roomTemplates, type TemplateId } from '../content/room-templates';
import { imagePicker } from './image-picker';
import { describeError } from '../content/validation-messages';
import { mountSandboxEditor } from './sandbox-editor';
import type { Room } from '../content/room';
import type { EditLight } from '../rendering/view';
import type { startSession } from './session';

/** What the Lab gives its editing tools: its session, its rebuild, its title and guide. */
export interface LabEditingHost {
  readonly host: HTMLElement;
  readonly stage: HTMLElement;
  session(): ReturnType<typeof startSession>;
  active(): boolean;
  rebuild(room: Room, editable: boolean): void;
  readonly editLight: { get(): EditLight; set(mode: EditLight): void };
  /** A room made here (model, floor plan) keeps its own title and guide when played. */
  authored(room: { id: string; guide: string }): void;
}

/**
 * The Lab's editing tools (docs/20): the 3D editor, inspector, catalogue, scene tree, lighting,
 * floor plan and room models. Their code loads when the editor is first needed, not to play
 * (docs/32 § 9, N2); their markup is in the page from the start (studio-markup.ts).
 */
export function mountLabEditing(lab: LabEditingHost) {
  const { host, stage } = lab;
  const title = host.querySelector('h1')!;
  const guide = host.querySelector<HTMLElement>('[data-guide]')!;
  const toast = host.querySelector<HTMLElement>('[data-toast]')!;
  const editor = mountSandboxEditor(host, stage, host.querySelector<HTMLButtonElement>('[data-edit-mode]')!, {
    session: lab.session,
    rebuild: lab.rebuild,
  });
  const tools = mountStudioTools(stage, editor, lab.session);
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  // Play: only the game view and the header (without « Plan » and « Éclairage », which edit the
  // room); edit: catalogue, view and inspector.
  const syncMode = () => {
    shell.dataset.mode = editor.editing ? 'edit' : 'play';
    if (editor.editing) toast.hidden = true;
    else lightingPanel.close();
  };
  const modeWatch = new MutationObserver(syncMode);
  modeWatch.observe(host.querySelector('[data-edit-mode]')!, { attributes: true, attributeFilter: ['aria-pressed'] });
  host.querySelector<HTMLButtonElement>('[data-tool-link]')!.onclick = () => tools.arm('link');
  // « Éclairage » : the ambience and every light of the room, editable at once (floating panel).
  const lightingPanel = mountLightingPanel(host, editor, host.querySelector<HTMLButtonElement>('[data-open-lighting]')!, {
    get: lab.editLight.get,
    set: mode => {
      lab.editLight.set(mode);
      if (lab.active() && editor.editing) lab.session().edit.lightingView(mode);
    },
  });
  // Left panel, second tab: the scene as an assembly tree (links made with K or « Lier »).
  const sceneTreePanel = mountSceneTree(host.querySelector<HTMLElement>('[data-scene-tree]')!, editor, () => {
    const room = editor.document;
    if (!room) return;
    const linked = inferParents(room);
    const count = linked.entities.filter((entity, index) => entity.parent !== room.entities[index]!.parent).length;
    if (count && editor.commit(linked)) editor.report(`${count} objet(s) liés à ce qui les porte.`);
    else if (!count) editor.report('Tous les objets en contact sont déjà liés.');
  }, part => void settings.focusLight(part), () => {
    // The robot row: the next click on the floor in the view places its start.
    editor.select(undefined);
    tools.arm('spawn');
  });
  // « Niveau » : nothing selected, the inspector shows the room's settings (shown if hidden).
  host.querySelector<HTMLButtonElement>('[data-open-level]')!.onclick = () => {
    editor.select(undefined);
    const inspector = host.querySelector<HTMLButtonElement>('[data-toggle-panel="right"]')!;
    if (inspector.getAttribute('aria-pressed') !== 'true') inspector.click();
    requestAnimationFrame(() => host.querySelector<HTMLElement>('[data-object-settings] section')?.scrollIntoView({ block: 'start' }));
  };
  // Right panel: settings of the selection adapted to its type, or of the room.
  const settings = mountObjectPanel(host.querySelector<HTMLElement>('[data-object-settings]')!, editor, { openPlan: () => floorPlan.open(), arm: kind => tools.arm(kind) });
  // Catalogue: drag into the view (surface-aware preview), or click to drop at the view centre.
  let dragged: string | undefined;
  const catalog = mountCatalog(host, {
    dragStart: value => { dragged = value; },
    dragEnd: () => { dragged = undefined; tools.clear(); },
    add: value => {
      if (!editor.editing) {
        editor.report('Passez en « Éditer » pour ajouter des éléments.');
        return;
      }
      const rect = stage.getBoundingClientRect();
      tools.add(value, rect.left + rect.width / 2, rect.top + rect.height * 0.62);
    },
  });
  const drag = new AbortController();
  stage.addEventListener('dragover', event => {
    if (!dragged || !editor.editing) return;
    if (tools.preview(dragged, event.clientX, event.clientY)) event.preventDefault();
  }, { signal: drag.signal });
  stage.addEventListener('dragleave', () => tools.clear(), { signal: drag.signal });
  stage.addEventListener('drop', event => {
    if (!dragged || !editor.editing) return;
    event.preventDefault();
    tools.drop(dragged, event.clientX, event.clientY);
    dragged = undefined;
  }, { signal: drag.signal });

  /** Opens a room in the editor (a file, a draft from the 2D plan, a model, a floor plan). */
  async function edit(room: Room) {
    title.textContent = room.title;
    await editor.edit(room);
    syncMode();
  }

  // New room from a model: built, validated, then opened in edit mode.
  const newRoom = host.querySelector<HTMLFormElement>('[data-new-room-form]')!;
  // Room models are chosen by picture: a 3D thumbnail of each model, rendered when the form opens.
  const templatePicker = imagePicker(newRoom.querySelector<HTMLSelectElement>('select[name="template"]')!, () => undefined, undefined, true);
  templatePicker.refresh();
  const newRoomDialog = host.querySelector<HTMLDialogElement>('[data-new-room]')!;
  let templatePictures = false;
  const openNew = host.querySelector<HTMLButtonElement>('[data-open-new]')!;
  const renderTemplates = () => {
    if (templatePictures) return;
    templatePictures = true;
    void import('../rendering/thumbnails').then(({ renderThumbnails }) => renderThumbnails(
      Object.keys(roomTemplates).map(id => `template:${id}`), (value, url) => templatePicker.setPicture(value.slice(9), url), new AbortController().signal));
  };
  openNew.addEventListener('click', renderTemplates, { signal: drag.signal });
  newRoom.onsubmit = async event => {
    event.preventDefault();
    const values = new FormData(newRoom);
    try {
      const room = buildTemplate(String(values.get('template')) as TemplateId, {
        width: Number(values.get('width')), depth: Number(values.get('depth')), height: Number(values.get('height')),
      });
      newRoomDialog.close();
      guide.textContent = 'Nouvelle salle : glissez des éléments du catalogue dans la vue, réglez-les dans l’inspecteur, puis « Jouer ».';
      lab.authored({ id: room.id, guide: `${room.title} : salle créée dans le Studio.` });
      await edit(room);
    } catch (error) {
      host.querySelector('[data-edit-status]')!.textContent = describeError(error);
    }
  };

  // « Plan d’étage… » : rooms, walls and doors on a 2D plan; a new room, or the structure of the
  // room being edited rebuilt (its content stays).
  const floorPlan = mountFloorPlan(host, {
    current: () => (editor.editing ? editor.document : undefined),
    build: floorPlanRoom,
    create: async room => {
      guide.textContent = 'Plan d’étage : glissez des éléments du catalogue dans la vue (lumières comprises), réglez-les dans l’inspecteur, puis « Jouer ».';
      lab.authored({ id: room.id, guide: `${room.title} : salle construite depuis le plan d’étage.` });
      await edit(room);
    },
    apply: plan => {
      const room = editor.document;
      if (!room) return false;
      try {
        const done = editor.commitPlan(applyFloorPlan(room, plan));
        if (done) editor.report('Structure reconstruite depuis le plan d’étage (Ctrl+Z pour revenir).');
        return done;
      } catch (error) {
        editor.report(describeError(error));
        return false;
      }
    },
  });
  host.querySelector<HTMLButtonElement>('[data-open-floor-plan]')!.onclick = () => {
    newRoomDialog.close();
    floorPlan.open();
  };
  host.querySelector<HTMLButtonElement>('[data-new-room-close]')!.onclick = () => newRoomDialog.close();
  // Header « Plan » : edits the plan of the room being edited, or starts a new one.
  host.querySelector<HTMLButtonElement>('[data-open-plan]')!.onclick = () => floorPlan.open();

  return {
    editor,
    edit,
    syncMode,
    dispose() {
      modeWatch.disconnect();
      drag.abort();
      tools.dispose();
      lightingPanel.dispose();
      settings.dispose();
      sceneTreePanel.dispose();
      catalog.dispose();
      editor.dispose();
    },
  };
}

export type LabEditing = ReturnType<typeof mountLabEditing>;
