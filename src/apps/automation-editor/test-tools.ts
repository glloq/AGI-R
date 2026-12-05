import { conditionRemarks } from '../../content/animation/advice';
import type { AnimationClip } from '../../content/animation/schema';
import { robotActionLabels } from '../../content/animation/words';
import { clipUsage } from '../../content/animation/usage';
import { signalKind, type Entity, type Room } from '../../content/room';
import type { startSession } from '../session';
import { signalText } from '../signal-text';
import { icon } from '../icons';

type Session = ReturnType<typeof startSession>;

export interface TestToolsHost {
  session(): Session;
  room(): Room | undefined;
  report(text: string): void;
  /** A signal was forced or released, the game was paused or stepped: the graph shows it now. */
  changed(): void;
}
export type TestTools = ReturnType<typeof mountTestTools>;

const SPEEDS = [['0.25', '× 0,25'], ['0.5', '× 0,5'], ['1', '× 1'], ['2', '× 2']] as const;
const STATUS = { idle: 'en attente', playing: 'en cours', paused: 'en pause', done: 'terminée' } as const;
const USAGE = { ambience: 'Animations', mechanism: 'Animations', sequence: 'Séquences', cinematic: 'Cinématiques', robot: 'Actions du robot' } as const;

const markup = `
  <button type="button" class="has-icon" data-auto-pause aria-pressed="false" title="Fige le jeu ; les valeurs restent affichées. Recliquez pour reprendre.">${icon('pause')}<span>Pause</span></button>
  <button type="button" class="has-icon" data-auto-step disabled aria-label="Un pas" title="Avance le jeu d’un seul pas de simulation (pendant la pause)">${icon('stepForward')}<span>Un pas</span></button>
  <select data-auto-speed aria-label="Vitesse du jeu" title="Vitesse du jeu pendant le test (les pas de simulation gardent leur durée)">${SPEEDS.map(([value, text]) => `<option value="${value}">${text}</option>`).join('')}</select>
  <select data-auto-play aria-label="Lancer une animation" title="Lance tout de suite une animation, une cinématique ou une action du robot, sans attendre ce qui la déclenche"></select>
  <span class="auto-node" data-auto-node role="group" aria-label="Commander l’objet choisi" hidden></span>`;

/**
 * Commands of the game while the level is tested from the atelier « Automatiser »: pause, one
 * step, speed, start an animation by hand, and hold the signal of the node picked in the graph.
 * Test tools only: they go through the session and the world as the trace and « Animer » do,
 * nothing is written in the room, and leaving releases everything.
 */
