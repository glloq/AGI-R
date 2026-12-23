import { GRAPHICS_PROFILE_IDS } from '../core/graphics-profiles';
import { DEFAULT_ENGINE_SETTINGS, type EnginePolicy, type EngineSettings } from '../content/engine-settings';
import { BODY_BUDGET, compileLevel, profileLabels, PROJECTION_SLOTS, WORST_CASE, type LevelAlert } from '../content/level-manifest';
import { FIXED_LIGHTS, LIGHT_BUDGET, type LightProfile } from '../content/light-budget';
import type { Room } from '../content/room';
import { OPTICAL_LIMITS } from '../runtime/optics/trace';
import { el, field, hint } from './dom';
import { designProfileHints, designProfileLabels, designProfileOf, designProfiles, type DesignProfile } from '../content/resources/budgets';

/**
 * « Moteur & performances » of the level settings (docs/engine/15-reglages-moteur-lab.md): what
 * the engine will do with this level in each graphics profile, the few policies the author may
 * set, and what the view in front of them costs right now. Everything shown is computed by the
 * level compiler or read from the running view; a setting that is not implemented is not shown.
 */
export interface EngineTabContext {
  /** Stores the engine settings of the level (undefined: all automatic), one undo step. */
  commit(engine: EngineSettings | undefined): unknown;
  /** The canvas of the view being edited, for the live figures. */
  canvas(): HTMLCanvasElement | null;
  /** Stores the design resource profile of the level (docs/51), one undo step. */
  target(profile: DesignProfile): unknown;
  /** Opens the Resource Monitor's modal. */
  resources?(): void;
}

const PROFILES = GRAPHICS_PROFILE_IDS;
const POLICY_LABELS: Readonly<Record<EnginePolicy, string>> = { auto: 'Automatique', off: 'Désactivée', required: 'Obligatoire' };
const SECTION_LABELS: Readonly<Record<LevelAlert['section'], string>> = {
  lighting: 'Éclairage', shadows: 'Ombres', optics: 'Optique', geometry: 'Géométrie', adaptive: 'Optimisation adaptative', loading: 'Chargement',
};
const MODULE_LABELS: Readonly<Record<string, string>> = {
  photo: 'photo et projection (énigmes photo)', opticImages: 'images des optiques (miroirs, lentilles, filtres)', lasers: 'faisceaux laser',
  consoles: 'consoles AGI-R', floorPlan: 'pièces du plan d’étage (lampes par pièce)', shadowClue: 'ombre d’indice',
};

const yes = (value: boolean) => (value ? 'oui' : 'non');

function table(caption: string, head: readonly string[], rows: readonly (readonly (string | number)[])[], name: string) {
  const node = el('table', { className: 'level-engine-table' });
  node.dataset.engineTable = name;
  node.append(el('caption', {}, caption));
  node.createTHead().append(el('tr', {}, ...head.map((text, index) => el('th', { scope: index ? 'col' : 'row' }, text))));
  const body = node.createTBody();
  for (const cells of rows) {
    body.append(el('tr', {}, ...cells.map((cell, index) => el(index ? 'td' : 'th', index ? {} : { scope: 'row' }, String(cell)))));
  }
  return node;
}

function alertList(alerts: readonly LevelAlert[]) {
  const list = el('ul', { className: 'level-issues' }, ...alerts.map(alert => {
    const item = el('li', {}, el('span', { className: 'level-severity' }, alert.severity === 'warning' ? 'Avertissement' : 'Information'),
      ` ${SECTION_LABELS[alert.section]} — ${alert.text}`);
    item.dataset.severity = alert.severity;
    return item;
  }));
  list.dataset.engineAlerts = '';
  return list;
}

