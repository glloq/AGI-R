import { talkThemes, type TalkTheme } from './base';

/** The subjects of a base of conversation as the Lab lists them (docs/192). */
export const TALK_GROUPS: readonly { readonly label: string; readonly themes: readonly TalkTheme[] }[] = [
  { label: 'Politesse', themes: ['salut', 'ca-va', 'ca-va-bien', 'ca-va-mal', 'plait', 'allo', 'au-revoir', 'merci', 'excuse', 'oui', 'non', 'attente'] },
  { label: 'Sentiments envers elle', themes: ['compliment', 'affection', 'insulte', 'menace', 'ordre', 'confiance', 'promesse', 'jalousie', 'bizarre', 'rire'] },
  { label: 'Moral du joueur', themes: ['joie', 'echec', 'peur', 'tristesse', 'colere', 'ennui', 'ennui-oui', 'ennui-non', 'chute', 'sommeil', 'sais-pas', 'chance', 'oubli'] },
  { label: 'Qui est qui', themes: ['question-zia', 'capacites', 'vie-ia', 'autres-ia', 'big-z', 'robot', 'ou-es-tu', 'avis', 'reve', 'couleur', 'secret', 'secret-oui', 'secret-non'] },
  { label: 'Le niveau', themes: ['aide', 'aide-oui', 'aide-non', 'usine', 'travail', 'porte', 'code', 'chemin', 'lumiere', 'machines', 'panne', 'batterie', 'ennemi', 'suite', 'liberte', 'bruit', 'eau', 'chaleur', 'menage', 'vitesse'] },
  { label: 'Bavardage', themes: ['blague', 'blague-rire', 'blague-bide', 'histoire', 'histoire-suite', 'devinette', 'devinette-juste', 'devinette-rate', 'savoir', 'jeu', 'musique', 'manger', 'dehors', 'animaux', 'temps', 'fete', 'photo', 'sport', 'calcul', 'langue', 'pourquoi'] },
  { label: 'Quand elle ne comprend pas', themes: ['repete', 'question', 'autre'] },
];

/** The subjects that are never dropped: she always has something to say. */
export const ALWAYS: ReadonlySet<TalkTheme> = new Set(['autre']);
export const talkCount = talkThemes.length;