export function mountTestTools(root: HTMLElement, host: TestToolsHost) {
  root.innerHTML = markup;
  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const pause = q<HTMLButtonElement>('[data-auto-pause]');
  const step = q<HTMLButtonElement>('[data-auto-step]');
  const speed = q<HTMLSelectElement>('[data-auto-speed]');
  const play = q<HTMLSelectElement>('[data-auto-play]');
  const strip = q('[data-auto-node]');
  let chosen: string | undefined;
  let factor = 1;
  let listed: Room | undefined;
  let valueText: HTMLElement | undefined;
  let seen: Session | undefined;

  const world = () => host.session().world;
  const entity = (id: string) => host.room()?.entities.find(item => item.id === id);
  const clip = (id: string) => host.room()?.animations?.clips.find(item => item.id === id);
  const button = (text: string, title: string, run: () => void, name: string) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = text;
    item.title = title;
    item.dataset.autoDo = name;
    item.onclick = () => { run(); host.changed(); refresh(); };
    return item;
  };

  function syncPause() {
    const paused = host.session().paused;
    pause.setAttribute('aria-pressed', String(paused));
    pause.innerHTML = `${icon(paused ? 'play' : 'pause')}<span>${paused ? 'Reprendre' : 'Pause'}</span>`;
    // A narrow bar keeps the icons only: the names stay for assistive tech.
    pause.setAttribute('aria-label', paused ? 'Reprendre' : 'Pause');
    step.disabled = !paused;
  }
  pause.onclick = () => {
    const session = host.session();
    session.setPaused(!session.paused);
    syncPause();
    host.report(session.paused ? 'Jeu en pause : « Un pas » avance d’un pas de simulation ; forcer un signal reste possible.' : 'Le jeu reprend.');
  };
  step.onclick = () => { host.session().step(); host.changed(); refresh(); };
  speed.onchange = () => {
    factor = Number(speed.value) || 1;
    host.session().setSpeed(factor);
    host.report(factor === 1 ? 'Vitesse normale.' : `Le jeu tourne à ${speed.selectedOptions[0]?.textContent ?? ''} : seulement pendant ce test.`);
  };

  /** The clips that can be started by hand: every clip with a state (an endless ambience has none). */
  function fillClips() {
    const room = host.room();
    if (room === listed) return;
    listed = room;
    const states = world().animation?.describe().filter(item => !item.ambient) ?? [];
    play.replaceChildren(new Option(states.length ? 'Lancer…' : 'Aucune animation à lancer', ''));
    const groups = new Map<string, HTMLOptGroupElement>();
    for (const state of states) {
      const item = clip(state.id);
      if (!item || !room) continue;
      const name = USAGE[clipUsage(room, item)];
      let group = groups.get(name);
      if (!group) {
        group = document.createElement('optgroup');
        group.label = name;
        groups.set(name, group);
        play.append(group);
      }
      group.append(new Option(item.label, item.id));
    }
    play.disabled = !states.length;
  }
  /** What drives a command of the controller of a clip (the first controller, as the rules use it). */
  function drivers(id: string) {
    const room = host.room();
    const controller = room?.entities.find(item => item.mechanism?.type === 'animation' && item.mechanism.clip === id);
    const of = (port: string) => (controller ? room?.links.find(link => link.to === controller.id && link.input === port)?.from : undefined);
    return { start: of('start'), enable: of('enable') };
  }
  /**
   * Starts a clip as the game would: a controller that waits for a signal (« démarrer »,
   * « autoriser ») would stop at once a clip started behind its back, so what drives it is held
   * active instead. A clip nothing holds back is started directly.
   */
  function start(item: AnimationClip) {
    const { start: starter, enable } = drivers(item.id);
    const held = [...new Set([enable, starter])].filter((id): id is string => id !== undefined && world().signalValue(id) !== true);
    for (const id of held) world().force(id, true);
    if (held.length && starter !== undefined && held.includes(starter)) {
      host.report(`« ${item.label} » lancée par ce qui la déclenche : ${held.map(id => `« ${entity(id)?.label ?? id} »`).join(' et ')} ${held.length > 1 ? 'sont tenus actifs' : 'est tenu actif'} (⚑). « Arrêter », ou « Relâcher » sur ce nœud, rend la main au jeu.`);
      return true;
    }
    const started = world().animation?.play(item.id) === true;
    host.report(started ? `« ${item.label} » lancée à la main${item.cinematic ? ' (cinématique : les commandes du joueur suivent son réglage)' : ''}.`
      : `« ${item.label} » n’a pas démarré : son groupe exclusif la refuse ou la met en file.`);
    return started;
  }
  /** Stops a clip, and gives back to the game the signals held to start it. */
  function stop(item: AnimationClip) {
    for (const id of Object.values(drivers(item.id))) if (id !== undefined && world().forcedSignals.has(id)) world().force(id, undefined);
    world().animation?.stop(item.id);
    host.report(`« ${item.label} » arrêtée.`);
  }
  play.onchange = () => {
    const item = clip(play.value);
    play.value = '';
    if (!item) return;
    start(item);
    host.changed();
    refresh();
  };

  const clipState = (id: string) => world().animation?.describe().find(item => item.id === id);
  /** What the strip says about the node: its value, or the state of the animation it controls. */
  function describe(item: Entity): string {
    const mechanism = item.mechanism;
    if (mechanism?.type === 'animation') {
      const state = clipState(mechanism.clip);
      if (!state) return 'animation introuvable';
      // The same words as the diagnostic of « Animer »: what it waits for by name, what blocks it.
      const remarks = conditionRemarks(state, {
        entity: id => entity(id)?.label ?? id,
        clip: id => clip(id)?.label ?? id,
        robot: action => (robotActionLabels as Readonly<Record<string, string>>)[action]?.toLowerCase() ?? action,
      }).map(remark => `, ${remark}`).join('');
      return `${state.ambient ? 'en boucle' : STATUS[state.status]}${state.status === 'playing' || state.status === 'paused' ? ` à ${state.time.toFixed(1).replace('.', ',')} s` : ''}${remarks}`;
    }
    const value = world().signalValue(item.id);
    return `${value === undefined ? 'sans signal' : signalText(item, value)}${world().forcedSignals.has(item.id) ? ' ⚑ forcé' : ''}`;
  }
  function refresh() {
    const session = host.session();
    if (session !== seen) {
      // Each test runs in its own session: the speed chosen here follows the author into it.
      seen = session;
      listed = undefined;
      session.setSpeed(factor);
    }
    syncPause();
    fillClips();
    const item = chosen ? entity(chosen) : undefined;
    if (valueText && item) {
      const text = describe(item);
      if (valueText.textContent !== text) valueText.textContent = text;
    }
  }

  /** The node picked in the graph: its commands replace those of the previous one. */
  function show(id: string | undefined) {
    chosen = id;
    const item = id ? entity(id) : undefined;
    strip.hidden = !item?.mechanism;
    strip.replaceChildren();
    valueText = undefined;
    if (!item?.mechanism) return;
    strip.dataset.autoNode = item.id;
    const name = document.createElement('strong');
    name.textContent = item.label;
    valueText = document.createElement('span');
    valueText.className = 'auto-node-value';
    valueText.dataset.autoNodeValue = '';
    valueText.textContent = describe(item);
    strip.append(name, valueText);
    const mechanism = item.mechanism;
    if (mechanism.type === 'animation') {
      const target = clip(mechanism.clip);
      if (!target) return;
      const engine = () => world().animation;
      strip.append(
        button('Lancer', 'Fait partir l’animation tout de suite, comme si son déclencheur venait d’arriver', () => void start(target), 'play'),
        button('Arrêter', 'Arrête l’animation, rend l’état de la salle et relâche les signaux tenus pour la lancer', () => stop(target), 'stop'),
        button('Pause', 'Fige ou reprend cette animation seule', () => {
          const paused = clipState(target.id)?.status === 'paused';
          engine()?.pause(target.id, !paused);
          host.report(`« ${target.label} » ${paused ? 'reprend' : 'en pause'}.`);
        }, 'pause'),
        button('Début', 'Remet l’animation à son début', () => { engine()?.reset(target.id); host.report(`« ${target.label} » remise au début.`); }, 'reset'),
      );
      return;
    }
    const kind = signalKind(mechanism);
    const release = button('Relâcher', 'L’objet suit de nouveau le jeu', () => { world().force(item.id, undefined); host.report(`« ${item.label} » relâché : il suit de nouveau le jeu.`); }, 'release');
    if (kind === 'boolean') {
      const force = (value: boolean) => () => {
        world().force(item.id, value);
        host.report(`« ${item.label} » forcé à ${value ? 'actif' : 'inactif'} (⚑). Rien n’est enregistré dans la salle.`);
      };
      strip.append(button('Actif', 'Tient cet objet actif, quoi que disent ses entrées', force(true), 'on'), button('Inactif', 'Tient cet objet inactif, quoi que disent ses entrées', force(false), 'off'), release);
    } else if (kind === 'number') {
      const input = document.createElement('input');
      input.type = 'number';
      input.step = 'any';
      input.dataset.autoNumber = '';
      input.setAttribute('aria-label', `Valeur à tenir pour ${item.label}`);
      input.title = 'Valeur brute du signal : un cran pour un levier ou un sélecteur, des radians pour un miroir, 0 à 1 pour une coulisse';
      const current = world().signalValue(item.id);
      input.value = typeof current === 'number' ? String(Number(current.toFixed(3))) : '0';
      const force = () => {
        const value = Number(input.value);
        if (!Number.isFinite(value)) return host.report('Entrez un nombre.');
        world().force(item.id, value);
        host.report(`« ${item.label} » tenu à ${signalText(item, value)} (⚑). Rien n’est enregistré dans la salle.`);
      };
      input.addEventListener('keydown', event => {
        // The keys typed here belong to the field, not to the robot.
        event.stopPropagation();
        if (event.key === 'Enter') { force(); host.changed(); refresh(); }
      });
      strip.append(input, button('Tenir', 'Tient le signal à cette valeur, quoi que fasse le joueur', force, 'hold'), release);
    }
  }

  return {
    show,
    refresh,
    get chosen() { return chosen; },
    /** The level starts playing under the atelier: the speed chosen for the tests is applied again. */
    enter() {
      seen = undefined;
      speed.value = String(factor);
      show(undefined);
      refresh();
    },
    /** Back to the editor, or out of the atelier: nothing of the test tools outlives the test. */
    leave() {
      const session = host.session();
      session.setSpeed(1);
      for (const key of [...session.world.forcedSignals.keys()]) session.world.force(key, undefined);
      show(undefined);
    },
  };
}
