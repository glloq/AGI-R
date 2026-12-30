import { addCamera, clipReferences, clipUsers, duplicateClip, exportLibrary, removeCamera, removeClip, retargetClip, updateCamera } from '../../content/animation/edit';
import { ANIMATION_LIMITS, type AnimationCamera, type AnimationClip } from '../../content/animation/schema';
import { clipUsages, clipsByUsage, usageLabels } from '../../content/animation/usage';
import { roomSize } from '../../content/room-edit';
import type { EditLight } from '../../rendering/view';
import { button, el, hint } from '../dom';
import { icon } from '../icons';
import { download } from '../layout';
import { confirmNear } from './confirm';
import { clipStarters } from '../../content/animation/clip-starters';
import { importAnimationFile } from './library-import';
import { checkField, iconButton, keepFocus, numberField, section, selectField, textField, tidy, vectorInput } from './fields';
import { aidLabels, aidNames, type Panel, type Workbench } from './workbench';
import { motionCycles } from '../../content/motion-cycle';
import { movementSection } from '../platform-panel';
import type { Entity } from '../../content/room';

/** Entities a clip animates, in the order its tracks name them. */
function clipTargets(clip: AnimationClip) {
  return [...new Set(clip.tracks.flatMap(track => (track.type === 'keys' || track.type === 'behaviour' ? track.targets : [])))];
}

/**
 * Left panel of the mode « Animer »: the animations of the room by usage (ambience, mechanisms,
 * sequences, cinematics, robot), each usage with its « + », then the virtual cameras, the visual
 * aids of the edit view and the exchange file of the library (export, import onto the selection).
 */
