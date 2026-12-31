import { CLERK_SECONDS } from './clerk';
import { damageWords, touchWords } from './laser-damage';
import { Z_PET_ALONE, Z_PET_CHAT, Z_PET_PATIENCE } from './z-pet';
import { JACK_MOTION_LABELS } from './jacks';
import { armPlaces, gathers, MARK_WORDS, rejects, spreads, type PartMark } from './parts';
import { COURIER_GAP, placeWords, storeyWords } from './couriers';
import { mobileRobot } from './mobile-robots';
import { rollingStops } from './rolling-stops';
import { routeStops } from './route-clips';
import { PARTICLE_LOOKS, particlesOf, particleWhen } from './particle-looks';
import type { ParticleJet } from './particles';
import type { Room } from './room';

/**
 * What a placed object does by itself (docs/97, AUTO-1, greg's rule « aucune logique cachée »):
 * the behaviours written in its own fields in « Construire » (trap tiles, moving platforms,
 * springboards, conveyors, the start capsule), read here in the words of a reaction so that
 * « Orchestrer » lists them with the rest. Read only: they are still set in the object's sheet.
 */
export interface BuiltinBehaviour {
  readonly entity: string;
  /** The family of the object (« Plateforme piège »…), shown as the line's group. */
  readonly kind: string;
  /** One sentence per behaviour, « Quand… : … » or « Tant que… : … ». */
  readonly sentences: readonly string[];
  /** The object it follows, when its behaviour waits for another one (`on`). */
  readonly source?: string | undefined;
  /** LOGIQUE-1 (docs/163): the other objects it waits for (the points of a route), and those it acts on (an arm). */
  readonly follows?: readonly string[] | undefined;
  readonly serves?: readonly string[] | undefined;
}

type Entity = Room['entities'][number];
const n = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');
const s = (value: number) => `${n(value)} s`;

export const PART_WORDS = { cube: 'cube', cylinder: 'cylindre', cone: 'cône', frustum: 'tronc de cône', prism: 'prisme', pyramid: 'pyramide', icosphere: 'icosphère', polygon: 'polygone', granules: 'granulés' } as const;

/** The pieces a pusher takes, in words. */
export const sortedWords = ({ part, partColor, partMark }: { readonly part?: keyof typeof PART_WORDS | undefined; readonly partColor?: string | undefined; readonly partMark?: PartMark | undefined }) => `une pièce${part ? ` (${PART_WORDS[part]})` : ''}${partColor ? ' de la couleur choisie' : ''}${partMark ? ` avec ${MARK_WORDS[partMark]}` : ''}`;

