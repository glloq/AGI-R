import { motionCycle, motionCycles, withPhase, type CyclePhase, type MotionCycle } from '../../content/motion-cycle';
import { button, el, hint } from '../dom';
import { icon } from '../icons';
import { soundEnabled } from '../layout';
import { isMachine, machineSettings } from '../machine-settings';
import '../machine-settings.css';
import { keepFocus, numberInput, tidy } from './fields';
import type { Panel, Workbench } from './workbench';

/** What each kind of cycle is called above its rows; the arrivals, many and alike, come last. */
const KINDS: readonly (readonly [string, string])[] = [['Trajet', 'Trajets'], ['Bras', 'Bras'], ['Bras à fourches', 'Bras à fourches'], ['Machine', 'Machines'], ['Arrivée', 'Arrivées']];
const LIMITS = { seconds: [0.2, 60], every: [0.5, 120], dwell: [0, 30], speed: [0.1, 3], wait: [0, 30] } as const;
const text = (seconds: number) => `${tidy(Math.round(seconds * 10) / 10)} s`.replace('.', ',');

/**
 * Pane « Cycles » of « Animer » (lot LOGIQUE-1, docs/163): what the engine moves by itself, without
 * any clip of the author: the arms, the machines, the arrivals, the rounds. One bar per object, cut
 * into its steps; a hatched step waits for something, and says for what. The object chosen shows
 * its steps with their settings, which are those of its sheet in « Construire ».
 */
