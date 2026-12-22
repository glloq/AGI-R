import { robotBody } from './robot-body';
import { approachBefore } from '../../content/animation/robot-approach';
import { detourBefore, roomObstacles } from '../../content/animation/robot-route-check';
import { frontOf, robotStartOf } from '../../content/animation/robot-start';
import { animationAdvice, conditionRemarks, failureNote, noteText, type AnimationAdvice } from '../../content/animation/advice';
import { properties, type PropertyId } from '../../content/animation/properties';
import { animationConflicts } from '../../content/animation/validate';
import { signalKind } from '../../content/room';
import { button, el, hint } from '../dom';
import { conflictRule } from './conflicts';
import { keepFocus, selectInput, tidy } from './fields';
import { EVENT_LABELS } from './inspector';
import { ROBOT_LABELS } from './robot-actions';
import type { Panel, Workbench } from './workbench';

const row = (...children: (Node | string)[]) => el('div', { className: 'anim-row' }, ...children);
const heading = (text: string) => el('h4', { className: 'anim-heading' }, text);

const STATUS: Record<string, string> = { idle: 'à l’arrêt', playing: 'en lecture', paused: 'en pause', done: 'terminée' };

/** The last failure the engine noted for a clip (its log is bounded: undefined when it has scrolled away). */
function lastFailure(log: readonly { readonly clip: string; readonly what: string }[], clip: string): string | undefined {
  for (let index = log.length - 1; index >= 0; index--) if (log[index]!.clip === clip && failureNote(log[index]!.what)) return log[index]!.what;
  return undefined;
}

export interface TestTools {
  /** The level plays: the tools act on the real simulation. */
  playing(): boolean;
  paused(): boolean;
  setPaused(value: boolean): void;
  step(): void;
  setSpeed(factor: number): void;
  speed(): number;
  restart(): void;
  /** Restarts with R-01 at the supposed start of the open animation (what was done, or why not). */
  restartFrom(): string;
  /** The open animation has a supposed start of R-01. */
  assumedStart(): boolean;
  /** « Enregistrer le trajet » (docs/39 § 10.3): R-01 driven by hand is being recorded. */
  recording(): boolean;
  /** Starts (what to do now, or why not) or stops and writes the recording (empty). */
  record(on: boolean): string;
  /** While recording: seconds of simulation and metres driven so far. */
  recorded(): { seconds: number; metres: number } | undefined;
}

/**
 * Diagnostics of the animations, and the test tools while the level plays. The same panel reads
 * the preview's engine in edit mode and the game's engine in play: what to settle (each remark
 * with the gesture that does it), clip states, counters, conflicts, forced signals and a bounded
 * log. `go` shows another pane of the mode, where a remark is settled.
 */