/** What a machine of a production line does by itself (lot USINE-1, docs/161). */
function lineWords(entity: Entity, quoted: (id: string) => string): { kind: string; sentences: string[] } | undefined {
  const mechanism = entity.mechanism;
  switch (mechanism?.type) {
    case 'part-source': return { kind: 'Arrivée de pièces', sentences: [`Toutes les ${s(mechanism.every)} : laisse tomber une pièce (${PART_WORDS[mechanism.shape]}) si la place dessous est libre${mechanism.colors.length > 1 ? `, d’une couleur au hasard parmi ${mechanism.colors.length}` : ''}`, `${mechanism.count} pièces en tout : une pièce enlevée au bout, ou restée 20 s au sol loin de R-01, revient ici`] };
    case 'part-station': if (mechanism.passage === 'push') return { kind: 'Pousseur', sentences: [
      `Quand ${sortedWords(mechanism)} arrive devant lui : la pousse hors du tapis, vers son dos, en ${s(mechanism.seconds)}`, 'Les autres pièces, et toutes quand il est à l’arrêt : continuent tout droit'] };
      if (mechanism.passage === 'lift') return { kind: 'Élévateur', sentences: [`Quand une pièce arrive en bas : la monte en ${s(mechanism.seconds)} et la pose devant, sur le tapis du haut`, 'Tant que ce tapis est plein ou qu’il est à l’arrêt : garde la pièce'] };
      if (mechanism.feeds) return { kind: 'Vérin stoppeur', sentences: [`Quand une pièce arrive : la retient jusqu’à ce que ${quoted(mechanism.feeds)} soit prête, puis la laisse passer, seule`, 'Prête : la machine marche, elle est vide, et la pièce déjà envoyée y est arrivée'] };
      if (mechanism.passage === 'wrap') return { kind: 'Filmeuse', sentences: [`Quand un véhicule chargé s’arrête dessous : filme tout son chargement en ${s(mechanism.seconds)}`, 'Quand c’est fini, ou s’il n’a rien : le dit (sa sortie s’allume), pour qu’il reparte'] };
      return { kind: 'Machine de ligne', sentences: [...(gathers(mechanism) > 1 ? [`Prend les pièces une à une ; à la ${gathers(mechanism)}e, n’en fait qu’une`] : []), `${{ stop: gathers(mechanism) > 1 ? 'La dernière : la retient' : 'Quand une pièce passe dessous : la retient', top: 'Quand une pièce tombe dedans par le dessus : la travaille', through: 'Quand une pièce la traverse : la travaille sans l’arrêter, pendant au moins' }[mechanism.passage ?? 'stop']} ${s(mechanism.seconds)}${mechanism.shape ? `, en fait : ${PART_WORDS[mechanism.shape]}` : ''}${mechanism.color ? ', change sa couleur peu à peu' : ''}, puis ${mechanism.passage === 'top' ? 'la lâche sur le tapis dessous dès que la place est libre' : spreads(mechanism) > 1 ? `en rend ${spreads(mechanism)}, l’une après l’autre` : 'la laisse repartir'}`, ...(rejects(mechanism) ? [`Une pièce sur ${rejects(mechanism)} : la marque d’une croix de rebut`] : []), ...(mechanism.passage === 'top' ? ['Quand elle est occupée : la pièce suivante attend sur le tapis du haut'] : [])] };
    case 'part-merge': return { kind: 'Priorité de croisement', sentences: [`Quand plusieurs pièces arrivent : une seule entre à la fois, ${{ alternate: 'chaque tapis à son tour', arrival: 'la première arrivée d’abord', straight: 'd’abord celle qui va tout droit' }[mechanism.mode]}`] };
    case 'part-arm': if (mechanism.from) return { kind: 'Bras à fourches', sentences: [
      `Quand ${[...mechanism.onto, ...mechanism.empties ?? []].map(quoted).join(' ou ')} arrive avec des palettes vides : les range sur ${mechanism.stock ? quoted(mechanism.stock) : 'sa pile'}`,
      `Quand ${mechanism.from.map(quoted).join(' ou ')} apporte une palette chargée : la pose sur ${mechanism.onto.map(quoted).join(' ou ')} (${mechanism.columns * mechanism.rows} places), puis lui rend une palette vide`,
      'Quand R-01 est à la place de la palette : attend qu’il parte'] };
      return { kind: 'Bras de palettisation', sentences: [
      ...(mechanism.stock ? [`Quand un véhicule arrive sans palette : lui en pose une de ${quoted(mechanism.stock)} ; quand il apporte une pile neuve : la range d’abord`] : []),
      `Quand une pièce est arrêtée au bout d’un tapis à sa portée : la pose sur ${mechanism.onto.map(quoted).join(' ou ')} (sur une palette : ${mechanism.columns * mechanism.rows * mechanism.layers} pièces au plus)`,
      'Quand R-01 est à la place de la pièce : attend qu’il parte'] };
    case 'part-stock': return { kind: 'Pile de palettes', sentences: [`Quand il reste ${mechanism.low} palette${mechanism.low > 1 ? 's' : ''}${mechanism.low ? ' ou moins' : ''} : sa sortie demande une pile neuve`] };
    case 'part-exit': return { kind: 'Enlèvement des pièces', sentences: ['Quand une pièce y arrive : l’enlève, elle repart de son arrivée ; la palette part après la dernière', ...(mechanism.stock ? [`Tant que son entrée est active : un véhicule vide arrêté y reçoit une pile neuve pour ${quoted(mechanism.stock)}`] : [])] };
    default: return undefined;
  }
}

/** When the particles of an object come out (docs/175), those the kit gives a machine too. */
function jetWords(jet: ParticleJet, quoted: (id: string) => string) {
  const what = `laisse sortir des particules (${PARTICLE_LOOKS[jet.kind].label.toLowerCase()})`;
  switch (particleWhen(jet)) {
    case 'always': return `Toujours : ${what}`;
    case 'work': return jet.during && (jet.during[0] > 0 || jet.during[1] < 1) ? `Pendant son travail, de ${Math.round(jet.during[0] * 100)} à ${Math.round(jet.during[1] * 100)} % : ${what}` : `Tant qu’il est en marche : ${what}`;
    case 'signal': return `Tant que ${quoted(jet.on ?? '')} est actif : ${what}`;
    case 'clip': return `Quand une animation le demande : ${what}`;
  }
}

