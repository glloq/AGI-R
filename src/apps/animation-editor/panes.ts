import { behaviour as findBehaviour } from '../../content/animation/behaviours';
import { addClip, appendTracks, clipUsers, entityUsage, freshId, newClip, trackTitle } from '../../content/animation/edit';
import { animationPresets, presetCostLabels, presetRefusal, type AnimationPreset } from '../../content/animation/presets';
import { ANIMATION_LIMITS, type AnimationClip } from '../../content/animation/schema';
import { animationConflicts } from '../../content/animation/validate';
import { properties, type PropertyId } from '../../content/animation/properties';
import { createPiece } from '../../content/pieces';
import { ports, signalKind, type Entity, type Room } from '../../content/room';
import { button, el, hint } from '../dom';
import { checkField, keepFocus, selectField, selectInput, spoken, tidy } from './fields';
import { conflictRule } from './conflicts';
import { paramField, type BehaviourTrack } from './params';
import type { Panel, Workbench } from './workbench';

const row = (...children: (Node | string)[]) => el('div', { className: 'anim-row' }, ...children);
const heading = (text: string) => el('h4', { className: 'anim-heading' }, text);

/**
 * Simple mode: ready-made behaviours applied to the selected objects. Each writes an ordinary
 * clip (the same tracks an author would set by hand), opened at once in the timeline.
 */
