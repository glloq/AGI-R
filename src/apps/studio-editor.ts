import { insertPrefab, prefabLibrary } from '../content/prefabs';
import { describeError } from '../content/validation-messages';
import { createClosedRoom } from '../content/room-builder';
import { ports, roomSchema, type Room } from '../content/room';
import { kitAssets, type KitAssetId } from '../content/asset-kit';
import { mountPlan } from './studio-plan';
import { entityFieldsMarkup, type Choice } from './entity-fields';

export const editorMarkup = `
    <aside class="panel studio-shelf">
      <h2>Construction</h2>
      <form data-builder>
        <label>Nom <input name="title" value="Nouvel atelier" maxlength="80" required></label>
        <label>Largeur (m) <input name="width" type="number" min="2" max="6" step="0.1" value="4" required></label>
        <label>Profondeur (m) <input name="depth" type="number" min="2" max="6" step="0.1" value="4" required></label>
        <label>Hauteur (m) <input name="height" type="number" min="2" max="3" step="0.1" value="2.4" required></label>
        <button type="submit">Créer la salle fermée</button>
      </form>
      <div class="actions">
        <label for="plan-piece">Élément</label><select id="plan-piece" data-piece>
          <option value="block">Bloc solide</option>
          <option value="switch">Interrupteur</option>
          <option value="lamp">Voyant</option>
          <option value="door">Porte verticale</option>
          <option value="portable">Objet à saisir</option>
          <option value="portable-mirror">Miroir à saisir</option>
          <option value="ramp">Rampe</option>
          <option value="lift">Ascenseur automatique</option>
          <option value="ceiling-light">Plafonnier commandable</option>
          <option value="spot-light">Spot à ombre</option>
          <option value="light-sensor">Capteur de lumière</option>
          <option value="decal">Marquage peint</option>
          <option value="surfaced-block">Bloc à matériau</option>
          <optgroup label="Décor low poly" data-kit-pieces></optgroup>
        </select>
        <button type="button" data-add>Ajouter un élément</button>
        <button type="button" data-undo>Annuler</button>
        <button type="button" data-redo>Rétablir</button>
      </div>
      <form data-prefab>
        <label for="studio-prefab">Prefab</label><select id="studio-prefab" name="prefab"></select>
        <label>Origine X (m) <input name="x" type="number" step="any" min="-100" max="100" value="0.5" required></label>
        <label>Origine Y (m) <input name="y" type="number" step="any" min="-100" max="100" value="0" required></label>
        <label>Origine Z (m) <input name="z" type="number" step="any" min="-100" max="100" value="-0.5" required></label>
        <button type="submit">Insérer le prefab câblé ou décoratif</button>
      </form>
    </aside>
    <section class="panel studio-map" data-plan-panel>
      <div class="studio-plan-heading">
        <h2>Plan de la salle</h2>
        <label for="plan-snap">Accrochage</label>
        <select id="plan-snap" data-snap>
          <option value="0.25">25 cm</option>
          <option value="0.1">10 cm</option>
          <option value="0">Libre</option>
        </select>
      </div>
      <canvas data-plan width="640" height="320" tabindex="0" aria-label="Plan du dessus de la salle. Glisser un objet ou utiliser les flèches pour le déplacer."></canvas>
    </section>
    <aside class="panel studio-properties">
      <h2>Inspecteur</h2>
      <form data-inspector>
        <label for="plan-entity">Entité</label><select id="plan-entity" name="entity"></select>
        <label>X (m) <input data-coordinate type="number" min="-100" max="100" step="any" required></label>
        <label>Y (m) <input data-coordinate type="number" min="-100" max="100" step="any" required></label>
        <label>Z (m) <input data-coordinate type="number" min="-100" max="100" step="any" required></label>
        <label data-weight-label hidden><span></span>
          <input data-weight type="number" min="0.001" max="1000" step="any" disabled required>
        </label>
        <label for="plan-spectrum" data-spectrum-label hidden>Spectre lumineux</label>
        <select id="plan-spectrum" data-spectrum hidden disabled></select>
        <div class="studio-dimensions">
          <label>Largeur de l’objet <input data-size type="number" min="0.001" max="100" step="any" required></label>
          <label>Hauteur de l’objet <input data-size type="number" min="0.001" max="100" step="any" required></label>
          <label>Profondeur de l’objet <input data-size type="number" min="0.001" max="100" step="any" required></label>
        </div>
        <label>Finition <select data-finish><option value="">Unie</option><option value="industrial-wall">Panneaux industriels</option></select></label>
        <label>Modèle low poly <select data-kit-model></select></label>
        <label>Couleur <input data-color type="color"></label>
        ${entityFieldsMarkup}
        <button type="submit">Appliquer les paramètres</button>
        <div class="actions"><button type="button" data-rotate title="Quart de tour autour de la verticale : la boîte de collision reste exacte">Tourner ¼</button><button type="button" data-clone>Dupliquer</button><button type="button" data-delete>Supprimer</button></div>
      </form>
      <h2>Signaux</h2>
      <form data-connect>
        <label for="plan-from">Source</label><select id="plan-from" name="from"></select>
        <label for="plan-to">Destination</label><select id="plan-to" name="to"></select>
        <button type="submit">Relier les signaux</button>
      </form>
      <label for="studio-link">Connexion existante</label>
      <select id="studio-link" data-existing-links></select>
      <button type="button" data-unlink>Déconnecter</button>
      <p data-edit-result role="status"></p>
    </aside>
`;