export function mountLibrary(root: HTMLElement, bench: Workbench): Panel {
  let cameraOpen: string | undefined;
  const picker = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
  picker.dataset.animImport = '';
  picker.onchange = async () => {
    const file = picker.files?.[0];
    picker.value = '';
    if (file) await importAnimationFile(bench, file);
  };

  function remove(clip: AnimationClip, asked: HTMLElement) {
    const room = bench.room();
    if (!room) return;
    const users = clipUsers(room, clip.id);
    const references = clipReferences(bench.animations(), clip.id);
    const consequences = [
      users.length ? `${users.length} bloc(s) de signal qui la commandent ou la lisent (${users.map(entity => entity.label).join(', ')}) seront supprimés avec leurs liens.` : '',
      references.length ? `${references.length} animation(s) qui la lancent, l’attendent ou la contiennent perdront cette référence.` : '',
      // Orchestrer and the terminal name it too (ANIMER-5): said before it goes.
      ...(clipStarters(bench.room() ?? {}).get(clip.id) ?? []).map(starter => (starter.kind === 'reaction'
        ? `La réaction « ${starter.label} » d’Orchestrer la lance : elle nommera une animation absente.`
        : starter.kind === 'route' ? `« ${starter.label} » la joue sur son trajet : il n’y jouera plus rien.`
        : starter.kind === 'own' ? `« ${starter.label} » la joue à la place d’un de ses mouvements : il refera celui d’origine.`
        : `Le programme « ${starter.label} » du terminal la lance : il nommera une animation absente.`)),
    ].filter(Boolean);
    const go = () => {
      // The room as it is when the author says yes.
      const now = bench.room();
      if (!now) return;
      const { room: next } = removeClip(now, clip.id);
      if (bench.changeRoom(next, `« ${clip.label} » supprimée (Ctrl+Z pour revenir).`) && bench.clip() === undefined) bench.openClip(next.animations?.clips[0]?.id);
    };
    // An animation nothing else names goes at once: Ctrl+Z brings it back.
    if (consequences.length) confirmNear(asked, { title: `Supprimer « ${clip.label} » ?`, lines: consequences, action: 'Supprimer', run: go });
    else go();
  }

  /** Who starts each clip from Orchestrer or the terminal, read once per drawing of the list. */
  let starters_: ReturnType<typeof clipStarters> | undefined;
  function clipRow(clip: AnimationClip) {
    const open = bench.clip()?.id === clip.id;
    const line = el('div', { className: `anim-clip-row${open ? ' is-open' : ''}` });
    line.dataset.animClipRow = clip.id;
    const name = button(clip.label, () => bench.openClip(clip.id), `${clip.id} · ${clip.duration} s · ${clip.tracks.length} piste(s)${clip.folder ? ` · dossier « ${clip.folder} »` : ''}`);
    name.className = 'anim-clip-name';
    name.setAttribute('aria-current', String(open));
    const badges = el('span', { className: 'anim-badges' });
    if (clip.autoplay) badges.append(el('small', { className: 'anim-badge', title: 'Démarre avec le niveau' }, 'auto'));
    if (clip.loop !== 'none') badges.append(el('small', { className: 'anim-badge', title: clip.loop === 'loop' ? 'En boucle' : 'Aller-retour' }, clip.loop === 'loop' ? '∞' : '⇄'));
    if (clip.cinematic) badges.append(el('small', { className: 'anim-badge', title: 'Cinématique' }, 'ciné'));
    // Started from Orchestrer or the terminal (ANIMER-5): seen in the list, its tab « Logique » says by what.
    const starters = (starters_ ??= clipStarters(bench.room() ?? {})).get(clip.id);
    if (starters?.length) {
      const badge = el('small', { className: 'anim-badge', title: `${starters.map(starter => `${starter.kind === 'reaction' ? 'Réaction' : starter.kind === 'route' ? 'Trajet de' : starter.kind === 'own' ? 'Mouvement de' : 'Terminal'} « ${starter.label} »`).join('\n')}\nLancée depuis Orchestrer, le terminal ou un trajet (onglet « Logique »).` }, '⚡');
      badge.dataset.animStartedBy = String(starters.length);
      badges.append(badge);
    }
    const trash = iconButton(icon('trash'), 'Supprimer', () => remove(clip, trash));
    line.append(name, badges,
      iconButton(icon('copy'), 'Dupliquer', () => {
        const copy = duplicateClip(bench.animations(), clip.id);
        if (copy && bench.changeAnimations(copy.animations)) bench.openClip(copy.id);
      }),
      trash);
    return line;
  }

  /** The animations sorted by what they are for; every usage is there, with its « + », even empty. */
  function clipsSection() {
    const room = bench.room()!;
    const clips = bench.animations().clips;
    const box = section(`Animations (${clips.length}/${ANIMATION_LIMITS.clips})`);
    box.dataset.animClips = '';
    if (!clips.length) box.append(hint('Aucune animation. Le « + » d’un usage en crée une, prête à remplir.'));
    const groups = clipsByUsage(room);
    for (const usage of clipUsages) {
      const [label, description] = usageLabels[usage];
      const list = groups[usage];
      const group = el('div', { className: 'anim-usage' });
      group.dataset.animUsage = usage;
      group.dataset.count = String(list.length);
      const create = iconButton(icon('plus'), `Nouvelle animation : ${label}`, () => bench.createClip(usage), { title: `Nouvelle animation « ${label} ». ${description}` });
      create.dataset.animNewUsage = usage;
      group.append(el('div', { className: 'anim-usage-head', title: description }, el('span', { className: 'anim-usage-name' }, label), el('small', {}, String(list.length)), create));
      // The usages explain themselves while the library is empty; afterwards an empty one is a single line (its tooltip keeps the text).
      if (list.length) group.append(...list.map(clipRow));
      else if (!clips.length) group.append(el('p', { className: 'hint anim-usage-hint' }, description));
      box.append(group);
    }
    return box;
  }

  /** A copy of the open clip for the selected objects (a second machine, a prefab placed again). */
  function reuseSection() {
    const clip = bench.clip();
    const box = section('Réutiliser');
    const all = button('Exporter la bibliothèque…', () => {
      const room = bench.room();
      if (room) download(`${room.id}.animations.json`, JSON.stringify(exportLibrary(room.animations), null, 2), 'application/json');
    }, 'Toutes les animations, caméras et gestes de R-01 du niveau, dans un fichier réutilisable dans un autre niveau.');
    all.dataset.animExportAll = '';
    all.disabled = !bench.animations().clips.length && !bench.animations().gestures?.length;
    const one = button('Exporter cette animation…', () => {
      const room = bench.room();
      if (room && clip) download(`${clip.id}.animation.json`, JSON.stringify(exportLibrary(room.animations, [clip.id]), null, 2), 'application/json');
    }, 'L’animation ouverte, avec les animations, caméras et gestes de R-01 qu’elle utilise.');
    one.dataset.animExportOne = '';
    one.disabled = !clip;
    const load = button('Importer…', () => picker.click(), 'Ajoute les animations d’un fichier. Une piste dont la cible n’existe pas ici est reportée sur la sélection, sinon ignorée (et signalée).');
    const targets = clip ? clipTargets(clip) : [];
    const selected = bench.selected().map(entity => entity.id);
    const apply = button('Copier pour la sélection', () => {
      if (!clip) return;
      const mapping = new Map(targets.map((target, index) => [target, selected[index]!] as const).filter(([, to]) => to !== undefined));
      const copy = retargetClip(bench.animations(), clip.id, mapping, `${clip.label} · ${bench.entityLabel(selected[0]!)}`);
      if (copy && bench.changeAnimations(copy.animations, `Copie de « ${clip.label} » pour ${mapping.size} objet(s) : vérifiez que chaque propriété leur convient.`)) bench.openClip(copy.id);
    }, 'Une copie de l’animation ouverte dont les cibles sont remplacées, dans l’ordre, par les objets sélectionnés.');
    apply.dataset.animRetarget = '';
    apply.disabled = !clip || !targets.length || !selected.length || selected.every(id => targets.includes(id));
    box.append(el('div', { className: 'anim-row anim-wrap' }, all, one, load, apply), picker);
    return box;
  }

  function cameraFields(camera: AnimationCamera) {
    const change = (patch: Partial<AnimationCamera>) => bench.changeAnimations(updateCamera(bench.animations(), camera.id, current => ({ ...current, ...patch })));
    const room = bench.room();
    const follow = [['', 'Rien (point fixe)'], ['robot', 'Le robot'], ...(room?.entities ?? []).filter(entity => !entity.structure).map(entity => [entity.id, entity.label] as const)] as readonly (readonly [string, string])[];
    // The editor's overview stands outside the room: a camera taken from it may look at a wall or the ceiling.
    const size = room ? roomSize(room) : undefined;
    const [x, y, z] = camera.position;
    const outside = size !== undefined && (Math.abs(x) > size.width / 2 || Math.abs(z) > size.depth / 2 || y > size.height || y < 0);
    const warning = el('p', { className: 'hint anim-warning' }, 'Hors du niveau : un mur ou le plafond peut cacher la scène. Regardez par cette caméra (son bouton caméra, dans la liste), ou rapprochez la vue puis « Reprendre la vue actuelle ».');
    warning.dataset.animCameraOutside = '';
    const removeButton = button('Supprimer', () => {
      const used = bench.animations().clips.filter(clip => clip.tracks.some(track => track.type === 'camera' && track.shots.some(shot => shot.camera === camera.id)));
      const go = () => {
        if (bench.looking() === camera.id) bench.lookThrough(undefined);
        bench.changeAnimations(removeCamera(bench.animations(), camera.id), `Caméra « ${camera.label} » supprimée (Ctrl+Z pour revenir).`);
      };
      if (!used.length) return go();
      confirmNear(removeButton, {
        title: `Supprimer la caméra « ${camera.label} » ?`,
        lines: [`Ses plans seront retirés de ${used.map(clip => `« ${clip.label} »`).join(', ')}.`], action: 'Supprimer', run: go,
      });
    });
    removeButton.dataset.animCameraRemove = camera.id;
    return el('div', { className: 'anim-camera-fields' },
      ...(outside ? [warning] : []),
      textField(`cam.${camera.id}.label`, 'Nom', camera.label, 60, label => change({ label })),
      el('label', { className: 'anim-field' }, el('span', {}, 'Position (m)'), vectorInput(`cam.${camera.id}.position`, camera.position, { min: -100, max: 100, step: 0.1 }, position => change({ position: position as [number, number, number] }))),
      el('label', { className: 'anim-field' }, el('span', {}, 'Point regardé (m)'), vectorInput(`cam.${camera.id}.target`, camera.target, { min: -100, max: 100, step: 0.1 }, target => change({ target: target as [number, number, number] }))),
      selectField(`cam.${camera.id}.follow`, 'Suit du regard', camera.follow ?? '', follow, value => {
        const next = { ...camera };
        delete next.follow;
        bench.changeAnimations(updateCamera(bench.animations(), camera.id, () => (value ? { ...next, follow: value } : next)));
      }, 'La caméra regarde cet objet où qu’il soit, au lieu du point fixe.'),
      numberField(`cam.${camera.id}.fov`, 'Champ', camera.fov, { min: 15, max: 100, step: 1, unit: '°' }, fov => change({ fov })),
      numberField(`cam.${camera.id}.roll`, 'Roulis', camera.roll, { min: -180, max: 180, step: 1, unit: '°' }, roll => change({ roll })),
      numberField(`cam.${camera.id}.orbit`, 'Tourne autour de sa cible', camera.orbit, { min: -360, max: 360, step: 1, unit: '°/s' }, orbit => change({ orbit })),
      el('div', { className: 'anim-row' },
        button('Reprendre la vue actuelle', () => {
          const pose = bench.session().edit.cameraPose;
          bench.lookThrough(undefined);
          change({ position: pose.position.map(value => Number(value.toFixed(3))) as [number, number, number], target: pose.target.map(value => Number(value.toFixed(3))) as [number, number, number] });
        }, 'Place la caméra là où se trouve la vue de l’éditeur.'),
        removeButton,
      ));
  }

  function camerasSection() {
    const cameras = bench.animations().cameras;
    const box = section(`Caméras virtuelles (${cameras.length}/${ANIMATION_LIMITS.cameras})`);
    box.dataset.animCameras = '';
    const add = button('Caméra depuis la vue', () => {
      const room = bench.room();
      if (!room) return;
      const pose = bench.session().edit.cameraPose;
      const round = (values: readonly number[]) => values.map(value => Number(Math.max(-100, Math.min(100, value)).toFixed(3))) as [number, number, number];
      const made = addCamera(room.animations, { label: `Caméra ${cameras.length + 1}`, position: round(pose.position), target: round(pose.target), fov: 55, roll: 0, orbit: 0 });
      if (bench.changeAnimations(made.animations, 'Caméra créée à l’emplacement de la vue. Une piste « Caméra » d’une animation la met à l’image.')) { cameraOpen = made.id; bench.refresh(); }
    }, 'Une caméra virtuelle placée où se trouve la vue de l’éditeur. Le jeu garde son unique caméra : une caméra virtuelle n’est qu’un cadrage.');
    add.dataset.animAddCamera = '';
    add.disabled = cameras.length >= ANIMATION_LIMITS.cameras;
    box.append(add);
    for (const camera of cameras) {
      const looking = bench.looking() === camera.id;
      const line = el('div', { className: `anim-clip-row${cameraOpen === camera.id ? ' is-open' : ''}` });
      line.dataset.animCameraRow = camera.id;
      const name = button(camera.label, () => { cameraOpen = cameraOpen === camera.id ? undefined : camera.id; bench.refresh(); }, 'Réglages de la caméra');
      name.className = 'anim-clip-name';
      line.append(name, iconButton(icon('camera'), looking ? 'Quitter la vue de cette caméra' : 'Regarder par cette caméra', () => bench.lookThrough(looking ? undefined : camera.id), { pressed: looking }));
      box.append(line);
      if (cameraOpen === camera.id) box.append(cameraFields(camera));
    }
    return box;
  }

  /**
   * « Trajets des plateformes » (lot PF-5, greg answers 705, 729): the moving platforms of the
   * room, their route played by the engine; its points edited here as in the platform's sheet.
   */
  function routesSection() {
    const room = bench.room()!;
    const moving = room.entities.filter(entity => entity.route);
    const box = section(`Trajets : plateformes et robots (${moving.length})`);
    box.dataset.animRoutes = '';
    if (!moving.length) {
      box.append(hint('Aucun trajet : « Mouvement » dans la fiche d’une plateforme, ou « Déplacement » dans celle d’un robot mobile (Construire), en crée un.'));
      return box;
    }
    box.append(hint('Joués par le moteur. Réglés ici ou dans la fiche de l’objet (Construire).'));
    const open = bench.routeOpen();
    for (const entity of moving) {
      const line = el('div', { className: `anim-clip-row${open === entity.id ? ' is-open' : ''}` });
      line.dataset.animRouteRow = entity.id;
      const name = button(entity.label, () => bench.setRouteOpen(open === entity.id ? undefined : entity.id), `${entity.route!.points.length} point(s) · ${({ cycle: 'seule', signal: 'sur signal', auto: 'R-01 dessus' } as const)[entity.route!.mode]}`);
      name.className = 'anim-clip-name';
      line.append(name, el('span', { className: 'anim-badges' }, el('small', { className: 'anim-badge', title: 'Trajet joué par le moteur' }, 'trajet')));
      box.append(line);
      if (open !== entity.id) continue;
      const update = (id: string, change: (item: Entity) => Entity) => {
        const now = bench.room();
        if (now) bench.changeRoom({ ...now, entities: now.entities.map(item => item.id === id ? change(item) : item) });
      };
      const editor = movementSection(entity, update, room, () => bench.refresh());
      editor.dataset.animRouteEditor = entity.id;
      box.append(editor);
    }
    return box;
  }

  /** The machines of the production lines (LOGIQUE-1, docs/163): the engine animates them; their steps are in « Cycles ». */
  function machinesSection() {
    const cycles = motionCycles(bench.room()!).filter(cycle => cycle.kind !== 'Trajet');
    const box = section(`Machines : arrivées, postes et bras (${cycles.length})`);
    box.dataset.animMachines = '';
    const chosen = bench.selected()[0]?.id;
    for (const cycle of cycles) {
      const line = el('div', { className: `anim-clip-row${chosen === cycle.entity ? ' is-open' : ''}` });
      line.dataset.animMachineRow = cycle.entity;
      const name = button(cycle.label, () => bench.openCycle(cycle.entity), `${cycle.kind} · ${tidy(cycle.seconds)} s : ses étapes dans « Cycles »`);
      name.className = 'anim-clip-name';
      line.append(name, el('span', { className: 'anim-badges' }, el('small', { className: 'anim-badge', title: 'Animé par le moteur' }, 'cycle')));
      box.append(line);
    }
    return cycles.length ? [box] : [];
  }

  function aidsSection() {
    const box = section('Aides visuelles');
    box.dataset.animAids = '';
    box.append(hint('Tracées dans la vue d’édition seulement : jamais en jeu, jamais dans un export.'));
    for (const name of aidNames) box.append(checkField(`aid.${name}`, aidLabels[name][0], bench.aid(name), value => bench.setAid(name, value), aidLabels[name][1]));
    // A lamp that an animation dims or tints shows nothing under the work light.
    box.append(selectField<EditLight>('view.light', 'Éclairage de la vue', bench.editLight(),
      [['work', 'Lumière de travail'], ['lit', 'Lampes allumées'], ['start', 'Comme au départ']], mode => bench.setEditLight(mode),
      'Lumière de travail : niveau lisible, lampes telles que le câblage les laisse. Lampes allumées : éclairage du jeu, toutes les lampes allumées, pour régler une animation de lumière. Comme au départ : éclairage du jeu au début du niveau.'));
    return box;
  }

  return {
    render() {
      keepFocus(root, () => {
        root.replaceChildren();
        if (!bench.room()) {
          root.append(hint('Le niveau joue. « Éditer » rouvre la bibliothèque d’animations.'));
          return;
        }
        starters_ = undefined;
        root.append(clipsSection(), ...machinesSection(), routesSection(), camerasSection(), aidsSection(), reuseSection());
      });
    },
  };
}