export function mountDiagnostics(root: HTMLElement, bench: Workbench, tools: TestTools, go: (tab: 'timeline' | 'logic') => void): Panel & { tick(): void } {
  let filterClip = '';
  let filterText = '';
  /** Last line shown when the log was emptied: only what came after is listed. */
  let cleared: unknown;
  const states = el('tbody');
  const counters = el('p', { className: 'anim-counters', title: 'Ce que le moteur a fait : pas de simulation (1/30 s), valeurs calculées au dernier pas, événements, visuels réécrits à l’image.' });
  counters.dataset.animCounters = '';
  let labels = new Map<string, string>();
  /** Names instead of identifiers, in what the panel says of a clip. */
  const names = {
    entity: (id: string) => bench.entityLabel(id),
    clip: (id: string) => labels.get(id) ?? id,
    robot: (action: string) => (ROBOT_LABELS as Record<string, string>)[action]?.toLowerCase() ?? action,
    event: (kind: string) => (EVENT_LABELS as Record<string, string>)[kind]?.toLowerCase() ?? kind,
  };
  const log = el('ol', { className: 'anim-log' });
  log.dataset.animLog = '';
  const forcedList = el('div', { className: 'anim-forced' });
  forcedList.dataset.animForcedList = '';

  function tick() {
    const engine = bench.engine();
    const described = engine?.describe() ?? [];
    labels = new Map(((bench.room() ?? bench.session().world.room).animations?.clips ?? []).map(clip => [clip.id, clip.label]));
    const all = engine?.log ?? [];
    states.replaceChildren(...described.map(clip => {
      // Why it went wrong is in the log: the last failure noted for this clip.
      const failure = clip.error ? lastFailure(all, clip.id) : undefined;
      const line = el('tr', {},
        el('td', {}, labels.get(clip.id) ?? clip.id),
        el('td', {}, clip.ambient ? 'boucle d’ambiance' : STATUS[clip.status] ?? clip.status),
        el('td', {}, `${tidy(Number(clip.time.toFixed(2)))} s`),
        el('td', {}, conditionRemarks(clip, names, failure).join(' · ') || '—'));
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
    const entries = all.slice(all.indexOf(cleared as typeof all[number]) + 1).filter(entry => (!filterClip || entry.clip === filterClip) && (!filterText || entry.what.toLowerCase().includes(filterText)));
    log.replaceChildren(...entries.slice(-80).map(entry => el('li', {}, el('time', {}, `${entry.time.toFixed(2)} s`), ` ${names.clip(entry.clip)} — ${noteText(entry.what, names)}`)));
    log.scrollTop = log.scrollHeight;
    const forced = [...bench.forced()];
    forcedList.replaceChildren(...forced.map(([key, value]) => {
      const [id, port] = key.split(':');
      const chip = el('span', { className: 'anim-chip' }, `${bench.entityLabel(id!)}${port ? ` › ${port}` : ''} = ${typeof value === 'boolean' ? (value ? 'oui' : 'non') : tidy(value)} `);
      chip.append(button('×', () => { bench.force(key, undefined); bench.refresh(); }, 'Relâcher ce signal'));
      return chip;
    }));
    if (!forced.length) forcedList.append(el('small', {}, 'Aucun signal forcé.'));
    // The recording runs: how long and how far, on its button.
    const counted = tools.recorded();
    const record = root.querySelector<HTMLButtonElement>('[data-anim-test-record="on"]');
    if (record && counted) record.textContent = `■ Arrêter et écrire (${tidy(Math.round(counted.seconds))} s · ${tidy(Math.round(counted.metres * 10) / 10)} m)`;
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
    // An animation started by a signal, tested from where it supposes R-01 is (docs/39 § 10.3).
    const from = button('Depuis le départ supposé', () => bench.report(tools.restartFrom()),
      tools.assumedStart() ? 'Relance le niveau avec R-01 au départ supposé de l’animation ouverte, à son cap (test seulement : le jeu part du départ de la salle).'
        : 'L’animation ouverte n’a pas de départ supposé (volet Robot).');
    from.dataset.animTestFrom = '';
    from.disabled = !tools.assumedStart();
    // Any entity with an output can be forced: a button, a sensor, a logic block.
    const room = bench.session().world.room;
    const sources = room.entities.filter(entity => entity.mechanism && signalKind(entity.mechanism) === 'boolean');
    const pick = selectInput('test.force', '', [['', 'Forcer un signal…'], ...sources.flatMap(entity => [[`${entity.id}\n1`, `${entity.label} = oui`], [`${entity.id}\n0`, `${entity.label} = non`]] as [string, string][])], value => {
      const [id, on] = value.split('\n');
      if (id) bench.force(id, on === '1');
      bench.refresh();
    });
    pick.dataset.animTestForce = '';
    const recording = tools.recording();
    const record = button(recording ? '■ Arrêter et écrire' : '● Enregistrer le trajet', () => {
      const said = tools.record(!tools.recording());
      if (said) bench.report(said);
      bench.refresh();
    }, recording ? 'Revient à l’édition et écrit le trajet piloté dans l’animation, à la tête de lecture (Ctrl+Z pour revenir).'
      : 'Pilotez R-01 pendant le test : son vrai trajet devient des « Aller à » de l’animation ouverte, à la tête de lecture.');
    record.dataset.animTestRecord = recording ? 'on' : 'off';
    record.setAttribute('aria-pressed', String(recording));
    bar.append(pause, step, el('label', {}, 'Vitesse ', speed), restart, from, record, pick);
    return bar;
  }

  /** What a button can do about a remark, right from the list. */
  function fixes(remark: AnimationAdvice): HTMLButtonElement[] {
    const open = (tab: 'timeline' | 'logic') => { bench.openClip(remark.clip); if (remark.track) bench.setTrack(remark.track); go(tab); };
    const autoplay = button('Démarrer avec le niveau', () => {
      const animations = bench.animations();
      bench.changeAnimations({ ...animations, clips: animations.clips.map(clip => (clip.id === remark.clip ? { ...clip, autoplay: true } : clip)) }, `« ${names.clip(remark.clip)} » démarre maintenant avec le niveau (Ctrl+Z pour revenir).`);
    }, 'Coche « Démarre avec le niveau » sur cette animation.');
    autoplay.dataset.adviceFix = 'autoplay';
    const wire = button(remark.kind === 'no-start-wire' ? 'Relier « Démarrer »' : 'La relier à un signal', () => open('logic'), 'Ouvre l’animation sur le volet où un bouton ou un capteur la commande.');
    wire.dataset.adviceFix = 'wire';
    const show = button(remark.track ? 'Ouvrir la piste' : 'Ouvrir', () => open('timeline'), 'Ouvre l’animation sur sa timeline.');
    show.dataset.adviceFix = 'open';
    if (remark.kind === 'out-of-reach') {
      const approach = button('Approcher', () => {
        const animations = bench.animations();
        const clip = animations.clips.find(item => item.id === remark.clip);
        const track = clip?.tracks.find(item => item.id === remark.track);
        const action = track?.type === 'robot' && remark.action !== undefined ? track.actions[remark.action] : undefined;
        const target = action?.do === 'interact' ? action.entity : undefined;
        const place = target ? bench.entity(target)?.position : undefined;
        if (!clip || track?.type !== 'robot' || remark.action === undefined || !target || !place) return bench.report('Approcher : cette action n’existe plus.');
        if (track.locked) return bench.report('La piste « Robot » est verrouillée.');
        const made = approachBefore(track, remark.action, place, 32);
        if (typeof made === 'string') return bench.report(made);
        const added = made.actions.find(item => !track.actions.includes(item));
        bench.changeAnimations({ ...animations, clips: animations.clips.map(item => (item.id === clip.id ? { ...item, tracks: item.tracks.map(other => (other.id === track.id ? made : other)) } : item)) },
          `« Aller à » ajouté à ${String(added?.t ?? '').replace('.', ',')} s : R-01 s’approche de « ${names.entity(target)} » avant de l’actionner (Ctrl+Z pour revenir).`);
      }, 'Ajoute un « Aller à » sur l’objet, juste avant de l’actionner.');
      approach.dataset.adviceFix = 'approach';
      return [approach, show];
    }
    if (remark.kind === 'route-blocked') {
      const detour = button('Contourner', () => {
        const room = bench.room();
        const animations = bench.animations();
        const clip = animations.clips.find(item => item.id === remark.clip);
        const track = clip?.tracks.find(item => item.id === remark.track);
        if (!room || !clip || track?.type !== 'robot' || remark.action === undefined) return bench.report('Contourner : cette action n’existe plus.');
        if (track.locked) return bench.report('La piste « Robot » est verrouillée.');
        const made = detourBefore(robotStartOf(clip, room.spawn).position, track, remark.action, roomObstacles({ ...room, animations }, robotBody(room)), robotBody(room), 32);
        if (typeof made === 'string') return bench.report(made);
        const added = made.actions.filter(item => !track.actions.includes(item));
        bench.changeAnimations({ ...animations, clips: animations.clips.map(item => (item.id === clip.id ? { ...item, tracks: item.tracks.map(other => (other.id === track.id ? made : other)) } : item)) },
          `${added.length === 1 ? '« Aller à » ajouté' : `${added.length} « Aller à » ajoutés`} : R-01 contourne « ${remark.entity ? names.entity(remark.entity) : 'l’objet'} » (Ctrl+Z pour revenir).`);
      }, 'Ajoute un passage par le coin de l’objet, juste avant ce « Aller à ».');
      detour.dataset.adviceFix = 'detour';
      // A destination inside the object is moved, not gone round.
      return remark.fix.includes('« Contourner »') ? [detour, show] : [show];
    }
    if (remark.kind === 'start-inside') {
      const front = button('Devant l’objet', () => {
        const room = bench.room();
        const object = remark.entity ? bench.entity(remark.entity) : undefined;
        const animations = bench.animations();
        if (!room || !object || !animations.clips.some(item => item.id === remark.clip)) return bench.report('Devant l’objet : cet objet ou cette animation n’existe plus.');
        const robotFrom = frontOf(object, room.spawn);
        bench.changeAnimations({ ...animations, clips: animations.clips.map(item => (item.id === remark.clip ? { ...item, robotFrom } : item)) },
          `Départ supposé : devant « ${names.entity(remark.entity!)} », tourné vers lui (Ctrl+Z pour revenir).`);
      }, 'Pose le départ supposé devant l’objet, du côté du départ de la salle, tourné vers lui.');
      front.dataset.adviceFix = 'front';
      return [front, show];
    }
    return remark.kind === 'never-starts' || remark.kind === 'no-start-wire' ? [autoplay, wire] : [show];
  }

  function adviceSection(room: Parameters<typeof animationAdvice>[0]): HTMLElement[] {
    const advice = animationAdvice(room, robotBody(room));
    const list = el('ul', { className: 'anim-advice' });
    list.dataset.animAdvice = String(advice.length);
    for (const remark of advice) {
      const item = el('li', {}, el('span', {}, remark.text), el('small', {}, remark.fix));
      item.dataset.advice = remark.kind;
      item.dataset.clip = remark.clip;
      if (bench.room()) item.append(row(...fixes(remark)));
      list.append(item);
    }
    return [
      heading(`À corriger ou à savoir (${advice.length})`),
      advice.length ? list : hint('Rien à signaler : chaque animation a de quoi démarrer, et aucune ne tourne ni ne cache un objet solide.'),
    ];
  }

  return {
    tick,
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        const room = bench.room() ?? bench.session().world.room;
        const clips = room.animations?.clips ?? [];
        const left = el('div', { className: 'anim-diag-column' });
        labels = new Map(clips.map(clip => [clip.id, clip.label]));
        if (tools.playing()) left.append(testBar());
        left.append(...adviceSection(room), heading('Signaux forcés'), forcedList);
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