/** Live figures of the running view (`data-*` of its canvas); measured here, qualifying nothing. */
function live(canvas: HTMLCanvasElement | null) {
  const data = canvas?.dataset;
  if (!data?.robotModel) return hint('Aucune vue en cours : les mesures apparaissent quand la salle est affichée.');
  const profile = (document.querySelector<HTMLSelectElement>('[data-profile]')?.value ?? 'normal') as LightProfile;
  const budget = LIGHT_BUDGET[profile] ? profile : 'normal';
  const megabytes = (bytes: string | undefined) => bytes && Number.isFinite(Number(bytes)) ? `${(Number(bytes) / 1048576).toFixed(1)} Mio` : 'NON MESURÉ';
  const [roomShadows = '0', sunShadow = '0', lampShadow = '0'] = (data.shadowLights ?? '').split(',');
  const rows: (readonly (string | number)[])[] = [
    ['Profil de la vue', profileLabels[budget]],
    ['Appels de rendu (toutes passes)', data.drawCalls ?? 'NON MESURÉ'],
    ['Triangles dessinés', data.triangles ?? 'NON MESURÉ'],
    ['Textures (estimation)', megabytes(data.textureBytes)],
    ['Mémoire graphique (estimation)', data.gpuMemory ?? 'NON MESURÉ'],
    ['Cartes d’ombre actives (salle, soleil, lampe)', `${roomShadows} + ${sunShadow} + ${lampShadow}`],
    ['Filtrage des ombres', data.shadowFilter === 'soft' ? 'doux (5 lectures)' : 'rapide (1 lecture)'],
    ['Lampes éclairées au sommet', data.fixedLights ?? '0'],
    ['Lampes gardant leur seul luminaire', data.lightsCulled ?? '0'],
    ['Résolution dessinée', `${Math.round(Number(data.renderScale ?? 1) * 100)} % de celle du profil`],
    ['Shaders', data.shaderWarmup === 'done' ? 'préparés' : data.shaderWarmup ?? 'NON MESURÉ'],
  ];
  return table('Vue en cours — mesure de cette machine, qui ne qualifie aucun matériel', ['Mesure', 'Valeur'], rows, 'live');
}

