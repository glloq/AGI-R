import { spectrum, type Entity, type Room } from '../content/room';
import { roomSchema } from '../content/room-migrations';
import { describeError } from '../content/validation-messages';
import { kitAssetFits, kitAssetFor, kitAssetIds } from '../content/asset-kit';
import { kitAssets, offeredKitIds } from '../content/kit-catalog';
import { rotateEntity } from '../content/room-edit';
import { mountEntityFields, type Choice } from './entity-fields';

export function mountPlan(
  host: HTMLElement, read: () => Room | undefined, write: (room: Room) => void, report: (message: string) => void,
  textures: () => readonly Choice[] = () => [],
) {
  const canvas = host.querySelector<HTMLCanvasElement>('[data-plan]')!;
  const ctx = canvas.getContext('2d')!;
  const inspector = host.querySelector<HTMLFormElement>('[data-inspector]')!;
  const selection = inspector.querySelector<HTMLSelectElement>('select')!;
  const fields = [...inspector.querySelectorAll<HTMLInputElement>('input[data-coordinate]')];
  const weight = inspector.querySelector<HTMLInputElement>('[data-weight]')!;
  const weightLabel = inspector.querySelector<HTMLLabelElement>('[data-weight-label]')!;
  const optical = inspector.querySelector<HTMLSelectElement>('[data-spectrum]')!;
  const opticalLabel = inspector.querySelector<HTMLLabelElement>('[data-spectrum-label]')!;
  const spectrumNames = {
    red: 'Rouge', green: 'Vert', blue: 'Bleu', cyan: 'Cyan',
    magenta: 'Magenta', yellow: 'Jaune', white: 'Blanc',
  };
  const sizes = [...inspector.querySelectorAll<HTMLInputElement>('[data-size]')];
  const finish = inspector.querySelector<HTMLSelectElement>('[data-finish]')!;
  const color = inspector.querySelector<HTMLInputElement>('[data-color]')!;
  const kitModel = inspector.querySelector<HTMLSelectElement>('[data-kit-model]')!;
  const duplicate = inspector.querySelector<HTMLButtonElement>('[data-clone]')!;
  const remove = inspector.querySelector<HTMLButtonElement>('[data-delete]')!;
  const rotate = inspector.querySelector<HTMLButtonElement>('[data-rotate]')!;
  const extra = mountEntityFields(inspector, textures, () => (room?.entities ?? [])
    .filter(entity => entity.mechanism?.type === 'light').map(entity => ({ id: entity.id, label: entity.label })), () => room?.memories ?? []);
  let room: Room | undefined;
  let originX = 0;
  let originZ = 0;
  let scale = 1;

  const snap = host.querySelector<HTMLSelectElement>('[data-snap]')!;
  let drag: {
    pointer: number;
    entity: Entity;
    start: { x: number; z: number };
    preview: Entity['position'];
    changed: boolean;
  } | undefined;

  function paint() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#14232d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!room) return;
    const footprints = room.entities.filter(entity => entity.position[1] + entity.size[1] / 2 > 0 && entity.id !== 'ceiling');
    const bounds = { left: -1, right: 1, front: -1, back: 1 };
    for (const { position: [x, , z], size: [w, , d] } of footprints) {
      bounds.left = Math.min(bounds.left, x - w / 2);
      bounds.right = Math.max(bounds.right, x + w / 2);
      bounds.front = Math.min(bounds.front, z - d / 2);
      bounds.back = Math.max(bounds.back, z + d / 2);
    }
    scale = Math.min((canvas.width - 24) / (bounds.right - bounds.left), (canvas.height - 24) / (bounds.back - bounds.front));
    originX = canvas.width / 2 - (bounds.left + bounds.right) * scale / 2;
    originZ = canvas.height / 2 - (bounds.front + bounds.back) * scale / 2;
    ctx.strokeStyle = '#203641';
    ctx.beginPath();
    const spacing = Math.max(12, scale / 2);
    for (let x = originX % spacing; x <= canvas.width; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
    }
    for (let y = originZ % spacing; y <= canvas.height; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
    }
    ctx.stroke();
    for (const entity of footprints) {
      const { id, color, size: [w, , d] } = entity;
      const [x, , z] = drag?.entity.id === id ? drag.preview : entity.position;
      const px = originX + (x - w / 2) * scale;
      const py = originZ + (z - d / 2) * scale;
      ctx.fillStyle = color;
      ctx.fillRect(px, py, w * scale, d * scale);
      if (id === selection.value) {
        ctx.strokeStyle = drag?.entity.id === id ? '#e6b77f' : '#fff';
        ctx.strokeRect(px, py, w * scale, d * scale);
      }
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(originX + room.spawn[0] * scale, originZ + room.spawn[2] * scale, 3, 0, 2 * Math.PI);
    ctx.fill();
  }

  function select() {
    const entity = room?.entities.find(item => item.id === selection.value);
    fields.forEach((field, i) => { field.value = entity ? String(entity.position[i]) : ''; });
    sizes.forEach((field, i) => { field.value = entity ? String(entity.size[i]) : ''; });
    finish.value = entity?.finish ?? '';
    color.value = entity?.color ?? '#000000';
    kitModel.replaceChildren();
    if (entity) {
      kitModel.add(new Option(`Automatique · ${kitAssets[kitAssetFor({ ...entity, model: undefined })].label}`, ''));
      for (const asset of kitAssetIds.filter(id => id === entity.model || offeredKitIds.includes(id))) {
        if (kitAssetFits(asset, entity.mechanism?.type)) kitModel.add(new Option(kitAssets[asset].label, asset));
      }
      kitModel.value = entity.model ?? '';
    }
    kitModel.disabled = !entity;
    duplicate.disabled = !entity || entity.mechanism?.type === 'socket';
    remove.disabled = !entity;
    rotate.disabled = !entity;
    extra.load(entity);
    const mechanism = entity?.mechanism;
    const configurable = mechanism?.type === 'push-block' || mechanism?.type === 'weight-plate';
    weight.disabled = weightLabel.hidden = !configurable;
    if (configurable) {
      const isBlock = mechanism.type === 'push-block';
      weightLabel.querySelector('span')!.textContent = isBlock ? 'Masse du bloc' : 'Seuil de la plaque';
      weight.max = isBlock ? '100' : '1000';
      weight.value = String(isBlock ? mechanism.weight : mechanism.threshold);
    }
    const hasSpectrum = mechanism?.type === 'optical-filter' || mechanism?.type === 'receiver';
    optical.disabled = optical.hidden = opticalLabel.hidden = !hasSpectrum;
    if (hasSpectrum) {
      optical.replaceChildren();
      if (mechanism.type === 'receiver') optical.add(new Option('Toutes les couleurs', ''));
      for (const band of spectrum.options) optical.add(new Option(spectrumNames[band], band));
      optical.value = mechanism.spectrum ?? '';
    }
    inspector.querySelector<HTMLButtonElement>('button')!.disabled = !entity;
    paint();
  }

  selection.onchange = select;
  function worldPoint(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width / rect.width - originX) / scale,
      z: ((event.clientY - rect.top) * canvas.height / rect.height - originZ) / scale,
    };
  }

  canvas.onpointerdown = event => {
    if (event.button !== 0 || drag) return;
    const point = worldPoint(event);
    const entity = room?.entities.slice().reverse().find(({ id, position: [x, y, z], size: [w, h, d] }) =>
      id !== 'ceiling' && y + h / 2 > 0 && Math.abs(x - point.x) <= w / 2 && Math.abs(z - point.z) <= d / 2,
    );
    if (!entity) return;
    selection.value = entity.id;
    select();
    canvas.focus({ preventScroll: true });
    drag = { pointer: event.pointerId, entity, start: point, preview: entity.position, changed: false };
    canvas.setPointerCapture(event.pointerId);
  };

  canvas.onpointermove = event => {
    if (!drag || drag.pointer !== event.pointerId) return;
    const point = worldPoint(event);
    const dx = point.x - drag.start.x;
    const dz = point.z - drag.start.z;
    if (!drag.changed && Math.hypot(dx, dz) * scale < 4) return;
    drag.changed = true;
    const spacing = Number(snap.value);
    const align = (value: number) => {
      const rounded = spacing ? Math.round(value / spacing) * spacing : value;
      return Math.max(-100, Math.min(100, Number(rounded.toFixed(3))));
    };
    const [x, y, z] = drag.entity.position;
    drag.preview = [align(x + dx), y, align(z + dz)];
    fields[0]!.value = String(drag.preview[0]);
    fields[2]!.value = String(drag.preview[2]);
    paint();
  };

  function moveEntity(id: string, position: Entity['position']) {
    const latest = read();
    if (!latest) return false;
    const revised = roomSchema.safeParse({ ...latest, entities: latest.entities.map(entity =>
      entity.id === id ? { ...entity, position } : entity,
    ) });
    if (!revised.success) {
      report(describeError(revised.error));
      return false;
    }
    write(revised.data);
    return true;
  }

  function endDrag(commit: boolean) {
    const current = drag;
    if (!current) return;
    drag = undefined;
    if (canvas.hasPointerCapture(current.pointer)) canvas.releasePointerCapture(current.pointer);
    if (commit && current.changed && current.preview.some((value, i) => value !== current.entity.position[i]) &&
        moveEntity(current.entity.id, current.preview)) return;
    select();
  }

  canvas.onpointerup = event => { if (event.pointerId === drag?.pointer) endDrag(true); };
  canvas.onpointercancel = event => { if (event.pointerId === drag?.pointer) endDrag(false); };
  canvas.onlostpointercapture = event => { if (event.pointerId === drag?.pointer) endDrag(false); };
  canvas.onkeydown = event => {
    if (event.key === 'Escape' && drag) {
      event.preventDefault();
      endDrag(false);
      return;
    }
    const entity = room?.entities.find(item => item.id === selection.value);
    if (!entity || drag) return;
    const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
    const dz = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
    if (!dx && !dz) return;
    event.preventDefault();
    const step = Number(snap.value) || 0.01;
    const [x, y, z] = entity.position;
    moveEntity(entity.id, [Number((x + dx * step).toFixed(3)), y, Number((z + dz * step).toFixed(3))]);
  };
  inspector.onsubmit = event => {
    event.preventDefault();
    const latest = read();
    const position = fields.map(field => field.valueAsNumber);
    if (!latest || !position.every(Number.isFinite)) return;
    const revised = roomSchema.safeParse({
      ...latest, entities: latest.entities.map(entity => {
        if (entity.id !== selection.value) return entity;
        entity = extra.apply({
          ...entity, size: sizes.map(field => field.valueAsNumber), color: color.value, finish: finish.value || undefined,
          model: kitModel.value || undefined,
        } as typeof entity);
        const mechanism = entity.mechanism;
        if (mechanism?.type === 'push-block') return { ...entity, position, mechanism: { ...mechanism, weight: weight.valueAsNumber } };
        if (mechanism?.type === 'weight-plate') return { ...entity, position, mechanism: { ...mechanism, threshold: weight.valueAsNumber } };
        if (mechanism?.type === 'optical-filter' || mechanism?.type === 'receiver') {
          return { ...entity, position, mechanism: { ...mechanism, spectrum: optical.value || undefined } };
        }
        return { ...entity, position };
      }),
    });
    if (revised.success) write(revised.data);
    else report(describeError(revised.error));
  };

  rotate.onclick = () => {
    const latest = read();
    if (!latest) return;
    const revised = roomSchema.safeParse({ ...latest, entities: latest.entities.map(entity =>
      entity.id === selection.value ? rotateEntity(entity, 1) : entity) });
    if (revised.success) write(revised.data);
    else report(describeError(revised.error));
  };

  duplicate.onclick = () => {
    const latest = read();
    const source = latest?.entities.find(entity => entity.id === selection.value);
    if (!latest || !source || source.mechanism?.type === 'socket') return;
    let serial = 1;
    const id = () => `${source.id.slice(0, 50)}-copy-${serial}`;
    while (latest.entities.some(entity => entity.id === id())) serial++;
    const result = roomSchema.safeParse({ ...latest, entities: [...latest.entities, {
      ...source, id: id(), position: [source.position[0] + 0.25, source.position[1], source.position[2] + 0.25],
    }] });
    if (result.success) {
      write(result.data);
      selection.value = id();
      select();
    } else report('Impossible de dupliquer cet élément à cet emplacement.');
  };

  remove.onclick = () => {
    const latest = read();
    if (!latest) return;
    const id = selection.value;
    if (latest.links.some(link => link.from === id || link.to === id) ||
        latest.entities.some(entity => (entity.mechanism?.type === 'socket' && entity.mechanism.item === id) ||
          (entity.mechanism?.type === 'printer' && entity.mechanism.sheet === id))) {
      report('Cet élément est encore référencé par un signal, un socle ou une imprimante.');
      return;
    }
    write({ ...latest, entities: latest.entities.filter(entity => entity.id !== id) });
  };

  return function refresh() {
    endDrag(false);
    room = read();
    const id = selection.value;
    selection.replaceChildren();
    for (const entity of room?.entities ?? []) selection.add(new Option(entity.label, entity.id));
    if (room?.entities.some(entity => entity.id === id)) selection.value = id;
    select();
  };
}
