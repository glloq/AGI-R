import './test-panel.css';
import { roomAtPoint } from '../../content/floor-plan';
import { storeyCount, storeyLabel } from '../../content/floor-plan-storeys';
import { robotModeIds, robotModeLabels } from '../../content/robot-modes';
import { STANDARD_LIGHTING, type Room } from '../../content/room';
import { World } from '../../runtime/world';
import type { WorldSnapshot } from '../../runtime/world-snapshot';
import { roomMaskUniforms } from '../../rendering/room-mask';
import { masterVolume, soundMuted } from '../../audio/volume';
import { button, el, hint } from '../dom';
import { icon } from '../icons';
import { KeptPrefs } from '../kept-prefs';
import { comicMode, keyHintsShown, showMetrics, volumeFields, wireVolumes } from '../layout';
import { brightness } from '../player-corner';
import type { startSession } from '../session';
import { objectiveLines } from '../why';
import { mountCharacters } from './characters';
import { mountMemories } from './memories';
import { beforeDoor, doorsOf, insideRoom, mainDoor, passStep, type Place } from './passing';

type Session = ReturnType<typeof startSession>;

export interface TestPanelHost {
  /** The level being played; undefined while it is edited or loading. */
  session(): Session | undefined;
  /** The same level again: from its start, or from a world made ready. */
  replay(room: Room, world?: World): void;
  /** Draws the collision boxes, the detection zones and the movement of R-01 over the room. */
  debug(layers: { readonly colliders: boolean; readonly zones: boolean; readonly physics: boolean }): void;
  /** The Lab's graphics profile. */
  readonly profile: HTMLSelectElement;
  /** « Pourquoi ? » and « Réglages du Lab ». */
  why(): void;
  settings(): void;
  /** Back to the editor, on this character in « Personnages ». */
  character(id: string): void;
}

/** Simulated seconds left between two steps passed one after the other: the reactions of the first one start. */
const BETWEEN_STEPS = 1.2;
const SPEEDS = [0.25, 0.5, 1, 2, 4];
const MODES = robotModeIds.map(id => ({ id, label: robotModeLabels[id] }));
const speedText = (factor: number) => `×${String(factor).replace('.', ',')}`;
const metre = (value: number) => value.toFixed(2).replace('.', ',');

/**
 * « Contrôles du test » (lot TEST-1, docs/203): what an author needs at hand while testing a level,
 * in a column beside the view, the game going on. Nothing here is written in the level: it acts on
 * the running world with the test tools of the session, and ends with the test.
 */