export function mountBehaviours(root: HTMLElement, bench: Workbench, play: () => void): Panel {
  /** Where the next behaviour goes: its own animation, or one more track of the open one. */
  let into: 'new' | 'open' = 'new';
  /** The clip the choice above was made for: another clip opened starts from its own default. */
  let intoFor: string | undefined;
  let redraw = () => {};
  /** A behaviour added to the open animation plays with it: same length, same loop, same start. */
  function extend(preset: AnimationPreset, targets: readonly Entity[], open: AnimationClip) {
    const built = preset.build(targets);
    const appended = appendTracks(open, built.tracks, built.duration);
    // An animation still empty takes the movement's own length and loop (a fan turns round, a door
    // opens once); whether it starts alone stays what its usage decided.
    const merged = appended && !open.tracks.length ? { ...appended, duration: built.duration, loop: built.loop } : appended;
    if (!merged) return bench.report(`Une animation a au plus ${ANIMATION_LIMITS.tracks} pistes : « ${open.label} » en a ${open.tracks.length}.`);
    const added = merged.tracks.slice(open.tracks.length);
    const lit = bench.lightsFor(targets);
    const how = open.loop === 'none' ? 'une fois' : open.loop === 'loop' ? 'en boucle' : 'en aller-retour';
    if (!bench.changeClip(() => merged, `« ${preset.label} » ajouté à « ${open.label} » : il joue avec elle (${how}, ${spoken(merged.duration)} s${merged.duration > open.duration ? ', durée allongée' : ''}). Coût ${presetCostLabels[preset.cost][0].toLowerCase()}.${lit ? ' La vue passe en « Lampes allumées » pour montrer l’effet.' : ''}`)) return;
    bench.setTrack(added.find(track => track.type === 'behaviour')?.id ?? added[0]?.id);
    return true;
  }
  function apply(preset: AnimationPreset, targets: readonly Entity[]) {
    const room = bench.room();
    if (!room) return;
    const open = bench.clip();
    if (into === 'open' && open) {
      if (extend(preset, targets, open)) play();
      return;
    }
    if (bench.animations().clips.length >= ANIMATION_LIMITS.clips) return bench.report(`Une salle a au plus ${ANIMATION_LIMITS.clips} animations.`);
    const built = preset.build(targets);
    const label = `${preset.label} · ${targets.length === 1 ? targets[0]!.label : `${targets.length} objets`}`.slice(0, 60);
    const clip = newClip(room.animations, label, { ...built, folder: preset.category });
    if (!bench.changeAnimations(addClip(room.animations, clip))) return;
    bench.openClip(clip.id);
    // Its first track is the active one: the inspector and the settings beside the list show it at once.
    bench.setTrack(clip.tracks.find(track => track.type === 'behaviour')?.id ?? clip.tracks[0]?.id);
    const lit = bench.lightsFor(targets);
    bench.report(`« ${label} » créée : ${built.autoplay ? 'elle démarre avec le niveau' : 'à déclencher (onglet « Logique »)'}. Coût ${presetCostLabels[preset.cost][0].toLowerCase()}.${lit ? ' La vue passe en « Lampes allumées » pour montrer l’effet.' : ''} Réglages à droite de la liste.`);
    play();
  }

  /** Settings of the open animation, beside the list: what an author changes right after choosing a behaviour. */
  function settings(): HTMLElement {
    const side = el('div', { className: 'anim-behaviour-settings' });
    side.dataset.animBehaviourSettings = '';
    const clip = bench.clip();
    if (!clip) {
      side.append(heading('Réglages'), hint('Choisissez un comportement : ses réglages s’affichent ici, et l’aperçu les suit pendant la lecture.'));
      return side;
    }
    const tracks = clip.tracks.filter((track): track is BehaviourTrack => track.type === 'behaviour');
    const active = bench.track();
    const track = tracks.find(item => item.id === active?.id) ?? tracks[0];
    side.append(heading(`Réglages · ${clip.label}`));
    if (!track) {
      side.append(hint('Cette animation est faite de clés : l’onglet « Timeline » les montre, l’inspecteur les règle.'));
    } else {
      if (tracks.length > 1) {
        side.append(el('label', { className: 'anim-field' }, el('span', {}, 'Piste'),
          selectInput('behaviour.track', track.id, tracks.map(item => [item.id, `${trackTitle(item)} · ${item.targets.length === 1 ? bench.entityLabel(item.targets[0]!) : `${item.targets.length} objets`}`] as const), id => bench.setTrack(id))));
      }
      const definition = findBehaviour(track.behaviour);
      side.dataset.track = track.id;
      if (definition) for (const param of definition.params) side.append(paramField(bench, track, param, track.locked === true));
    }
    side.append(
      selectField('quick.loop', 'Lecture', clip.loop, [['none', 'Une fois'], ['loop', 'En boucle'], ['ping-pong', 'Aller-retour']], loop => bench.changeClip(current => ({ ...current, loop }))),
      checkField('quick.autoplay', 'Démarre avec le niveau', clip.autoplay, autoplay => bench.changeClip(current => ({ ...current, autoplay }), autoplay ? undefined : 'Elle ne démarre plus seule : reliez un bouton ou un capteur dans l’onglet « Logique ».'),
        'Décochée : l’animation attend un contrôleur (onglet « Logique ») ou une autre animation.'),
    );
    return side;
  }

  const panel: Panel = {
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        const room = bench.room();
        if (!room) return;
        const selected = bench.selected();
        const linked = new Set(room.links.map(link => link.to));
        const list = el('div', { className: 'anim-behaviour-list' });
        list.append(el('p', { className: 'hint' }, selected.length
          ? `Pour ${selected.length === 1 ? `« ${selected[0]!.label} »` : `${selected.length} objets sélectionnés`} : un clic crée l’animation et la joue en aperçu.`
          : 'Sélectionnez un ou plusieurs objets dans la vue, puis choisissez un comportement.'));
        const open = bench.clip();
        if (open?.id !== intoFor) {
          // An empty animation (just made for a usage) is the one to fill; a full one is left alone by default.
          intoFor = open?.id;
          into = open && !open.tracks.length ? 'open' : 'new';
        }
        if (!open) into = 'new';
        if (open) {
          list.append(selectField<'new' | 'open'>('behaviour.into', 'Le comportement va dans', into,
            [['new', 'Une nouvelle animation'], ['open', `L’animation ouverte « ${open.label} »`]], value => { into = value; redraw(); },
            'Une nouvelle animation a sa propre lecture et son propre déclencheur. Dans l’animation ouverte, le comportement devient une piste de plus : il démarre, boucle et s’arrête avec elle.'));
        }
        const categories = [...new Set(animationPresets.map(preset => preset.category))];
        const grid = el('div', { className: 'anim-presets' });
        for (const category of categories) {
          const chips = el('div', { className: 'anim-preset-chips' });
          for (const preset of animationPresets.filter(item => item.category === category)) {
            const refusals = selected.map(entity => presetRefusal(preset, entity, linked.has(entity.id)));
            const targets = selected.filter((_, index) => refusals[index] === undefined);
            const [cost, costs] = presetCostLabels[preset.cost];
            const card = button(preset.label, () => apply(preset, targets), targets.length
              ? `${preset.description}\nCoût : ${cost.toLowerCase()}. ${costs}`
              : `${preset.description}\n${selected.length ? `Indisponible ici : ${refusals.find(reason => reason !== undefined) ?? ''}` : 'Sélectionnez d’abord un objet.'}`);
            card.className = 'anim-preset';
            card.dataset.animPreset = preset.id;
            card.dataset.cost = preset.cost;
            card.disabled = !targets.length;
            if (targets.length && targets.length < selected.length) card.append(el('small', {}, ` ${targets.length}/${selected.length}`));
            chips.append(card);
          }
          grid.append(heading(category), chips);
        }
        list.append(grid);
        const legend = el('p', { className: 'anim-cost-legend' }, 'Coût pendant la lecture : ');
        for (const cost of ['low', 'medium', 'high', 'once'] as const) {
          const item = el('span', { title: presetCostLabels[cost][1] }, presetCostLabels[cost][0]);
          item.dataset.cost = cost;
          legend.append(item);
        }
        list.append(legend);
        // What already animates the selection, to open it rather than stack a second animation.
        const usage = selected.flatMap(entity => entityUsage(room.animations, entity.id).filter(use => use.clip));
        if (usage.length) {
          const used = el('div', { className: 'anim-list' });
          const seen = new Set<string>();
          for (const use of usage) {
            const key = `${use.clip}\n${use.track}`;
            if (seen.has(key)) continue;
            seen.add(key);
            used.append(row(el('span', {}, use.label), button('Ouvrir', () => { bench.openClip(use.clip); bench.setTrack(use.track); })));
          }
          list.append(heading('Déjà animé par'), used);
        }
        root.append(list, settings());
      });
    },
  };
  redraw = () => panel.render();
  return panel;
}