export function engineTab(room: Room, context: EngineTabContext): Node[] {
  const manifest = compileLevel(room);
  const engine = room.settings?.engine ?? {};
  const plans = manifest.lighting.profiles;
  const names = PROFILES.map(profile => profileLabels[profile]);
  const perProfile = (pick: (profile: LightProfile) => string | number) => PROFILES.map(pick);

  const save = (patch: EngineSettings) => {
    const next: EngineSettings = { ...engine, ...patch };
    // « Automatique » is the absence of the key: a level without choices keeps no `engine` block.
    for (const key of Object.keys(next) as (keyof EngineSettings)[]) if (next[key] === DEFAULT_ENGINE_SETTINGS[key]) delete next[key];
    context.commit(Object.keys(next).length ? next : undefined);
  };
  const policy = (key: 'softShadows' | 'lampShadow', values: readonly EnginePolicy[] = ['auto', 'off', 'required']) => {
    const select = el('select', {}, ...values.map(value => new Option(POLICY_LABELS[value], value)));
    select.dataset.engineSetting = key;
    select.value = engine[key] ?? DEFAULT_ENGINE_SETTINGS[key];
    select.onchange = () => save({ [key]: select.value as EnginePolicy });
    return select;
  };
  const adaptive = el('select', {}, new Option(POLICY_LABELS.auto, 'auto'), new Option(POLICY_LABELS.off, 'off'));
  adaptive.dataset.engineSetting = 'adaptiveResolution';
  adaptive.value = engine.adaptiveResolution ?? DEFAULT_ENGINE_SETTINGS.adaptiveResolution;
  adaptive.onchange = () => save({ adaptiveResolution: adaptive.value as 'auto' | 'off' });

  const { counts, lighting, dependencies } = manifest;
  const warnings = manifest.alerts.filter(alert => alert.severity === 'warning').length;
  const summary = el('p', { className: 'hint' }, warnings
    ? `${warnings} avertissement${warnings > 1 ? 's' : ''} du moteur pour ce niveau (section « Validation »).`
    : 'Aucun avertissement du moteur pour ce niveau.');
  summary.dataset.engineSummary = warnings ? 'warning' : 'ok';

  // Design budget (docs/51): what the level is built for, not how a player's machine draws it.
  const target = el('select', {}, ...designProfiles.map(profile => new Option(designProfileLabels[profile], profile)));
  target.dataset.resourceTarget = '';
  target.value = designProfileOf(room.settings);
  target.onchange = () => context.target(target.value as DesignProfile);
  const monitor = el('button', { type: 'button', title: 'Moniteur de ressources : budget global, salles, éléments, mesures' }, 'Analyser et optimiser…');
  monitor.dataset.openResources = '';
  monitor.hidden = !context.resources;
  monitor.onclick = () => context.resources?.();

  return [
    el('h3', {}, 'Budget de conception'),
    el('div', { className: 'level-columns' },
      el('div', {}, field('Profil cible du niveau', target), hint(designProfileHints[designProfileOf(room.settings)])),
      el('div', {}, monitor, hint('Le profil cible fixe les seuils du moniteur de ressources. Il ne change ni le contenu, ni les mécaniques, ni le profil graphique du joueur (Éco, Normal, Qualité).'))),
    hint('Ce que le moteur fera de ce niveau dans chaque profil graphique, calculé à partir de ses données, et les rares choix laissés à l’auteur. Aucun de ces réglages ne change ce qu’un capteur lit ni la solution d’une énigme : ils ne touchent que l’image.'),
    summary,

    el('h3', {}, 'Éclairage'),
    table('Lumières calculées par pixel, par profil', ['', ...names], [
      ['Budget (lampe du robot comprise)', ...perProfile(profile => LIGHT_BUDGET[profile].dynamic)],
      [`Lampes de la salle calculées par pixel (sur ${counts.lights})`, ...perProfile(profile => plans[profile].roomLights)],
      ['Lampes éclairées au sommet, hors budget', ...perProfile(profile => plans[profile].fixedLights)],
      ['Lampes gardant leur seul luminaire', ...perProfile(profile => plans[profile].culled)],
      ['Pire cas avec les projections', ...perProfile(profile => `${plans[profile].worstLights} / ${WORST_CASE[profile].lights}`)],
    ], 'lights'),
    hint(`Soleil de la salle : ${yes(lighting.sun)}. Salle sombre (sans soleil, ambiance et soleils d’ambiance sous 0,4 au total) : ${yes(lighting.dark)}. Une lampe de pièce sans ombre éclaire « au sommet » dans tous les profils : lumière diffuse calculée aux sommets, sans reflet ni ombre, hors du budget par pixel (${FIXED_LIGHTS} à la fois ; un spot garde ses reflets dans le budget de « Normal » et « Qualité »). Au-delà, une lampe garde son seul luminaire ; les places suivent le robot. La logique (capteurs, révélations) ignore ce partage.`),

    el('h3', {}, 'Ombres'),
    el('div', { className: 'level-columns' },
      el('div', {},
        field('Bord doux des ombres', policy('softShadows')),
        hint('Automatique : net et rapide dans tous les profils (une lecture de la carte d’ombre par pixel au lieu de cinq), comme une ombre de BD. L’ombre garde sa forme dans les deux cas.')),
      el('div', {},
        field('Ombre de la lampe du robot', policy('lampShadow')),
        hint('Automatique : dans une salle sombre, dans tous les profils ; ailleurs, seulement s’il reste un créneau (jamais en « Éco »).'))),
    table('Cartes d’ombre, par profil', ['', ...names], [
      ['Budget des lampes de la salle', ...perProfile(profile => LIGHT_BUDGET[profile].shadows)],
      ['Cartes dessinées (salle, soleil, lampe du robot)', ...perProfile(profile => plans[profile].shadowMaps)],
      ['Vues à redessiner quand tout bouge', ...perProfile(profile => plans[profile].shadowViews)],
      ['Ombre du soleil', ...perProfile(profile => yes(plans[profile].sunShadow))],
      ['Ombre de la lampe du robot', ...perProfile(profile => yes(plans[profile].lampShadow))],
      ['Filtrage', ...perProfile(profile => (plans[profile].filter === 'soft' ? 'doux (5 lectures)' : 'rapide (1 lecture)'))],
      ['Taille des cartes', ...perProfile(profile => `${LIGHT_BUDGET[profile].map}²`)],
      ['Pire cas avec les projections', ...perProfile(profile => `${plans[profile].worstShadowMaps} / ${WORST_CASE[profile].shadowMaps}`)],
    ], 'shadows'),
    hint(lighting.clue
      ? 'Cette salle a un spot d’indice : son ombre est dessinée dans tous les profils, quel que soit le budget.'
      : 'Aucun spot d’indice : aucune ombre de cette salle n’est nécessaire à une énigme.'),

    el('h3', {}, 'Optique'),
    hint(`Plafonds identiques dans tous les profils : ${PROJECTION_SLOTS} projections photo, ${OPTICAL_LIMITS.branches} branches par faisceau laser. Projecteur du robot : ${lighting.projector ? 'autorisé' : 'interdit dans ce niveau'}. ${counts.optics} optique(s), ${counts.lasers} émetteur(s) laser, ${counts.lightSensors} capteur(s) de lumière, ${counts.hiddenMarkings} marquage(s) révélé(s) par la lumière. La logique optique est géométrique : elle ne lit aucun pixel.`),

    el('h3', {}, 'Géométrie'),
    table('Objets du niveau', ['', 'Nombre'], [
      ['Objets', counts.entities],
      ['Décor fusionné au chargement (par matériau et rôle d’ombre)', counts.statics],
      ['Objets dessinés séparément (mécanismes, objets saisissables ou tournés)', counts.separate],
      ['Corps mobiles ou saisissables', `${counts.moving + counts.grippable} (budgets indicatifs ${PROFILES.map(profile => BODY_BUDGET[profile]).join(' / ')})`],
      ['Objets que le robot peut actionner ou lire', counts.interactive],
      ['Modèles importés distincts', counts.importedModels],
    ], 'geometry'),

    el('h3', {}, 'Optimisation adaptative'),
    field('Résolution adaptative', adaptive),
    hint('Quand la machine du joueur ne tient pas la cadence, la vue 3D est dessinée avec moins de pixels (jamais moins de la moitié de l’écran par axe), puis retrouve sa netteté quand la cadence tient. Le joueur peut la couper dans ses réglages. « Désactivée » : ce niveau garde toujours la résolution de son profil (très petits signes à lire de loin). La simulation, les lumières et l’interface ne changent jamais.'),

    el('h3', {}, 'Chargement'),
    hint(manifest.modules.length
      ? `Préparé pour ce niveau seulement parce qu’il s’en sert : ${manifest.modules.map(name => MODULE_LABELS[name] ?? name).join(' ; ')}.`
      : 'Ce niveau ne demande aucune préparation facultative (ni photo, ni optique, ni laser, ni console).'),

    el('h3', {}, 'Mémoire et diagnostic'),
    live(context.canvas()),

    el('h3', {}, 'Validation'),
    ...(manifest.alerts.length ? [alertList(manifest.alerts)] : [hint('Aucune alerte : le niveau reste dans les budgets de lumière et d’ombre du contrat de performance.')]),
    hint(dependencies.exits.length
      ? `Dépendances : ${dependencies.exits.map(exit => `la sortie « ${room.entities.find(entity => entity.id === exit.id)?.label ?? exit.id} » dépend de ${exit.inputs.length} mécanisme(s)`).join(' ; ')} ; chaîne de signaux la plus longue : ${dependencies.depth} liaison(s). ${manifest.critical.length} objet(s) gardent leur pleine qualité dans tous les profils (marquages, indices photo, fiches de lecture, spot d’indice).`
      : `Aucune sortie dans ce niveau. ${manifest.critical.length} objet(s) gardent leur pleine qualité dans tous les profils.`),
    hint('Les mesures sur matériel réel se font dans la page Benchmark (B01–B06) ; un rendu logiciel ou sans tête ne qualifie rien.'),
  ];
}
