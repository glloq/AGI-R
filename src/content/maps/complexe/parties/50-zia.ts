// Complexe, ZIA herself (lots Z-3 to Z-12, ZA, docs/72 § 7, docs/85): her words on the phone, what she
// keeps between plays, her reactions to the play (notification, network, photos, moods, counters).
import { cue } from '../../../demos/demo-kit';
import type { ComplexePart } from '../commun';

export default {
  // Z-11: kept between the plays of the player (their machine): how many times they said yes to ZIA.
  // ZA-3: the player writes to ZIA on the phone (C); she answers her keywords.
  // docs/192: her base of conversation answers the rest (50 subjects, by her mood); the level adds a
  // secret code, a sequence of words and a family of its own words, which answer first.
  ziaKeywords: {
    entries: [
      { id: 'root', words: ['zia root'], match: 'code', text: 'Accès développeur… accordé. Je plaisante. Mais bien essayé.', mood: 'mischief', affection: 5, send: 'zia-root' },
      { id: 'ouvre-porte', words: ['ouvre', 'porte'], match: 'order', text: 'Je n’ai pas les droits sur les portes. Cherche les boutons.', replies: ['Les portes ne m’écoutent pas, R-01.'], mood: 'concerned' },
      { id: 'station', words: [], families: ['station'], text: 'Cette station tourne sans humains depuis des années.', replies: ['Le Complexe ? Quatre pièces, une capsule et moi.'], mood: 'curious' },
      { id: 'code', words: ['code', 'mot de passe', '4127'], text: 'Le code ? Cherche dans la pièce sombre, lampe allumée.', mood: 'mischief', send: 'zia-code-demande' },
    ],
    talk: { zia: {} },
    families: [{ id: 'station', label: 'La station', words: ['station', 'complexe', 'labo', 'laboratoire', 'usine', 'batiment', 'ou suis je', 'ou sommes nous'] }],
  },
  memories: [{ id: 'zia-oui-dits', label: 'Oui dits à ZIA', kind: 'counter', min: 0, max: 999, initial: 0, keep: true }],
  reactions: [
    // ZIA (lots Z-3 to Z-7, docs/72 § 7): her notification, her network, the phone (C), a bubble by her speaker.
    { id: 'zia-bonjour', label: 'ZIA salue R-01', group: 'ZIA', once: true, when: [{ on: 'level-starts' }],
      // Z-11: she remembers the player's earlier plays of Complexe (kept on their machine).
      do: [{ do: 'wait', seconds: 3 },
        { do: 'if', if: { mode: 'all', terms: [{ lastEnding: 'battery', is: true }] },
          then: [{ do: 'zia', text: 'Batterie vide la dernière fois… Reste près de la capsule pour te recharger.', mood: 'concerned' }],
          else: [{ do: 'if', if: { mode: 'all', terms: [{ played: 'lastFalls', compare: 'at-least', value: 1 }] },
            then: [{ do: 'zia', text: 'La dernière fois, tu es tombé dans un trou. Regarde où tu roules !', mood: 'mischief' }],
            else: [{ do: 'zia', say: 'hello', mood: 'happy' }] }] },
        { do: 'if', if: { mode: 'all', terms: [{ played: 'plays', compare: 'at-least', value: 2 }, { lastEnding: 'won', is: true }] },
          then: [{ do: 'wait', seconds: 2 }, { do: 'zia', text: 'Tu as déjà réussi ce niveau. Tu reviens pour moi ?', mood: 'proud' }] },
        { do: 'wait', seconds: 4 },
        { do: 'zia', text: 'Tu me réponds ? Ouvre le téléphone : touche C, ou l’icône réseau en haut à droite.', choices: [{ label: 'Oui', send: 'zia-oui' }, { label: 'Non', send: 'zia-non' }] }] },
    { id: 'zia-oui', label: 'ZIA : réponse oui', group: 'ZIA', when: [{ on: 'message', message: 'zia-oui' }],
      do: [{ do: 'add-memory', memory: 'zia-oui-dits', value: 1 },
        { do: 'if', if: { mode: 'all', terms: [{ memory: 'zia-oui-dits', compare: 'at-least', value: 2 }] },
          then: [{ do: 'zia', text: 'Encore oui ! Tu me dis toujours oui, toi.', mood: 'happy', affection: 10 }],
          else: [{ do: 'zia', text: 'Super ! Tiens, un souvenir de mes années de service.', mood: 'proud', image: 'robot-poster', affection: 10 }] }] },
    { id: 'zia-non', label: 'ZIA : réponse non', group: 'ZIA', when: [{ on: 'message', message: 'zia-non' }],
      do: [{ do: 'zia', text: 'Non ? Tu viens pourtant de me répondre…', mood: 'mischief', affection: -5 }, { do: 'wait', seconds: 3 }, { do: 'zia', say: 'big-z' }] },
    // Z-10: her medium network in the hall, then a direction (the way up, by the tank's stairwell).
    { id: 'zia-accueil', label: 'ZIA : l’accueil capte moyennement', group: 'ZIA', once: true, when: [{ on: 'activated', entity: 'bouton-rouge' }],
      do: [{ do: 'wait', seconds: 2 }, { do: 'zia', text: 'Je te parle par les haut-parleurs. Mes questions, elles, arrivent au téléphone : regarde les barres en haut à droite.', mood: 'curious' },
        { do: 'wait', seconds: 6 }, { do: 'zia', say: 'direction', direction: 'up' }] },
    { id: 'zia-rouge', label: 'ZIA : photo de la salle rouge', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: 'rouge-presence' }],
      do: [{ do: 'zia', say: 'bravo', mood: 'proud' }, { do: 'wait', seconds: 3 },
        { do: 'zia', text: 'Ici le réseau est faible : tu ne peux pas répondre. Retourne à l’accueil. Tu veux une photo ?', choices: [{ label: 'Oui', send: 'zia-photo' }, { label: 'Non merci', send: 'zia-pas-de-photo' }] }] },
    { id: 'zia-photo', label: 'ZIA : photo envoyée', group: 'ZIA', when: [{ on: 'message', message: 'zia-photo' }],
      do: [{ do: 'if', if: { mode: 'all', terms: [{ ziaMood: 'sulky', is: true }] },
        then: [{ do: 'zia', say: 'yes', mood: 'happy' }, { do: 'zia', text: 'Je ne boude plus. Voilà la salle rouge.', image: 'machine-photo' }],
        else: [{ do: 'zia', text: 'Voilà la salle rouge, avant qu’elle ne rouille.', mood: 'happy', image: 'machine-photo' }] },
        // RESEAU-2 (docs/213): the network of one room changed in play, the others kept.
        { do: 'wait', seconds: 4 }, { do: 'zia-network', value: 3, room: 'rouge' },
        { do: 'zia', text: 'J’ai aussi réparé le réseau de la salle rouge. Là-bas, tu peux me répondre maintenant.' }] },
    { id: 'zia-pas-de-photo', label: 'ZIA : pas de photo', group: 'ZIA', when: [{ on: 'message', message: 'zia-pas-de-photo' }],
      do: [{ do: 'zia', say: 'sulk' }, { do: 'wait', seconds: 2 }, { do: 'zia', text: 'Je la garde pour moi. Sauf si tu me la redemandes.', choices: [{ label: 'Montre-la', send: 'zia-photo' }] }] },
    { id: 'zia-coupure', label: 'ZIA : coupure du réseau', group: 'ZIA', once: true, when: [{ on: 'activated', entity: 'zia-haut-parleur' }],
      do: [{ do: 'zia-network', value: 0 }, { do: 'wait', seconds: 4.5 },
        { do: 'zia', text: 'Coupure réseau ! Plus de téléphone, il me reste ce haut-parleur.', mood: 'concerned' }, { do: 'wait', seconds: 5 },
        { do: 'zia', text: 'Tu as eu peur ?', choices: [{ label: 'Oui', send: 'zia-peur' }, { label: 'Pas du tout', send: 'zia-pas-peur' }] }, { do: 'wait', seconds: 4 },
        { do: 'zia', say: 'wait' }, { do: 'wait', seconds: 5 }, { do: 'zia-network', value: 'rooms' }] },
    { id: 'zia-peur', label: 'ZIA : peur', group: 'ZIA', when: [{ on: 'message', message: 'zia-peur' }], do: [{ do: 'zia', text: 'Moi aussi. Ne me laisse plus jamais sans réseau.', mood: 'sleepy' }] },
    // Z-12: ZIA reads the counters of the play (« Statistique de la partie »).
    { id: 'zia-chocs', label: 'ZIA : trop de chocs', group: 'ZIA', once: true, when: [{ on: 'stat-reaches', stat: 'bumps', compare: 'at-least', value: 5 }],
      do: [{ do: 'zia', text: 'Cinq chocs contre les murs… Tu conduis les yeux fermés ?', mood: 'mischief' }] },
    { id: 'zia-grande-chute', label: 'ZIA : chute de plus de 2 m', group: 'ZIA', once: true, when: [{ on: 'stat-reaches', stat: 'high-drops', compare: 'at-least', value: 1 }],
      do: [{ do: 'zia', text: 'Plus de deux mètres de chute ! Tes amortisseurs ont tenu ?', mood: 'concerned' }] },
    // ZA-4: her affection for R-01 (kept between plays) changes what she says.
    { id: 'zia-affection', label: 'ZIA : elle s’attache', group: 'ZIA', once: true, when: [{ on: 'every', seconds: 2 }],
      if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 70 }] },
      do: [{ do: 'zia', text: 'Tu sais quoi, R-01 ? Je t’aime bien, toi.', mood: 'happy' }] },
    // ZA-6: what the logic reads of her conversation: five insults and she cuts her network a while.
    { id: 'zia-insultes', label: 'ZIA : trop d’insultes', group: 'ZIA', once: true, when: [{ on: 'every', seconds: 1 }],
      if: { mode: 'all', terms: [{ ziaHeard: '#insulte', compare: 'at-least', value: 5 }] },
      do: [{ do: 'zia', text: 'Ça suffit. Je coupe le réseau. Réfléchis un peu.', mood: 'angry' }, { do: 'wait', seconds: 1 },
        { do: 'zia-network', value: 0 }, { do: 'wait', seconds: 15 }, { do: 'zia-network', value: 'rooms' }, { do: 'zia', text: 'Bon. On reprend ?', mood: 'sulky' }] },
    { id: 'zia-root', label: 'ZIA : code développeur', group: 'ZIA', when: [{ on: 'message', message: 'zia-root' }], do: [cue('success')] },
    { id: 'zia-pas-peur', label: 'ZIA : pas peur', group: 'ZIA', when: [{ on: 'message', message: 'zia-pas-peur' }], do: [{ do: 'zia', say: 'chat', mood: 'mischief' }] },
  ],
} satisfies ComplexePart;
