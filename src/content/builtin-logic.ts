import { mobileRobot } from './mobile-robots';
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
}

type Entity = Room['entities'][number];
const n = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');
const s = (value: number) => `${n(value)} s`;

export function builtinBehaviours(entities: readonly Entity[], name: (id: string) => string): BuiltinBehaviour[] {
  const quoted = (id: string) => `« ${name(id)} »`;
  const out: BuiltinBehaviour[] = [];
  for (const entity of entities) {
    const sentences: string[] = [];
    let source: string | undefined;
    let kind = '';
    const trap = entity.trap;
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
    }
    if (entity.spring) { kind ||= 'Tremplin'; sentences.push(`Quand R-01 arrive dessus : le projette à ${n(entity.spring.height)} m`); }
    if (entity.slime) {
      kind ||= 'Slime';
      sentences.push(`Quand il voit R-01 à moins de ${n(entity.slime.sight ?? 6)} m : le suit à ${n(entity.slime.speed ?? 1.15)} m/s, ${entity.slime.temper === 'hunter' ? 'jusqu’à le toucher, puis recule et le laisse 1 s' : 's’arrête près de lui et le regarde'}`, entity.slime.patrol ? 'Quand il ne le voit plus : va où il l’a vu, le cherche autour 10 s, puis reprend sa patrouille' : 'Quand il ne le voit plus : va où il l’a vu, le cherche autour 10 s, puis attend sur place');
      if (entity.slime.jump) sentences.push(`En marchant : saute de temps en temps (${{ low: 'petit saut', high: 'grand saut', random: 'petit ou grand saut, au hasard' }[entity.slime.jump]}), et par-dessus ce qui lui barre la route quand il peut`);
      if (entity.slime.laser) sentences.push(`Quand il voit R-01 : ouvre ses flancs, vise 1,2 s sans bouger, puis tire deux lasers ; touché, ${entity.slime.laser === 'deadly' ? 'R-01 perd la partie' : 'R-01 est sonné une seconde'}`);
      if (entity.slime.patrol) sentences.push(`Tant qu’il ne voit pas R-01 : patrouille, ${entity.slime.patrol.closed ? 'en boucle' : 'aller-retour'}, ${entity.slime.patrol.points.length} point${entity.slime.patrol.points.length > 1 ? 's' : ''}`);
      if (entity.slime.asleep) sentences.push('Au début : endormi, attend une réaction qui le réveille');
    }
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'conveyor') {
      kind ||= 'Convoyeur';
      sentences.push(`${mechanism.on ? 'Dès le début : en marche' : 'Au début : à l’arrêt'}, entraîne à ${n(Math.abs(mechanism.speed))} m/s ; un fil ou une réaction peut le mettre en marche ou l’arrêter`);
    }
    if (mechanism?.type === 'capsule') {
      kind ||= 'Capsule';
      if (mechanism.start) sentences.push(`Au début du niveau : R-01 est dedans ; elle s’ouvre quand le joueur clique ou roule (${s(mechanism.openSeconds)})`);
      sentences.push(`Tant que R-01 est posé sur ses contacts : recharge sa batterie (pleine en ${s(mechanism.rechargeSeconds)})`);
    }
    if (sentences.length) out.push({ entity: entity.id, kind, sentences, ...(source ? { source } : {}) });
  }
  return out;
}
