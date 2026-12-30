import { driveShares } from './robot-drive';
import { offeredCapabilityIds, capabilityLabels, capabilitySource, type CapabilityId, type CapabilitySources } from './level-settings';
import { compileLevel } from './level-manifest';
import { operated, type Entity, type Room } from './room';
import { walkSteps } from './reactions';
import { allowedRobotModes, liftOf, robotModeIds, type RobotModeId } from './robot-modes';
import { handGesture, handGets, headGets, HULL } from './hand-traits';
import { ambience, DARK_AMBIENT, darkRoom } from './engine-settings';
import { offPalette, type OffPaletteUse } from './palette-check';
import { BLACK_FLOOR, nightGlow } from './light-language';
import { routeCrossings } from './floor-line-avoid';
import { routeIssues, routesOf } from './route-schema';
import { tubesInTheWay } from './tube-checks';
import { mockOpenings } from './mock-openings';
import { staleBodies } from './tube-solid';
import { pushes } from './handling';

/** The capabilities « À vérifier » can give R-01 in one step. */
export type GivenCapability = 'laser' | 'camera' | 'projector' | 'gripper' | 'lamp' | 'photoMemory';

/**
 * Author checks of a level (« Vérification » of the level settings, docs/30 § 7 and docs/33 § 3.7).
 * Computed from a valid room, never stored. `error`: the level is broken as it is (the robot
 * cannot play); `warning`: a likely mistake, the author decides (it may be intended, or settled
 * by another room of a campaign). Pure: no DOM, no rendering.
 */
export type LevelIssue = {
  readonly severity: 'error' | 'warning';
  readonly text: string;
  /** Entity to select to fix it. */
  readonly entity?: string;
  /** Tab of the level settings to open to fix it. */
  readonly tab?: 'general' | 'ambience' | 'objectives' | 'robot' | 'ghost' | 'browser' | 'loading' | 'engine';
  /** A fix the level settings offer in one step: `palette`, every colour off the fixed palette brought back (`snapToPalette`); a capability, given to R-01 from the start. */
  readonly fix?: 'palette' | GivenCapability;
  /** A control out of R-01's hands brought down to them in one click: the height of its middle (m). */
  readonly lower?: { readonly entity: string; readonly height: number };
};

/** At most this many « hors palette » warnings; the others are counted in one more. */
export const PALETTE_ISSUES = 8;

/** Whether a point lies inside an entity's box (its world box: quarter turns keep `size`). */
const inside = (entity: Entity, point: readonly number[]) =>
  entity.position.every((centre, axis) => Math.abs(point[axis]! - centre) < entity.size[axis]! / 2 - 1e-3);

/**
 * MAINS-6: the controls no form of the level gets to, by their height over what R-01 stands on: a
 * floor, a platform, a step wide enough beside it. A speaker is also heard: it asks for no hand.
 * A control fixed to a wall is a child of it: only what a moving parent carries is left out.
 */