const INPUTS: Record<string, readonly [string, string]> = {
  start: ['Démarrer', 'Sur le front montant : l’animation part (en mode « Suit le signal » : avance tant que le signal est vrai, revient sinon).'],
  stop: ['Arrêter', 'Sur le front montant : l’animation s’arrête et rend l’état de la salle.'],
  reset: ['Remettre au début', 'Sur le front montant : l’animation revient à son début.'],
  pause: ['Pause', 'Tant que le signal est vrai : l’animation est figée.'],
  enable: ['Autoriser', 'Tant que le signal est faux : les départs sont ignorés. Sans lien : toujours autorisée.'],
  reverse: ['Sens inverse', 'Tant que le signal est vrai : l’animation joue à l’envers.'],
  speed: ['Vitesse (nombre)', 'Multiplie la vitesse de l’animation.'],
  progress: ['Avancement (nombre 0 à 1)', 'Lié : place l’animation à cette part de sa durée, au lieu de laisser le temps courir (variateur, jauge).'],
};
const STATE_READS = [['running', 'En cours de lecture'], ['done', 'Terminée'], ['paused', 'En pause'], ['waiting', 'En attente'], ['error', 'Bloquée ou en erreur'], ['loop', 'Impulsion à chaque boucle'], ['channel', 'Piste de signal']] as const;
const VALUE_READS = [['progress', 'Avancement (0 à 1)'], ['time', 'Temps (s)'], ['step', 'Repères passés'], ['loops', 'Boucles faites'], ['channel', 'Piste de signal']] as const;

/**
 * Logic mode: what starts, stops and reads the open clip in the signal graph. Controllers and
 * reading blocks are ordinary entities of the room, linked like any mechanism; this pane creates
 * and wires them without leaving the animation.
 */