export function builtinBehaviours(entities: readonly Entity[], name: (id: string) => string, clipLabel: (id: string) => string = id => id): BuiltinBehaviour[] {
  const clipName = (id: string) => `« ${clipLabel(id)} »`;
  const quoted = (id: string) => `« ${name(id)} »`;
  const out: BuiltinBehaviour[] = [];
  const loads = new Set(entities.flatMap(entity => entity.mechanism?.type === 'part-arm' ? armPlaces(entity.mechanism) : []));
  for (const entity of entities) {
    const sentences: string[] = [];
    let source: string | undefined;
    let kind = '';
    const trap = entity.trap;
    const words = lineWords(entity, quoted);
    if (words) { kind = words.kind; sentences.push(...words.sentences); }
    if (trap) {
      kind = 'Plateforme piège';
      if (trap.kind === 'collapse') sentences.push(`Quand R-01 reste ${s(trap.after)} dessus : tremble, tombe et revient ${s(trap.back)} après`);
      else if (trap.on) {
        source = trap.on;
        sentences.push(trap.kind === 'signal'
          ? `Tant que ${quoted(trap.on)} est actif : tombe, puis revient quand il ne l’est plus`
          : `Tant que ${quoted(trap.on)} est actif : est là ; sinon disparaît`);
      } else sentences.push(trap.kind === 'signal' ? 'Tombe tant qu’un objet le commande (aucun choisi)' : 'N’apparaît que si un objet le commande (aucun choisi)');
    }
    const route = entity.route;
    if (route) {
      const robot = mobileRobot(entity) !== undefined;
      kind ||= robot ? 'Robot mobile' : 'Plateforme mobile';
      const points = route.points.length;
      if (route.mode === 'cycle') sentences.push(`Toujours : fait ${route.closed ? 'le tour de' : 'l’aller-retour entre'} ses ${points} points à ${n(route.speed)} m/s, attend ${s(route.dwell)} aux bouts`);
      else if (route.mode === 'auto') sentences.push(`Quand R-01 monte dessus : va au dernier point ; revient ${s(route.dwell)} après son départ`);
      else if (route.on) { source = route.on; sentences.push(`Tant que ${quoted(route.on)} est actif : va au dernier point ; sinon revient`); }
      else sentences.push('Attend un objet qui la commande (aucun choisi)');
      if (route.mode === 'cycle') {
        if (route.move) sentences.push(`Quand il roule : joue ${clipName(route.move)}`);
        if (route.play) sentences.push(`À sa place : joue ${clipName(route.play)}`);
        route.legs?.forEach((leg, index) => { if (leg.play) sentences.push(`Au point ${index + 1} : joue ${clipName(leg.play)}`); });
      }
      route.legs?.forEach((leg, index) => { if (leg.on) sentences.push(`Au point ${index + 1} : repart quand ${quoted(leg.on)} est actif`); });
      if (mobileRobot(entity) && rollingStops(entity, routeStops(route), entities, route.closed).some(part => part.length > 1)) sentences.push('Quand une rampe ou un escalier est sur son trajet : le monte ou le descend');
      if (loads.has(entity.id)) sentences.push('Quand un autre véhicule de la même ligne est devant lui : s’arrête derrière');
    }
    const { courier } = entity;
    if (courier) {
      kind ||= 'Robot mobile';
      const robot = mobileRobot(entity), pace = n(courier.speed ?? route?.speed ?? robot?.speed ?? 0.6);
      if (courier.start === 'follow') sentences.push(`Dès le début : suit R-01 à ${pace} m/s et s’arrête à ${n(courier.gap ?? COURIER_GAP)} m de lui`);
      if (courier.load) sentences.push(`${courier.start === 'carry' ? 'Dès le début' : 'Quand une réaction lui dit de porter'} : va chercher ${quoted(courier.load)}, à ${pace} m/s, et ${courier.to ? `la dépose ${placeWords(courier.load, courier.to, entities)}` : 'la garde sur lui'}${courier.start === 'carry' && courier.to ? route ? ', puis part sur son trajet' : ', puis revient à sa place' : ''}`);
      sentences.push(`Tant qu’il suit R-01 : contourne ce qui barre le chemin, repasse où R-01 est passé quand il ne le voit plus${robot?.flies ? '' : ', et recule quand R-01 vient sur lui'}`);
      sentences.push(`Pour suivre R-01, porter une caisse ou revenir : ${storeyWords(entity, entities)}`);
      if (robot?.load) sentences.push('Tant qu’il porte une caisse : R-01 ne peut ni la pousser ni la prendre');
      if (!courier.start) sentences.push(`Au début : ${route ? 'fait son trajet' : 'reste à sa place'} et attend qu’une réaction lui demande de suivre ou de porter`);
    }
    if (entity.spin) { kind ||= 'Plateau tournant'; sentences.push(`Toujours : tourne sur lui-même en ${s(Math.round(360 / Math.abs(entity.spin)))} et emporte R-01`); }
    if (entity.jacks) {
      const { count, motion, angle, period, mode, on, dials } = entity.jacks;
      kind ||= 'Plateforme à vérins';
      const moves = `se lève sur ses ${count} vérins et penche de ${n(angle)}° au plus (${JACK_MOTION_LABELS[motion].toLowerCase()}${motion === 'still' ? '' : `, un balancement en ${s(period)}`})`;
      if (mode === 'signal') source = on;
      sentences.push(mode === 'always' ? `Toujours : ${moves}` : mode === 'auto' ? `Quand R-01 est dessus : ${moves} ; se repose à plat après son départ` : on ? `Tant que ${quoted(on)} est actif : ${moves} ; sinon se repose à plat` : 'Attend un objet qui la commande (aucun choisi)');
      if (dials?.motion) sentences.push(`Tout le temps : ${quoted(dials.motion)} choisit son mouvement`);
      if (dials?.angle) sentences.push(`Tout le temps : ${quoted(dials.angle)} choisit son angle, 5° par cran`);
      if (dials?.pace) sentences.push(`Tout le temps : ${quoted(dials.pace)} choisit sa vitesse`);
      sentences.push('Quand elle penche trop ou trop vite : R-01 perd l’équilibre et glisse, l’humanoïde en premier, le tank replié jamais');
    }
    if (entity.spring) { kind ||= 'Tremplin'; sentences.push(`Quand R-01 arrive dessus : le projette à ${n(entity.spring.height)} m`); }
    if (entity.companion) {
      const dog = entity.model === 'quadruped';
      if (dog) kind ||= 'Robot chien';
      const { range, watch, wait, knock } = entity.companion;
      sentences.push(`Quand R-01 est à moins de ${n(range)} m : ${[watch && 'le suit de la tête', wait && 's’arrête sur son trajet et l’attend'].filter(Boolean).join(', ') || 'le voit, sans rien faire de lui-même'} ; une réaction peut ${dog ? 'lui demander un geste' : 'y jouer une de ses animations'}`);
      if (knock) sentences.push(`Quand R-01 le heurte sur le côté : perd l’équilibre ; à ${n(knock.falls)} m/s ou plus, tombe, reste ${s(knock.down)} au sol, puis se relève`);
      if (dog && entity.route) sentences.push('Pendant un geste qui demande ses pattes : s’arrête sur son trajet, puis repart');
    }
    if (entity.slime) {
      kind ||= 'Slime';
      sentences.push(`Quand il voit R-01 à moins de ${n(entity.slime.sight ?? 6)} m : le suit à ${n(entity.slime.speed ?? 1.15)} m/s, ${entity.slime.temper === 'hunter' ? 'jusqu’à le toucher, puis recule et le laisse 1 s' + (touchWords(entity.slime) ? ` ; à chaque contact, R-01 perd ${touchWords(entity.slime)}` : '') : 's’arrête près de lui et le regarde'}`, entity.slime.patrol ? 'Quand il ne le voit plus : va où il l’a vu, le cherche autour 10 s, puis reprend sa patrouille' : 'Quand il ne le voit plus : va où il l’a vu, le cherche autour 10 s, puis attend sur place');
      if (entity.slime.jump) sentences.push(`En marchant : saute de temps en temps (${{ low: 'petit saut', high: 'grand saut', random: 'petit ou grand saut, au hasard' }[entity.slime.jump]}), et par-dessus ce qui lui barre la route quand il peut`);
      if (entity.slime.laser) sentences.push(`Quand il voit R-01 : ouvre ses flancs, vise 1,2 s sans bouger, puis tire deux lasers ; touché, R-01 est sonné une seconde${damageWords(entity.slime) ? ` et perd ${damageWords(entity.slime)} ; vide, la partie est perdue` : ''}`);
      if (entity.slime.patrol) sentences.push(`Tant qu’il ne voit pas R-01 : patrouille, ${entity.slime.patrol.closed ? 'en boucle' : 'aller-retour'}, ${entity.slime.patrol.points.length} point${entity.slime.patrol.points.length > 1 ? 's' : ''}`);
      if (entity.slime.asleep) sentences.push('Au début : endormi, attend une réaction qui le réveille');
    }
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'conveyor') {
      kind ||= 'Convoyeur';
      if (mechanism.lead) sentences.push(`Tout le temps : suit ${quoted(mechanism.lead)}, qui commande toute la ligne (marche, sens, vitesse)`);
      else sentences.push(`${mechanism.on ? 'Dès le début : en marche' : 'Au début : à l’arrêt'}, entraîne à ${n(Math.abs(mechanism.speed))} m/s ; un fil ou une réaction peut le mettre en marche ou l’arrêter`);
    }
    if (mechanism?.type === 'capsule') {
      kind ||= 'Capsule';
      if (mechanism.start) sentences.push(`Au début du niveau : R-01 est dedans ; elle s’ouvre quand le joueur clique ou roule (${s(mechanism.openSeconds)})`);
      sentences.push(`Tant que R-01 est posé sur ses contacts : recharge sa batterie (pleine en ${s(mechanism.rechargeSeconds)})`);
    }
    if (mechanism?.type === 'exit' && (mechanism.walk || mechanism.note || mechanism.answer)) {
      kind ||= 'Fin du niveau';
      if (mechanism.walk) sentences.push(`Quand R-01 roule dessus${mechanism.locked ? ', une fois déverrouillée' : ''} : termine le niveau, sans E`);
      if (mechanism.note || mechanism.answer) sentences.push(`À la fin du niveau : affiche ${[mechanism.note, mechanism.answer].filter(Boolean).map(words => `« ${words} »`).join(' puis ')}`);
    }
    if (mechanism?.type === 'z-pet') {
      kind ||= 'Z-PET';
      sentences.push(`Quand R-01 arrive à moins de ${n(mechanism.range)} m : se réveille et dit bonjour`,
        `Quand on appuie sur E devant lui : répond, à tour de rôle joie, curiosité, rire, bavardage, surprise et danse ; touché ${Z_PET_PATIENCE[0]} fois en ${Z_PET_PATIENCE[1]} s, il refuse`,
        ...(mechanism.calm ? [] : [`Tant que R-01 est là : bavarde de lui-même toutes les ${s(Z_PET_CHAT)}`]),
        `Quand R-01 s’en va : l’appelle, puis s’endort au bout de ${s(Z_PET_ALONE)}`,
        'Tant que son entrée est inactive : dort sans un bruit');
    }
    if (mechanism?.type === 'clerk') {
      kind ||= 'Guichet de CLERK';
      sentences.push(`Quand R-01 se tient devant le comptoir, à moins de ${n(mechanism.range)} m : ${mechanism.call ? `attend E, puis contrôle son dossier en ${s(CLERK_SECONDS.check)}` : `contrôle son dossier en ${s(CLERK_SECONDS.greet + CLERK_SECONDS.check)}`}`,
        `Quand le dossier est en règle : le tamponne${mechanism.code ? `, affiche « CODE ${mechanism.code} »` : ''} et ouvre ses sorties ; sinon affiche « REFUSE »${mechanism.refusal ? `, dit « ${mechanism.refusal} »` : ''}, et R-01 peut revenir`,
        'Quand on appuie sur E devant lui : contrôle de nouveau un dossier refusé, montre la sortie si elle est ouverte, s’impatiente pendant le contrôle',
        mechanism.shut ? 'Quand R-01 est passé et s’est éloigné : referme ses sorties' : 'Quand R-01 est passé : laisse ses sorties ouvertes',
        ...(mechanism.exits ?? []).map(exit => `Tant que ${quoted(exit.when)} n’est pas actif : garde ${quoted(exit.door)} fermée, dossier validé ou non`));
    }
    const jets = particlesOf(entity);
    if (jets.length) { kind ||= 'Particules'; sentences.push(...new Set(jets.map(jet => jetWords(jet, quoted)))); }
    const follows = [...new Set([...(courier?.load ? [courier.load] : []), ...Object.values(entity.jacks?.dials ?? {}).filter(id => id !== undefined), ...jets.flatMap(jet => jet.on ?? []), ...route?.legs?.flatMap(leg => leg.on ?? []) ?? [], ...(mechanism?.type === 'part-arm' ? [...mechanism.from ?? [], ...mechanism.empties ?? []] : [])])];
    const serves = [...new Set(courier?.to && courier.to !== courier.load ? [courier.to] : mechanism?.type === 'part-arm' ? [...mechanism.onto, ...(mechanism.stock ? [mechanism.stock] : [])] : mechanism?.type === 'part-exit' && mechanism.stock ? [mechanism.stock] : [])];
    if (mechanism?.type === 'clerk') follows.push(...(mechanism.exits ?? []).map(exit => exit.when).filter(id => !follows.includes(id)));
    if (mechanism?.type === 'part-station' && mechanism.feeds) follows.push(mechanism.feeds);
    if (sentences.length) out.push({ entity: entity.id, kind, sentences, ...(source ? { source } : {}), ...(follows.length ? { follows } : {}), ...(serves.length ? { serves } : {}) });
  }
  return out;
}