export function handIssues(room: Room, modes = allowedRobotModes(room.settings?.robotModes)): LevelIssue[] {
  const scale = room.robotScale ?? 1, ground = room.entities.filter(entity => entity.solid && Math.min(entity.size[0], entity.size[2]) >= 0.35);
  const standing = modes.filter(mode => mode !== 'compact'), forms: readonly RobotModeId[] = standing.length ? standing : ['tall'];
  // Its hands press the buttons; in a straitjacket its head does, raised; folded, nothing does.
  const pressing = room.settings?.trainee ? standing.filter(mode => mode === 'tall') : standing;
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const carried = (entity: Entity) => {
    const seen = new Set<string>();
    for (let up = entity.parent; up !== undefined && !seen.has(up); up = byId.get(up)?.parent) {
      seen.add(up);
      const holder = byId.get(up);
      if (holder && (holder.mechanism || holder.grippable)) return true;
    }
    return false;
  };
  return room.entities.flatMap(entity => {
    if (!handGesture(entity) || entity.mechanism?.type === 'speaker' || carried(entity)) return [];
    if (handGesture(entity) === 'press' && !pressing.length) {
      return [{ severity: 'warning' as const, entity: entity.id, text: `« ${entity.label} » : R-01 ${standing.length ? 'en camisole appuie avec la tête, levée' : 'replié n’appuie sur aucun bouton'} : permettez le tank debout.` }];
    }
    const [x, y, z] = entity.position, [w, h, d] = entity.size, low = y - h / 2;
    const floors = ground.filter(({ position: at, size }) => Math.abs(at[0] - x) < (size[0] + w) / 2 + 0.4 && Math.abs(at[2] - z) < (size[2] + d) / 2 + 0.4)
      .map(({ position: at, size }) => at[1] + size[1] / 2).filter(top => top < y + h / 2);
    // TETE-1: in a straitjacket the head presses, on a neck that has its own reach.
    const head = room.settings?.trainee === true && handGesture(entity) === 'press';
    const gets = (mode: RobotModeId) => floors.some(top => head ? mode === 'tall' && headGets(HULL * scale, low - top, low + h - top, scale) : handGets(mode, HULL * scale, low - top, low + h - top, scale));
    if (!floors.length || forms.some(gets)) return [];
    if (head) {
      return [{ severity: 'warning' as const, entity: entity.id, lower: { entity: entity.id, height: Math.max(...floors) + 0.6 * scale }, text: `« ${entity.label} » est trop haut pour la tête de R-01 en camisole : baissez-le (0,60 m du sol au plus).` }];
    }
    const other = robotModeIds.find(mode => mode !== 'compact' && gets(mode));
    const limit = other === 'humanoid' ? 0.5 : other ? undefined : 1;
    const height = limit === undefined ? undefined : Math.max(...floors) + limit * scale;
    return [{ severity: 'warning' as const, entity: entity.id, ...(height === undefined ? {} : { lower: { entity: entity.id, height } }), text: other === 'humanoid'
      ? `« ${entity.label} » est trop haut pour les formes permises : baissez-le (0,50 m du sol au plus) ou permettez l’humanoïde.`
      : `« ${entity.label} » est trop haut pour les mains de R-01 : ${other ? 'permettez le tank debout' : 'baissez-le (1 m du sol au plus)'}.` }];
  });
}