export function mountLogic(root: HTMLElement, bench: Workbench): Panel {
  /** A logic block next to what the clip animates (or to the robot's start). */
  function block(room: Room, clip: AnimationClip, name: string, label: string, mechanism: Entity['mechanism']): Entity {
    const target = clip.tracks.flatMap(track => (track.type === 'keys' || track.type === 'behaviour' ? track.targets : []))[0];
    const anchor = (target ? bench.entity(target)?.position : undefined) ?? room.spawn;
    const count = clipUsers(room, clip.id).length;
    const piece = createPiece(room, 'or', Number((anchor[0] + 0.3 + count * 0.2).toFixed(2)), Number((anchor[2] + 0.3).toFixed(2)));
    // Backstage: the block only exists for the signal graph, the player never sees it.
    return { ...piece, id: freshId(`${name}-${clip.id}`.slice(0, 50), room.entities.map(entity => entity.id)), label: label.slice(0, 80), mechanism, backstage: true } as Entity;
  }
  function add(clip: AnimationClip, kind: 'animation' | 'animation-state' | 'animation-value') {
    const room = bench.room();
    if (!room) return;
    const entity = kind === 'animation' ? block(room, clip, 'controle', `Contrôle · ${clip.label}`, { type: 'animation', clip: clip.id, mode: 'trigger' })
      : kind === 'animation-state' ? block(room, clip, 'etat', `État · ${clip.label}`, { type: 'animation-state', clip: clip.id, read: 'done' })
        : block(room, clip, 'valeur', `Valeur · ${clip.label}`, { type: 'animation-value', clip: clip.id, read: 'progress' });
    if (bench.changeRoom({ ...room, entities: [...room.entities, entity] }, `« ${entity.label} » ajouté en coulisses : il compte pour la logique, mais n’est dessiné ni en jeu ni dans la vue (l’œil de l’arborescence le montre).`)) bench.hideInView([entity.id]);
  }
  const setMechanism = (id: string, change: (mechanism: NonNullable<Entity['mechanism']>) => Entity['mechanism']) => {
    const room = bench.room();
    if (room) bench.changeRoom({ ...room, entities: room.entities.map(entity => (entity.id === id && entity.mechanism ? { ...entity, mechanism: change(entity.mechanism) } as Entity : entity)) });
  };
  const remove = (entity: Entity) => {
    const room = bench.room();
    if (room) bench.changeRoom({ ...room, entities: room.entities.filter(other => other.id !== entity.id), links: room.links.filter(link => link.from !== entity.id && link.to !== entity.id) }, `« ${entity.label} » supprimé avec ses liens.`);
  };

  /** Controllers whose secondary commands the author unfolded. */
  const unfolded = new Set<string>();

  /** Three states of a forced yes/no signal: free, forced on, forced off. */
  function forceSelect(key: string, title: string) {
    const current = bench.forced().get(key);
    const select = selectInput(`force.${key}`, current === undefined ? '' : String(current), [['', 'libre'], ['true', 'forcé : oui'], ['false', 'forcé : non']],
      value => bench.force(key, value === '' ? undefined : value === 'true'));
    select.title = title;
    select.classList.toggle('is-forced', current !== undefined);
    select.dataset.animForce = key;
    return select;
  }

  function controller(room: Room, clip: AnimationClip, entity: Entity) {
    const mechanism = entity.mechanism as Extract<NonNullable<Entity['mechanism']>, { type: 'animation' }>;
    const box = el('div', { className: 'anim-card' });
    box.dataset.animController = entity.id;
    box.append(row(
      button(entity.label, () => bench.editor.select(entity.id), 'Sélectionner le bloc dans la vue'),
      selectInput(`ctl.${entity.id}.mode`, mechanism.mode, [['trigger', 'Déclenchée par des impulsions'], ['follow', 'Suit le signal « Démarrer »']], mode => setMechanism(entity.id, current => ({ ...current, mode } as Entity['mechanism']))),
      button('Supprimer', () => remove(entity)),
    ));
    // The three commands an author wires first; the others unfold when asked for, or when one is linked.
    const table = el('div', { className: 'anim-inputs' });
    const others = el('div', { className: 'anim-inputs' });
    let otherLinks = 0;
    for (const [port, kind] of Object.entries(ports.animation.inputs ?? {})) {
      const link = room.links.find(item => item.to === entity.id && (item.input ?? 'in') === port);
      const sources = room.entities.filter(other => other.id !== entity.id && other.mechanism && signalKind(other.mechanism) === kind);
      const select = selectInput(`ctl.${entity.id}.${port}`, link?.from ?? '', [['', '— aucun —'], ...sources.map(other => [other.id, other.label] as const)], from => {
        const links = room.links.filter(item => !(item.to === entity.id && (item.input ?? 'in') === port));
        const next = { ...room, links: from ? [...links, { from, to: entity.id, input: port }] : links };
        // A start signal on an animation that already starts with the level would change nothing.
        if (port === 'start' && from && clip.autoplay) {
          const animations = bench.animations();
          bench.changeRoom({ ...next, animations: { ...animations, clips: animations.clips.map(item => (item.id === clip.id ? { ...item, autoplay: false } : item)) } },
            `« ${clip.label} » attend maintenant ce signal : « Démarre avec le niveau » a été décoché (à recocher ci-dessus si elle doit aussi partir seule).`);
        } else bench.changeRoom(next);
      });
      select.dataset.animInput = port;
      const [label, title] = INPUTS[port] ?? [port, ''];
      const main = port === 'start' || port === 'stop' || port === 'reset';
      if (!main && link) otherLinks++;
      (main ? table : others).append(el('label', { title }, el('span', {}, label), select), kind === 'boolean' ? forceSelect(`${entity.id}:${port}`, 'Aperçu : force cette entrée sans toucher à la salle (retiré en quittant le mode « Animer »).') : el('span'));
    }
    const more = el('details', { className: 'anim-more', open: otherLinks > 0 || unfolded.has(entity.id) }, el('summary', {}, `Autres commandes : pause, autorisation, sens, vitesse, avancement${otherLinks ? ` (${otherLinks} reliée${otherLinks > 1 ? 's' : ''})` : ''}`), others);
    more.dataset.animMoreInputs = '';
    more.ontoggle = () => { if (more.open) unfolded.add(entity.id); else unfolded.delete(entity.id); };
    box.append(table, more);
    return box;
  }

  function reader(room: Room, clip: AnimationClip, entity: Entity) {
    const mechanism = entity.mechanism as Extract<NonNullable<Entity['mechanism']>, { type: 'animation-state' | 'animation-value' }>;
    const kind = mechanism.type === 'animation-state' ? 'boolean' : 'number';
    const channels = clip.tracks.flatMap(track => (track.type === 'signal' && track.kind === kind ? [track.channel] : []));
    const box = el('div', { className: 'anim-card' });
    box.dataset.animReader = entity.id;
    const reads = (mechanism.type === 'animation-state' ? STATE_READS : VALUE_READS) as readonly (readonly [string, string])[];
    const line = row(
      button(entity.label, () => bench.editor.select(entity.id), 'Sélectionner le bloc dans la vue'),
      selectInput(`rd.${entity.id}.read`, mechanism.read, reads, read => {
        if (read === 'channel' && !channels.length) { bench.report(`Ajoutez d’abord une piste « Signal » ${kind === 'boolean' ? 'oui/non' : 'nombre'} à l’animation.`); bench.refresh(); return; }
        setMechanism(entity.id, current => {
          const next = { ...current, read } as typeof mechanism;
          if (read === 'channel') next.channel = channels[0]!; else delete next.channel;
          return next as Entity['mechanism'];
        });
      }),
    );
    if (mechanism.read === 'channel') line.append(selectInput(`rd.${entity.id}.channel`, mechanism.channel ?? '', channels.map(name => [name, name] as const), channel => setMechanism(entity.id, current => ({ ...current, channel } as Entity['mechanism']))));
    line.append(button('Supprimer', () => remove(entity)));
    box.append(line);
    // Where the reading goes: free inputs of the same kind anywhere in the room.
    const outgoing = room.links.filter(link => link.from === entity.id);
    const free: [string, string][] = [];
    for (const other of room.entities) {
      if (other.id === entity.id || !other.mechanism) continue;
      for (const [port, portKind] of Object.entries(ports[other.mechanism.type].inputs ?? {})) {
        if (portKind !== kind || room.links.some(link => link.to === other.id && (link.input ?? 'in') === port)) continue;
        free.push([`${other.id}\n${port}`, `${other.label} › ${port}`]);
      }
    }
    const send = selectInput(`rd.${entity.id}.send`, '', [['', 'Envoyer vers…'], ...free], value => {
      const [to, input] = value.split('\n');
      if (to && input) bench.changeRoom({ ...room, links: [...room.links, { from: entity.id, to, input }] });
    });
    send.dataset.animSend = '';
    const targets = el('div', { className: 'anim-list' });
    for (const link of outgoing) {
      targets.append(row(el('span', {}, `→ ${bench.entityLabel(link.to)} › ${link.input ?? 'in'}`),
        button('×', () => bench.changeRoom({ ...room, links: room.links.filter(other => other !== link) }), 'Retirer ce lien')));
    }
    box.append(targets, send);
    return box;
  }

  return {
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        const room = bench.room();
        const clip = bench.clip();
        if (!room) return;
        if (!clip) { root.append(hint('Ouvrez une animation pour la relier au graphe de signaux.')); return; }
        const users = clipUsers(room, clip.id);
        const controllers = users.filter(entity => entity.mechanism?.type === 'animation');
        const readers = users.filter(entity => entity.mechanism?.type !== 'animation');
        const left = el('div', { className: 'anim-logic-column' }, heading(`Ce qui commande « ${clip.label} »`));
        left.dataset.animControllers = '';
        left.append(checkField('logic.autoplay', 'Démarre avec le niveau', clip.autoplay, autoplay => bench.changeClip(current => ({ ...current, autoplay })),
          'Cochée : l’animation part seule au début du niveau ; un contrôleur peut encore l’arrêter, la mettre en pause ou la relancer. Décochée : elle attend un contrôleur ou une autre animation.'));
        if (!controllers.length) left.append(hint(clip.autoplay
          ? 'Aucun contrôleur : rien ne l’arrête. Un contrôleur relie des boutons, capteurs ou blocs logiques aux commandes de l’animation.'
          : 'Aucun contrôleur : rien ne la démarre. Ajoutez-en un et reliez « Démarrer » à un bouton ou à un capteur.'));
        for (const entity of controllers) left.append(controller(room, clip, entity));
        const addController = button('Ajouter un contrôleur', () => add(clip, 'animation'));
        addController.dataset.animAddController = '';
        left.append(addController);
        const right = el('div', { className: 'anim-logic-column' }, heading('Ce que l’animation envoie au graphe'));
        right.dataset.animReaders = '';
        if (!readers.length) right.append(hint('Un bloc de lecture donne au graphe un état de l’animation (terminée, en cours…), un nombre (avancement, temps) ou une de ses pistes « Signal ».'));
        for (const entity of readers) right.append(reader(room, clip, entity));
        const addState = button('Lire un état (oui/non)', () => add(clip, 'animation-state'));
        addState.dataset.animAddState = '';
        const addValue = button('Lire un nombre', () => add(clip, 'animation-value'));
        addValue.dataset.animAddValue = '';
        right.append(row(addState, addValue));
        // Signals the clip waits for: forced from here to try the sequence without playing the level.
        const waits = [...new Set(clip.tracks.flatMap(track => (track.type === 'events' ? track.events.flatMap(event => (event.do === 'wait' ? [event.signal] : [])) : [])))];
        if (waits.length) {
          const list = el('div', { className: 'anim-inputs' });
          for (const id of waits) list.append(el('span', {}, bench.entityLabel(id)), forceSelect(id, 'Aperçu : force ce signal sans toucher à la salle.'));
          right.append(heading('Signaux attendus par l’animation (aperçu)'), list);
        }
        root.append(el('div', { className: 'anim-logic' }, left, right));
      });
    },
  };
}

