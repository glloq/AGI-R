import { createFloatingWindow } from '../floating-window';
import { primitiveDefaults, primitives, type PrimitiveId } from '../../geometry/primitives';
import type { EditableMesh } from '../../geometry/mesh';
import { paramChoices, paramToggle } from '../../content/forms';
import { removeNodes } from '../../content/mesh-asset-edit';
import { button, h } from '../terminal-editor/dom';
import type { MeshEditorModel } from './model';

/**
 * The settings of a shape of the library, in a small window over the 3D view (greg, 2026-12-20,
 * docs/128): a click on a shape puts it in the view at once, each setting changes it live, « Valider »
 * keeps it, « Annuler » takes it away. The whole setting is one undo step after the addition. The
 * window lets go of the shape (kept as it is) as soon as the shape is changed by something else
 * (modelling, removal, another asset), so it never overwrites a hand-made change.
 */
export interface ShapeWindow {
  /** Adds this shape (with the values last used for it this visit) and opens its settings. */
  open(id: PrimitiveId): boolean;
  /** Keeps the shape as it is and closes. */
  close(): void;
  readonly root: HTMLElement;
}

export function mountShapeWindow(stage: HTMLElement, model: MeshEditorModel): ShapeWindow {
  const window = createFloatingWindow(stage, {
    key: 'mesh-shape', title: 'Forme', label: 'Réglages de la forme ajoutée', x: 30, y: 44,
    onClose: () => close(),
  });
  window.root.classList.add('mesh-shape-window');
  window.root.dataset.meshShapeWindow = '';
  /** Values last used per shape during this visit: the next one starts from them. */
  const used = new Map<PrimitiveId, Record<string, number>>();
  let current: { id: PrimitiveId; node: string; values: Record<string, number>; mesh: EditableMesh; key: string } | undefined;
  let serial = 0;
  /** A change of the window's own (the listener below lets it through). */
  let busy = false;

  function close() {
    if (current) model.seal();
    current = undefined;
    window.show(false);
  }

  function cancel() {
    if (!current) return;
    const { node, id } = current;
    current = undefined;
    window.show(false);
    model.seal();
    model.apply(`Retirer ${primitives[id].label}`, asset => ({ asset: removeNodes(asset, [node]), message: `${primitives[id].label} retiré.` }));
  }

  function set(key: string, value: number) {
    if (!current) return;
    current.values[key] = value;
    used.set(current.id, { ...current.values });
    busy = true;
    try {
      const mesh = model.reshape(current.node, current.id, current.values, current.key);
      if (mesh && current) current.mesh = mesh;
    } finally {
      busy = false;
    }
  }

  function field(id: PrimitiveId, param: (typeof primitives)[PrimitiveId]['params'][number], value: number) {
    // The words and boxes of the inspector of Construire (docs/139): no number to guess.
    const choices = paramChoices(param);
    if (choices) {
      const select = h('select', {}, ...choices.words.map((word, index) => new Option(word, String(param.min + index))));
      select.value = String(Math.round(value));
      select.dataset.meshParam = param.key;
      select.onchange = () => set(param.key, Number(select.value));
      return h('label', { className: 'mesh-shape-choice' }, h('span', { textContent: choices.label }), select);
    }
    if (paramToggle(id, param)) {
      const box = h('input', { type: 'checkbox', checked: value >= 0.5 });
      box.dataset.meshParam = param.key;
      box.onchange = () => set(param.key, box.checked ? 1 : 0);
      return h('label', { className: 'mesh-shape-toggle' }, box, h('span', { textContent: param.label }));
    }
    const attributes = { min: String(param.min), max: String(param.max), step: String(param.step) };
    const slider = h('input', { type: 'range', ...attributes, value: String(value) });
    const number = h('input', { type: 'number', ...attributes, value: String(value) });
    slider.setAttribute('aria-label', `${param.label} (curseur)`);
    number.setAttribute('aria-label', param.label);
    number.dataset.meshParam = param.key;
    slider.dataset.meshParamSlider = param.key;
    const clamp = (raw: number) => Math.min(param.max, Math.max(param.min, Number.isFinite(raw) ? raw : param.value));
    slider.oninput = () => { number.value = slider.value; set(param.key, clamp(Number(slider.value))); };
    number.onchange = () => {
      const next = clamp(Number(number.value));
      number.value = slider.value = String(next);
      set(param.key, next);
    };
    return h('label', { className: 'mesh-shape-field' }, h('span', { textContent: param.label }), slider, number);
  }

  let openedAt = 0;
  function open(id: PrimitiveId) {
    // The second click of a double-click on the same shape adds nothing more.
    if (current?.id === id && performance.now() - openedAt < 450) return true;
    // A shape still being set is kept as it is: the new one starts its own setting.
    close();
    const spec = primitives[id];
    const values = { ...primitiveDefaults(id), ...used.get(id) };
    if (!model.addPrimitive(id, values)) return false;
    const node = model.selection.active;
    const mesh = node ? model.asset.nodes.find(item => item.id === node)?.mesh : undefined;
    if (!node || !mesh) return true;
    current = { id, node, values, mesh, key: `shape-window:${++serial}` };
    openedAt = performance.now();
    window.title.textContent = spec.label;
    const ok = button('Valider', () => close(), 'Garder la forme avec ces réglages (Entrée)', { meshAddPrimitive: '' });
    ok.className = 'primary';
    const undo = button('Annuler', () => cancel(), 'Retirer la forme ajoutée (Échap)', { meshShapeCancel: '' });
    window.body.replaceChildren(
      h('p', { className: 'mesh-shape-hint', textContent: 'La forme est déjà dans la vue : réglez-la, elle change en direct.' }),
      ...spec.params.map(param => field(id, param, values[param.key] ?? param.value)),
      h('div', { className: 'mesh-shape-actions' }, undo, ok));
    window.show(true);
    window.root.querySelector<HTMLInputElement>('input[type="range"]')?.focus();
    return true;
  }

  // Enter keeps the shape, Escape takes it away (the window keeps its keys from the view).
  window.root.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !(event.target as HTMLElement).closest('button')) {
      (event.target as HTMLElement).dispatchEvent(new Event('change'));
      close();
      event.preventDefault();
    } else if (event.key === 'Escape') {
      cancel();
      event.preventDefault();
    }
  });

  // Changed by something else (modelling, removal, undo, another asset): the window lets it go.
  model.on(reason => {
    if (!current || busy) return;
    if (reason === 'document' || model.mode !== 'assemble') { close(); return; }
    const mesh = model.asset.nodes.find(item => item.id === current!.node)?.mesh;
    if (mesh !== current.mesh) close();
  });

  return { open, close, root: window.root };
}
