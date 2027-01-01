// Complexe, the logic nodes of the AIs' dialogues (lots ZN, docs/166, greg 2026-12-23). A minute and
// a half into the level ZIA offers a game, by the channel the network allows (« Selon le réseau »).
// Written « jeu » on the phone (C), she lets the player guess her colour: a loop of three tries, the
// words recognised without capitals nor accents, wrong guesses answered at random, then cases read
// from her affection. Her question says the tries left, a memory (VALEURS-2, docs/214). Lab: ZIA tab, « Devine ma couleur ».
import type { Dialogue } from '../../../../src/content/dialogues';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

const INVITE: Dialogue = {
  id: 'zia-invite-jeu', label: 'ZIA propose un jeu',
  nodes: [
    { kind: 'start', id: 'depart', next: 'reseau' },
    { kind: 'net', id: 'reseau', good: { next: 'telephone' }, weak: { next: 'notification' }, none: { next: 'haut-parleur' } },
    { kind: 'say', id: 'telephone', channel: 'notify', text: 'On joue ? Écris-moi « jeu » au téléphone.', mood: 'mischief', next: 'fin' },
    { kind: 'say', id: 'notification', channel: 'notify', text: 'Réseau faible ici. Plus loin, écris-moi « jeu » au téléphone (C).', next: 'fin' },
    { kind: 'say', id: 'haut-parleur', channel: 'speaker', text: 'Hors réseau… Trouve du réseau et écris-moi « jeu ».', next: 'fin' },
    { kind: 'end', id: 'fin' },
  ],
};

const JEU: Dialogue = {
  id: 'zia-devinette', label: 'Devine ma couleur',
  nodes: [
    { kind: 'start', id: 'depart', next: 'essais' },
    { kind: 'loop', id: 'essais', mode: 'times', times: 3, body: { next: 'question' }, done: { next: 'perdu' } },
    { kind: 'typed', id: 'question', text: 'Quelle est ma couleur préférée ? Essais restants : {zia-essais}.', outs: [
      { label: 'la bonne', words: ['vert', 'emeraude'], next: 'gagne' },
      { label: 'une rivale', words: ['rouge', 'bleu', 'gris', 'roux'], next: 'rivale', send: 'zia-rate' },
      { label: 'abandon', words: ['stop'], families: ['non', 'aide'], next: 'perdu' },
    ], other: { next: 'froid', also: ['tiede', 'souffle'], send: 'zia-rate' } },
    { kind: 'say', id: 'rivale', channel: 'phone', text: 'Ça, c’est la couleur d’une collègue. Pas la mienne.', mood: 'sulky', next: 'essais' },
    { kind: 'say', id: 'froid', channel: 'phone', text: 'Froid. Très froid.', next: 'essais' },
    { kind: 'say', id: 'tiede', channel: 'phone', text: 'Hmm, non. Regarde mon écran.', next: 'essais' },
    { kind: 'wait', id: 'souffle', seconds: 1.5, look: 'thinking', next: 'rate' },
    { kind: 'say', id: 'rate', channel: 'phone', text: 'J’ai réfléchi : non.', next: 'essais' },
    { kind: 'say', id: 'perdu', channel: 'phone', text: 'C’était vert. Comme moi, enfin !', next: 'fin' },
    { kind: 'mood', id: 'gagne', mood: 'proud', affection: 5, next: 'selon' },
    { kind: 'cases', id: 'selon', cases: [
      { label: 'amis', if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 70 }] }, next: 'amie' },
      { label: 'neutre', if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 40 }] }, next: 'bravo' },
    ], else: { next: 'mefiante' } },
    { kind: 'say', id: 'amie', channel: 'phone', text: 'Vert ! Tu me connais par cœur, R-01.', next: 'fin' },
    { kind: 'say', id: 'bravo', channel: 'phone', text: 'Vert, bravo ! Bien observé.', next: 'fin' },
    { kind: 'say', id: 'mefiante', channel: 'phone', text: 'Vert… Tu as triché, non ?', next: 'fin' },
    { kind: 'end', id: 'fin' },
  ],
};

export default {
  memories: [{ id: 'zia-essais', label: 'Essais de la devinette', kind: 'counter', min: 0, max: 3, initial: 3 }],
  dialogues: [INVITE, JEU],
  ziaKeywords: { entries: [{ id: 'zia-jeu', words: ['jeu', 'jouer', 'devinette'], text: 'Un jeu ? Tu as trois essais.', mood: 'mischief', send: 'zia-jeu' }] },
  reactions: [
    { id: 'zn-invite', label: 'ZIA propose un jeu', group: 'ZIA', once: true, when: [{ on: 'level-starts' }],
      do: [{ do: 'wait', seconds: 90 }, { do: 'dialogue', dialogue: 'zia-invite-jeu' }] },
    { id: 'zn-jeu', label: 'Devine ma couleur', group: 'ZIA', when: [{ on: 'message', message: 'zia-jeu' }],
      do: [{ do: 'set-memory', memory: 'zia-essais', value: 3 }, { do: 'wait', seconds: 1 }, { do: 'dialogue', dialogue: 'zia-devinette' }] },
    { id: 'zn-rate', label: 'Un essai de moins', group: 'ZIA', when: [{ on: 'message', message: 'zia-rate' }], do: [{ do: 'add-memory', memory: 'zia-essais', value: -1 }] },
  ],
} satisfies ComplexePart;