const STATUS: Record<string, string> = { idle: 'à l’arrêt', playing: 'en lecture', paused: 'en pause', done: 'terminée' };

export interface TestTools {
  /** The level plays: the tools act on the real simulation. */
  playing(): boolean;
  paused(): boolean;
  setPaused(value: boolean): void;
  step(): void;
  setSpeed(factor: number): void;
  speed(): number;
  restart(): void;
}

/**
 * Diagnostics of the animations, and the test tools while the level plays. The same panel reads
 * the preview's engine in edit mode and the game's engine in play: clip states, counters,
 * conflicts, forced signals and a bounded log.
 */
export function mountDiagnostics(root: HTMLElement, bench: Workbench, tools: TestTools): Panel & { tick(): void } {
  let filterClip = '';
  let filterText = '';
  /** Last line shown when the log was emptied: only what came after is listed. */
  let cleared: unknown;
  const states = el('tbody');
  const counters = el('p', { className: 'anim-counters' });
  counters.dataset.animCounters = '';
  const log = el('ol', { className: 'anim-log' });
  log.dataset.animLog = '';
  const forcedList = el('div', { className: 'anim-forced' });
  forcedList.dataset.animForcedList = '';

  function tick() {
    const engine = bench.engine();
    const described = engine?.describe() ?? [];
    const labels = new Map(((bench.room() ?? bench.session().world.room).animations?.clips ?? []).map(clip => [clip.id, clip.label]));
    states.replaceChildren(...described.map(clip => {
      const line = el('tr', {},
        el('td', {}, labels.get(clip.id) ?? clip.id),
        el('td', {}, clip.ambient ? 'boucle d’ambiance' : STATUS[clip.status] ?? clip.status),
        el('td', {}, `${tidy(Number(clip.time.toFixed(2)))} s`),
        el('td', {}, [clip.waiting ? `attend : ${clip.waiting}` : '', clip.blocked ? 'bloquée par un obstacle' : '', clip.error ? 'erreur' : '', clip.reverse ? 'à l’envers' : ''].filter(Boolean).join(' · ') || '—'));
      line.dataset.animState = clip.id;
      line.dataset.status = clip.status;
      return line;
    }));
    const stats = engine?.stats;
    const visuals = bench.room() ? bench.session().edit.animationStats : undefined;
    const room = bench.room() ?? bench.session().world.room;
    const clips = room.animations?.clips ?? [];
    counters.textContent = [
      `${clips.length} animation(s), ${clips.reduce((sum, clip) => sum + clip.tracks.length, 0)} piste(s)`,
      stats ? `pas simulés : ${stats.ticks} (au repos : ${stats.idleTicks})` : '',
      stats ? `évaluations au dernier pas : ${stats.evaluated}` : '',
      stats ? `événements déclenchés : ${stats.events}` : '',
      visuals ? `visuels animés : ${visuals.visuals} (écrits : ${visuals.written}, inchangés : ${visuals.skipped})` : '',
    ].filter(Boolean).join(' · ');
    const all = engine?.log ?? [];
    const entries = all.slice(all.indexOf(cleared as typeof all[number]) + 1).filter(entry => (!filterClip || entry.clip === filterClip) && (!filterText || entry.what.toLowerCase().includes(filterText)));
    log.replaceChildren(...entries.slice(-80).map(entry => el('li', {}, el('time', {}, `${entry.time.toFixed(2)} s`), ` ${entry.clip} — ${entry.what}`)));
    log.scrollTop = log.scrollHeight;
    const forced = [...bench.forced()];
    forcedList.replaceChildren(...forced.map(([key, value]) => {
      const [id, port] = key.split(':');
      const chip = el('span', { className: 'anim-chip' }, `${bench.entityLabel(id!)}${port ? ` › ${port}` : ''} = ${typeof value === 'boolean' ? (value ? 'oui' : 'non') : tidy(value)} `);
      chip.append(button('×', () => { bench.force(key, undefined); bench.refresh(); }, 'Relâcher ce signal'));
      return chip;
    }));
    if (!forced.length) forcedList.append(el('small', {}, 'Aucun signal forcé.'));
  }

  function testBar() {
    const bar = el('div', { className: 'anim-test' });
    bar.dataset.animTest = '';
    const pause = button(tools.paused() ? 'Reprendre' : 'Pause', () => { tools.setPaused(!tools.paused()); bench.refresh(); }, 'Fige ou reprend la simulation du niveau.');
    pause.dataset.animTestPause = '';
    const step = button('Tick suivant', () => { tools.step(); tick(); }, 'Un pas de simulation (1/30 s) pendant la pause.');
    step.dataset.animTestStep = '';
    step.disabled = !tools.paused();
    const speed = selectInput('test.speed', String(tools.speed()), [['0.25', '× 0,25'], ['0.5', '× 0,5'], ['1', '× 1'], ['2', '× 2']], value => tools.setSpeed(Number(value)));
    speed.title = 'Ralenti ou accéléré : les pas de simulation gardent leur durée, seul leur rythme change.';
    speed.dataset.animTestSpeed = '';
    const restart = button('Recommencer', () => tools.restart(), 'Relance le niveau depuis son état initial.');
    restart.dataset.animTestRestart = '';
    // Any entity with an output can be forced: a button, a sensor, a logic block.
    const room = bench.session().world.room;
    const sources = room.entities.filter(entity => entity.mechanism && signalKind(entity.mechanism) === 'boolean');
    const pick = selectInput('test.force', '', [['', 'Forcer un signal…'], ...sources.flatMap(entity => [[`${entity.id}\n1`, `${entity.label} = oui`], [`${entity.id}\n0`, `${entity.label} = non`]] as [string, string][])], value => {
      const [id, on] = value.split('\n');
      if (id) bench.force(id, on === '1');
      bench.refresh();
    });
    pick.dataset.animTestForce = '';
    bar.append(pause, step, el('label', {}, 'Vitesse ', speed), restart, pick);
    return bar;
  }

  return {
    tick,
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        const room = bench.room() ?? bench.session().world.room;
        const clips = room.animations?.clips ?? [];
        const left = el('div', { className: 'anim-diag-column' });
        if (tools.playing()) left.append(testBar());
        left.append(heading('Signaux forcés'), forcedList);
        const table = el('table', { className: 'anim-states' }, el('thead', {}, el('tr', {}, el('th', {}, 'Animation'), el('th', {}, 'État'), el('th', {}, 'Temps'), el('th', {}, 'Remarques'))), states);
        left.append(heading(tools.playing() ? 'Animations du niveau en cours' : 'Animations dans l’aperçu'), table, counters);
        const conflicts = animationConflicts(room);
        const list = el('ul', { className: 'anim-conflicts' });
        list.dataset.animConflicts = String(conflicts.length);
        for (const conflict of conflicts) {
          const names = conflict.writers.map(writer => `« ${clips.find(clip => clip.id === writer.clip)?.label ?? writer.clip} »${conflict.kind === 'priority' ? ` (priorité ${writer.priority})` : ''}`).join(', ');
          const rule = conflictRule(conflict.kind);
          const item = el('li', {}, `${bench.entityLabel(conflict.target)} · ${properties[conflict.property as PropertyId]?.label ?? conflict.property} : ${names} — ${rule}. `);
          if (bench.room()) item.append(button('Ouvrir', () => { bench.openClip(conflict.writers[0]!.clip); bench.setTrack(conflict.writers[0]!.track); }));
          list.append(item);
        }
        left.append(heading(`Conflits d’écriture (${conflicts.length})`), conflicts.length ? list : hint('Aucune propriété n’est écrite par deux pistes à la fois.'));
        const right = el('div', { className: 'anim-diag-column' });
        const byClip = selectInput('log.clip', filterClip, [['', 'Toutes les animations'], ...clips.map(clip => [clip.id, clip.label] as const)], value => { filterClip = value; tick(); });
        const search = el('input', { type: 'search', placeholder: 'Filtrer le journal', value: filterText });
        search.dataset.key = 'log.text';
        search.oninput = () => { filterText = search.value.trim().toLowerCase(); tick(); };
        const clear = button('Vider', () => { cleared = bench.engine()?.log.at(-1); tick(); }, 'Vide l’affichage du journal (le journal garde ses 200 dernières lignes).');
        right.append(heading('Journal'), row(byClip, search, clear), log);
        root.append(el('div', { className: 'anim-diag' }, left, right));
        tick();
      });
    },
  };
}