export function mountEditor(host: HTMLElement, input: HTMLTextAreaElement, textures: () => readonly Choice[] = () => []) {
  const editResult = host.querySelector<HTMLElement>('[data-edit-result]')!;
  const connect = host.querySelector<HTMLFormElement>('[data-connect]')!;
  const sources = connect.elements.namedItem('from') as HTMLSelectElement;
  const destinations = connect.elements.namedItem('to') as HTMLSelectElement;
  const undo = host.querySelector<HTMLButtonElement>('[data-undo]')!;
  const redo = host.querySelector<HTMLButtonElement>('[data-redo]')!;
  const existing = host.querySelector<HTMLSelectElement>('[data-existing-links]')!;
  const unlink = host.querySelector<HTMLButtonElement>('[data-unlink]')!;
  const past: string[] = [];
  const future: string[] = [];

  function read() {
    try {
      return roomSchema.parse(JSON.parse(input.value));
    } catch {
      return undefined;
    }
  }

  function replace(text: string) {
    if (input.value === text) return;
    past.push(input.value);
    if (past.length > 50) past.shift();
    future.length = 0;
    input.value = text;
    refreshEditor();
  }

  function write(next: Room) {
    replace(JSON.stringify(next, null, 2));
    editResult.textContent = 'Salle modifiée. Cliquez sur « Jouer ici » pour l’essayer.';
  }

  const refreshPlan = mountPlan(host, read, write, message => { editResult.textContent = message; }, textures);
  function refreshEditor() {
    refreshPlan();
    const next = read();
    sources.replaceChildren();
    destinations.replaceChildren();
    for (const entity of next?.entities ?? []) {
      if (!entity.mechanism) continue;
      const descriptor = ports[entity.mechanism.type];
      if (descriptor.output) sources.add(new Option(entity.label, entity.id));
      for (const [name, type] of Object.entries(descriptor.inputs ?? {})) {
        if (!next?.links.some(link => link.to === entity.id && link.input === name)) {
          destinations.add(new Option(`${entity.label} / ${name} (${type})`, `${entity.id}/${name}`));
        }
      }
    }
    existing.replaceChildren();
    for (const [index, link] of (next?.links ?? []).entries()) {
      existing.add(new Option(`${link.from} → ${link.to} / ${link.input}`, String(index)));
    }
    unlink.disabled = !existing.options.length;
    undo.disabled = !past.length;
    redo.disabled = !future.length;
  }

  function update(candidate: unknown) {
    const parsed = roomSchema.safeParse(candidate);
    if (parsed.success) write(parsed.data);
    else editResult.textContent = describeError(parsed.error);
  }

  unlink.onclick = () => {
    const next = read();
    const index = existing.selectedIndex;
    if (next && index >= 0) write({ ...next, links: next.links.filter((_, i) => i !== index) });
  };

  undo.onclick = () => {
    const previous = past.pop();
    if (previous === undefined) return;
    future.push(input.value);
    input.value = previous;
    refreshEditor();
  };
  redo.onclick = () => {
    const next = future.pop();
    if (next === undefined) return;
    past.push(input.value);
    input.value = next;
    refreshEditor();
  };
  input.oninput = () => {
    past.length = future.length = 0;
    refreshEditor();
  };
  const builder = host.querySelector<HTMLFormElement>('[data-builder]')!;
  builder.onsubmit = event => {
    event.preventDefault();
    const values = new FormData(builder);
    try {
      write(createClosedRoom('studio-room', String(values.get('title')), {
        width: Number(values.get('width')), depth: Number(values.get('depth')), height: Number(values.get('height')),
      }));
    } catch (error) {
      editResult.textContent = describeError(error);
    }
  };

  const pieces = {
    block: { label: 'Bloc', solid: true },
    portable: { label: 'Objet à saisir', solid: false, grippable: true },
    'portable-mirror': { label: 'Miroir à saisir', solid: false, grippable: true, mechanism: { type: 'mirror', axis: 'y' } },
    switch: { label: 'Interrupteur', solid: false, mechanism: { type: 'switch', initial: false } },
    lamp: { label: 'Voyant', solid: false, mechanism: { type: 'lamp' } },
    door: { label: 'Porte verticale', solid: true, mechanism: { type: 'door', travel: [0, 0.9, 0] } },
    ramp: { label: 'Rampe', solid: false, shape: 'ramp', slope: '-z', size: [0.8, 0.3, 1.4], y: 0.15 },
    lift: { label: 'Ascenseur', solid: true, size: [0.8, 0.06, 0.8], y: 0.03,
      mechanism: { type: 'elevator', mode: 'auto', travel: 0.8, speed: 0.4, dwell: 2 } },
    'ceiling-light': { label: 'Plafonnier', solid: false, size: [0.8, 0.08, 0.4], y: 2.3,
      mechanism: { type: 'light', kind: 'point', style: 'ceiling', intensity: 4, range: 4 } },
    'spot-light': { label: 'Spot à ombre', solid: false, size: [0.2, 0.2, 0.3], y: 1.1,
      mechanism: { type: 'light', kind: 'spot', style: 'spot', intensity: 6, range: 6, angle: 0.5, pitch: -0.1, shadows: true } },
    'light-sensor': { label: 'Capteur de lumière', solid: false, size: [0.18, 0.12, 0.18], y: 0.06,
      mechanism: { type: 'light-sensor', robotLamp: true } },
    decal: { label: 'Marquage', solid: false, size: [0.4, 0.4, 0.01], y: 0.6,
      mechanism: { type: 'decal', facing: '+z', content: 'symbol', symbol: 'arrow', clue: false, reveal: 'always' } },
    'surfaced-block': { label: 'Bloc à matériau', solid: true, size: [0.6, 0.6, 0.6], y: 0.3,
      surface: { material: 'brick' } },
  } as const;
  const piece = host.querySelector<HTMLSelectElement>('[data-piece]')!;
  const kitPieces = host.querySelector<HTMLOptGroupElement>('[data-kit-pieces]')!;
  for (const [asset, info] of Object.entries(kitAssets)) {
    if ('decor' in info && info.decor && asset !== 'block') kitPieces.append(new Option(info.label, `kit:${asset}`));
  }
  const raised: Partial<Record<KitAssetId, number>> = { vent: 1.4, girder: 2.1 };
  host.querySelector<HTMLButtonElement>('[data-add]')!.onclick = () => {
    const next = read();
    if (!next) return;
    if (piece.value.startsWith('kit:')) {
      const asset = piece.value.slice(4) as KitAssetId;
      const info = kitAssets[asset];
      let serial = 1;
      while (next.entities.some(entity => entity.id === `${asset}-${serial}`)) serial++;
      const y = raised[asset] ?? info.size[1] / 2;
      update({ ...next, entities: [...next.entities, {
        id: `${asset}-${serial}`, label: info.label, position: [0.6, y, -0.6], size: [...info.size],
        color: '#7d8f99', solid: raised[asset] === undefined, model: asset,
      }] });
      return;
    }
    const kind = piece.value as keyof typeof pieces;
    let index = 1;
    while (next.entities.some(entity => entity.id === `${kind}-${index}`)) index++;
    const chosen = pieces[kind] as (typeof pieces)[typeof kind] & { size?: readonly number[]; y?: number };
    const size = chosen.size ? [...chosen.size] : kind === 'portable-mirror' ? [0.18, 0.22, 0.035]
      : kind === 'portable' ? [0.08, 0.08, 0.08]
        : kind === 'door' ? [0.65, 0.8, 0.15] : [0.22, 0.22, 0.22];
    const y = chosen.y ?? (kind === 'portable' || kind === 'portable-mirror' ? size[1]! / 2 : 0.4);
    const { size: _size, y: _y, ...definition } = chosen;
    void _size;
    void _y;
    update({ ...next, entities: [...next.entities, {
      ...definition, id: `${kind}-${index}`, position: [0.6, y, -0.6],
      size, color: kind === 'portable-mirror' ? '#75aea9' : '#d8a45f',
    }] });
  };
  const prefabForm = host.querySelector<HTMLFormElement>('[data-prefab]')!;
  const prefabSelection = prefabForm.elements.namedItem('prefab') as HTMLSelectElement;
  for (const [key, prefab] of Object.entries(prefabLibrary)) {
    prefabSelection.add(new Option(prefab.label, key));
  }
  prefabForm.onsubmit = event => {
    event.preventDefault();
    const next = read();
    if (!next) return;
    const values = new FormData(prefabForm);
    try {
      write(insertPrefab(next, prefabSelection.value, [
        Number(values.get('x')), Number(values.get('y')), Number(values.get('z')),
      ]));
    } catch (error) {
      editResult.textContent = describeError(error);
    }
  };
  connect.onsubmit = event => {
    event.preventDefault();
    const next = read();
    const [to, input] = destinations.value.split('/');
    if (!next || !sources.value || !to || !input) return;
    update({ ...next, links: [...next.links, { from: sources.value, to, input }] });
  };
  refreshEditor();

  return { replace, refresh: refreshEditor };
}
