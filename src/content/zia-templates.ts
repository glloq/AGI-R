import type { Room } from './room';
import type { Reaction, Step, Trigger } from './reactions';
import type { StatId } from './play-stats';
import type { ZiaDirection } from './zia';
import { addQuestion, withReaction, ZIA_GROUP } from './zia-exchanges';
import { uniqueId } from './terminal-nodes';

/**
 * Templates of ZIA's exchanges in one click (lot ZA-2, docs/85): whole exchanges, written as
 * ordinary reactions (greg's answer 487), that the author only places: an object, a statistic,
 * a direction. Each returns the room with the new exchange and the id to open.
 */

type Base = Pick<Room, 'reactions' | 'entities'>;
/** What a template asks of the author before it is placed. */
export type TemplateNeed = 'object' | 'stat' | 'direction';
export interface TemplateInput {
  readonly object?: string | undefined;
  readonly stat?: StatId | undefined;
  readonly threshold?: number | undefined;
  readonly direction?: ZiaDirection | undefined;
}
export interface ZiaTemplate {
  readonly id: string;
  readonly label: string;
  readonly summary: string;
  readonly needs: readonly TemplateNeed[];
  make<R extends Base>(room: R, input: TemplateInput): { room: R; id: string };
}

const taken = (room: Base) => [...(room.reactions ?? []).map(item => item.id), ...room.entities.map(item => item.id)];

function place<R extends Base>(room: R, label: string, when: readonly Trigger[], steps: readonly Step[], extra: Partial<Reaction> = {}): { room: R; id: string } {
  const id = uniqueId(`zia-${label}`, taken(room));
  return { room: withReaction(room, { id, label, group: ZIA_GROUP, when: [...when], do: [...steps], rerun: 'ignore', once: true, ...extra }), id };
}

const objectOf = (room: Base, input: TemplateInput) => {
  const id = input.object ?? room.entities.find(entity => entity.mechanism)?.id;
  if (!id) throw new Error('Choisissez un objet de la salle.');
  return { id, label: room.entities.find(entity => entity.id === id)?.label ?? id };
};

