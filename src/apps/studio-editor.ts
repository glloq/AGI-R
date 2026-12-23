import { hiddenEntries } from '../content/catalog-sections';
import { insertPrefab, prefabLibrary } from '../content/prefabs';
import { describeError } from '../content/validation-messages';
import { createClosedRoom } from '../content/room-builder';
import { ports, type Room } from '../content/room';
import { roomSchema } from '../content/room-migrations';
import { kitAssets } from '../content/kit-catalog';
import { createPiece, socketCompanion } from '../content/pieces';
import { mountPlan } from './studio-plan';
import { collidersMarkup, displayBehaviourMarkup, entityFieldsMarkup, type Choice } from './entity-fields';

export const editorMarkup = `
    <aside class="panel studio-shelf">
      <h2>Construction</h2>
      <form data-builder>
        <label>Nom <input name="title" value="Nouvel atelier" maxlength="80" required></label>
        <label>Largeur (m) <input name="width" type="number" min="2" max="12" step="0.1" value="4" required></label>
        <label>Profondeur (m) <input name="depth" type="number" min="2" max="12" step="0.1" value="4" required></label>
        <label>Hauteur (m) <input name="height" type="number" min="2" max="4" step="0.1" value="2.4" required></label>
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
          <option value="ai-console">Terminal de ZIA</option>
          <option value="floppy">Disquette</option>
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
        ${collidersMarkup}
        ${entityFieldsMarkup}
        ${displayBehaviourMarkup}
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

  const piece = host.querySelector<HTMLSelectElement>('[data-piece]')!;
  const kitPieces = host.querySelector<HTMLOptGroupElement>('[data-kit-pieces]')!;
  for (const [asset, info] of Object.entries(kitAssets)) {
    if ('decor' in info && info.decor && asset !== 'block') kitPieces.append(new Option(info.label, `kit:${asset}`));
  }
  host.querySelector<HTMLButtonElement>('[data-add]')!.onclick = () => {
    const next = read();
    if (!next) return;
    const added = createPiece(next, piece.value);
    // A socket comes with its object when the room has none (lot ACT-1).
    const companion = socketCompanion(next, added, added.position[0] + 0.4, added.position[2]);
    update({ ...next, entities: [...next.entities, added, ...companion ? [companion] : []] });
  };
  const prefabForm = host.querySelector<HTMLFormElement>('[data-prefab]')!;
  const prefabSelection = prefabForm.elements.namedItem('prefab') as HTMLSelectElement;
  for (const [key, prefab] of Object.entries(prefabLibrary)) {
    if (hiddenEntries.includes(`prefab:${key}`)) continue;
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
