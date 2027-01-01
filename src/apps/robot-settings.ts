import './robot-settings.css';
import { autonomyText } from './battery-autonomy';
import { capabilityHudState, capabilityHudStateLabels, capabilityKnownAtStart, offeredCapabilityIds, capabilityLabels, capabilityStatus, DEFAULT_CAPABILITY_SOURCES, IDLE_DELAY, type CapabilityId, type CapabilitySource, type CapabilityStart } from '../content/level-settings';
import type { GivenCapability } from '../content/level-checks';
import { capabilityCatalog, robotModeCatalog } from '../content/capability-catalog';
import { allowedRobotModes, ARMS_BATTERY_SHARE, CARRY_BATTERY_SHARE, COMPACT_BATTERY_FACTOR, HUMANOID_BATTERY_FACTOR, DEFAULT_ROBOT_MODE, robotModeIds, startRobotMode, type RobotModeId } from '../content/robot-modes';
import { CAPSULE_BATTERY, CAPSULE_REFERENCE, CAPSULE_SIZE, capsuleScale, capsuleToWorld, type CapsuleMechanism } from '../content/capsule';
import { resizeRobot, ROBOT_SCALE } from '../content/robot-scale';
import { createPiece } from '../content/pieces';
import type { Entity, Room } from '../content/room';
import { capabilityGlyph, ensureCapabilitySprite } from './capability-sprite';
import { button, el, field, hint } from './dom';
import './character-modes.css';
import { drivePanel } from './robot-drive-panel';

type Settings = NonNullable<Room['settings']>;

/** Removes empty settings blocks so a level without settings stays without `settings`. */
export function withSettings(room: Room, patch: Partial<Settings>): Room {
  const settings: Settings = { ...room.settings, ...patch };
  for (const key of Object.keys(settings) as (keyof Settings)[]) if (settings[key] === undefined) delete settings[key];
  return { ...room, settings: Object.keys(settings).length ? settings : undefined };
}

/** LIENS-36 (docs/140), OPTIM-8 (docs/153): what « À vérifier » gives R-01 from the start, in one step. */
export const GIVEN: Readonly<Record<GivenCapability, { readonly label: string; readonly done: string }>> = {
  laser: { label: 'Donner le laser à R-01', done: 'R-01 a le tir laser dès le départ (réglages du robot). En jeu : X maintenu pour viser, lâché pour tirer.' },
  camera: { label: 'Donner l’appareil photo à R-01', done: 'R-01 a l’appareil photo dès le départ (réglages du robot). En jeu : A pour la vue du robot, puis E.' },
  projector: { label: 'Donner le projecteur à R-01', done: 'R-01 a le projecteur dès le départ (réglages du robot). En jeu : P.' },
  gripper: { label: 'Donner la pince à R-01', done: 'R-01 a la pince dès le départ (réglages du robot).' },
  lamp: { label: 'Donner la lampe à R-01', done: 'R-01 a la lampe dès le départ (réglages du robot). En jeu : F.' },
  photoMemory: { label: 'Donner la mémoire photo à R-01', done: 'R-01 a la mémoire photo dès le départ (réglages du robot).' },
};
export const withCapability = (room: Room, id: GivenCapability): Room => withSettings(room, { capabilities: { ...room.settings?.capabilities, [id]: 'start' } });
export const withLaser = (room: Room): Room => withCapability(room, 'laser');

/** What the robot's settings need from the Lab: the document, its commit, the selection, the view's tools. */
export interface RobotSettingsHost {
  document(): Room | undefined;
  commit(room: Room): boolean;
  /** Chooses an object (a capsule, a floppy that grants a capability). */
  select(id: string): void;
  /** The next click on a floor in the view places the start (`undefined`: no view to click in). */
  placeStart?(): void;
  /** Puts a recharge station (a capsule R-01 does not start in) in the view, chosen. */
  addStation?(): void;
  /** « Personnages »: only what is R-01's own; its start, its stations, its battery and its falls are the level's, one click away. */
  build?(): void;
  /** « Personnages »: a gesture is made there, on the spot; `animate` then opens it in that same tab. */
  addGesture?(): void;
  /** « Animer », on this clip (or on its library to make one). */
  animate?(clip?: string): void;
  /** Rebuilds the panel at once (a ticked box keeps the focus, which holds the panel otherwise). */
  refresh(): void;
}

/** Degrees within −180 (excluded) to 180, to the tenth: R-01's heading at the start (`spawnHeading`). */
export function tidyHeading(degrees: number) {
  const turned = Math.round((((degrees % 360) + 540) % 360 - 180) * 10) / 10;
  return turned <= -180 ? 180 : turned || 0;
}

/** How R-01 starts the level: on the floor, ready to drive, or docked in its capsule (v74, ADR 0148). */
export type RobotStart = 'direct' | 'capsule';

const isCapsule = (entity: Entity): entity is Entity & { mechanism: CapsuleMechanism } => entity.mechanism?.type === 'capsule';
/** The capsule R-01 starts in, if any (one per level, room.ts). */
export const startCapsule = (room: Pick<Room, 'entities'>) => room.entities.filter(isCapsule).find(entity => entity.mechanism.start);
export const robotStart = (room: Pick<Room, 'entities'>): RobotStart => (startCapsule(room) ? 'capsule' : 'direct');

/**
 * The level starting from its capsule, or straight in robot mode (greg 2026-12-11). To the capsule:
 * the start capsule if there is one, else a recharge station of the level becomes it, else a new
 * capsule is put where R-01 started. Straight: the capsule stays as a recharge station, and R-01
 * starts just in front of its exit, on the floor.
 */