export function levelIssues(room: Room, campaign?: CapabilitySources): LevelIssue[] {
  const issues: LevelIssue[] = [];
  const settings = room.settings;
  const source = (id: CapabilityId) => capabilitySource(id, settings?.capabilities, campaign);
  const has = (type: string) => room.entities.filter(entity => entity.mechanism?.type === type);

  // The robot starts inside a solid object: it cannot move (16 cm above its start point).
  const start = [room.spawn[0], room.spawn[1] + 0.16, room.spawn[2]];
  for (const entity of room.entities) {
    // Its start capsule holds it: that is where it starts (docs/200).
    if (entity.mechanism?.type === 'capsule' && entity.mechanism.start) continue;
    if (entity.solid && !entity.shape && inside(entity, start)) {
      issues.push({ severity: 'error', text: `Le départ du robot est dans « ${entity.label} » : déplacez le robot ou l’objet.`, entity: entity.id });
    }
  }

  // What the reactions do to capabilities (ADR 0087).
  const changed = new Map<CapabilityId, Set<string>>();
  for (const reaction of room.reactions ?? []) {
    if (reaction.enabled === false) continue;
    for (const { step } of walkSteps(reaction.do)) {
      if (step.do === 'capability') changed.set(step.capability, (changed.get(step.capability) ?? new Set()).add(step.op));
    }
  }
  // Capabilities by floppy: a floppy that grants it, a console that accepts that floppy.
  const disks = room.entities.filter(entity => entity.mechanism?.type === 'item' && entity.mechanism.disk);
  const consoles = has('ai-console');
  for (const disk of disks) {
    const mechanism = disk.mechanism?.type === 'item' ? disk.mechanism.disk : undefined;
    if (mechanism?.kind === 'capability' && !mechanism.grants) {
      issues.push({ severity: 'warning', text: `La disquette de capacité « ${disk.label} » n’accorde aucune capacité : elle reste décorative.`, entity: disk.id });
    }
  }
  for (const id of offeredCapabilityIds) {
    if (source(id) !== 'disk') continue;
    const granting = disks.filter(disk => disk.mechanism?.type === 'item' && disk.mechanism.disk?.grants === id);
    // A reaction installs it (a terminal, a puzzle solved): no floppy needed.
    if (!granting.length && changed.get(id)?.has('grant')) continue;
    if (!granting.length) {
      issues.push({ severity: 'warning', text: `${capabilityLabels[id]} « par disquette » : aucune disquette du niveau ne l’accorde (elle peut venir d’un autre niveau de la campagne).`, tab: 'robot' });
      continue;
    }
    const accepted = granting.filter(disk => consoles.some(item => item.mechanism?.type === 'ai-console' && item.mechanism.accepts.includes(disk.id)));
    if (!accepted.length) {
      issues.push({ severity: 'warning', text: `${capabilityLabels[id]} : aucun terminal de ZIA du niveau n’accepte « ${granting[0]!.label} ».`, entity: granting[0]!.id });
    }
  }

  // Capability states (ADR 0087): a fault or a cut that nothing undoes may block the player.
  for (const id of offeredCapabilityIds) {
    const ops = changed.get(id) ?? new Set<string>();
    const regrant = disks.some(disk => disk.mechanism?.type === 'item' && disk.mechanism.disk?.grants === id);
    const faulty = settings?.capabilityStates?.[id]?.faulty || ops.has('fault');
    if (faulty && source(id) !== 'off' && !ops.has('repair') && !ops.has('grant') && !regrant) {
      issues.push({ severity: 'warning', text: `${capabilityLabels[id]} en panne : aucune réaction ne la répare et aucune disquette du niveau ne la réinstalle.`, tab: 'robot' });
    }
    if (ops.has('disable') && !ops.has('enable')) {
      issues.push({ severity: 'warning', text: `${capabilityLabels[id]} coupée par une réaction : aucune réaction ne la rétablit.`, tab: 'robot' });
    }
  }

  // Mechanisms that need a capability the level forbids.
  const needs: [GivenCapability, Entity | undefined, string][] = [
    ['projector', has('photo-reader')[0], 'un lecteur photo attend une projection'],
    ['projector', has('photo-matrix')[0], 'une matrice de cellules attend une projection'],
    ['projector', has('light-sensor').find(entity => entity.mechanism?.type === 'light-sensor' && entity.mechanism.projector), 'un capteur de lumière attend le projecteur'],
    ['lamp', has('light-sensor').find(entity => entity.mechanism?.type === 'light-sensor' && entity.mechanism.robotLamp && !entity.mechanism.projector), 'un capteur de lumière réagit à la lampe de R-01'],
    ['lamp', room.entities.find(entity => entity.mechanism?.type === 'decal' && entity.mechanism.reveal === 'robot-lamp'), 'un indice ne se lit qu’à la lampe de R-01'],
    ['camera', has('photo-clue')[0], 'un indice photo attend une photo (elle peut venir d’un autre niveau)'],
  ];
  const fixed = has('photo-projector');
  for (const [capability, first, why] of needs) {
    // A fixed projector projects whatever the robot may do.
    if (capability === 'projector' && fixed.length) continue;
    if (first && source(capability) === 'off') {
      issues.push({ severity: 'warning', text: `« ${capabilityLabels[capability]} » : capacité désactivée, alors qu’${why} : « ${first.label} ».`, entity: first.id, fix: capability });
    }
  }
  // A forbidden capability stays forbidden: the floppy or the reaction that gives it does nothing.
  for (const id of offeredCapabilityIds) {
    if (source(id) !== 'off') continue;
    const disk = disks.find(item => item.mechanism?.type === 'item' && item.mechanism.disk?.grants === id);
    if (disk) issues.push({ severity: 'warning', text: `La disquette « ${disk.label} » accorde « ${capabilityLabels[id]} », capacité désactivée dans ce niveau : passez-la sur « Par disquette ».`, tab: 'robot' });
    else if (changed.get(id)?.has('grant') || changed.get(id)?.has('enable')) {
      issues.push({ severity: 'warning', text: `Une réaction donne « ${capabilityLabels[id]} », capacité désactivée dans ce niveau : passez-la sur « Par disquette ».`, tab: 'robot' });
    }
  }

  // Fixed projectors: a photo floppy to put in, and power when they ask for it.
  const photoDisks = disks.filter(disk => disk.mechanism?.type === 'item' && disk.mechanism.disk?.kind === 'photo');
  for (const projector of fixed) {
    if (!photoDisks.length) {
      issues.push({ severity: 'warning', text: `« ${projector.label} » attend une disquette photo : le niveau n’en contient aucune (elle peut venir d’un autre niveau de la campagne).`, entity: projector.id });
    }
    if (projector.mechanism?.type === 'photo-projector' && projector.mechanism.controlled && !room.links.some(link => link.to === projector.id && link.input === 'in')) {
      issues.push({ severity: 'warning', text: `« ${projector.label} » ne s’allume que par son entrée, et rien n’y est relié : il ne projettera jamais.`, entity: projector.id });
    }
  }
  const photoDisk = disks.find(disk => disk.mechanism?.type === 'item' && disk.mechanism.disk?.kind === 'photo');
  // A fixed projector reads a photo floppy whatever the robot can do with it.
  if (photoDisk && source('photoMemory') === 'off' && !fixed.length) {
    issues.push({ severity: 'warning', text: `Mémoire photo désactivée : la disquette photo « ${photoDisk.label} » ne sert à rien ici.`, entity: photoDisk.id, fix: 'photoMemory' });
  }
  const grippable = room.entities.find(entity => entity.grippable || entity.hold?.how === 'drag');
  if (grippable && source('gripper') === 'off') {
    issues.push({ severity: 'warning', text: `Pince désactivée alors que « ${grippable.label} » se ${grippable.grippable ? 'saisit' : 'traîne'} à la pince.`, entity: grippable.id, fix: 'gripper' });
  }
  // MAINS-4: a thing none of the modes of the level lifts.
  const modes = allowedRobotModes(room.settings?.robotModes);
  for (const entity of room.entities) if (entity.grippable && !modes.some(mode => liftOf(entity, mode))) {
    issues.push({ severity: 'warning', text: `« ${entity.label} » est trop lourd pour les formes de R-01 permises dans ce niveau.`, entity: entity.id });
  }
  // PORTER-1: a thing none of them pushes.
  for (const entity of room.entities) if (entity.mechanism?.type === 'push-block' && !entity.grippable && !modes.some(mode => pushes(entity, mode, driveShares(room.settings?.robotDrive, mode).push))) {
    issues.push({ severity: 'warning', text: `« ${entity.label} » est trop lourd pour que R-01 le pousse, quelle que soit sa forme.`, entity: entity.id });
  }
  issues.push(...handIssues(room, modes));
  const lit = room.entities.some(entity => entity.mechanism?.type === 'light' && entity.mechanism.on);
  if (source('lamp') === 'off' && ambience(room.lighting) < DARK_AMBIENT && !lit) {
    issues.push({ severity: 'warning', text: 'Niveau sombre (ambiance faible, aucune lumière allumée au départ) et lampe du robot désactivée.', tab: 'ambience', fix: 'lamp' });
  }
  // Dark room (docs/engine/24): the controls are found by their night glow or by the robot's lamp.
  if (darkRoom(room.lighting)) {
    const controls = room.entities.filter(operated);
    if (controls.length && nightGlow(settings?.lightLanguage) === 0 && source('lamp') !== 'start') {
      issues.push({
        severity: 'warning', tab: 'ambience',
        text: `Niveau sombre, veilleuse des commandes à 0 et lampe du robot ${source('lamp') === 'off' ? 'désactivée' : 'à installer'} : ${controls.length} commande(s) ne se voient pas dans le noir.`,
      });
    }
    if (ambience(room.lighting) < BLACK_FLOOR) {
      issues.push({ severity: 'warning', tab: 'ambience', text: `Ambiance sous ${String(BLACK_FLOOR).replace('.', ',')} : hors des lampes, les murs et le sol ne se distinguent plus. Une ambiance bleutée d’au moins ${String(BLACK_FLOOR).replace('.', ',')} garde les volumes lisibles.` });
    }
  }

  // Ghost Protocol.
  const decoys = room.entities.filter(entity => entity.mechanism?.type === 'terminal' && entity.mechanism.ghost);
  if (settings?.ghostProtocol?.enabled && !decoys.length) {
    issues.push({ severity: 'warning', text: 'Ghost Protocol activé, mais aucun terminal n’a d’ancien code.', tab: 'ghost' });
  }
  if (!settings?.ghostProtocol?.enabled && decoys.length) {
    issues.push({ severity: 'warning', text: `Anciens codes en sommeil : Ghost Protocol est désactivé pour ce niveau (${decoys.map(entity => entity.label).join(', ')}).`, tab: 'ghost' });
  }

  // Loading screen.
  const loading = settings?.loading;
  if (loading?.mode === 'level' && !loading.transmissions.length) {
    issues.push({ severity: 'warning', text: 'Écran de chargement « messages du niveau seulement » sans message : ceux du jeu s’affichent.', tab: 'loading' });
  }

  // Floor lines (docs/54 § 6.4): painted under a large piece of furniture or a wall, they are hidden.
  // Routes (docs/55 § 7): the room checks only their id and profile; a route that fails its
  // profile's schema is never drawn, in the game as in the Studio.
  for (const issue of routeIssues(room.routes)) issues.push({ severity: 'error', text: `Tracé ${issue.index + 1} : ${issue.message}` });
  for (const { route, obstacle } of routeCrossings(room)) {
    issues.push({ severity: 'warning', text: `La ligne « ${route.id} » passe sous « ${obstacle.label} » : déplacez un point de la ligne ou l’objet.`, entity: obstacle.id });
  }
  // A signal cable shows the state of an object of the room (docs/55 § 8.2).
  const ids = new Set(room.entities.map(entity => entity.id));
  for (const route of routesOf(room.routes)) {
    if (route.profile === 'cable' && route.signal !== undefined && !ids.has(route.signal)) {
      issues.push({ severity: 'error', text: `Le câble de signal « ${route.id} » suit « ${route.signal} », qui n’est pas dans le niveau : choisissez un autre objet dans sa barre, ou aucun.` });
    }
  }
  // A solid pipe's boxes (docs/55 § 8.3) are those of its points: the Studio keeps them so.
  for (const id of staleBodies(room)) {
    issues.push({ severity: 'error', text: `Les boîtes de collision du tracé « ${id} » ne correspondent pas à ses points : déplacez un de ses points dans le Studio, ou retirez « bodies » du JSON.` });
  }
  for (const { tube, at } of tubesInTheWay(room)) {
    const name = tube.profile === 'pipe' ? `Le tuyau « ${tube.id} »` : tube.profile === 'barrier' ? `La bordure « ${tube.id} »` : tube.profile === 'glow' ? `Le balisage « ${tube.id} »` : tube.look === 'busbar' ? `La canalisation « ${tube.id} »` : `Le câble « ${tube.id} »`;
    issues.push({ severity: 'warning', text: `${name} barre le passage du robot vers (${at[0].toFixed(1)} ; ${at[1].toFixed(1)}) : il le traverse sans le toucher (décor). Posez-le le long d’un mur, au plafond ou à plat au sol.` });
  }
  // A door for show before a real room: the player looks for a way that is not there.
  for (const { entity, behind, kind } of mockOpenings(room)) {
    issues.push({ severity: 'warning', entity: entity.id, text: `« ${entity.label} » ne s’ouvre pas, mais ${kind === 'room' ? `la pièce « ${behind} »` : `le conduit « ${behind} »`} est juste derrière : mettez-la sur un mur extérieur, ou percez une vraie ouverture (Outils › ${kind === 'room' ? 'Architecture' : 'Conduits'}).` });
  }
  // A fixed palette (docs/53 § 7.5 quater): surface colours off it, one warning per place.
  issues.push(...paletteIssues(room));

  // Engine and performance: what the level compiler warns about (budgets, forced policies).
  for (const alert of compileLevel(room).alerts) {
    if (alert.severity === 'warning') issues.push({ severity: 'warning', text: alert.text, tab: 'engine', ...(alert.entity ? { entity: alert.entity } : {}) });
  }
  return issues;
}

