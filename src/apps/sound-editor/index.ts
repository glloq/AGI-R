import { CUES, cueForSignal, type Cue } from '../../audio/cues';
import { SoundPlayer } from '../../audio/sound-player';
import { planBounds, singleRoomPlan } from '../../content/floor-plan';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan } from '../../content/floor-plan-storeys';
import type { Entity, Room } from '../../content/room';
import { button, el, field } from '../dom';
import { roomBounds } from '../editor-camera-bar';
import { soundEnabled } from '../layout';
import { drawPlan } from '../plan/render';
import { fitView, toScreen } from '../plan/view';
import './sound-editor.css';

interface SoundEditorHost {
  readonly host: HTMLElement;
  readonly editor: {
    readonly document: Room | undefined;
    readonly selection: Entity | undefined;
    readonly editing: boolean;
    select(id: string): void;
    onChange(listener: () => void): () => void;
  };
}

const labels: Record<Cue, string> = {
  click: 'Clic', 'door-open': 'Ouverture', 'door-close': 'Fermeture', unlock: 'Déverrouillage',
  success: 'Validation', error: 'Erreur', thud: 'Choc', insert: 'Insertion', lift: 'Levage',
  detect: 'Détection', shutter: 'Obturateur', lamp: 'Lampe', hop: 'Saut', chime: 'Carillon',
};

function cuesOf(entity: Entity) {
  return [...new Set([cueForSignal(entity, true), cueForSignal(entity, false)])]
    .filter((cue): cue is Cue => cue !== undefined);
}