export function withRobotStart(room: Room, start: RobotStart, capsuleId?: string): Room {
  const capsules = room.entities.filter(isCapsule);
  if (start === 'direct') {
    const current = startCapsule(room);
    if (!current) return room;
    // In front of the exit, 41 cm from the open facade (a little more than R-01's half length),
    // whatever the capsule's size (CA-4: the default one is a third smaller).
    const [x, , z] = capsuleToWorld(current, [0, 0, CAPSULE_REFERENCE.depth / 2 + 0.41 * (room.robotScale ?? 1) / capsuleScale(current)[2]]);
    const floor = current.position[1] - current.size[1] / 2;
    return {
      ...room,
      spawn: [Math.round(x * 100) / 100, Math.round(floor * 100) / 100, Math.round(z * 100) / 100],
      entities: room.entities.map(entity => (entity === current ? { ...entity, mechanism: { ...current.mechanism, start: false } } as Entity : entity)),
    };
  }
  const chosen = capsules.find(entity => entity.id === capsuleId) ?? startCapsule(room) ?? capsules[0];
  if (chosen) {
    if (chosen.mechanism.start) return room;
    // A station too small for R-01 at its size in the level grows to hold it.
    const fit = Math.max(1, (room.robotScale ?? 1) * CAPSULE_SIZE[1] / chosen.size[1]);
    const size = chosen.size.map(value => Math.round(value * fit * 10000) / 10000) as Entity['size'];
    const [x, y, z] = chosen.position;
    const held = { ...chosen, size, position: [x, Math.round((y + (size[1] - chosen.size[1]) / 2) * 10000) / 10000, z] } as typeof chosen;
    return { ...room, entities: room.entities.map(entity => (isCapsule(entity) ? { ...(entity === chosen ? held : entity), mechanism: { ...entity.mechanism, start: entity === chosen } } as Entity : entity)) };
  }
  const [x, y, z] = room.spawn;
  const made = createPiece(room, 'capsule', x, z);
  const placed = { ...made, position: [made.position[0], Math.round((made.position[1] + y) * 10000) / 10000, made.position[2]] } as Entity;
  return { ...room, entities: [...room.entities, placed] };
}

/** Sections left open or closed by the author, kept from one showing of the robot to the next. */
const folded = new Map<string, boolean>([['start', true], ['stations', false], ['modes', true], ['drive', false], ['fall', false], ['battery', false], ['animations', false], ['idle', false]]);

/** `help`: the long explanation, on hover of the title; the body keeps one line at most. */
function group(key: string, title: string, help: string, ...children: (Node | string)[]) {
  const details = el('details', { className: 'edit-group robot-group' }, el('summary', { title: help }, title), ...children);
  details.dataset.robotGroup = key;
  details.open = folded.get(key) ?? true;
  details.ontoggle = () => folded.set(key, details.open);
  return details;
}

/**
 * Every setting of R-01 for this level, in the inspector (greg 2026-12-11): chosen from its row of
 * the scene tree, no longer in « Réglages niveau ». How it starts (capsule or not), its modes, its
 * capabilities, its battery and its idle reactions.
 */