const placeName: Readonly<Record<OffPaletteUse['where'], string>> = {
  entity: '', plan: 'Plan', animation: 'Animation', reaction: 'Réaction', motion: 'Mouvement',
};

/** The « hors palette » warnings: one per place (object, plan room, clip, reaction, mouvement). */
function paletteIssues(room: Room): LevelIssue[] {
  const places = new Map<string, OffPaletteUse[]>();
  for (const use of offPalette(room)) {
    const key = `${use.where}|${use.id}`;
    (places.get(key) ?? places.set(key, []).get(key)!).push(use);
  }
  const issues: LevelIssue[] = [];
  for (const uses of places.values()) {
    const [first] = uses as [OffPaletteUse];
    const colors = uses.map(use => use.color).join(', ');
    const nearest = [...new Set(uses.map(use => use.nearest))].join(', ');
    const name = `${placeName[first.where] ? `${placeName[first.where]} ` : ''}« ${first.label} »`;
    const manual = uses.some(use => use.manual);
    const fixable = uses.some(use => !use.manual);
    const text = `${name} : ${colors} hors de la palette fixée du niveau (la plus proche : ${nearest}).${manual ? ' Objet à mécanisme : sa couleur peut être un indice, à régler à la main.' : ''}`;
    const entity = first.where === 'entity' ? first.id : first.entities[0];
    issues.push({ severity: 'warning', text, ...(entity ? { entity } : {}), ...(fixable ? { fix: 'palette' as const } : {}) });
  }
  if (issues.length <= PALETTE_ISSUES) return issues;
  const rest = issues.length - (PALETTE_ISSUES - 1);
  return [...issues.slice(0, PALETTE_ISSUES - 1), { severity: 'warning', text: `Et ${rest} autre(s) place(s) dont la couleur est hors de la palette fixée du niveau.`, fix: 'palette' }];
}
