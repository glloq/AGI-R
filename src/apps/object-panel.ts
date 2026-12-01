import { consoleFaces, faceIds, type FaceId } from '../content/console-faces';
import type { Entity, Mechanism, Room } from '../content/room';
import { resizeRoom, roomSize } from '../content/room-edit';
import { applyRoomStyle, roomStyles, type RoomStyleId } from '../content/room-styles';
import { artworkIds, artworkNames, frameStyles, type artworkIds as ArtworkIds } from '../content/surface-materials';
import { describeError } from '../content/validation-messages';
import type { mountSandboxEditor } from './sandbox-editor';
import { ambienceControls, type LightPart } from './lighting-panel';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Artwork = (typeof ArtworkIds)[number];

/** Readable names of mechanism fields edited by the generic section. */
const fieldNames: Record<string, string> = {
  initial: 'Allumé au départ', locked: 'Verrouillée', radians: 'Angle (rad)', blocksLight: 'Bloque la lumière', code: 'Code',
  axis: 'Axe', stops: 'Crans', threshold: 'Seuil', weight: 'Poids', seconds: 'Durée (s)', duration: 'Durée (s)', count: 'Nombre',
  target: 'Cible', tolerance: 'Tolérance', range: 'Portée (m)', controlled: 'Commandé par signal', robotLamp: 'Voit la lampe du robot',
  mode: 'Mode', speed: 'Vitesse', dwell: 'Pause (s)', phase: 'Phase', factor: 'Rapport', min: 'Minimum', max: 'Maximum',
  ticks: 'Délai (ticks)', reset: 'Réinitialisation', item: 'Objet attendu', minimum: 'Minimum', maximum: 'Maximum', facing: 'Orientation',
  color: 'Couleur', spectrum: 'Spectre', on: 'Allumée au départ', intensity: 'Intensité', angle: 'Angle', yaw: 'Lacet (rad)', pitch: 'Tangage (rad)',
};
/** Closed choices of the schema, shown as lists rather than free text. */
const fieldChoices: Record<string, readonly string[]> = {
  axis: ['x', 'y', 'z'], mode: ['signal', 'cycle', 'auto'], kind: ['point', 'spot'], style: ['bulb', 'ceiling', 'wall', 'floor', 'spot', 'strip'],
  facing: ['+x', '-x', '+y', '-y', '+z', '-z'], glyph: ['4', '7'],
};
/** Section heading by family: the right panel adapts to what is selected. */
const families: Record<string, string> = {
  switch: 'Interaction', lever: 'Interaction', crank: 'Interaction', 'timed-button': 'Interaction', counter: 'Interaction', door: 'Interaction',
  slider: 'Interaction', exit: 'Interaction', item: 'Interaction', socket: 'Interaction', 'push-block': 'Interaction', elevator: 'Interaction',
  plate: 'Capteur', 'weight-plate': 'Capteur', 'light-sensor': 'Capteur', receiver: 'Capteur', 'facing-sensor': 'Capteur', zone: 'Capteur',
  'photo-reader': 'Capteur', 'photo-clue': 'Indice', mirror: 'Optique', projector: 'Optique', 'optical-filter': 'Optique', gear: 'Transmission',
  lamp: 'Voyant', and: 'Logique', or: 'Logique', xor: 'Logique', not: 'Logique', latch: 'Logique', 'signal-timer': 'Logique',
  'tick-delay': 'Logique', sequence: 'Logique', threshold: 'Logique', 'angle-sum': 'Logique', 'angle-window': 'Logique',
  'boolean-select': 'Logique', 'angle-select': 'Logique',
};

/**
 * Right panel of AGI-R Studio: the settings of the selected object, adapted to its type —
 * displays (artwork and frame pictures, documents), lights (live preview), AGI-R consoles (face
 * pictures), floppies, terminals, interactions and sensors (typed fields), any mechanism as
 * validated JSON — and, with nothing selected, the room itself (size, ambient light, battery).
 * Every change goes through the editor: schema validation and one undo step.
 */