export function robotSettings(room: Room, host: RobotSettingsHost): HTMLElement {
  const commit = (next: Room) => host.commit(next);
  const latest = () => host.document()!;
  const section = el('section', { className: 'robot-settings' });
  section.dataset.robotSettings = '';
  section.append(el('h2', { title: 'Réglages du robot pour ce niveau' }, 'Robot R‑01'));
  if (host.build) {
    const level = button('Départ, recharge, batterie, chutes : Construire ›', () => host.build!(), 'Ce qui dépend du niveau, dans l’inspecteur de Construire');
    level.className = 'link-button';
    level.dataset.robotBuild = '';
    section.append(modesGroup(), driveGroup(), capabilitiesGroup(), animationsGroup(), idleGroup(), level);
  } else section.append(startGroup(), stationsGroup(), modesGroup(), driveGroup(), capabilitiesGroup(), batteryGroup(), fallGroup(), animationsGroup(), idleGroup());
  return section;

  // ---- Départ ----
  function startGroup() {
    const start = robotStart(room);
    const capsules = room.entities.filter(isCapsule);
    const choices = el('div', { className: 'robot-start-choices', role: 'radiogroup', ariaLabel: 'Départ du robot' });
    const option = (value: RobotStart, title: string, text: string) => {
      const radio = el('input', { type: 'radio', name: 'robot-start', value, checked: start === value });
      radio.dataset.robotStart = value;
      radio.onchange = () => {
        if (!radio.checked) return;
        if (commit(withRobotStart(latest(), value))) host.refresh();
      };
      return el('label', { className: 'robot-start-choice', title: text }, radio, el('strong', {}, title));
    };
    choices.append(
      option('direct', 'Directement en mode robot', 'R-01 est posé au sol, prêt à rouler.'),
      option('capsule', 'Depuis la capsule de départ', 'La boîte technique s’ouvre au début : un clic ou un premier mouvement.'));
    const body: Node[] = [choices];
    const current = startCapsule(room);
    if (current) {
      if (capsules.length > 1) {
        const which = el('select');
        which.dataset.robotCapsule = '';
        for (const capsule of capsules) which.add(new Option(capsule.label, capsule.id, false, capsule === current));
        which.onchange = () => { if (commit(withRobotStart(latest(), 'capsule', which.value))) host.refresh(); };
        body.push(field('Capsule de départ', which));
      }
      const opening = el('select');
      opening.dataset.robotCapsuleOpening = '';
      opening.add(new Option('Complète (le couvercle se lève)', 'full'));
      opening.add(new Option('Façade seulement (tête repliée)', 'facade'));
      opening.value = current.mechanism.opening;
      opening.onchange = () => {
        const level = latest();
        commit({ ...level, entities: level.entities.map(entity => (entity.id === current.id && isCapsule(entity) ? { ...entity, mechanism: { ...entity.mechanism, opening: opening.value as CapsuleMechanism['opening'] } } as Entity : entity)) });
        host.refresh();
      };
      // CX-2 (réponse 500): out of a front-opening capsule, R-01 stands up again or stays folded.
      const standUp = el('input', { type: 'checkbox', checked: current.mechanism.standUp !== false });
      standUp.dataset.robotCapsuleStandUp = '';
      standUp.onchange = () => {
        const level = latest();
        commit({ ...level, entities: level.entities.map(entity => {
          if (entity.id !== current.id || !isCapsule(entity)) return entity;
          const mechanism = { ...entity.mechanism };
          if (standUp.checked) delete mechanism.standUp; else mechanism.standUp = false;
          return { ...entity, mechanism } as Entity;
        }) });
      };
      const standUpField = el('label', { className: 'robot-capsule-stand-up', title: 'R-01 se relève dans son mode de départ s’il est autorisé (tank déplié) ; sinon, ou décoché, il reste replié, vu par ses yeux.' }, standUp, ' Se relever à la sortie');
      standUpField.hidden = current.mechanism.opening !== 'facade';
      const raiseHead = el('input', { type: 'checkbox', checked: current.mechanism.raiseHead === true });
      raiseHead.dataset.robotCapsuleRaiseHead = '';
      raiseHead.onchange = () => {
        const level = latest();
        commit({ ...level, entities: level.entities.map(entity => {
          if (entity.id !== current.id || !isCapsule(entity)) return entity;
          const mechanism = { ...entity.mechanism };
          if (raiseHead.checked) mechanism.raiseHead = true; else delete mechanism.raiseHead;
          return { ...entity, mechanism } as Entity;
        }) });
      };
      const raiseHeadField = el('label', { className: 'robot-capsule-stand-up', title: 'R-01 lève la tête tout seul pendant que la façade s’ouvre ; décoché, il regarde le sol et le joueur la lève.' }, raiseHead, ' Lever la tête à l’ouverture');
      raiseHeadField.hidden = current.mechanism.opening !== 'facade';
      body.push(field('Ouverture', opening), standUpField, raiseHeadField,
        hint('La capsule fixe l’endroit et la direction du départ : déplacez-la et tournez-la dans la vue.'));
    } else {
      if (host.placeStart) {
        const place = button('Placer le départ dans la vue', () => host.placeStart!(), 'Cliquez ensuite un sol dans la vue');
        place.dataset.robotPlace = '';
        body.push(place);
      }
      const heading = el('input', { type: 'number', min: '-180', max: '180', step: '15', value: String(room.spawnHeading ?? 0), title: 'Vers où R‑01 regarde au départ : 0° vers le fond (−Z), 90° à gauche, −90° à droite. L’anneau de « Tourner » dans la vue fait la même chose.' });
      heading.dataset.robotStartHeading = '';
      heading.onchange = () => {
        if (!Number.isFinite(heading.valueAsNumber)) return;
        const { spawnHeading: _before, ...level } = latest();
        void _before;
        const turned = tidyHeading(heading.valueAsNumber);
        commit(turned ? { ...level, spawnHeading: turned } : level);
      };
      body.push(field('Orientation (°)', heading));
      if (capsules.length) body.push(hint(`${capsules.length} capsule(s) dans le niveau servent de station de recharge.`));
    }
    const size = el('input', { type: 'number', min: String(ROBOT_SCALE.min * 100), max: String(ROBOT_SCALE.max * 100), step: '10', value: String(Math.round((room.robotScale ?? 1) * 100)), title: 'Taille de R‑01 dans ce niveau, proportions gardées. Sa vitesse, sa portée et sa vue suivent ; il franchit les mêmes marches et saute aussi haut. Sa capsule de départ suit.' });
    size.dataset.robotSize = '';
    size.onchange = () => {
      const before = latest();
      if (size.valueAsNumber > 0) commit(resizeRobot(before, size.valueAsNumber / 100 / (before.robotScale ?? 1)));
    };
    body.push(field('Taille (%)', size));
    return group('start', 'Départ', 'Où et comment R-01 commence le niveau. Une capsule de départ se déplace et se tourne dans la vue ; elle recharge aussi sa batterie.', ...body);
  }

  // ---- Stations de recharge ----
  /** The capsules R-01 does not start in: where it recharges (réponse 200). */
  function stationsGroup() {
    const stations = room.entities.filter(isCapsule).filter(entity => !entity.mechanism.start);
    const list = el('ul', { className: 'robot-stations' });
    for (const station of stations) {
      const choose = button(station.label, () => host.select(station.id), 'Choisir cette station dans la vue : la déplacer, régler sa réserve');
      choose.className = 'link-button';
      list.append(el('li', {}, choose, el('small', {}, ` réserve ${station.mechanism.reserve}, pleine en ${station.mechanism.rechargeSeconds} s`)));
    }
    const body: Node[] = stations.length ? [list] : [hint('Aucune station : R-01 ne se recharge pas dans ce niveau, sauf dans sa capsule de départ.')];
    if (host.addStation) {
      const add = button('+ Poser une station de recharge', () => host.addStation!(), 'Une capsule qui s’ouvre en façade : R-01 s’y gare pour recharger sa batterie');
      add.dataset.robotAddStation = '';
      body.push(add);
    }
    return group('stations', stations.length ? `Stations de recharge (${stations.length})` : 'Stations de recharge',
      'Garé sur les deux contacts d’une capsule ouverte, sans bouger, R-01 recharge sa batterie depuis la réserve de la capsule. La première capsule posée donne une batterie à R-01.', ...body);
  }

  // ---- Animations du robot ----
  /**
   * The clips that make R-01 act (their robot tracks, « Animer » usage « Robot »): played or not
   * in this level, each one a click away from « Animer » (réponse 203).
   */
  function animationsGroup() {
    const clips = (room.animations?.clips ?? []).filter(clip => clip.tracks.some(track => track.type === 'robot'));
    const list = el('ul', { className: 'robot-animations' });
    for (const clip of clips) {
      const tracks = clip.tracks.filter(track => track.type === 'robot');
      const on = el('input', { type: 'checkbox', checked: tracks.some(track => track.enabled), title: 'Décoché : les pistes du robot de cette animation sont gardées mais ne sont pas jouées' });
      on.dataset.robotAnimation = clip.id;
      on.onchange = () => {
        const level = latest();
        const animations = level.animations;
        if (!animations) return;
        commit({ ...level, animations: { ...animations, clips: animations.clips.map(item => (item.id === clip.id ? { ...item, tracks: item.tracks.map(track => (track.type === 'robot' ? { ...track, enabled: on.checked } : track)) } : item)) } });
      };
      const item = el('li', {}, el('label', { className: 'inline' }, on, ` ${clip.label}${clip.autoplay ? ' (dès le début)' : ''}`));
      if (host.animate) {
        const open = button(host.addGesture ? 'Ouvrir ›' : 'Animer ›', () => host.animate!(clip.id), host.addGesture ? 'Ouvrir cette animation ici' : 'Ouvrir cette animation dans l’atelier « Animer »');
        open.className = 'link-button';
        open.dataset.robotAnimationOpen = clip.id;
        item.append(open);
      }
      list.append(item);
    }
    const body: Node[] = clips.length ? [list] : [hint('Aucune animation ne fait agir R-01 dans ce niveau (aller à un point, regarder, réagir, actionner).')];
    if (host.addGesture) {
      const add = button('+ Nouveau geste', () => host.addGesture!(), 'Un geste de R-01, à faire ici');
      add.dataset.robotGestureNew = '';
      body.push(add);
    } else if (host.animate) {
      const open = button(clips.length ? 'Ouvrir « Animer »' : '+ Créer une animation du robot (Animer)', () => host.animate!(), 'L’atelier « Animer », onglet des animations du robot');
      open.dataset.robotAnimationNew = '';
      body.push(open);
    }
    return group('animations', clips.length ? `Animations du robot (${clips.length})` : 'Animations du robot', 'Les animations du niveau qui font agir R-01 : aller à un point, regarder, réagir, actionner', ...body);
  }

  // ---- Modes ----
  /**
   * Robot modes (ADR 0092): which shapes the player may take here, and the one at the start. Two
   * or more: the selector appears at the upper left of the player's view (M or a click).
   */
  function modesGroup() {
    const allowed = allowedRobotModes(room.settings?.robotModes);
    const start = startRobotMode(room.settings?.robotModes);
    const grid = el('div', { className: 'robot-settings-modes' });
    for (const mode of robotModeCatalog) {
      const icon = el('span', { className: 'level-capability-icon' });
      icon.dataset.robotModeIcon = mode.id;
      icon.dataset.state = !allowed.includes(mode.id) ? 'hidden' : mode.id === start ? 'active' : 'available';
      icon.append(capabilityGlyph(mode.glyph, 'capability-glyph', 24));
      // The compact tank is always there (answer 343): its box stays checked.
      const box = el('input', { type: 'checkbox', checked: allowed.includes(mode.id), disabled: mode.id === 'compact', title: mode.id === 'compact' ? 'Toujours disponible : conduits, batterie faible' : '' });
      box.dataset.robotModeAllowed = mode.id;
      box.onchange = () => setRobotMode(mode.id, box.checked ? 'allow' : 'forbid');
      // ADR 0255: allowed but locked until a reaction unlocks it.
      const locked = room.settings?.robotModes?.locked?.includes(mode.id) === true;
      const lock = el('input', { type: 'checkbox', checked: locked, disabled: mode.id === 'compact' || !allowed.includes(mode.id) });
      lock.dataset.robotModeLocked = mode.id;
      lock.onchange = () => setRobotMode(mode.id, lock.checked ? 'lock' : 'unlock');
      const radio = el('input', { type: 'radio', name: 'robot-mode-start', checked: mode.id === start, disabled: locked || !allowed.includes(mode.id) });
      radio.dataset.robotModeStart = mode.id;
      radio.onchange = () => { if (radio.checked) setRobotMode(mode.id, 'start'); };
      grid.append(el('span', { className: 'robot-settings-mode' }, icon, ` ${mode.label}`),
        el('label', { className: 'inline' }, box, ' Autorisé'), el('label', { className: 'inline', title: 'Verrouillé au départ : une réaction le débloque (action « Forme du robot »)' }, lock, ' À débloquer'), el('label', { className: 'inline' }, radio, ' Au départ'));
    }
    // ES-4 (greg 2026-12-10, q. 166): E folds R-01 in front of a duct or a stairwell; off for a puzzle.
    const fold = el('input', { type: 'checkbox', checked: room.settings?.robotModes?.autoFold !== false, disabled: !allowed.includes('compact') });
    fold.dataset.robotAutoFold = '';
    fold.onchange = () => {
      const level = latest();
      const modes = level.settings?.robotModes ?? { allowed: [...allowedRobotModes(undefined)] };
      commit(withSettings(level, { robotModes: { allowed: modes.allowed, ...(modes.start ? { start: modes.start } : {}), ...(modes.locked ? { locked: modes.locked } : {}), ...(fold.checked ? {} : { autoFold: false as const }) } }));
      host.refresh();
    };
    const folding = el('label', { className: 'inline', title: 'Devant un conduit ou une cage d’escalier du tank, E replie le robot (tank compact), puis le redresse une fois sorti. À décocher pour une énigme où le joueur doit y penser seul.' },
      fold, ' Repli automatique devant un conduit (E)');
    // ROBOT-3b (greg, 2026-12-19): a trainee R-01, its arms under a straitjacket; the gripper is refused.
    const trainee = el('input', { type: 'checkbox', checked: room.settings?.trainee === true });
    trainee.dataset.robotTrainee = '';
    trainee.onchange = () => {
      commit(withSettings(latest(), { trainee: trainee.checked ? true : undefined }));
      host.refresh();
    };
    // SORTIE-6 (greg 2026-12-27): once freed, on its platform or anywhere, the arms stay in unless the author says so.
    const freed = el('input', { type: 'checkbox', checked: room.settings?.freedArms === true });
    freed.dataset.robotFreedArms = '';
    freed.onchange = () => {
      commit(withSettings(latest(), { freedArms: freed.checked ? true : undefined }));
      host.refresh();
    };
    const freeing = el('label', { className: 'inline', title: 'Quand la camisole est retirée (plateforme et bras, ou action de R-01). Coché : R-01 sort aussitôt ses bras. Décoché : ils restent rangés, le joueur les sort avec R.' },
      freed, ' Sort les bras une fois la camisole retirée');
    // VERINS-1 (greg 2026-12-25): what a leaning deck does to R-01, off for a level that wants it steady.
    const balance = el('input', { type: 'checkbox', checked: room.settings?.deckBalance !== false });
    balance.dataset.robotDeckBalance = '';
    balance.onchange = () => {
      commit(withSettings(latest(), { deckBalance: balance.checked ? undefined : false }));
      host.refresh();
    };
    const leaning = el('label', { className: 'inline', title: 'Sur une plateforme à vérins. Coché : le corps se penche pour compenser, et R-01 trébuche si la pente ou la secousse est trop forte (l’humanoïde d’abord, puis le tank debout ; le tank compact tient). Décoché : il tient toujours, sans réagir.' },
      balance, ' Réagit aux plateformes qui penchent');
    // MAINS-7: hands that hold something are not free for the controls.
    const busy = el('input', { type: 'checkbox', checked: room.settings?.hands?.busy === true });
    busy.dataset.robotHandsBusy = '';
    busy.onchange = () => {
      commit(withSettings(latest(), { hands: busy.checked ? { busy: true } : undefined }));
      host.refresh();
    };
    const taken = el('label', { className: 'inline', title: 'Coché : la main qui tient un objet n’actionne rien, une commande à deux mains les demande libres ; tête levée, R-01 appuie encore sur les boutons avec la tête. Décoché : R-01 actionne tout, même chargé.' },
      busy, ' Les mains prises n’actionnent rien');
    const apprentice = el('label', { className: 'inline', title: 'Les bras sont pris dans une camisole marquée TRAINEE / SUPERVISED TRAINING au dos : la pince est refusée (G), et R-01 appuie sur les boutons avec la tête, levée (tank debout) ; le reste marche (saut, modes, lampe).' },
      trainee, ' Robot stagiaire (sans pince)');
    return group('modes', 'Formes du robot',
      'Tank compact : tête repliée à l’avant du châssis, le robot passe plus bas ; toujours en vue robot, la tête regarde 45° en bas, 85° en haut et 12° sur les côtés. Tank debout : le robot actuel. Humanoïde : les yeux à hauteur de table. Le tank compact existe partout (conduits, batterie faible). Le sélecteur apparaît en haut à gauche du joueur (touches 1, 2, 3 ou clic).',
      grid, folding, leaning, taken, apprentice, ...(room.settings?.trainee ? [freeing] : []));
  }

  function setRobotMode(id: RobotModeId, change: 'allow' | 'forbid' | 'start' | 'lock' | 'unlock') {
    const level = latest();
    const allowed = new Set(allowedRobotModes(level.settings?.robotModes));
    let start = startRobotMode(level.settings?.robotModes);
    if (change === 'allow') allowed.add(id);
    if (change === 'forbid') allowed.delete(id);
    if (change === 'start') start = id;
    const locks = new Set(level.settings?.robotModes?.locked);
    if (change === 'lock') locks.add(id);
    if (change === 'unlock' || change === 'forbid') locks.delete(id);
    // At least one mode: the last one cannot be removed (the panel redraws it checked).
    if (!allowed.size) { host.refresh(); return; }
    const modes = robotModeIds.filter(mode => allowed.has(mode));
    const open = modes.filter(mode => !locks.has(mode));
    if (!open.includes(start)) start = open.includes(DEFAULT_ROBOT_MODE) ? DEFAULT_ROBOT_MODE : open[0]!;
    // Only the tall tank besides the compact one (always there): nothing to store.
    const plain = modes.filter(mode => mode !== 'compact').join() === DEFAULT_ROBOT_MODE && start === DEFAULT_ROBOT_MODE && !locks.size;
    const autoFold = level.settings?.robotModes?.autoFold;
    commit(withSettings(level, { robotModes: plain ? undefined : { allowed: modes, start, ...(locks.size ? { locked: [...locks] } : {}), ...(autoFold === false ? { autoFold } : {}) } }));
    host.refresh();
  }

  // ---- Conduite ----
  function driveGroup() {
    return group('drive', 'Conduite', 'Comment R-01 roule, tourne, freine et saute dans ce niveau, dans toutes ses formes ou dans une seule',
      ...drivePanel(room, change => commit(change(latest())), () => host.refresh()));
  }

  // ---- Capacités ----
  function capabilityOff(level: Room, id: CapabilityId) {
    return (level.settings?.capabilities?.[id] ?? DEFAULT_CAPABILITY_SOURCES[id]) === 'off';
  }

  /** How many capabilities R-01 has in this level, readable while the fold is closed. */
  function capabilitiesTitle(level = room) {
    const on = offeredCapabilityIds.filter(id => !capabilityOff(level, id)).length;
    return on ? `Capacités (${on} activée${on > 1 ? 's' : ''})` : 'Capacités (aucune activée)';
  }

  function capabilitiesGroup() {
    const block = el('div', { className: 'robot-capabilities' });
    block.dataset.levelCapabilities = '';
    block.append(el('p', { className: 'robot-capability-legend' }, el('b', {}, '?'), ' inconnue du joueur · ', el('b', {}, '!'), ' en panne au départ'));
    const names: Record<CapabilitySource, string> = { start: 'Dès le début', disk: 'Par disquette', off: 'Désactivée' };
    const states = { ready: 'prête', locked: 'à installer', off: 'interdite', suspended: 'coupée', faulty: 'en panne' } as const;
    const disks = room.entities.filter(entity => entity.mechanism?.type === 'item' && entity.mechanism.disk?.kind === 'capability');
    ensureCapabilitySprite(document);
    for (const id of offeredCapabilityIds) {
      const select = el('select');
      select.add(new Option('Défaut', ''));
      select.title = `Défaut : ${names[DEFAULT_CAPABILITY_SOURCES[id]].toLowerCase()}${DEFAULT_CAPABILITY_SOURCES[id] === 'off' ? '' : ', sans apparaître dans la barre du joueur'}`;
      for (const value of ['start', 'disk', 'off'] as const) select.add(new Option(names[value], value));
      select.value = room.settings?.capabilities?.[id] ?? '';
      select.onchange = () => {
        setCapability(id, select.value as CapabilitySource | '');
        if (host.document()) paint(latest());
      };
      const state = el('span', { className: 'level-state' });
      state.dataset.capabilityState = id;
      // The icon as the HUD will show it when the level starts (same sprite, same states).
      // One click on it gives the capability, or takes it away (OPTIM-8).
      const glyph = el('button', { type: 'button', className: 'level-capability-icon' });
      glyph.dataset.capabilityIcon = id;
      glyph.onclick = () => {
        select.value = capabilityOff(latest(), id) ? 'start' : 'off';
        select.dispatchEvent(new Event('change'));
      };
      glyph.append(capabilityGlyph(capabilityCatalog.find(item => item.id === id)!.glyph, 'capability-glyph', 24), capabilityGlyph('lock', 'capability-lock', 12));
      const flags: HTMLInputElement[] = [];
      /** Painted from the document now, and again at once after a tick box (the panel waits for the focus to leave). */
      const paint = (level: Room) => {
        const start = level.settings?.capabilityStates?.[id];
        const status = capabilityStatus(id, { room: level.settings?.capabilities, faulty: new Set(start?.faulty ? [id] : []) });
        state.textContent = `Au départ : ${states[status]}`;
        state.dataset.state = status;
        const shown = capabilityHudState(status, capabilityKnownAtStart(id, level.settings?.capabilities, undefined, level.settings?.capabilityStates), false);
        glyph.dataset.state = shown;
        const off = capabilityOff(level, id);
        const title = block.parentElement?.querySelector('summary');
        if (title) title.textContent = capabilitiesTitle(level);
        glyph.ariaPressed = String(!off);
        glyph.ariaLabel = `${off ? 'Activer' : 'Désactiver'} : ${capabilityLabels[id]}`;
        glyph.title = `Cliquer pour ${off ? 'activer' : 'désactiver'} · ${state.textContent} · dans la barre du joueur : ${capabilityHudStateLabels[shown].toLowerCase()}`;
        // A forbidden capability has nothing to hide nor to break (a box already ticked can be unticked).
        for (const box of flags) box.disabled = status === 'off' && !box.checked;
      };
      const flag = (key: 'hidden' | 'faulty', mark: string, title: string) => {
        const box = el('input', { type: 'checkbox', checked: Boolean(room.settings?.capabilityStates?.[id]?.[key]), title, ariaLabel: `${title.split(' : ')[0]!} : ${capabilityLabels[id]}` });
        flags.push(box);
        box.dataset.capabilityFlag = `${id}.${key}`;
        box.onchange = () => {
          setCapabilityStart(id, key, box.checked);
          if (host.document()) paint(latest());
        };
        return el('label', { className: 'robot-capability-flag', title }, box, el('span', { ariaHidden: 'true' }, mark));
      };
      const granting = disks.filter(disk => disk.mechanism?.type === 'item' && disk.mechanism.disk?.grants === id);
      const by = granting.length
        ? el('span', { className: 'level-by' }, 'Accordée par : ', ...granting.flatMap((disk, index) => [index ? ', ' : '', button(disk.label, () => host.select(disk.id), 'Sélectionner cette disquette')]))
        : undefined;
      // One line per capability (greg 2026-12-22 « compacter »): its icon says how it starts, two marks set it apart.
      const row = el('div', { className: 'robot-capability' }, glyph, field(capabilityLabels[id], select),
        flag('hidden', '?', 'Inconnue : absente du HUD jusqu’à ce qu’une réaction la fasse connaître ou que sa disquette l’installe'),
        flag('faulty', '!', 'En panne : refusée jusqu’à ce qu’une réaction la répare ou que sa disquette soit réinstallée'), state);
      paint(room);
      row.dataset.robotCapability = id;
      if (by) row.append(by);
      block.append(row);
    }
    // Open at first in a level where R-01 has none (a new level): that is where the author gives them.
    if (!folded.has('capabilities')) folded.set('capabilities', offeredCapabilityIds.every(id => capabilityOff(room, id)));
    return group('capabilities', capabilitiesTitle(), '« Dès le début » ou « Par disquette » : la capacité apparaît dans la barre du joueur (en haut à gauche). Un clic sur l’icône l’active ou la désactive. « Par disquette » : elle s’installe en insérant une disquette qui l’accorde dans un terminal de ZIA. « Défaut » la garde utilisable sans l’afficher ; « Désactivée » la retire. « Inconnue » : proposée mais absente de la barre au départ. « En panne » : refusée, en rouge. Les réactions (action « Capacité du robot ») les changent en jeu.', block);
  }

  function setCapabilityStart(id: CapabilityId, key: 'hidden' | 'faulty', on: boolean) {
    const level = latest();
    const starts: Record<string, NonNullable<CapabilityStart[CapabilityId]>> = { ...level.settings?.capabilityStates };
    const entry = { ...starts[id] };
    if (on) entry[key] = true;
    else delete entry[key];
    if (Object.keys(entry).length) starts[id] = entry;
    else delete starts[id];
    commit(withSettings(level, { capabilityStates: Object.keys(starts).length ? starts as CapabilityStart : undefined }));
  }

  function setCapability(id: CapabilityId, value: CapabilitySource | '') {
    const level = latest();
    const capabilities = { ...level.settings?.capabilities };
    if (value) capabilities[id] = value;
    else delete capabilities[id];
    commit(withSettings(level, { capabilities: Object.keys(capabilities).length ? capabilities : undefined }));
  }

  // ---- Batterie ----
  function batteryGroup() {
    const battery = room.battery;
    const enabled = el('input', { type: 'checkbox', checked: Boolean(battery) });
    enabled.dataset.robotBattery = '';
    const fallback = CAPSULE_BATTERY;
    const numbers = {
      capacity: el('input', { type: 'number', min: '1', max: '100000', step: '1', value: String(battery?.capacity ?? fallback.capacity) }),
      perMetre: el('input', { type: 'number', min: '0', max: '1000', step: '0.1', value: String(battery?.perMetre ?? fallback.perMetre) }),
      perRadian: el('input', { type: 'number', min: '0', max: '1000', step: '0.05', value: String(battery?.perRadian ?? fallback.perRadian) }),
      lampPerSecond: el('input', { type: 'number', min: '0', max: '1000', step: '0.01', value: String(battery?.lampPerSecond ?? fallback.lampPerSecond) }),
      perAction: el('input', { type: 'number', min: '0', max: '1000', step: '0.5', value: String(battery?.perAction ?? fallback.perAction) }),
      idlePerSecond: el('input', { type: 'number', min: '0', max: '1000', step: '0.01', value: String(battery?.idlePerSecond ?? fallback.idlePerSecond) }),
    };
    // Optional (greg, 2026-12-12): the share spent folded in « Tank compact » (in %), the charge at the start.
    const compact = el('input', { type: 'number', min: '0', max: '100', step: '5', value: String(Math.round((battery?.compactFactor ?? COMPACT_BATTERY_FACTOR) * 100)) });
    // What the other postures cost (greg, 2026-12-22), in % too.
    const percentInput = (value: number, min: number, max: number) => el('input', { type: 'number', min: String(min), max: String(max), step: '5', value: String(Math.round(value * 100)) });
    const postures = {
      humanoidFactor: { input: percentInput(battery?.humanoidFactor ?? HUMANOID_BATTERY_FACTOR, 100, 1000), fallback: HUMANOID_BATTERY_FACTOR, min: 1, max: 10 },
      armsShare: { input: percentInput(battery?.armsShare ?? ARMS_BATTERY_SHARE, 0, 500), fallback: ARMS_BATTERY_SHARE, min: 0, max: 5 },
      carryShare: { input: percentInput(battery?.carryShare ?? CARRY_BATTERY_SHARE, 0, 500), fallback: CARRY_BATTERY_SHARE, min: 0, max: 5 },
    };
    const postureInputs = Object.values(postures).map(({ input }) => input);
    for (const [key, { input }] of Object.entries(postures)) input.dataset.robotBatteryField = key;
    const start = el('input', { type: 'number', min: '1', max: '100', step: '1', value: String(battery?.startPercent ?? 100) });
    for (const [key, input] of Object.entries(numbers)) input.dataset.robotBatteryField = key;
    compact.dataset.robotBatteryField = 'compactFactor';
    start.dataset.robotBatteryField = 'startPercent';
    for (const input of [...Object.values(numbers), compact, start, ...postureInputs]) input.disabled = !battery;
    const change = () => {
      const level = latest();
      if (!enabled.checked) {
        commit({ ...level, battery: undefined });
        host.refresh();
        return;
      }
      const read = Object.fromEntries(Object.entries(numbers).map(([key, input]) => [key, input.valueAsNumber])) as Record<keyof typeof numbers, number>;
      const factor = compact.valueAsNumber / 100;
      const percent = start.valueAsNumber;
      if ([...Object.values(read), factor, percent, ...postureInputs.map(input => input.valueAsNumber)].some(value => !Number.isFinite(value))) return;
      // Defaults are written as nothing: older levels keep the same document.
      const next: NonNullable<Room['battery']> = {
        ...read,
        ...(Math.abs(factor - COMPACT_BATTERY_FACTOR) > 1e-9 ? { compactFactor: Math.min(1, Math.max(0, factor)) } : {}),
        ...Object.fromEntries(Object.entries(postures)
          .map(([key, { input, fallback: usual, min, max }]) => [key, Math.min(max, Math.max(min, input.valueAsNumber / 100)), usual] as const)
          .filter(([, value, usual]) => Math.abs(value - usual) > 1e-9).map(([key, value]) => [key, value])),
        ...(percent < 100 ? { startPercent: Math.min(100, Math.max(1, percent)) } : {}),
      };
      commit({ ...level, battery: next });
      if (!battery) host.refresh();
    };
    enabled.onchange = change;
    for (const input of [...Object.values(numbers), compact, start, ...postureInputs]) input.onchange = change;
    const reach = battery ? autonomyText(battery) : '';
    return group('battery', battery ? 'Batterie (limitée)' : 'Batterie',
      'Le tank debout paie 100 % de chaque coût (rouler, lampe, repos, actions) ; les autres formes paient leur pourcentage, les bras sortis et un objet porté s’y ajoutent. Lampe en boost : ×6. Le joueur voit sa consommation sous l’icône de batterie. « Par seconde au repos » à 0 : rester immobile sans lampe ne coûte rien dans aucune forme. Batterie vide : écran noir « LOW BATTERY » et retour au démarrage pour relancer le niveau depuis zéro.',
      el('label', { className: 'inline' }, enabled, ' Exploration à batterie limitée'),
      el('div', { className: 'robot-numbers' },
        field('Capacité', numbers.capacity), field('Charge au départ (%)', start),
        field('Par mètre parcouru', numbers.perMetre), field('Par radian tourné', numbers.perRadian),
        field('Par seconde de lampe', numbers.lampPerSecond), field('Par action', numbers.perAction), field('Par seconde au repos', numbers.idlePerSecond),
        field('Conso. replié (%)', compact), field('Conso. humanoïde (%)', postures.humanoidFactor.input),
        field('Bras sortis (+ %)', postures.armsShare.input), field('Objet porté (+ %)', postures.carryShare.input)),
      ...(reach ? [hint(reach)] : []));
  }

  // ---- Réactions d'inactivité ----
  /** Waiting reactions of R-01 (docs/34 § 5): one delay D, the whole ladder follows it. */
  // ---- Chute (lot P-3, greg answer 131) ----
  function fallGroup() {
    const rule = room.settings?.fall ?? 'checkpoint';
    const pits = room.entities.filter(entity => entity.mechanism?.type === 'zone' && entity.mechanism.pit).length;
    const option = (value: 'checkpoint' | 'disconnect', title: string, text: string) => {
      const radio = el('input', { type: 'radio', name: 'robot-fall', value, checked: rule === value });
      radio.dataset.robotFall = value;
      // The default (back to the last safe place) is written as nothing: older levels stay unchanged.
      radio.onchange = () => { if (radio.checked) commit(withSettings(latest(), { fall: value === 'checkpoint' ? undefined : value })); };
      return el('label', { className: 'robot-start-choice', title: text }, radio, el('strong', {}, title));
    };
    const choices = el('div', { className: 'robot-start-choices', role: 'radiogroup', ariaLabel: 'En cas de chute' },
      option('checkpoint', 'Reprise', 'R-01 repart du dernier « Point de reprise » traversé, sinon d’où il se tenait sur un sol ferme une seconde avant.'),
      option('disconnect', 'Déconnexion', 'R-01 repart du départ du niveau.'));
    // Lot PF-2 (docs/92): how long R-01 is seen falling in the dark, the camera still over the hole.
    const hold = room.settings?.fallHold ?? 0.8;
    const range = el('input', { type: 'range', min: '0', max: '3', step: '0.1', value: String(hold) });
    range.setAttribute('aria-label', 'Durée de la chute');
    range.dataset.robotFallHold = '';
    const shown = el('output', {}, `${String(hold).replace('.', ',')} s`);
    range.oninput = () => { shown.textContent = `${String(range.valueAsNumber).replace('.', ',')} s`; };
    // The default (0,8 s) is written as nothing: older levels stay unchanged.
    range.onchange = () => commit(withSettings(latest(), { fallHold: Math.abs(range.valueAsNumber - 0.8) < 1e-6 ? undefined : range.valueAsNumber }));
    const slider = el('label', { className: 'settings-slider' }, 'Chute vue', range, shown);
    slider.title = 'R-01 tombe dans le noir, la caméra reste au-dessus du trou, puis il repart (0 : aussitôt)';
    return group('fall', 'En cas de chute', 'Où R-01 repart après une chute dans un trou noir', choices, slider,
      hint(pits ? (pits > 1 ? `${pits} trous noirs dans le niveau.` : 'Un trou noir dans le niveau.') : 'Aucun trou noir dans le niveau : posez-en un depuis « Plateformes ».'));
  }

  function idleGroup() {
    const reactions = room.settings?.idleReactions;
    const enabled = el('input', { type: 'checkbox', checked: reactions?.enabled ?? true });
    enabled.dataset.idleEnabled = '';
    const delay = el('input', {
      type: 'number', min: String(IDLE_DELAY.min), max: String(IDLE_DELAY.max), step: '5',
      value: String(reactions?.delay ?? IDLE_DELAY.default), disabled: !(reactions?.enabled ?? true),
    });
    delay.dataset.idleDelay = '';
    const change = () => {
      delay.disabled = !enabled.checked;
      const value = Math.round(delay.valueAsNumber);
      if (!Number.isFinite(value) || value < IDLE_DELAY.min || value > IDLE_DELAY.max) return;
      // The default (on, 30 s) is written as nothing: older levels stay unchanged.
      const idleReactions = enabled.checked && value === IDLE_DELAY.default ? undefined : { enabled: enabled.checked, delay: value };
      commit(withSettings(latest(), { idleReactions }));
    };
    enabled.onchange = change;
    delay.onchange = change;
    const d = reactions?.delay ?? IDLE_DELAY.default;
    return group('idle', 'Réactions d’inactivité',
      `Sans touche ni souris pendant ${d} s : coup d’œil alentour, ou vertige face à un vide de plus de 30 cm. Puis regard vers le joueur (${Math.round(d * 1.5)} s), soupirs (${d * 2} s), somnolence (${d * 3} s) et sommeil (${d * 4} s). Présentation seulement : rien ne change dans le jeu.`,
      el('label', { className: 'inline' }, enabled, ' Le robot réagit quand le joueur ne touche à rien'),
      field('Délai (s)', delay));
  }
}