export function mountSoundEditor({ host, editor }: SoundEditorHost) {
  const dock = host.querySelector<HTMLElement>('[data-sound-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-sounds-mode]')!;
  const player = new SoundPlayer(() => soundEnabled());
  const library = el('div', { className: 'sound-list' });
  const sources = el('div', { className: 'sound-list sound-source-list' });
  const inspector = el('div', { className: 'sound-list' });
  const map = el('div', { className: 'sound-map' });
  const canvas = el('canvas', { ariaHidden: 'true' });
  const pins = el('div', { className: 'sound-pins' });
  const floors = el('select', { ariaLabel: 'Étage du plan sonore' });
  const level = el('input', { type: 'range', min: '0', max: '100', value: '100', ariaLabel: 'Volume de préécoute' });
  const status = el('output', { role: 'status' });
  let storey = 0;
  let previous: Room | undefined;
  let on = false;
  function listen(cue: Cue) {
    if (!soundEnabled()) {
      status.textContent = 'Le son est coupé dans les réglages.';
    } else if (player.play(cue, performance.now(), level.valueAsNumber / 100)) {
      status.textContent = `Préécoute · ${labels[cue]}`;
    }
  }

  for (const cue of CUES) library.append(button(labels[cue], () => listen(cue)));
  map.append(canvas, pins);
  dock.replaceChildren(
    el('aside', { className: 'sound-panel' }, el('h2', {}, 'Bibliothèque'), library),
    el('div', { className: 'sound-center' }, el('header', {}, el('h2', {}, 'Plan sonore'), floors), map),
    el('aside', { className: 'sound-panel sound-sources' },
      el('h2', {}, 'Sources'), sources,
      el('section', { className: 'sound-inspector' }, el('h2', {}, 'Préécoute'), inspector,
        field('Volume', level), button('Arrêter', () => { player.dispose(); status.textContent = ''; }), status)),
  );

  function draw() {
    const room = editor.document;
    if (!on || !room) return;
    if (previous !== room) {
      previous = room;
      storey = Math.min(storey, room.floorPlan ? storeyCount(room.floorPlan) - 1 : 0);
      floors.replaceChildren(...Array.from({ length: room.floorPlan ? storeyCount(room.floorPlan) : 1 }, (_, index) =>
        el('option', { value: String(index), textContent: storeyLabel(room.floorPlan ?? {}, index) })));
      floors.value = String(storey);
      floors.hidden = floors.options.length < 2;
    }
    const focused = document.activeElement;
    const focusedList = focused?.parentElement;
    const focusedId = focused instanceof HTMLElement ? focused.dataset.soundSource : undefined;
    const selected = editor.selection;
    const floorOf = (entity: Entity) => {
      const plan = room.floorPlan;
      if (!plan) return 0;
      for (let index = storeyCount(plan) - 1; index > 0; index--) {
        if (entity.position[1] >= storeyElevation(plan, index)) return index;
      }
      return 0;
    };
    const entries = room.entities.filter(entity => cuesOf(entity).length > 0);
    sources.replaceChildren(...entries.map(entity => {
      const row = button(entity.label ?? entity.id, () => {
        storey = floorOf(entity);
        floors.value = String(storey);
        editor.select(entity.id);
      });
      row.dataset.soundSource = entity.id;
      row.setAttribute('aria-pressed', String(entity.id === selected?.id));
      return row;
    }));
    if (!entries.length) sources.textContent = 'Aucun mécanisme sonore.';
    inspector.replaceChildren(...(selected ? cuesOf(selected).map(cue => button(labels[cue], () => listen(cue))) : []));
    if (!inspector.childElementCount) inspector.textContent = 'Sélectionnez une source pour écouter ses sons.';

    const size = { width: map.clientWidth, height: map.clientHeight };
    if (!size.width || !size.height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(size.width * ratio);
    canvas.height = Math.round(size.height * ratio);
    ctx.scale(ratio, ratio);
    const plan = room.floorPlan ? storeyPlan(room.floorPlan, storey) : undefined;
    const bounds = roomBounds(room);
    const [x, , z] = Number.isFinite(bounds.width) ? bounds.centre : room.spawn;
    const width = Number.isFinite(bounds.width) ? Math.max(1, bounds.width) : 6;
    const depth = Number.isFinite(bounds.depth) ? Math.max(1, bounds.depth) : 5;
    const footprint = { x: x - width / 2, z: z - depth / 2, width, depth };
    const fallback = singleRoomPlan();
    const geometry = plan?.rooms.length ? plan : { ...fallback, rooms: [{ ...fallback.rooms[0]!, ...footprint, label: room.title }] };
    const view = fitView(size, planBounds(geometry));
    drawPlan(ctx, size, view, geometry, { step: 1 });
    pins.replaceChildren(...entries.filter(entity => floorOf(entity) === storey).map(entity => {
      const [x, y] = toScreen(view, size, entity.position[0], entity.position[2]);
      const name = entity.label ?? entity.id;
      const pin = button('♪', () => editor.select(entity.id), name);
      pin.dataset.soundSource = entity.id;
      pin.setAttribute('aria-label', name);
      pin.setAttribute('aria-pressed', String(entity.id === selected?.id));
      pin.style.left = `${x}px`;
      pin.style.top = `${y}px`;
      return pin;
    }));
    if (focusedId && (focusedList === pins || focusedList === sources)) {
      [...focusedList.querySelectorAll<HTMLButtonElement>('button')]
        .find(control => control.dataset.soundSource === focusedId)?.focus({ preventScroll: true });
    }
  }

  floors.onchange = () => { storey = Number(floors.value); draw(); };
  const observer = new ResizeObserver(draw);
  function setOn(value: boolean) {
    if (value === on) return;
    on = value;
    dock.hidden = !on;
    toggle.setAttribute('aria-pressed', String(on));
    if (on) {
      observer.observe(map);
      draw();
    } else {
      observer.disconnect();
      player.dispose();
      status.textContent = '';
    }
  }
  const unsubscribe = editor.onChange(() => {
    if (!editor.editing) setOn(false);
    else draw();
  });
  return { setOn, toggle: () => setOn(!on), dispose() { setOn(false); unsubscribe(); } };
}

export type SoundEditor = ReturnType<typeof mountSoundEditor>;