export function mountCycles(root: HTMLElement, bench: Workbench): Panel & { tick(): void } {
  root.classList.add('anim-cycles');
  /** The object whose steps are open: its row comes into view when it changes. */
  let shown: string | undefined;
  function bar(cycle: MotionCycle) {
    const track = el('span', { className: 'cycle-bar' });
    for (const phase of cycle.phases) {
      if (phase.seconds <= 0.001 && !phase.until) continue;
      const cell = el('span', { className: 'cycle-phase', title: words(phase) }, phase.until ? `attend ${phase.until.text}` : phase.label);
      cell.dataset.kind = phase.until ? 'until' : phase.kind;
      cell.style.flexGrow = String(Math.max(phase.seconds / Math.max(cycle.seconds, 0.1), phase.until ? 0.18 : 0));
      track.append(cell);
    }
    return track;
  }
  const words = (phase: CyclePhase) => `${phase.label}${phase.seconds > 0.001 ? ` · ${text(phase.seconds)}` : ''}${phase.until ? `, puis attend ${phase.until.text}` : ''}`;
  function row(cycle: MotionCycle, chosen: boolean) {
    const line = button('', () => bench.editor.select(cycle.entity), `${cycle.label} : voir et régler ses étapes`);
    line.className = 'cycle-row';
    line.dataset.cycleRow = cycle.entity;
    line.setAttribute('aria-pressed', String(chosen));
    line.append(el('strong', {}, cycle.label), bar(cycle), el('small', {}, `${cycle.waits && cycle.kind === 'Trajet' ? '≥ ' : ''}${text(cycle.seconds)}`));
    return line;
  }
  function detail(cycle: MotionCycle) {
    const box = el('section', { className: 'cycle-detail' }, el('h4', {}, cycle.label), el('p', { className: 'hint' }, cycle.starts));
    box.dataset.cycleDetail = cycle.entity;
    const steps = el('ol', { className: 'cycle-steps' });
    for (const [index, phase] of cycle.phases.entries()) {
      const item = el('li', {}, el('span', {}, phase.label), el('small', {}, phase.seconds > 0.001 ? text(phase.seconds) : ''));
      item.dataset.kind = phase.until ? 'until' : phase.kind;
      const set = phase.set;
      const entity = bench.entity(cycle.entity);
      // An arm or a machine has its own fields below; a round is set step by step.
      if (set && entity?.route) {
        const route = entity.route;
        const value = !('leg' in set) ? route.dwell : set.of === 'speed' ? route.legs?.[set.leg]?.speed ?? route.speed : phase.set?.of === 'wait' ? route.legs?.[set.leg]?.wait ?? (set.leg === route.points.length - 1 && !route.closed ? route.dwell : 0) : 0;
        const [min, max] = LIMITS[set.of];
        // Turning on the spot is timed by the engine, on top of the wait asked for.
        if (set.of !== 'speed' && phase.seconds > value + 0.05) item.querySelector('small')!.textContent += ' avec le virage';
        const input = numberInput(`cycle.${cycle.entity}.${index}`, value, { min, max, step: set.of === 'speed' ? 0.1 : 0.5 }, next => {
          const room = bench.room();
          if (room) bench.changeRoom({ ...room, entities: room.entities.map(other => other.id === cycle.entity ? withPhase(other, set, Math.max(min, Math.min(max, next))) : other) });
        });
        input.dataset.cycleField = `${set.of}${'leg' in set ? `:${set.leg}` : ''}`;
        input.setAttribute('aria-label', `${phase.label}, ${set.of === 'speed' ? 'vitesse (m/s)' : 'attente (s)'}`);
        item.append(el('label', {}, input, set.of === 'speed' ? 'm/s' : 's'));
      }
      if (phase.until) item.append(phase.until.entity ? button(`attend ${phase.until.text}`, () => bench.automate(phase.until!.entity), 'Voir ce signal dans « Orchestrer »') : el('em', {}, `attend ${phase.until.text}`));
      steps.append(item);
    }
    box.append(steps);
    const entity = bench.entity(cycle.entity);
    const room = bench.room();
    if (entity && room && isMachine(entity)) box.append(machineSettings(entity, room, next => { bench.changeRoom(next); }, () => bench.room()));
    const links = el('div', { className: 'anim-row anim-wrap' });
    if (entity?.route) links.append(button('Points du trajet', () => bench.setRouteOpen(cycle.entity), 'Ses points, à gauche dans « Trajets »'));
    const go = button('Voir dans Orchestrer', () => bench.automate(cycle.entity), 'Ce qui le met en marche, et ce qui l’entoure dans la ligne');
    go.dataset.cycleAutomate = '';
    links.append(go);
    box.append(links);
    return box;
  }
  /** « Voir tourner »: the level runs in the view, as in play, without leaving the document (FINITION-5). */
  function runBar() {
    const live = bench.live();
    const run = button(live ? 'Arrêter' : 'Voir tourner', () => bench.setLive(!live), live ? 'Tout revient à sa place dans la vue' : 'Fait tourner le niveau dans la vue, avec le moteur du jeu : tapis, pièces, machines, bras, véhicules. Rien n’est enregistré.');
    run.dataset.cycleRun = '';
    run.setAttribute('aria-pressed', String(live !== undefined));
    run.classList.add('has-icon');
    run.insertAdjacentHTML('afterbegin', icon(live ? 'stop' : 'play'));
    const box = el('div', { className: 'cycle-run' }, run);
    if (!live) return box;
    const clock = el('span', { className: 'cycle-clock' }, text(Math.floor(live.seconds)));
    clock.dataset.cycleClock = '';
    box.append(clock);
    // The sound setting of the game comes first: off, nothing is heard anywhere.
    const allowed = soundEnabled();
    const heard = el('input', { type: 'checkbox', checked: allowed && bench.liveSound(), disabled: !allowed });
    heard.dataset.cycleSound = '';
    heard.onchange = () => bench.setLiveSound(heard.checked);
    box.append(el('label', { className: 'anim-check', title: allowed ? 'Ce qu’on entendrait depuis l’endroit que la vue regarde : rapprochez-la d’une machine pour mieux l’entendre' : 'Les sons sont coupés dans les réglages' }, heard, el('span', {}, allowed ? 'Sons' : 'Sons coupés')));
    for (const [id, pressed] of live.controls) {
      const input = el('input', { type: 'checkbox', checked: pressed });
      input.dataset.cyclePress = id;
      input.onchange = () => live.press(id, input.checked);
      box.append(el('label', { className: 'anim-check', title: 'R-01 reste à son départ : cette commande est tenue à sa place, pour l’essai seulement' }, input, el('span', {}, bench.entityLabel(id))));
    }
    return box;
  }
  return {
    tick() {
      const clock = root.querySelector('[data-cycle-clock]');
      const live = bench.live();
      if (clock && live) clock.textContent = text(Math.floor(live.seconds));
    },
    render() {
      keepFocus(root, () => {
        const kept = root.querySelector('.cycle-list')?.scrollTop ?? 0;
        const room = bench.room();
        const cycles = room ? motionCycles(room) : [];
        if (!room || !cycles.length) {
          root.replaceChildren(hint('Rien ne bouge seul dans ce niveau. Un bras, une machine ou une arrivée de pièces (Construire › Outils › Déco et construction › Industrie), un robot ou une plateforme sur un trajet montrent ici les étapes de leur cycle.'));
          return;
        }
        const chosen = bench.selected()[0];
        const cycle = chosen && motionCycle(room, chosen);
        const list = el('div', { className: 'cycle-list' }, runBar(), hint('Joués par le moteur, sans animation à écrire. Chaque barre est un cycle, à sa propre échelle ; hachuré : attend quelque chose.'));
        for (const [kind, title] of KINDS) {
          const rows = cycles.filter(item => item.kind === kind);
          if (rows.length) list.append(el('h4', {}, `${title} (${rows.length})`), ...rows.map(item => row(item, item.entity === cycle?.entity)));
        }
        root.replaceChildren(list, cycle ? detail(cycle) : el('section', { className: 'cycle-detail' }, hint('Choisissez une ligne, ou un objet dans la vue : ses étapes et leurs durées se règlent ici.')));
        list.scrollTop = kept;
        if (cycle && cycle.entity !== shown) list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
        shown = cycle?.entity;
      });
    },
  };
}
