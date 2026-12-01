import { consoleFaces, faceIds, type FaceId } from '../content/console-faces';
import type { Entity, Mechanism, Room } from '../content/room';
import { resizeRoom, roomSize } from '../content/room-edit';
import { applyRoomStyle, roomStyles, type RoomStyleId } from '../content/room-styles';
import { artworkIds, artworkNames, frameStyles, type artworkIds as ArtworkIds } from '../content/surface-materials';
import { describeError } from '../content/validation-messages';
import type { mountSandboxEditor } from './sandbox-editor';
import { ambienceControls, type LightPart } from './lighting-panel';
import { capabilityIds, capabilityLabels, DEFAULT_CAPABILITY_SOURCES, type CapabilityId, type CapabilitySource } from '../content/level-settings';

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
  projector: 'Voit le projecteur du robot (direct ou par miroirs)',
  focal: 'Focale (m, + convergente, − divergente)', form: 'Forme', power: 'Axe de puissance (cylindrique)', transmission: 'Transmission (0–1)',
  curvature: 'Rayon de courbure (m, + concave, − convexe, 0 plan)', reflectance: 'Réflexion (0–1)',
  diameter: 'Ouverture (m)', gimbal: 'Cardan : entrée « tilt » pour incliner', reflect: 'Part réfléchie (0–1)', deviation: 'Déviation (rad)', dispersion: 'Dispersion des couleurs (rad)', shape: 'Forme de l’ouverture', columns: 'Colonnes', rows: 'Lignes', pattern: 'Motif (1 allumée, 0 sombre, ? libre)',
};
/**
 * Optional fields of the schema shown even when absent, with the value they stand for: an author
 * finds them in the panel instead of having to know them (optical lots O1–O7, docs/27).
 */