export function mountTestPanel(centre: HTMLElement, host: TestPanelHost) {
  const panel = el('aside', { className: 'test-panel' });
  panel.dataset.testPanel = '';
  panel.setAttribute('aria-label', 'Contrôles du test');
  const said = el('p', { className: 'test-said' });
  said.dataset.testSaid = '';
  said.setAttribute('role', 'status');
  const say = (text: string) => { said.textContent = text; said.hidden = false; };

  /** The level whose lists are shown, the view the lasting choices were given to. */
  let listed: Room | undefined;
  let seen: Session | undefined;
  // Choices that last from one test to the next, until they are turned off.
  let speed = 1;
  let fullBattery = false;
  let allOpen = false;
  let nightSight = false;
  const layers = { colliders: false, zones: false, physics: false };
  /** Steps asked for and not passed yet, by index. */
  const queue: number[] = [];
  let nextAt = 0;
  let mark: { readonly room: string; readonly snapshot: WorldSnapshot; readonly place: Place; readonly name: string } | undefined;

  /** Runs `act` on the level being played, then gives the keys back to R-01. */
  const play = (act: (session: Session, world: World) => void) => {
    const session = host.session();
    if (!session) return;
    act(session, session.world);
    host.session()?.edit.canvas.focus({ preventScroll: true });
    refresh();
  };
  const tool = (name: string, label: string, act: (session: Session, world: World) => void, title = '', sign?: Parameters<typeof icon>[0]) => {
    const node = button(label, () => play(act), title);
    node.dataset.test = name;
    if (sign) {
      node.classList.add('has-icon');
      node.innerHTML = icon(sign);
      node.append(el('span', {}, label));
    }
    return node;
  };
  const check = (name: string, label: string, act: (on: boolean, session: Session) => void, title = '') => {
    const box = el('input', { type: 'checkbox' });
    box.dataset.test = name;
    box.onchange = () => play(session => act(box.checked, session));
    const line = el('label', { className: 'test-check', title }, box, ` ${label}`);
    return { box, line };
  };
  /** A part that folds on its title, kept as it was left; beside the title, what matters of it while folded. */
  const folds = new KeptPrefs('agi-r-test-sections');
  const section = (name: string, title: string, open: boolean, ...content: (Node | string)[]) => {
    const state = el('output');
    const node = el('details', { open: folds.flag(name, open) }, el('summary', {}, el('span', {}, title), state), el('div', {}, ...content));
    node.dataset.testSection = name;
    node.ontoggle = () => { folds.set(name, node.open); refresh(); };
    return { node, tell: (text: string) => { if (state.textContent !== text) state.textContent = text; } };
  };
  const row = (...content: Node[]) => el('div', { className: 'test-row' }, ...content);

  // ---- Time -------------------------------------------------------------------------------------
  const pause = tool('pause', 'Pause', session => session.setPaused(!session.paused), 'Fige le jeu, ou le fait repartir');
  const step = tool('step', 'Un pas', session => session.step(), 'En pause : avance d’un pas de simulation (1/30 s)', 'stepForward');
  const speeds = SPEEDS.map(factor => {
    const node = tool(`speed-${factor}`, speedText(factor), session => { speed = factor; session.setSpeed(factor); }, 'Vitesse du jeu pendant les tests');
    node.setAttribute('role', 'radio');
    return node;
  });
  const speedRow = el('div', { className: 'test-speeds' }, ...speeds);
  speedRow.setAttribute('role', 'radiogroup');
  speedRow.setAttribute('aria-label', 'Vitesse du jeu');
  const restart = tool('restart', 'Recommencer', (_, world) => {
    queue.length = 0;
    host.replay(world.room);
    say('Niveau relancé depuis son début.');
  }, 'Le niveau depuis zéro', 'reset');

  // ---- Steps ------------------------------------------------------------------------------------
  const pass = tool('pass', 'Passer cette étape', (_, world) => {
    const next = remaining(world)[0];
    if (next !== undefined) ask([next]);
  }, 'Fait comme si l’étape était réussie : le niveau joue ses réactions et ouvre ses portes, et R-01 est posé devant la porte ouverte', 'nextKey');
  pass.classList.add('primary');
  const steps = el('ol', { className: 'test-steps' });
  steps.dataset.testSteps = '';
  const rooms = el('select');
  rooms.dataset.test = 'room';
  rooms.setAttribute('aria-label', 'Aller dans une pièce');
  rooms.onchange = () => play((_, world) => {
    const plan = world.room.floorPlan;
    const name = plan?.rooms.find(item => item.id === rooms.value)?.label ?? '';
    const place = insideRoom(world, rooms.value);
    rooms.value = '';
    say(place && world.testPlace(place.position, place.heading) ? `R-01 est dans « ${name} ».` : `Pas de place libre pour R-01 dans « ${name} ».`);
  });
  const setMark = tool('mark', 'Poser un repère', (_, world) => {
    mark = {
      room: world.room.id, snapshot: world.snapshot(), place: { position: [...world.player], heading: world.heading },
      name: where(world)?.label ?? 'ici',
    };
    say('Repère posé : « Y revenir » remet le niveau exactement dans cet état.');
  }, 'Garde l’état du niveau à cet instant : place de R-01, portes, mémoires, objets');
  const goMark = tool('to-mark', 'Y revenir', (_, world) => {
    if (!mark) return;
    queue.length = 0;
    const back = World.restore(world.room, mark.snapshot);
    if (back) {
      host.replay(world.room, back);
      return say('Retour au repère.');
    }
    // The level was edited since, its state no longer fits: R-01's place still does.
    host.replay(world.room);
    const placed = host.session()?.world.testPlace(mark.place.position, mark.place.heading);
    say(placed ? 'L’état gardé ne va plus avec ce niveau : il repart de zéro, R-01 à la place du repère.' : 'L’état gardé ne va plus avec ce niveau, et la place du repère est prise : départ normal.');
  }, 'Remet le niveau dans l’état du repère');

  // ---- R-01, doors and logic ----------------------------------------------------------------------
  const battery = check('battery', 'Batterie toujours pleine', on => { fullBattery = on; });
  const charge = el('input', { type: 'range', min: '0', max: '100', step: '5' });
  charge.dataset.test = 'charge';
  const chargeValue = el('output');
  charge.oninput = () => play((_, world) => {
    const full = world.room.battery?.capacity;
    if (full === undefined) return;
    fullBattery = false;
    world.body.charge = full * Number(charge.value) / 100;
  });
  const chargeLine = el('label', {}, 'Charge ', charge, ' ', chargeValue);
  const mode = el('select', {}, ...MODES.map(({ id, label }) => new Option(label, id)));
  mode.dataset.test = 'mode';
  mode.onchange = () => play((_, world) => {
    const wanted = MODES.find(({ id }) => id === mode.value)!;
    const refused = world.modeRefusal(wanted.id);
    if (!refused) world.apply({ type: 'mode', mode: wanted.id });
    say(refused ? `« ${wanted.label} » refusé : ${{ off: 'ce niveau ne donne pas (encore) cette forme', load: 'R-01 porte un objet trop lourd', space: 'pas assez de hauteur ici', battery: 'batterie trop faible' }[refused]}.` : `R-01 passe en « ${wanted.label} ».`);
  });
  const unlock = tool('unlock', 'Donner toutes ses capacités', (_, world) => {
    world.testUnlock();
    say('R-01 a tout ce que ce niveau lui donne d’habitude en chemin.');
  }, 'Tout ce que le niveau donne en chemin (disquettes, formes verrouillées), tout de suite');
  const nearest = tool('open-near', 'Ouvrir la porte proche', (_, world) => {
    const away = (at: readonly number[]) => Math.hypot(at[0]! - world.player[0], (at[1]! - world.player[1]) * 3, at[2]! - world.player[2]);
    const door = doorsOf(world.room).filter(item => !world.active(item.id)).sort((a, b) => away(a.position) - away(b.position))[0];
    if (!door) return say('Aucune porte fermée.');
    world.force(door.id, true);
    say(`« ${door.label} » est tenue ouverte.`);
  }, 'La porte fermée la plus proche de R-01, tenue ouverte jusqu’à la fin du test');
  const doors = check('open-all', 'Toutes les portes ouvertes', (on, session) => {
    allOpen = on;
    holdDoors(session.world, on);
  });
  const reactions = el('select');
  reactions.dataset.test = 'reaction';
  reactions.setAttribute('aria-label', 'Lancer une réaction');
  reactions.onchange = () => play((_, world) => {
    const reaction = world.room.reactions?.find(item => item.id === reactions.value);
    reactions.value = '';
    if (!reaction) return;
    world.reactions?.launch(reaction.id);
    say(`« ${reaction.label} » lancée.`);
  });
  const door = el('select');
  door.dataset.test = 'door';
  door.setAttribute('aria-label', 'Ouvrir ou refermer une porte');
  door.onchange = () => play((_, world) => {
    const chosen = world.room.entities.find(item => item.id === door.value);
    door.value = '';
    if (!chosen) return;
    const held = world.forcedSignals.get(chosen.id) === true;
    world.force(chosen.id, held ? undefined : true);
    say(held ? `« ${chosen.label} » est rendue au niveau.` : `« ${chosen.label} » est tenue ouverte. La choisir encore la rend au niveau.`);
  });
  const memories = mountMemories(change => play((_, world) => change(world)));
  const characters = mountCharacters(id => host.character(id));
  const why = button('Qu’est-ce qui bloque ?', () => host.why(), 'Ce que le niveau attend maintenant, et ce que reçoit chaque objet');
  why.dataset.openWhy = '';

  // ---- Sound and picture ----------------------------------------------------------------------------
  const mute = check('mute', 'Couper le son', on => { soundMuted(on); });
  const volumes = el('div', { className: 'test-volumes' });
  volumes.innerHTML = volumeFields;
  volumes.addEventListener('change', () => play(() => undefined));
  const light = el('input', { type: 'range', min: '0.6', max: '1.8', step: '0.05' });
  light.dataset.test = 'brightness';
  const lightValue = el('output');
  const lit = () => { lightValue.textContent = `${Math.round(Number(light.value) * 100)} %`; };
  light.oninput = () => {
    brightness(Number(light.value));
    lit();
    window.dispatchEvent(new Event('agi-brightness'));
  };
  light.onchange = () => play(() => undefined);
  const night = check('night', 'Voir dans le noir', (on, session) => {
    nightSight = on;
    lightUp(session, on);
  }, 'Éclaire tout le niveau, sans changer ses lampes');
  const quality = el('select', {}, ...[['eco', 'Éco'], ['normal', 'Normal'], ['fluid', 'Qualité']].map(([value, label]) => new Option(label, value)));
  quality.dataset.test = 'quality';
  quality.onchange = () => play(() => {
    host.profile.value = quality.value;
    host.profile.dispatchEvent(new Event('change'));
  });
  const metrics = check('metrics', 'Images par seconde', on => { showMetrics(on); });
  const colliders = check('colliders', 'Collisions', on => { layers.colliders = on; host.debug(layers); }, 'Les boîtes qui arrêtent R-01');
  const zones = check('zones', 'Zones de détection', on => { layers.zones = on; host.debug(layers); });
  const physics = check('physics', 'Mouvement de R-01', on => { layers.physics = on; host.debug(layers); }, 'Vitesse, appuis et obstacles pris en compte');
  const hints = check('key-hints', 'Touches à l’écran', on => { keyHintsShown(on); });
  const comic = check('comic', 'Mode BD', on => { comicMode(on); });
  const spot = el('p', { className: 'test-spot' });
  spot.dataset.testSpot = '';
  const settings = button('Autres réglages du Lab…', () => host.settings());
  settings.dataset.test = 'settings';

  const noSteps = hint('Ce niveau n’a pas d’étapes : elles s’écrivent dans « Réglages du niveau », Objectifs.');
  const parts = {
    time: section('time', 'Temps', true, row(pause, step), speedRow, restart),
    steps: section('steps', 'Étapes', true, pass, steps, noSteps, why),
    places: section('places', 'Pièces et repère', true, rooms, row(setMark, goMark)),
    characters: section('characters', 'Personnages', false, ...characters.nodes),
    sound: section('sound', 'Son', false, mute.line, volumes),
    picture: section('picture', 'Image', false, el('label', {}, 'Luminosité ', light, ' ', lightValue), night.line, el('label', {}, 'Qualité ', quality), hints.line, comic.line),
    robot: section('robot', 'R-01', false, el('label', {}, 'Forme ', mode), chargeLine, battery.line, unlock),
    doors: section('doors', 'Portes', false, nearest, door, doors.line),
    logic: section('logic', 'Réactions et mémoires', false, reactions, memories.list),
    checks: section('checks', 'Vérifications', false, metrics.line, colliders.line, zones.line, physics.line, spot),
  };
  panel.append(said, ...Object.values(parts).map(({ node }) => node), settings);
  // A click on a button leaves the keyboard to the game; a slider or a list keeps its own keys.
  panel.addEventListener('pointerdown', event => { if ((event.target as Element).closest('button, summary')) event.preventDefault(); });
  panel.addEventListener('keydown', event => { if ((event.target as Element).matches('input, select')) event.stopPropagation(); });
  centre.append(panel);

  // ---- Acting on the level ----------------------------------------------------------------------------
  function remaining(world: World) {
    const proven = world.objectiveProgress?.proven ?? [];
    return (world.room.objectives?.steps ?? []).map((_, index) => index).filter(index => !proven.includes(index) && !queue.includes(index));
  }
  function ask(indexes: readonly number[]) {
    queue.push(...indexes);
    nextAt = 0;
    const session = host.session();
    if (session?.paused) session.setPaused(false);
    advance();
  }
  /** Passes the steps asked for, one after the other, then puts R-01 where the next one begins. */
  function advance() {
    const world = host.session()?.world;
    if (!world || !queue.length || world.playedTime < nextAt) return;
    const index = queue.shift()!;
    const objective = world.room.objectives?.steps[index];
    if (!objective) return;
    const label = objective.label ?? objectiveLines(world.room, [])[index]!.text;
    const { doors: opened, route } = passStep(world, objective);
    nextAt = world.playedTime + BETWEEN_STEPS;
    if (queue.length) return say(`« ${label} » passée…`);
    const door = mainDoor(world.room, opened);
    const place = door && beforeDoor(world, door);
    const moved = place && world.testPlace(place.position, place.heading);
    say(`« ${label} » passée. ${moved ? `R-01 est devant « ${door.label} », qui s’ouvre.`
      : route.by === 'force' ? 'Son objet est tenu dans l’état attendu.' : 'Elle n’ouvre pas de porte : R-01 reste où il est.'}`);
  }
  function holdDoors(world: World, on: boolean) {
    for (const { id } of doorsOf(world.room)) if (on || world.forcedSignals.has(id)) world.force(id, on ? true : undefined);
  }
  function lightUp(session: Session, on: boolean) {
    const lighting = session.world.room.lighting ?? STANDARD_LIGHTING;
    session.edit.lighting(on ? { ...lighting, ambient: 3, ambientColor: '#ffffff' } : session.world.room.lighting);
  }
  const where = (world: World) => world.room.floorPlan && roomAtPoint(world.room.floorPlan, ...world.player);

  // ---- What is shown --------------------------------------------------------------------------------
  function fillLists(world: World) {
    if (world.room === listed) return;
    listed = world.room;
    const plan = world.room.floorPlan;
    const grouped = (select: HTMLSelectElement, first: string, items: readonly { readonly group: string; readonly label: string; readonly id: string }[]) => {
      const groups = new Map<string, HTMLOptGroupElement>();
      for (const { group, label, id } of items) {
        if (!groups.has(group)) groups.set(group, el('optgroup', { label: group }));
        groups.get(group)!.append(new Option(label, id));
      }
      select.replaceChildren(new Option(first, ''), ...groups.values());
      select.hidden = !items.length;
    };
    const storeys = plan ? storeyCount(plan) : 1;
    grouped(rooms, 'Aller dans une pièce…', (plan?.rooms ?? []).map(item => ({ group: storeys > 1 ? storeyLabel(plan!, item.storey ?? 0) : 'Pièces du niveau', label: item.label, id: item.id })));
    grouped(reactions, 'Lancer une réaction…', (world.room.reactions ?? []).map(item => ({ group: item.group ?? 'Réactions', label: item.label, id: item.id })));
    const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;
    const all = doorsOf(world.room);
    grouped(door, 'Tenir une porte ouverte…', all.map(item => ({ group: plan && roomAtPoint(plan, ...item.position)?.label || 'Portes', label: item.label, id: item.id })));
    parts.doors.node.hidden = !all.length;
    parts.doors.tell(plural(all.length, 'porte'));
    memories.fill(world.room.memories ?? []);
    parts.logic.node.hidden = !world.room.reactions?.length && !world.room.memories?.length;
    parts.logic.tell(plural(world.room.reactions?.length ?? 0, 'réaction'));
    steps.dataset.shown = '';
  }
  function showSteps(world: World) {
    const objectives = world.room.objectives;
    const lines = objectives ? objectiveLines(world.room, world.objectiveProgress?.proven ?? []) : [];
    noSteps.hidden = lines.length > 0;
    pass.hidden = steps.hidden = !lines.length;
    pass.disabled = queue.length > 0 || !remaining(world).length;
    const key = `${lines.map(line => line.state).join()}|${queue.join()}`;
    if (steps.dataset.shown === key) return;
    steps.dataset.shown = key;
    steps.replaceChildren(...lines.map((line, index) => {
      const item = el('li');
      item.dataset.state = queue.includes(index) ? 'asked' : line.state;
      const label = objectives!.steps[index]!.label ?? line.text;
      if (line.state !== 'waiting' || queue.length) item.textContent = label;
      else {
        // Everything before it is passed: the test starts at this step.
        const go = tool(`step-${index}`, label, (_, now) => ask(remaining(now).filter(before => before < index)), 'Passer tout ce qui précède et commencer ici');
        go.className = 'test-step';
        item.append(go);
      }
      return item;
    }));
  }

  /** What lasts is given to each new view; the rest is read from the level. */
  function refresh() {
    const session = host.session();
    const drawn = layers.colliders || layers.zones || layers.physics;
    if (!session) {
      // Back to the editor: what the test drew over the room leaves with it.
      if (seen && drawn) host.debug({ colliders: false, zones: false, physics: false });
      seen = undefined;
      queue.length = 0;
      return;
    }
    const { world } = session;
    if (session !== seen) {
      seen = session;
      nextAt = 0;
      if (speed !== 1) session.setSpeed(speed);
      if (allOpen) holdDoors(world, true);
      if (nightSight) lightUp(session, true);
      if (drawn) host.debug(layers);
    }
    const full = world.room.battery?.capacity;
    if (fullBattery && full !== undefined && !world.body.empty) world.body.charge = full;
    // A dark room of the plan is lit too (a new view, or another quality, dims it again).
    if (nightSight) roomMaskUniforms.agiRoomDim.value = 0;
    advance();
    if (panel.hidden) return;
    fillLists(world);
    showSteps(world);
    const { paused } = session;
    if (pause.getAttribute('aria-pressed') !== String(paused)) {
      pause.setAttribute('aria-pressed', String(paused));
      pause.classList.add('has-icon');
      pause.innerHTML = `${icon(paused ? 'play' : 'pause')}<span>${paused ? 'Reprendre' : 'Pause'}</span>`;
    }
    step.disabled = !paused;
    speeds.forEach((node, index) => node.setAttribute('aria-checked', String(SPEEDS[index] === speed)));
    goMark.disabled = mark?.room !== world.room.id;
    goMark.title = goMark.disabled ? 'Posez d’abord un repère' : `Remet le niveau dans l’état du repère (${mark!.name})`;
    battery.line.hidden = full === undefined;
    battery.box.checked = fullBattery;
    doors.box.checked = allOpen;
    night.box.checked = nightSight;
    mute.box.checked = soundMuted();
    metrics.box.checked = document.body.dataset.showMetrics === 'on';
    colliders.box.checked = layers.colliders;
    zones.box.checked = layers.zones;
    physics.box.checked = layers.physics;
    hints.box.checked = keyHintsShown();
    comic.box.checked = comicMode();
    const level = full === undefined || world.body.charge === null ? undefined : Math.round(world.body.charge / full * 100);
    chargeLine.hidden = level === undefined;
    if (document.activeElement !== charge) charge.value = String(level ?? 0);
    chargeValue.textContent = `${level ?? 0} %`;
    if (document.activeElement !== mode) mode.value = world.body.mode;
    if (parts.logic.node.open) memories.read(world);
    const followed = characters.read(world, parts.characters.node.open);
    parts.characters.node.hidden = followed === undefined;
    // What each part says while folded.
    parts.characters.tell(parts.characters.node.open ? '' : followed ?? '');
    const total = world.room.objectives?.steps.length ?? 0;
    const place = where(world)?.label ?? '';
    parts.time.tell(paused ? 'en pause' : speed === 1 ? '' : speedText(speed));
    parts.steps.tell(total ? `${world.objectiveProgress?.proven.length ?? 0} / ${total}` : 'aucune');
    parts.places.tell(place);
    parts.sound.tell(soundMuted() ? 'coupé' : `${Math.round(masterVolume() * 100)} %`);
    parts.picture.tell(nightSight ? 'voir dans le noir' : lightValue.textContent);
    parts.robot.tell(level === undefined ? '' : `batterie ${level} %`);
    const drawnCount = [layers.colliders, layers.zones, layers.physics].filter(Boolean).length;
    parts.checks.tell(drawnCount ? `${drawnCount} calque${drawnCount > 1 ? 's' : ''}` : '');
    spot.textContent = `Position : x ${metre(world.player[0])}, hauteur ${metre(world.player[1])}, z ${metre(world.player[2])} · temps joué ${Math.floor(world.playedTime / 60)} min ${Math.floor(world.playedTime % 60)} s`;
    said.hidden = !said.textContent;
    if (document.activeElement !== quality) quality.value = host.profile.value;
  }
  /** The sliders, as the browser keeps them (changed from « Réglages du Lab » too). */
  function readSliders() {
    wireVolumes(volumes);
    light.value = String(brightness());
    lit();
  }
  const timer = window.setInterval(refresh, 250);
  readSliders();
  refresh();

  return {
    show(on: boolean) {
      panel.hidden = !on;
      centre.toggleAttribute('data-testing', on);
      if (!on) return;
      readSliders();
      refresh();
    },
    /** « Personnages » opened on this one. */
    follow(id: string) {
      characters.follow(id);
      parts.characters.node.open = true;
      refresh();
      parts.characters.node.scrollIntoView({ block: 'start' });
    },
    readSliders,
    dispose() {
      clearInterval(timer);
      panel.remove();
    },
  };
}