/** `openPlan`: opens « Plan d’étage… » on the room being edited (walls, floors and ceilings). */
export function mountObjectPanel(container: HTMLElement, editor: Editor, actions: { openPlan?: () => void; arm?: (tool: 'aim' | 'spawn') => void } = {}) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown = '';

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
    const node: HTMLElementTagNameMap[K] = document.createElement(tag);
    Object.assign(node, props);
    node.append(...children);
    return node;
  };
  const field = (label: string, control: HTMLElement) => el('label', {}, label, control);

  /** A slider's change waiting to be recorded (one undo step per gesture, not per pixel). */
  let pending: (() => void) | undefined;
  function flush() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const run = pending;
    pending = undefined;
    run?.();
  }

  /**
   * Replaces the selected entity (validated); `live` debounces so sliders preview smoothly. Any
   * other change first records the waiting slider value, so a quick second edit never loses it.
   */
  function update(id: string, change: (entity: Entity) => Entity, live = false) {
    const apply = () => {
      const room = editor.document;
      const target = room?.entities.find(entity => entity.id === id);
      if (!room || !target) return;
      editor.commit({ ...room, entities: room.entities.map(entity => entity.id === id ? change(entity) : entity) }, id);
    };
    if (live) {
      if (timer) clearTimeout(timer);
      pending = apply;
      timer = setTimeout(flush, 250);
      return;
    }
    flush();
    apply();
  }

  function tiles<T extends string>(values: readonly T[], selected: T | undefined, paint: (value: T) => HTMLElement, label: (value: T) => string, choose: (value: T) => void) {
    const grid = el('div', { className: 'settings-tiles' });
    for (const value of values) {
      const button = el('button', { type: 'button', title: label(value) }, paint(value), el('span', {}, label(value)));
      button.setAttribute('aria-pressed', String(value === selected));
      button.dataset.tile = value;
      button.onclick = () => {
        for (const other of grid.querySelectorAll('button')) other.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        choose(value);
      };
      grid.append(button);
    }
    return grid;
  }

  async function displaySection(entity: Entity, mechanism: Extract<Mechanism, { type: 'decal' }>) {
    const { paintArtwork, paintDocument } = await import('../rendering/surfaces/artworks');
    const section = el('section', {}, el('h3', {}, 'Affichage'));
    section.append(el('p', { className: 'hint' }, 'Choisissez une œuvre ou un document : l’objet change dans la vue.'));
    section.append(tiles(artworkIds, mechanism.content === 'artwork' ? mechanism.artwork : undefined,
      value => paintArtwork(value, [1.4, 1], 'none', 72), value => artworkNames[value],
      value => update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as typeof mechanism), content: 'artwork', artwork: value as Artwork } }))));
    section.append(el('h4', {}, 'Cadre'));
    section.append(tiles(frameStyles, mechanism.frame, value => paintArtwork(mechanism.artwork ?? 'landscape', [1.4, 1], value, 56),
      value => ({ none: 'Sans', thin: 'Fin', wood: 'Bois', metal: 'Métal', paper: 'Papier' })[value],
      value => update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as typeof mechanism), frame: value } }))));
    section.append(el('h4', {}, 'Document'));
    const title = el('input', { maxLength: 40, value: mechanism.document?.title ?? 'Note' });
    const lines = el('textarea', { rows: 6, value: mechanism.document?.lines.join('\n') ?? '' });
    const preview = el('div', { className: 'settings-preview' });
    const refresh = () => preview.replaceChildren(paintDocument({ title: title.value || 'Note', lines: lines.value.split('\n') }, [0.21, 0.297], 160));
    title.oninput = refresh;
    lines.oninput = refresh;
    refresh();
    const apply = el('button', { type: 'button' }, 'Afficher ce document');
    apply.onclick = () => update(entity.id, item => ({ ...item, mechanism: {
      ...(item.mechanism as typeof mechanism), content: 'document',
      document: { title: title.value.trim() || 'Note', lines: lines.value.split('\n').slice(0, 12).map(line => line.slice(0, 60)) },
    } }));
    section.append(field('Titre', title), field('Lignes (une par ligne, 12 au plus)', lines), preview, apply);
    const clue = el('input', { type: 'checkbox', checked: mechanism.clue });
    clue.onchange = () => update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as typeof mechanism), clue: clue.checked } }));
    section.append(el('label', { className: 'inline' }, clue, ' Indice nécessaire : jamais réduit ni masqué par la qualité graphique'));
    return section;
  }

  function lightSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'light' }>) {
    const section = el('section', {}, el('h3', {}, 'Éclairage'), el('p', { className: 'hint' }, 'Aperçu immédiat dans la vue. Un spot à ombre est fonctionnel (un par salle, actif dans tous les profils) ; une lampe ponctuelle à ombre dépend du budget du profil. Toutes les lumières : bouton « Éclairage ».'));
    const slider = (label: string, min: number, max: number, step: number, value: number, unit: (v: number) => string, change: (v: number) => Entity) => {
      const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
      const output = el('output', {}, unit(value));
      input.oninput = () => {
        output.textContent = unit(input.valueAsNumber);
        update(entity.id, () => change(input.valueAsNumber), true);
      };
      return el('label', { className: 'settings-slider' }, label, input, output);
    };
    const with_ = (patch: Partial<typeof mechanism>, extra: Partial<Entity> = {}) => (item: Entity) =>
      ({ ...item, ...extra, mechanism: { ...(item.mechanism as typeof mechanism), ...patch } }) as Entity;
    section.append(slider('Intensité', 0, 20, 0.5, mechanism.intensity, v => `${Math.round(v / 20 * 100)} %`, v => with_({ intensity: v })(editor.document!.entities.find(item => item.id === entity.id)!)));
    section.append(slider('Portée (m)', 1, 20, 0.5, mechanism.range, v => `${v} m`, v => with_({ range: v })(editor.document!.entities.find(item => item.id === entity.id)!)));
    if (mechanism.kind === 'spot') {
      section.append(slider('Angle du faisceau', 0.05, 1.5, 0.05, mechanism.angle, v => `${Math.round(v * 2 * 180 / Math.PI)}°`, v => with_({ angle: v })(editor.document!.entities.find(item => item.id === entity.id)!)));
    }
    const temperatures = { warm: '#ffc98a', neutral: '#fff4e0', cool: '#cfe4ff' } as const;
    section.append(el('h4', {}, 'Température'));
    section.append(tiles(Object.keys(temperatures) as (keyof typeof temperatures)[], undefined, value => {
      const swatch = el('div', { className: 'settings-swatch' });
      swatch.style.background = temperatures[value];
      return swatch;
    }, value => ({ warm: 'Chaud', neutral: 'Neutre', cool: 'Froid' })[value], value => update(entity.id, item => ({ ...item, color: temperatures[value] }))));
    const on = el('input', { type: 'checkbox', checked: mechanism.on });
    on.onchange = () => update(entity.id, with_({ on: on.checked }));
    section.append(el('label', { className: 'inline' }, on, ' Allumée au départ'));
    const shadows = el('input', { type: 'checkbox', checked: mechanism.shadows });
    shadows.onchange = () => update(entity.id, with_({ shadows: shadows.checked }));
    if (mechanism.kind === 'spot') {
      // The shadow spot carries the room's shadow clue: one per room, kept in every profile.
      const other = editor.document?.entities.find(item => item.id !== entity.id && item.mechanism?.type === 'light' && item.mechanism.kind === 'spot' && item.mechanism.shadows);
      shadows.disabled = Boolean(other) && !mechanism.shadows;
      section.append(el('label', { className: 'inline' }, shadows, ` Ombres portées (spot fonctionnel, garanti dans tous les profils)${shadows.disabled ? ` — déjà utilisées par « ${other!.label} »` : ''}`));
    } else {
      section.append(el('label', { className: 'inline' }, shadows, ' Ombres portées (selon le budget du profil ; recalculées quand un objet bouge)'));
    }
    return section;
  }

  async function consoleSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'ai-console' }>) {
    const { paintFace } = await import('../rendering/console/face-painter');
    const section = el('section', {}, el('h3', {}, 'Console AGI-R'), el('p', { className: 'hint' }, 'Cochez les visages que cette console peut afficher : seuls ceux-ci sont dessinés (16 au plus).'));
    const chosen = new Set<FaceId>(mechanism.faces);
    const grid = el('div', { className: 'settings-tiles' });
    for (const id of faceIds) {
      const canvas = el('canvas', { width: 72, height: 54 });
      const g = canvas.getContext('2d');
      if (g) {
        g.fillStyle = '#041a0b';
        g.fillRect(0, 0, 72, 54);
        paintFace(g, consoleFaces[id], 36, 27, 21, '#a6ff3a');
      }
      const button = el('button', { type: 'button', title: consoleFaces[id].label }, canvas, el('span', {}, consoleFaces[id].label));
      button.dataset.tile = id;
      button.setAttribute('aria-pressed', String(chosen.has(id)));
      button.onclick = () => {
        if (chosen.has(id)) chosen.delete(id);
        else if (chosen.size < 16) chosen.add(id);
        button.setAttribute('aria-pressed', String(chosen.has(id)));
      };
      grid.append(button);
    }
    const idle = el('select');
    for (const id of faceIds) idle.add(new Option(consoleFaces[id].label, id));
    idle.value = mechanism.idle;
    const greeting = el('input', { maxLength: 120, value: mechanism.greeting ?? '' });
    const disks = (editor.document?.entities ?? []).filter(item => item.mechanism?.type === 'item' && item.mechanism.disk);
    const accepts = disks.map(disk => {
      const box = el('input', { type: 'checkbox', checked: mechanism.accepts.includes(disk.id), value: disk.id });
      return el('label', { className: 'inline' }, box, ` ${disk.label}`);
    });
    const apply = el('button', { type: 'button' }, 'Appliquer à la console');
    apply.onclick = () => update(entity.id, item => ({ ...item, mechanism: {
      ...(item.mechanism as typeof mechanism), faces: [...new Set([...chosen, idle.value as FaceId])].slice(0, 16), idle: idle.value as FaceId,
      greeting: greeting.value.trim() || undefined,
      accepts: accepts.flatMap(label => {
        const box = label.querySelector('input')!;
        return box.checked ? [box.value] : [];
      }),
    } }));
    section.append(grid, field('Visage de repos', idle), field('Message d’accueil', greeting));
    if (accepts.length) section.append(el('h4', {}, 'Disquettes acceptées'), ...accepts);
    section.append(apply);
    return section;
  }

  async function diskSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'item' }>) {
    const { paintArtwork } = await import('../rendering/surfaces/artworks');
    const disk = mechanism.disk!;
    const section = el('section', {}, el('h3', {}, 'Disquette'), el('p', { className: 'hint' }, 'Contenu lu par une console AGI-R. Une image s’affiche à l’écran une fois lue (sauf disquette corrompue).'));
    const label = el('input', { maxLength: 24, value: disk.label });
    const kind = el('select');
    for (const [value, name] of Object.entries({ memory: 'Mémoire (image, texte)', capability: 'Capacité', system: 'Système', access: 'Accès', blank: 'Vierge', corrupt: 'Corrompue' })) kind.add(new Option(name, value));
    kind.value = disk.kind;
    const text = el('input', { maxLength: 240, value: disk.text ?? '' });
    let image: Artwork | undefined = disk.image;
    const colour = el('input', { type: 'checkbox', checked: disk.colour ?? false });
    const none = el('button', { type: 'button' }, 'Sans image');
    const grid = tiles(artworkIds, disk.image, value => paintArtwork(value, [1.4, 1], 'none', 72), value => artworkNames[value], value => { image = value as Artwork; });
    none.onclick = () => {
      image = undefined;
      for (const button of grid.querySelectorAll('button')) button.setAttribute('aria-pressed', 'false');
    };
    const apply = el('button', { type: 'button' }, 'Appliquer à la disquette');
    apply.onclick = () => update(entity.id, item => ({ ...item, mechanism: { type: 'item', disk: {
      ...disk, label: label.value.trim() || disk.label, kind: kind.value as typeof disk.kind, text: text.value.trim() || undefined,
      image, colour: image && colour.checked ? true : undefined,
    } } }));
    section.append(field('Étiquette', label), field('Type', kind), field('Texte affiché', text), el('h4', {}, 'Image'), grid, none,
      el('label', { className: 'inline' }, colour, ' Couleurs d’origine (quand une couleur est un indice)'), apply);
    return section;
  }

  function terminalSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'terminal' }>) {
    const prompt = el('textarea', { rows: 2, value: mechanism.prompt });
    const answers = el('textarea', { rows: 3, value: mechanism.answers.join('\n') });
    const hint = el('input', { maxLength: 240, value: mechanism.hint ?? '' });
    const apply = el('button', { type: 'button' }, 'Appliquer au terminal');
    apply.onclick = () => update(entity.id, item => ({ ...item, mechanism: {
      ...(item.mechanism as typeof mechanism), prompt: prompt.value.trim(),
      answers: answers.value.split('\n').map(line => line.trim()).filter(Boolean), hint: hint.value.trim() || undefined,
    } }));
    return el('section', {}, el('h3', {}, 'Terminal'), field('Question', prompt), field('Réponses acceptées (une par ligne)', answers), field('Indice facultatif', hint), apply);
  }

  /**
   * What the player will see in the focus panel of a crank or lever (docs/22): the same dial or
   * detent arc, read-only. Lever detents are edited here in degrees (a list, not a simple field).
   */
  async function stepSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'crank' | 'lever' }>) {
    // Same widgets as the game panels, loaded only when a crank or lever is selected.
    const { degrees, detentsWidget, dialWidget } = await import('./focus-widgets');
    const section = el('section', { className: 'step-preview' }, el('h3', {}, 'Panneau du joueur'),
      el('p', { className: 'hint' }, 'Aperçu du panneau ouvert avec E : le joueur choisit directement un cran.'));
    section.dataset.stepPreview = mechanism.type;
    if (mechanism.type === 'crank') {
      section.append(dialWidget({ label: entity.label, stops: mechanism.stops, index: 0 }).element);
      return section;
    }
    section.append(detentsWidget({ label: entity.label, angles: mechanism.detents, index: 0 }).element);
    const list = el('input', { value: mechanism.detents.map(degrees).join(' ; ') });
    list.dataset.field = 'detents';
    const apply = el('button', { type: 'button' }, 'Appliquer les crans');
    apply.onclick = () => {
      const values = list.value.split(/[;\s]+/).filter(Boolean).map(value => Number(value.replace(',', '.')) * Math.PI / 180);
      if (values.some(value => !Number.isFinite(value))) {
        editor.report('Crans : des angles en degrés, séparés par des points-virgules.');
        return;
      }
      update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as typeof mechanism), detents: values.map(value => Number(value.toFixed(4))) } }));
      // The button keeps the focus, which normally keeps the panel: redraw the preview anyway.
      void render(true);
    };
    section.append(field('Crans (degrés, croissants, 2 à 12)', list), apply);
    return section;
  }

  /**
   * Reading view of any entity (schema v6 `inspect`): a sharp text and/or picture the player
   * opens with E within 2.5 m, in every graphics profile. Clue markings have one automatically.
   */
  function readingFields(entity: Entity) {
    const section = el('section', { className: 'reading-fields' }, el('h3', {}, 'Lecture (Inspecter)'));
    section.dataset.readingFields = '';
    const clue = entity.mechanism?.type === 'decal' && entity.mechanism.clue;
    section.append(el('p', { className: 'hint' }, clue
      ? 'Marquage indice : le joueur le lit déjà en gros plan (E). Un texte ajouté ici le complète.'
      : 'Texte ou image que le joueur lit en gros plan avec E, net dans tous les profils graphiques.'));
    const title = el('input', { maxLength: 40, value: entity.inspect?.title ?? '', placeholder: entity.label });
    const text = el('textarea', { rows: 3, maxLength: 600, value: entity.inspect?.text ?? '' });
    text.dataset.field = 'inspect-text';
    const artwork = el('select');
    artwork.add(new Option('Sans image', ''));
    for (const id of artworkIds) artwork.add(new Option(artworkNames[id], id));
    artwork.value = entity.inspect?.artwork ?? '';
    const apply = el('button', { type: 'button' }, 'Appliquer la fiche de lecture');
    apply.onclick = () => {
      const inspect = {
        ...(title.value.trim() ? { title: title.value.trim() } : {}),
        ...(text.value.trim() ? { text: text.value.trim() } : {}),
        ...(artwork.value ? { artwork: artwork.value as Artwork } : {}),
      };
      update(entity.id, item => {
        const { inspect: _previous, ...rest } = item;
        void _previous;
        return (inspect.text || inspect.artwork ? { ...rest, inspect } : rest) as Entity;
      });
    };
    section.append(field('Titre', title), field('Texte', text), field('Image', artwork), apply);
    return section;
  }

  function jsonSection(entity: Entity) {
    const text = el('textarea', { rows: 8, value: JSON.stringify(entity.mechanism ?? {}, null, 2), spellcheck: false });
    const apply = el('button', { type: 'button' }, 'Valider le mécanisme');
    apply.onclick = () => {
      try {
        const mechanism = JSON.parse(text.value) as Mechanism;
        update(entity.id, item => ({ ...item, mechanism: Object.keys(mechanism).length ? mechanism : undefined }) as Entity);
      } catch (error) {
        editor.report(describeError(error));
      }
    };
    return el('details', {}, el('summary', {}, 'Mécanisme en JSON (tous les types)'), text, apply);
  }

  function roomSection(room: Room) {
    const section = el('section', {}, el('h3', {}, 'Salle'));
    const size = roomSize(room);
    if (size) {
      const inputs = (['width', 'depth', 'height'] as const).map(key => el('input', {
        type: 'number', min: '2', max: key === 'height' ? '4' : '12', step: '0.1', value: String(size[key]),
      }));
      const apply = el('button', { type: 'button' }, 'Redimensionner');
      apply.onclick = () => {
        try {
          const [width, depth, height] = inputs.map(input => input.valueAsNumber) as [number, number, number];
          editor.commit(resizeRoom(room, { width, depth, height }));
        } catch (error) {
          editor.report(describeError(error));
        }
      };
      section.append(el('div', { className: 'studio-dimensions' }, field('Largeur (m)', inputs[0]!), field('Profondeur (m)', inputs[1]!), field('Hauteur (m)', inputs[2]!)), apply);
    }
    // Where R-01 starts: the next click on a floor in the view.
    if (actions.arm) {
      const spawn = el('button', { type: 'button', title: 'Cliquer ensuite un sol dans la vue' }, 'Placer le départ du robot');
      spawn.onclick = () => actions.arm!('spawn');
      section.append(el('h4', {}, 'Départ du robot'), spawn);
    }
    // Structure: the floor plan rebuilds walls, floors and ceilings (they do not move in 3D).
    if (actions.openPlan) {
      const plan = el('button', { type: 'button', title: 'Pièces, murs et portes sur un plan 2D ; reconstruit la structure en gardant le contenu' }, 'Plan d’étage…');
      plan.onclick = () => actions.openPlan!();
      section.append(el('h4', {}, 'Structure'), el('p', { className: 'hint' }, room.floorPlan
        ? `Plan d’étage : ${room.floorPlan.rooms.length} pièce(s), ${room.floorPlan.doors.length} porte(s). Murs, sols et plafonds se modifient dans le plan.`
        : 'Construire ou reconstruire la salle avec un plan d’étage (pièces, murs, portes).'), plan);
    }
    // Style: floor, walls, ceiling, light and lamp colours in one undoable step (logic untouched).
    const style = el('select', {});
    for (const [id, preset] of Object.entries(roomStyles)) style.add(new Option(preset.label, id));
    const dress = el('button', { type: 'button', title: 'Sol, murs, plafond, lumière et couleur des lampes ; mécanismes, marquages et images conservés' }, 'Appliquer le style');
    dress.onclick = () => {
      try {
        if (editor.commit(applyRoomStyle(editor.document!, style.value as RoomStyleId))) editor.report(`Style « ${style.selectedOptions[0]!.text} » appliqué (Ctrl+Z pour revenir).`);
      } catch (error) {
        editor.report(describeError(error));
      }
    };
    section.append(el('h4', {}, 'Style de salle'), field('Style de la salle', style), dress);
    // Light: the same controls as the « Éclairage » panel (live preview, one undo step on release).
    section.append(...ambienceControls(room, editor));
    const battery = el('input', { type: 'checkbox', checked: Boolean(room.battery) });
    const capacity = el('input', { type: 'number', min: '1', max: '1000', step: '1', value: String(room.battery?.capacity ?? 30) });
    const batteryChange = () => {
      const latest = editor.document!;
      editor.commit(battery.checked ? { ...latest, battery: { ...latest.battery, capacity: capacity.valueAsNumber } } : { ...latest, battery: undefined });
    };
    battery.onchange = batteryChange;
    capacity.onchange = batteryChange;
    section.append(el('h4', {}, 'Batterie'), el('label', { className: 'inline' }, battery, ' Exploration à batterie limitée'), field('Capacité', capacity));
    return section;
  }

  /**
   * Typed fields for the simple settings of any mechanism (booleans, numbers, short texts,
   * closed choices): interactions, sensors, optics and logic. Lists and nested objects stay in
   * the JSON section. Each change is validated by the room schema.
   */
  function genericSection(entity: Entity, mechanism: Mechanism) {
    const title = families[mechanism.type] ?? 'Mécanisme';
    const section = el('section', {}, el('h3', {}, title));
    const keys = Object.entries(mechanism).filter(([key, value]) => key !== 'type' && ['boolean', 'number', 'string'].includes(typeof value));
    if (!keys.length) {
      section.append(el('p', { className: 'hint' }, 'Aucun réglage simple : ce mécanisme se règle par ses liaisons (Signaux) ou en JSON.'));
      return section;
    }
    for (const [key, value] of keys) {
      const name = fieldNames[key] ?? key;
      const apply = (next: unknown) => update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as Mechanism), [key]: next } }) as Entity);
      if (typeof value === 'boolean') {
        const box = el('input', { type: 'checkbox', checked: value });
        box.dataset.field = key;
        box.onchange = () => apply(box.checked);
        section.append(el('label', { className: 'inline' }, box, ` ${name}`));
      } else if (typeof value === 'number') {
        const input = el('input', { type: 'number', step: 'any', value: String(value) });
        input.dataset.field = key;
        input.onchange = () => {
          if (!Number.isFinite(input.valueAsNumber)) return;
          apply(input.valueAsNumber);
          // A crank's step count changes its dial preview.
          if (mechanism.type === 'crank' && key === 'stops') void render(true);
        };
        section.append(field(name, input));
      } else if (fieldChoices[key]) {
        const select = el('select');
        for (const choice of fieldChoices[key]) select.add(new Option(choice, choice));
        select.value = String(value);
        select.dataset.field = key;
        select.onchange = () => apply(select.value);
        section.append(field(name, select));
      } else {
        const input = el('input', { value: String(value), maxLength: 120 });
        input.dataset.field = key;
        input.onchange = () => apply(input.value.trim());
        section.append(field(name, input));
      }
    }
    return section;
  }

  /** Global light part chosen in the scene tree (its inspector section is outlined). */
  let lightPart: LightPart | undefined;

  /** Rebuilds the panel for the current selection (or the room); keeps it while it is being used. */
  async function render(force = false) {
    const room = editor.editing ? editor.document : undefined;
    const entity = editor.selection;
    if (entity) lightPart = undefined;
    const key = room ? `${entity?.id ?? 'room'}|${JSON.stringify(entity ?? { lighting: room.lighting, battery: room.battery, size: roomSize(room), plan: room.floorPlan })}` : '';
    if (!force && key === shown) return;
    // A control being used keeps its panel: the next change of selection rebuilds it.
    if (!force && container.contains(document.activeElement) && shown.split('|')[0] === key.split('|')[0]) return;
    shown = key;
    if (!room) {
      container.replaceChildren();
      return;
    }
    const body = el('div', { className: 'settings-body' });
    if (!entity) {
      body.append(el('h2', {}, `Salle « ${room.title} »`), roomSection(room));
    } else {
      body.append(el('h2', {}, entity.label));
      const mechanism = entity.mechanism;
      if (mechanism?.type === 'decal') body.append(await displaySection(entity, mechanism));
      else if (mechanism?.type === 'light') body.append(lightSection(entity, mechanism));
      else if (mechanism?.type === 'ai-console') body.append(await consoleSection(entity, mechanism));
      else if (mechanism?.type === 'terminal') body.append(terminalSection(entity, mechanism));
      else if (mechanism?.type === 'item' && mechanism.disk) body.append(await diskSection(entity, mechanism));
      else if (mechanism) body.append(genericSection(entity, mechanism));
      // What points somewhere is aimed in the view: the next click gives the target.
      if (actions.arm && (mechanism?.type === 'projector' || (mechanism?.type === 'light' && mechanism.kind === 'spot'))) {
        const aim = el('button', { type: 'button', title: 'Cliquer ensuite le point visé dans la vue' }, 'Viser une cible');
        aim.onclick = () => actions.arm!('aim');
        body.append(aim);
      }
      else body.append(el('p', { className: 'hint' }, 'Objet de décor : forme, matériaux et collisions se règlent ci-dessus.'));
      if (mechanism?.type === 'crank' || mechanism?.type === 'lever') body.append(await stepSection(entity, mechanism));
      body.append(readingFields(entity), jsonSection(entity));
    }
    // The selection may have changed while pictures were loading.
    if (shown === key) container.replaceChildren(body);
    showLightPart();
  }

  /** A global light part chosen in the scene tree: its section, outlined and in view. */
  function showLightPart() {
    for (const section of container.querySelectorAll<HTMLElement>('[data-light-part]')) {
      if (section.dataset.lightPart === lightPart) {
        section.dataset.focused = 'true';
        section.scrollIntoView({ block: 'nearest' });
      } else delete section.dataset.focused;
    }
  }
  async function focusLight(part: LightPart) {
    lightPart = part;
    if (editor.selection) editor.select(undefined);
    await render(true);
  }

  const stop = editor.onChange(() => void render());
  return { render: () => render(true), focusLight, dispose: () => { stop(); container.replaceChildren(); } };
}