export const optionalFields: Partial<Record<Mechanism['type'], Record<string, boolean | number | string>>> = {
  'light-sensor': { projector: false },
  mirror: { curvature: 0, reflectance: 0.9, gimbal: false },
  receiver: { threshold: 0 },
};
/** Closed choices of the schema, shown as lists rather than free text. */
const fieldChoices: Record<string, readonly string[]> = {
  axis: ['x', 'y', 'z'], mode: ['signal', 'cycle', 'auto'], kind: ['point', 'spot'], style: ['bulb', 'ceiling', 'wall', 'floor', 'spot', 'strip'],
  facing: ['+x', '-x', '+y', '-y', '+z', '-z'], glyph: ['4', '7'], form: ['spherical', 'cylindrical'], power: ['horizontal', 'vertical'], shape: ['circle', 'square'],
  spectrum: ['red', 'green', 'blue', 'cyan', 'magenta', 'yellow', 'white'],
};
/** Section heading by family: the right panel adapts to what is selected. */
const families: Record<string, string> = {
  switch: 'Interaction', lever: 'Interaction', crank: 'Interaction', 'timed-button': 'Interaction', counter: 'Interaction', door: 'Interaction',
  slider: 'Interaction', exit: 'Interaction', item: 'Interaction', socket: 'Interaction', 'push-block': 'Interaction', elevator: 'Interaction',
  plate: 'Capteur', 'weight-plate': 'Capteur', 'light-sensor': 'Capteur', receiver: 'Capteur', 'facing-sensor': 'Capteur', zone: 'Capteur',
  'photo-reader': 'Capteur', 'photo-matrix': 'Capteur', 'photo-clue': 'Indice', mirror: 'Optique', lens: 'Optique', aperture: 'Optique', splitter: 'Optique', prism: 'Optique', projector: 'Optique', 'optical-filter': 'Optique', gear: 'Transmission',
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
    for (const [value, name] of Object.entries({ memory: 'Mémoire (image, texte)', capability: 'Capacité', system: 'Système', access: 'Accès', blank: 'Vierge', corrupt: 'Corrompue', photo: 'Photo (garde une photo, projetable)' })) kind.add(new Option(name, value));
    kind.value = disk.kind;
    const text = el('input', { maxLength: 240, value: disk.text ?? '' });
    // Capability floppies (docs/30): the capability installed by a console that accepts the floppy.
    const grants = el('select', {});
    grants.add(new Option('Aucune (décorative)', ''));
    for (const id of capabilityIds) grants.add(new Option(capabilityLabels[id], id));
    grants.value = disk.grants ?? '';
    const grantsField = field('Capacité accordée', grants);
    const syncGrants = () => { grantsField.hidden = kind.value !== 'capability'; };
    kind.addEventListener('change', syncGrants);
    syncGrants();
    let image: Artwork | undefined = disk.image;
    const colour = el('input', { type: 'checkbox', checked: disk.colour ?? false });
    const none = el('button', { type: 'button' }, 'Sans image');
    const grid = tiles(artworkIds, disk.image, value => paintArtwork(value, [1.4, 1], 'none', 72), value => artworkNames[value], value => { image = value as Artwork; });
    none.onclick = () => {
      image = undefined;
      for (const button of grid.querySelectorAll('button')) button.setAttribute('aria-pressed', 'false');
    };
    // Photo floppy (lot O1): a photo recorded by the author, its clue code, write protection.
    const photoImage = el('select');
    photoImage.add(new Option('Aucune (vierge)', ''));
    const { bundledImages } = await import('../content/image-library');
    for (const picture of bundledImages) photoImage.add(new Option(picture.id, picture.id));
    if (disk.photo && !bundledImages.some(picture => picture.id === disk.photo!.image)) photoImage.add(new Option(disk.photo.image, disk.photo.image));
    photoImage.value = disk.photo?.image ?? '';
    const photoCode = el('input', { maxLength: 64, value: disk.photo?.code ?? '', placeholder: 'code d’un indice photo (facultatif)' });
    const protect = el('input', { type: 'checkbox', checked: disk.writeProtected ?? false });
    const photoFields = el('div', {}, el('h4', {}, 'Photo de la disquette'),
      el('p', { className: 'hint' }, 'Une seule photo par disquette. Le robot la projette tant qu’il la porte ; « Garder » la remplace, sauf si elle est protégée.'),
      field('Photo enregistrée', photoImage), field('Code lu par un lecteur photo', photoCode),
      el('label', { className: 'inline' }, protect, ' Protégée en écriture'));
    const showPhoto = () => { photoFields.hidden = kind.value !== 'photo'; };
    kind.onchange = showPhoto;
    showPhoto();
    const apply = el('button', { type: 'button' }, 'Appliquer à la disquette');
    apply.onclick = () => update(entity.id, item => {
      const photo = kind.value === 'photo';
      const code = photoCode.value.trim().toLowerCase();
      const { photo: _photo, writeProtected: _protected, ...rest } = disk;
      void _photo;
      void _protected;
      // The rest of the item (a travelling key) is kept.
      return { ...item, mechanism: { ...(item.mechanism as typeof mechanism), disk: {
        ...rest, label: label.value.trim() || disk.label, kind: kind.value as typeof disk.kind, text: text.value.trim() || undefined,
        image, colour: image && colour.checked ? true : undefined,
        ...(photo && photoImage.value ? { photo: { image: photoImage.value, ...(code ? { code } : {}) } } : {}),
        ...(photo && protect.checked ? { writeProtected: true } : {}),
        grants: kind.value === 'capability' && grants.value ? grants.value as CapabilityId : undefined,
      } } };
    });
    section.append(field('Étiquette', label), field('Type', kind), photoFields, grantsField, field('Texte affiché', text), el('h4', {}, 'Image'), grid, none,
      el('label', { className: 'inline' }, colour, ' Couleurs d’origine (quand une couleur est un indice)'), apply);
    return section;
  }

  function terminalSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'terminal' }>) {
    const prompt = el('textarea', { rows: 2, value: mechanism.prompt });
    const answers = el('textarea', { rows: 3, value: mechanism.answers.join('\n') });
    const hint = el('input', { maxLength: 240, value: mechanism.hint ?? '' });
    // Ghost Protocol (docs/31): decoy codes of a former installation, active when the level enables it.
    const decoys = el('textarea', { rows: 2, value: mechanism.ghost?.answers.join('\n') ?? '' });
    const decoyMessage = el('input', { maxLength: 240, value: mechanism.ghost?.message ?? '' });
    const apply = el('button', { type: 'button' }, 'Appliquer au terminal');
    const lines = (area: HTMLTextAreaElement) => area.value.split('\n').map(line => line.trim()).filter(Boolean);
    apply.onclick = () => update(entity.id, item => {
      const ghostAnswers = lines(decoys);
      if (!ghostAnswers.length && decoyMessage.value.trim()) editor.report('Message Ghost Protocol ignoré : aucun ancien code saisi.');
      return { ...item, mechanism: {
        ...(item.mechanism as typeof mechanism), prompt: prompt.value.trim(),
        answers: lines(answers), hint: hint.value.trim() || undefined,
        ghost: ghostAnswers.length ? { answers: ghostAnswers, message: decoyMessage.value.trim() || undefined } : undefined,
      } };
    });
    const enabled = editor.document?.settings?.ghostProtocol?.enabled === true;
    return el('section', {}, el('h3', {}, 'Terminal'), field('Question', prompt), field('Réponses acceptées (une par ligne)', answers), field('Indice facultatif', hint),
      el('h4', {}, 'Ghost Protocol : anciens codes'),
      el('p', { className: 'hint' }, `Codes d’une ancienne installation fictive (archives) : le terminal répond par un message sans rien ouvrir. ${enabled ? 'Activé pour ce niveau.' : 'Inactif tant que le niveau ne l’active pas (bouton « Niveau »).'}`),
      field('Anciens codes (un par ligne, 4 au plus)', decoys), field('Message (sinon celui du niveau)', decoyMessage), apply);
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

  function roomSection(room: Room) {
    const section = el('section', {}, el('h3', {}, 'Niveau'));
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
    section.append(capabilitiesBlock(room), ghostBlock(room));
    return section;
  }

  /** Ghost Protocol of the level (docs/31): one switch, a default message, the terminals that use it. */
  function ghostBlock(room: Room) {
    const block = el('div', { className: 'level-ghost' });
    block.dataset.levelGhost = '';
    const current = room.settings?.ghostProtocol;
    const enabled = el('input', { type: 'checkbox', checked: current?.enabled ?? false });
    const message = el('input', { maxLength: 240, value: current?.message ?? '', placeholder: 'Message par défaut des anciens codes' });
    const terminals = room.entities.filter(entity => entity.mechanism?.type === 'terminal' && entity.mechanism.ghost);
    const commit = () => {
      const latest = editor.document!;
      const ghostProtocol = enabled.checked || message.value.trim()
        ? { enabled: enabled.checked, message: message.value.trim() || undefined } : undefined;
      const settings = { ...latest.settings, ghostProtocol };
      const empty = Object.values(settings).every(entry => entry === undefined);
      editor.commit({ ...latest, settings: empty ? undefined : settings });
    };
    enabled.onchange = commit;
    message.onchange = commit;
    block.append(el('h4', {}, 'Ghost Protocol'),
      el('p', { className: 'hint' }, 'Anciens codes d’archives fictives reconnus par les terminaux : une réaction humoristique, jamais une solution ni une sanction.'),
      el('label', { className: 'inline' }, enabled, ' Activer pour ce niveau'), field('Message par défaut', message),
      el('p', { className: 'hint' }, terminals.length
        ? `Terminaux configurés : ${terminals.map(entity => entity.label).join(', ')}.`
        : 'Aucun terminal n’a d’ancien code : réglez-les dans l’inspecteur d’un terminal.'));
    return block;
  }

  /**
   * Level settings (docs/30): for each robot capability, available from the start, after its
   * floppy, or off in this room. « Défaut » keeps the campaign's choice (engine default otherwise).
   */
  function capabilitiesBlock(room: Room) {
    const block = el('div', { className: 'level-capabilities' });
    block.dataset.levelCapabilities = '';
    block.append(el('h4', {}, 'Capacités du robot'), el('p', { className: 'hint' },
      '« Par disquette » : la capacité s’installe en insérant une disquette de capacité qui l’accorde dans une console AGI-R qui l’accepte.'));
    const names: Record<CapabilitySource, string> = { start: 'Dès le début', disk: 'Par disquette', off: 'Désactivée' };
    for (const id of capabilityIds) {
      const select = el('select', {});
      const fallback = DEFAULT_CAPABILITY_SOURCES[id];
      select.add(new Option(`Défaut (${fallback === 'disk' ? 'disquette photo portée' : names[fallback].toLowerCase()})`, ''));
      for (const value of ['start', 'disk', 'off'] as const) select.add(new Option(names[value], value));
      select.value = room.settings?.capabilities?.[id] ?? '';
      select.onchange = () => setCapability(id, select.value as CapabilitySource | '');
      block.append(field(capabilityLabels[id], select));
    }
    return block;
  }

  function setCapability(id: CapabilityId, value: CapabilitySource | '') {
    const latest = editor.document!;
    const capabilities = { ...latest.settings?.capabilities };
    if (value) capabilities[id] = value;
    else delete capabilities[id];
    const settings = { ...latest.settings, capabilities: Object.keys(capabilities).length ? capabilities : undefined };
    const empty = Object.values(settings).every(entry => entry === undefined);
    editor.commit({ ...latest, settings: empty ? undefined : settings });
  }

  // ---- Specialised sections (IA-6, docs/25 § 6): plain words, no raw fields. ----

  const checkbox = (label: string, checked: boolean, change: (checked: boolean) => void) => {
    const box = el('input', { type: 'checkbox', checked });
    box.onchange = () => change(box.checked);
    return el('label', { className: 'inline' }, box, ` ${label}`);
  };
  const rangeField = (label: string, min: number, max: number, step: number, value: number, unit: (value: number) => string, change: (value: number) => void) => {
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    const output = el('output', {}, unit(value));
    input.oninput = () => { output.textContent = unit(input.valueAsNumber); };
    input.onchange = () => change(input.valueAsNumber);
    return el('label', { className: 'range-field' }, el('span', {}, label, ' ', output), input);
  };
  const withMechanism = <T extends Mechanism>(entity: Entity, patch: Partial<T>) =>
    update(entity.id, item => ({ ...item, mechanism: { ...(item.mechanism as T), ...patch } }) as Entity);
  /** What drives an entity's input, in words (links of the room). */
  const drivenBy = (entity: Entity) => {
    const room = editor.document;
    const sources = room?.links.filter(link => link.to === entity.id).map(link => room.entities.find(item => item.id === link.from)?.label ?? link.from) ?? [];
    return sources.length ? `Commandée par : ${sources.join(', ')}.` : 'Rien ne la commande encore : reliez un interrupteur, une plaque ou un terminal dans « Signaux » ci-dessous.';
  };

  /** Directions a door can open towards: its travel vector, by name. */
  const doorDirections: Record<string, { label: string; axis: 0 | 1 | 2; sign: 1 | -1 }> = {
    up: { label: 'Monte', axis: 1, sign: 1 }, down: { label: 'Descend', axis: 1, sign: -1 },
    east: { label: 'Glisse vers +X', axis: 0, sign: 1 }, west: { label: 'Glisse vers −X', axis: 0, sign: -1 },
    south: { label: 'Glisse vers +Z', axis: 2, sign: 1 }, north: { label: 'Glisse vers −Z', axis: 2, sign: -1 },
  };
  function doorSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'door' }>) {
    const section = el('section', {}, el('h3', {}, 'Porte'));
    const axis = mechanism.travel.findIndex(value => Math.abs(value) > 1e-9);
    const current = Object.entries(doorDirections).find(([, item]) => item.axis === axis && Math.sign(mechanism.travel[axis] ?? 0) === item.sign)?.[0] ?? 'up';
    const distance = Math.abs(mechanism.travel[Math.max(0, axis)] ?? entity.size[1]);
    const direction = el('select', {});
    for (const [value, item] of Object.entries(doorDirections)) direction.add(new Option(item.label, value));
    direction.value = current;
    const length = el('input', { type: 'number', min: '0.05', max: '10', step: '0.05', value: String(Number(distance.toFixed(3))) });
    const apply = () => {
      const chosen = doorDirections[direction.value]!;
      const travel: [number, number, number] = [0, 0, 0];
      travel[chosen.axis] = chosen.sign * Math.max(0.05, length.valueAsNumber || distance);
      withMechanism<typeof mechanism>(entity, { travel });
    };
    direction.onchange = apply;
    length.onchange = apply;
    section.append(field('Ouverture', direction), field('Distance d’ouverture (m)', length), el('p', { className: 'hint' }, drivenBy(entity)));
    return section;
  }
  function exitSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'exit' }>) {
    return el('section', {}, el('h3', {}, 'Sortie'),
      checkbox('Verrouillée au départ (un signal la déverrouille)', mechanism.locked, locked => withMechanism<typeof mechanism>(entity, { locked })),
      el('p', { className: 'hint' }, 'Le robot quitte la salle en la franchissant ; dans une campagne, elle mène à la salle suivante.'));
  }
  function switchSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'switch' }>) {
    return el('section', {}, el('h3', {}, 'Interrupteur'),
      checkbox('Allumé au départ', mechanism.initial, initial => withMechanism<typeof mechanism>(entity, { initial })),
      el('p', { className: 'hint' }, 'E le bascule. Sa sortie commande ce qui lui est relié (Signaux).'));
  }
  function timedSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'timed-button' }>) {
    return el('section', {}, el('h3', {}, 'Bouton temporisé'),
      rangeField('Reste actif', 0.5, 60, 0.5, mechanism.seconds, value => `${value} s`, seconds => withMechanism<typeof mechanism>(entity, { seconds })),
      el('p', { className: 'hint' }, 'E l’active pour cette durée, puis il se relâche.'));
  }
  function itemSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'item' }>) {
    const section = el('section', {}, el('h3', {}, 'Objet à collecter'),
      el('p', { className: 'hint' }, 'G le saisit, le robot l’emporte. Il se dépose dans un socle qui l’attend.'));
    const travels = Boolean(mechanism.carry);
    section.append(checkbox('Emporté d’une salle à l’autre (campagne)', travels, on => withMechanism<typeof mechanism>(entity, { carry: on ? { key: entity.id, home: true } : undefined })));
    if (mechanism.carry) {
      const key = el('input', { value: mechanism.carry.key, maxLength: 64 });
      key.onchange = () => { if (/^[a-z][a-z0-9-]{0,63}$/.test(key.value)) withMechanism<typeof mechanism>(entity, { carry: { ...mechanism.carry!, key: key.value } }); else editor.report('Identifiant : minuscules, chiffres et tirets, en commençant par une lettre.'); };
      section.append(field('Identifiant partagé entre les salles', key),
        checkbox('Présent dans cette salle au départ', mechanism.carry.home, home => withMechanism<typeof mechanism>(entity, { carry: { ...mechanism.carry!, home } })));
    }
    const sockets = editor.document?.entities.filter(item => item.mechanism?.type === 'socket' && item.mechanism.item === entity.id).map(item => item.label) ?? [];
    section.append(el('p', { className: 'hint' }, sockets.length ? `S’utilise dans : ${sockets.join(', ')}.` : 'Aucun socle ne l’attend dans cette salle.'));
    return section;
  }
  function socketSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'socket' }>) {
    const items = editor.document?.entities.filter(item => item.mechanism?.type === 'item') ?? [];
    const select = el('select', {});
    for (const item of items) select.add(new Option(item.label, item.id));
    if (!items.some(item => item.id === mechanism.item)) select.add(new Option(`Absent de la salle · ${mechanism.item}`, mechanism.item));
    select.value = mechanism.item;
    select.onchange = () => withMechanism<typeof mechanism>(entity, { item: select.value });
    return el('section', {}, el('h3', {}, 'Socle'), field('Objet attendu', select),
      el('p', { className: 'hint' }, 'Actif tant que l’objet attendu y est posé (E avec l’objet en main).'));
  }
  function pushBlockSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'push-block' }>) {
    return el('section', {}, el('h3', {}, 'Bloc à pousser'),
      rangeField('Poids', 1, 100, 1, mechanism.weight, value => `${value}`, weight => withMechanism<typeof mechanism>(entity, { weight })),
      el('p', { className: 'hint' }, 'Le robot le pousse en roulant contre lui ; il tombe des rebords et pèse sur les plaques de poids.'));
  }
  function weightPlateSection(entity: Entity, mechanism: Extract<Mechanism, { type: 'weight-plate' }>) {
    return el('section', {}, el('h3', {}, 'Plaque de poids'),
      rangeField('Seuil', 1, 200, 1, mechanism.threshold, value => `${value}`, threshold => withMechanism<typeof mechanism>(entity, { threshold })),
      el('p', { className: 'hint' }, 'Active quand le poids posé dessus (blocs, robot) atteint le seuil.'));
  }
  /** A light prop the gripper may carry (non-solid, 24 cm at most). */
  function grabSection(entity: Entity) {
    const eligible = !entity.solid && Math.max(...entity.size) <= 0.24;
    const section = el('section', {}, el('h3', {}, 'Objet à saisir'));
    if (!eligible) {
      section.append(el('p', { className: 'hint' }, 'Décor fixe. Pour qu’il se saisisse à la pince, il doit être non solide et mesurer 24 cm au plus.'));
      return section;
    }
    section.append(checkbox('Saisissable par la pince (G)', Boolean(entity.grippable), on => update(entity.id, item => {
      const next = { ...item };
      if (on) next.grippable = true;
      else delete next.grippable;
      return next;
    })));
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
    const keys = Object.entries({ ...optionalFields[mechanism.type], ...mechanism }).filter(([key, value]) => key !== 'type' && ['boolean', 'number', 'string'].includes(typeof value));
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
      // The name is the first field of the inspector (sandbox-editor.ts): no title here.
      const mechanism = entity.mechanism;
      if (mechanism?.type === 'decal') body.append(await displaySection(entity, mechanism));
      else if (mechanism?.type === 'light') body.append(lightSection(entity, mechanism));
      else if (mechanism?.type === 'ai-console') body.append(await consoleSection(entity, mechanism));
      else if (mechanism?.type === 'terminal') body.append(terminalSection(entity, mechanism));
      else if (mechanism?.type === 'item' && mechanism.disk) body.append(await diskSection(entity, mechanism));
      else if (mechanism?.type === 'item') body.append(itemSection(entity, mechanism));
      else if (mechanism?.type === 'door') body.append(doorSection(entity, mechanism));
      else if (mechanism?.type === 'exit') body.append(exitSection(entity, mechanism));
      else if (mechanism?.type === 'switch') body.append(switchSection(entity, mechanism));
      else if (mechanism?.type === 'timed-button') body.append(timedSection(entity, mechanism));
      else if (mechanism?.type === 'socket') body.append(socketSection(entity, mechanism));
      else if (mechanism?.type === 'push-block') body.append(pushBlockSection(entity, mechanism));
      else if (mechanism?.type === 'weight-plate') body.append(weightPlateSection(entity, mechanism));
      else if (mechanism) body.append(genericSection(entity, mechanism));
      else if (!entity.structure) body.append(grabSection(entity));
      // What points somewhere is aimed in the view: the next click gives the target.
      if (actions.arm && (mechanism?.type === 'projector' || (mechanism?.type === 'light' && mechanism.kind === 'spot'))) {
        const aim = el('button', { type: 'button', title: 'Cliquer ensuite le point visé dans la vue' }, 'Viser une cible');
        aim.onclick = () => actions.arm!('aim');
        body.append(aim);
      }
      if (mechanism?.type === 'crank' || mechanism?.type === 'lever') body.append(await stepSection(entity, mechanism));
      body.append(readingFields(entity));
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