export const ZIA_TEMPLATES: readonly ZiaTemplate[] = [
  {
    id: 'hello', label: 'Bonjour selon la partie', needs: [],
    summary: 'Au début du niveau, ZIA salue le joueur et se souvient de sa partie précédente (batterie vide, chute, niveau déjà réussi).',
    make: room => place(room, 'Bonjour', [{ on: 'level-starts' }], [
      { do: 'wait', seconds: 2 },
      { do: 'if', if: { mode: 'all', terms: [{ lastEnding: 'battery', is: true }] },
        then: [{ do: 'zia', text: 'Batterie vide la dernière fois… Pense à te recharger.', mood: 'concerned' }],
        else: [{ do: 'if', if: { mode: 'all', terms: [{ played: 'plays', compare: 'at-least', value: 2 }] },
          then: [{ do: 'zia', text: 'Te revoilà ! On reprend ?', mood: 'happy' }],
          else: [{ do: 'zia', say: 'hello', mood: 'happy' }] }] },
    ]),
  },
  {
    id: 'yes-no', label: 'Question oui / non', needs: [],
    summary: 'ZIA pose une question ; deux boutons pour le joueur, et sa réponse à chacun.',
    make: room => {
      const made = place(room, 'Question', [{ on: 'level-starts' }], [{ do: 'wait', seconds: 3 }]);
      return { room: addQuestion(made.room, made.id, [1], 'Tu m’entends, R-01 ?', [{ label: 'Oui', reply: 'Parfait, on avance !', mood: 'happy' }, { label: 'Non', reply: 'Tu viens pourtant de répondre…', mood: 'mischief' }]), id: made.id };
    },
  },
  {
    id: 'hints', label: 'Indices progressifs', needs: [],
    summary: 'Si le joueur tarde, ZIA l’encourage après 1 min, donne une piste après 2 min, puis un vrai indice après 3 min (tant que les objectifs ne sont pas atteints).',
    make: room => {
      let next = room;
      let first = '';
      const steps: [number, string][] = [[60, 'Tu cherches ? Regarde bien autour de toi.'], [120, 'Une piste : ce qui brille n’est pas là par hasard.'], [180, 'Indice : écris ici le vrai indice du niveau.']];
      for (const [seconds, text] of steps) {
        const made = place(next, `Indice ${seconds / 60} min`, [{ on: 'every', seconds: 5 }], [{ do: 'zia', text, mood: seconds === 60 ? 'curious' : 'concerned' }],
          { if: { mode: 'all', terms: [{ stat: 'time', compare: 'at-least', value: seconds }] } });
        next = made.room;
        first ||= made.id;
      }
      return { room: next, id: first };
    },
  },
  {
    id: 'tease', label: 'Taquinerie sur une statistique', needs: ['stat'],
    summary: 'Quand un compteur de la partie atteint un seuil (chocs, chutes, sauts…), ZIA taquine le joueur, une fois.',
    make: (room, input) => {
      const stat = input.stat ?? 'bumps';
      const threshold = input.threshold ?? 5;
      return place(room, `Taquine ${stat}`, [{ on: 'every', seconds: 2 }], [{ do: 'zia', text: `Déjà ${threshold} ! Tu le fais exprès ?`, mood: 'mischief' }],
        { if: { mode: 'all', terms: [{ stat, compare: 'at-least', value: threshold }] } });
    },
  },
  {
    id: 'bravo', label: 'Bravo à une étape', needs: ['object'],
    summary: 'Quand un objet s’active (plaque, interrupteur, énigme réussie), ZIA félicite le joueur.',
    make: (room, input) => {
      const object = objectOf(room, input);
      return place(room, `Bravo ${object.label}`, [{ on: 'turns-on', entity: object.id }], [{ do: 'zia', say: 'bravo', mood: 'proud' }]);
    },
  },
  {
    id: 'blackout', label: 'Coupure du réseau', needs: ['object'],
    summary: 'Le joueur actionne un objet : le réseau de ZIA tombe, elle ne parle plus que par les haut-parleurs, puis il revient après 20 s.',
    make: (room, input) => {
      const object = objectOf(room, input);
      return place(room, 'Coupure réseau', [{ on: 'activated', entity: object.id }], [
        { do: 'zia-network', value: 0 }, { do: 'wait', seconds: 3 },
        { do: 'zia', text: 'Coupure ! Je ne parle plus que par les haut-parleurs.', mood: 'concerned' },
        { do: 'wait', seconds: 20 }, { do: 'zia-network', value: 'rooms' },
        { do: 'zia', text: 'Réseau revenu. Ne refais jamais ça.', mood: 'sulky' },
      ]);
    },
  },
  {
    id: 'photo', label: 'Photo proposée', needs: [],
    summary: 'ZIA propose une photo de ses souvenirs ; oui : elle l’envoie, non : elle boude.',
    make: room => {
      const made = place(room, 'Photo', [{ on: 'level-starts' }], [{ do: 'wait', seconds: 20 }]);
      let next = addQuestion(made.room, made.id, [1], 'Tu veux voir une photo de mes années de service ?', [{ label: 'Oui', reply: 'La voilà !', mood: 'happy' }, { label: 'Non merci', reply: 'Tant pis pour toi.', mood: 'sulky' }]);
      // The « yes » follow-up sends the picture.
      const ask = next.reactions!.find(item => item.id === made.id)!.do[1] as Extract<Step, { do: 'zia' }>;
      const yes = next.reactions!.find(item => item.when.some(trigger => trigger.on === 'message' && trigger.message === ask.choices![0]!.send))!;
      next = withReaction(next, { ...yes, do: [{ do: 'zia', text: 'La voilà !', mood: 'happy', image: 'machine-photo' }] });
      return { room: next, id: made.id };
    },
  },
  {
    id: 'direction', label: 'Montrer la direction', needs: ['object', 'direction'],
    summary: 'Quand un objet s’active, ZIA montre où aller (une grande flèche et une phrase).',
    make: (room, input) => {
      const object = objectOf(room, input);
      return place(room, `Direction ${object.label}`, [{ on: 'turns-on', entity: object.id }], [{ do: 'zia', say: 'direction', direction: input.direction ?? 'ahead', mood: 'curious' }]);
    },
  },
  {
    id: 'sulk', label: 'Bouderie puis pardon', needs: [],
    summary: 'ZIA demande si elle est utile ; « non » la vexe, et un bouton « Pardon » la fait sourire à nouveau.',
    make: room => {
      const made = place(room, 'Bouderie', [{ on: 'level-starts' }], [{ do: 'wait', seconds: 40 }]);
      let next = addQuestion(made.room, made.id, [1], 'Je te suis utile, au moins ?', [{ label: 'Oui', reply: 'Je le savais.', mood: 'proud', affection: 10 }, { label: 'Non', reply: 'Très bien. Je boude.', mood: 'sulky', affection: -10 }]);
      const ask = next.reactions!.find(item => item.id === made.id)!.do[1] as Extract<Step, { do: 'zia' }>;
      const no = next.reactions!.find(item => item.when.some(trigger => trigger.on === 'message' && trigger.message === ask.choices![1]!.send))!;
      next = addQuestion(next, no.id, [1], '…', [{ label: 'Pardon', reply: 'Bon. Je te pardonne. Cette fois.', mood: 'happy', affection: 5 }]);
      return { room: next, id: made.id };
    },
  },
];
