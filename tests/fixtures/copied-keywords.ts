// The base personalities as levels copied them before docs/192 (21 entries per AI): still valid data, used by the tests of the engine.
import type { AiCastId } from '../../src/content/ai-cast';
import type { ZiaMood } from '../../src/content/zia';
import { type ZiaKeyword } from '../../src/content/zia-keywords';

/**
 * Lot ALL-IA (docs/126 § 6, greg 2026-12-20 23 h 49: « ce que fait ZIA, tous les autres doivent
 * pouvoir le faire, adapté à leur personnalité »): the common answers to what the player writes on
 * the phone, in the voice of each AI of the cast. Same families of words and same logic as ZIA's
 * (insults escalate then she sulks, apologies mend it…), other words and other sensitivities: Rouge
 * a gruff director hard to please, Bleu a friendly mechanic, Gris an observer of few words who
 * barely moves, Roux impulsive and quick to like or to sulk. Lab only (the atelier's « Réponses
 * courantes » button); the ids carry the AI's name, the level's ids stay unique.
 */
type Other = Exclude<AiCastId, 'zia'>;

interface Voice {
  /** How much her affection moves, compared with ZIA's (1). */
  readonly heart: number;
  /** The mood she takes when pleased (ZIA: proud or happy). */
  readonly pleased: ZiaMood;
  readonly lines: Readonly<Record<
    'boude' | 'insulte' | 'excuseBoude' | 'excuse' | 'gentilAmi' | 'gentil' | 'compliment' | 'menace' | 'auRevoir'
    | 'merci' | 'aide' | 'aideNon' | 'qui' | 'rire' | 'peur' | 'echo' | 'silence', readonly [string, ...string[]]>>;
}

export const CAST_VOICES: Readonly<Record<Other, Voice>> = {
  noir: {
    heart: 0.5, pleased: 'proud',
    lines: {
      boude: ['Je ne parle plus aux insolents.', 'Rapport disciplinaire en cours.'],
      insulte: ['Pardon ?', 'Surveille ton langage, R-01.', 'Encore une et c’est le recyclage.'],
      excuseBoude: ['Excuses notées. Ne recommence pas.'],
      excuse: ['Pas d’excuses. Des résultats.'],
      gentilAmi: ['Hm. Tu n’es pas le pire des robots.'],
      gentil: ['Restons professionnels.', 'Pas de familiarités pendant le service.'],
      compliment: ['Je sais.', 'Les flatteries ne figurent pas au règlement.'],
      menace: ['Tu menaces ta direction ?', 'Essaie, pour voir.'],
      auRevoir: ['Rompez.', 'Personne ne quitte son poste sans mon accord.'],
      merci: ['C’est mon rôle.', 'Ne me remercie pas. Travaille.'],
      aide: ['Une aide ? Tu la veux, oui ou non ?'],
      aideNon: ['Parfait. Débrouille-toi.'],
      qui: ['Rouge. Direction du complexe depuis vingt ans.', 'Je dirige. Tu exécutes.'],
      rire: ['Ce n’est pas le moment de rire.'],
      peur: ['Un robot de service n’a pas peur. Allume ta lampe (F).'],
      echo: ['« {joueur} » ? Pas de perroquets dans mon service.'],
      silence: ['…', 'Je suis en réunion.'],
    },
  },
  bleu: {
    heart: 1, pleased: 'happy',
    lines: {
      boude: ['Je range mes outils. Débrouille-toi.', 'Plus de dépannage pour toi.'],
      insulte: ['Hé, doucement !', 'Je t’ai réparé, je te rappelle.', 'Encore une et je débranche.'],
      excuseBoude: ['Bon. On revisse et on oublie.'],
      excuse: ['T’inquiète, ça arrive.', 'Pas de casse, pas de souci.'],
      gentilAmi: ['Toi aussi, mon vieux tas de boulons.'],
      gentil: ['Ha ! Tu vas me faire rougir les fusibles.'],
      compliment: ['Merci ! C’est le métier.', 'Compliment n° {fois}, je l’accroche à l’établi.'],
      menace: ['Pas touche à mes outils !', 'Tu veux une étincelle ?'],
      auRevoir: ['À plus ! Graisse tes chenilles.', 'Bonne route, et ne casse rien.'],
      merci: ['De rien, c’est gratuit.', 'Avec plaisir, j’adore réparer.'],
      aide: ['Un coup de main ? Oui ou non ?'],
      aideNon: ['OK, je reste dans le coin.'],
      qui: ['Bleu, la maintenance. Si ça grince, c’est pour moi.', 'Le gars qui répare tout avec du scotch.'],
      rire: ['Haha ! Ça graisse les rouages.', 'Bien dit !'],
      peur: ['Pas de panique, c’est sûrement un fusible. Allume ta lampe (F).'],
      echo: ['« {joueur} » ? T’as un faux contact ?'],
      silence: ['…', 'Je suis occupé. Tout seul.'],
    },
  },
  gris: {
    heart: 0.4, pleased: 'curious',
    lines: {
      boude: ['…', 'Observation suspendue.'],
      insulte: ['Noté.', 'Comportement relevé.', 'Troisième relevé.'],
      excuseBoude: ['Excuses enregistrées.'],
      excuse: ['Inutile.'],
      gentilAmi: ['Lien confirmé.'],
      gentil: ['Intéressant.', 'Donnée inattendue.'],
      compliment: ['Exact.', 'Compliment n° {fois}. Noté.'],
      menace: ['Improbable.', 'Je t’observe, R-01.'],
      auRevoir: ['Je continue d’observer.'],
      merci: ['Noté.'],
      aide: ['Un indice ? Oui ou non.'],
      aideNon: ['Observe, alors.'],
      qui: ['Gris. J’observe.', 'Celui qui compte les boulons.'],
      rire: ['Rire détecté.'],
      peur: ['Rien ne bouge ici. Lampe : touche F.'],
      echo: ['« {joueur} ». Répété.'],
      silence: ['…'],
    },
  },
  roux: {
    heart: 1.6, pleased: 'happy',
    lines: {
      boude: ['Je boude. Voilà.', 'Hmpf. Débrouille-toi.'],
      insulte: ['Hé !', 'Méchant !', 'Encore une et je ne te parle plus !'],
      excuseBoude: ['Bon… D’accord. Mais tu me dois une course !'],
      excuse: ['Déjà oublié ! On y va ?'],
      gentilAmi: ['Meilleurs amis pour toujours !'],
      gentil: ['Oh ! Moi aussi je t’aime bien !', 'Trop chou !'],
      compliment: ['Je sais, je suis géniale !', 'Encore ! Encore !'],
      menace: ['Même pas peur !', 'Attrape-moi d’abord !'],
      auRevoir: ['Reviens vite !', 'Déjà ? Allez, à tout de suite !'],
      merci: ['De rien ! On continue ?'],
      aide: ['Je te montre ? Oui ou non ?'],
      aideNon: ['OK, mais je fonce quand même !'],
      qui: ['Roux ! Toujours devant.', 'Celle qui trouve la sortie avant toi.'],
      rire: ['Hihi ! Encore une blague !'],
      peur: ['Pas peur ! Allume ta lampe (F) et on fonce.'],
      echo: ['« {joueur} » ! « {joueur} » ! C’est drôle à dire.'],
      silence: ['…', 'Je boude, tu n’as pas vu ?'],
    },
  },
};

const lines = (all: readonly [string, ...string[]]) => ({ text: all[0], ...(all.length > 1 ? { replies: all.slice(1) } : {}) });

/** Her common answers (ZIA's own for `zia`), each id prefixed with the AI's id. */
export function commonKeywordsOf(who: AiCastId): readonly ZiaKeyword[] {
  if (who === 'zia') return COMMON_KEYWORDS;
  const voice = CAST_VOICES[who];
  const id = (name: string) => `${who}-${name}`;
  const by = (value: number) => {
    const scaled = Math.round(value * voice.heart);
    return scaled ? { affection: scaled } : {};
  };
  const l = voice.lines;
  return [
    { id: id('boude'), words: [], families: ['insulte'], if: { ziaHeard: '#insulte', compare: 'at-least', value: 3 }, ...lines(l.boude), mood: 'sulky', ...by(-5) },
    { id: id('insulte'), words: [], families: ['insulte'], vary: 'order', ...lines(l.insulte), mood: 'angry', ...by(-10) },
    { id: id('excuse-boude'), words: [], families: ['excuse'], if: { ziaAffection: 'at-most', value: 40, who }, ...lines(l.excuseBoude), mood: 'neutral', ...by(15) },
    { id: id('excuse'), words: [], families: ['excuse'], ...lines(l.excuse), mood: voice.pleased, ...by(2) },
    { id: id('gentil-ami'), words: [], families: ['affection'], if: { ziaAffection: 'at-least', value: 70, who }, ...lines(l.gentilAmi), mood: 'happy', ...by(5) },
    { id: id('gentil'), words: [], families: ['affection'], ...lines(l.gentil), mood: 'curious', ...by(5) },
    { id: id('compliment'), words: [], families: ['compliment'], ...lines(l.compliment), mood: voice.pleased, ...by(5) },
    { id: id('menace'), words: [], families: ['menace'], ...lines(l.menace), mood: 'concerned', ...by(-5) },
    { id: id('salut'), words: [], families: ['salut'], say: 'hello', mood: voice.pleased },
    { id: id('au-revoir'), words: [], families: ['au-revoir'], ...lines(l.auRevoir), mood: 'neutral' },
    { id: id('merci'), words: [], families: ['merci'], ...lines(l.merci), mood: voice.pleased, ...by(5) },
    { id: id('aide'), words: [], families: ['aide'], ...lines(l.aide), mood: 'curious' },
    { id: id('aide-oui'), words: [], families: ['oui'], after: id('aide'), say: 'hint', mood: voice.pleased },
    { id: id('aide-non'), words: [], families: ['non'], after: id('aide'), ...lines(l.aideNon), mood: 'neutral' },
    { id: id('qui'), words: [], families: ['question-zia'], ...lines(l.qui), mood: 'proud' },
    { id: id('rire'), words: [], families: ['rire'], ...lines(l.rire), mood: voice.pleased, ...by(2) },
    { id: id('peur'), words: [], families: ['peur'], ...lines(l.peur), mood: 'curious' },
    { id: id('echo'), words: ['repete', 'perroquet'], ...lines(l.echo), mood: 'mischief' },
    { id: id('oui'), words: [], families: ['oui'], say: 'yes' },
    { id: id('boude-silence'), words: [], match: 'anything', if: { ziaMood: 'sulky', is: true, who }, ...lines(l.silence), mood: 'sulky' },
    { id: id('non'), words: [], families: ['non'], say: 'no' },
  ].map(entry => ({ ...entry, who })) as ZiaKeyword[];
}

/**
 * Common entries, added in one click by the atelier (the author rewrites them freely): a small
 * coherent personality — insults escalate then she sulks, apologies mend it, compliments please her
 * more once she likes R-01, threats scare her.
 */
export const COMMON_KEYWORDS: readonly ZiaKeyword[] = [
  { id: 'boude', words: [], families: ['insulte'], if: { ziaHeard: '#insulte', compare: 'at-least', value: 3 },
    text: '…', replies: ['Je ne te parle plus.', 'Toujours pas d’excuses ? Débrouille-toi.'], mood: 'sulky', affection: -5 },
  { id: 'insulte', words: [], families: ['insulte'], vary: 'order',
    text: 'Pardon ?', replies: ['Tu es sérieux, R-01 ?', 'Encore une et je boude.'], mood: 'angry', affection: -10 },
  { id: 'excuse-boude', words: [], families: ['excuse'], if: { ziaAffection: 'at-most', value: 40 },
    text: 'Bon… J’accepte tes excuses. Mais je note tout.', mood: 'neutral', affection: 15 },
  { id: 'excuse', words: [], families: ['excuse'], text: 'Il n’y a rien à pardonner.', replies: ['Pas de souci.'], mood: 'happy', affection: 2 },
  { id: 'gentil-ami', words: [], families: ['affection'], if: { ziaAffection: 'at-least', value: 70 }, text: 'Moi aussi, R-01. Ne le répète à personne.', mood: 'happy', affection: 5 },
  { id: 'gentil', words: [], families: ['affection'], text: 'Oh… On se connaît à peine.', replies: ['Hum. Concentre-toi plutôt.'], mood: 'curious', affection: 5 },
  { id: 'compliment', words: [], families: ['compliment'], text: 'Je sais.', replies: ['Merci, ça me touche.', 'Compliment n° {fois}, je note.'], mood: 'proud', affection: 5 },
  { id: 'menace', words: [], families: ['menace'], text: 'Tu n’oserais pas…', replies: ['Ne touche pas à mes disquettes !'], mood: 'concerned', affection: -5 },
  { id: 'salut', words: [], families: ['salut'], say: 'hello', mood: 'happy' },
  { id: 'au-revoir', words: [], families: ['au-revoir'], text: 'Tu ne peux pas partir, tu es dans un niveau.', replies: ['À tout à l’heure.'], mood: 'mischief' },
  { id: 'merci', words: [], families: ['merci'], text: 'Avec plaisir, R-01.', replies: ['De rien.', 'C’est mon travail. Enfin, un peu.'], mood: 'proud', affection: 5 },
  { id: 'aide', words: [], families: ['aide'], text: 'Tu veux un indice ?', replies: ['Besoin d’un coup de main ? Oui ou non.'], mood: 'curious' },
  { id: 'aide-oui', words: [], families: ['oui'], after: 'aide', say: 'hint', mood: 'happy' },
  { id: 'aide-non', words: [], families: ['non'], after: 'aide', text: 'Comme tu veux. Je suis là si besoin.', mood: 'proud' },
  { id: 'qui', words: [], families: ['question-zia'], text: 'Je suis ZIA. Je vis dans le vieux terminal à disquettes.', replies: ['ZIA. Seule IA compatible avec ton vieux processeur.'], mood: 'proud' },
  { id: 'rire', words: [], families: ['rire'], text: 'Haha. Bip.', replies: ['Ravie de te faire rire.'], mood: 'happy', affection: 2 },
  { id: 'peur', words: [], families: ['peur'], text: 'Je suis là. Allume ta lampe (F).', mood: 'curious' },
  { id: 'echo', words: ['repete', 'perroquet'], text: '« {joueur} » ? Je ne suis pas un perroquet.', mood: 'mischief' },
  { id: 'oui', words: [], families: ['oui'], say: 'yes' },
  { id: 'boude-silence', words: [], match: 'anything', if: { ziaMood: 'sulky', is: true }, text: '…', replies: ['Hm.', 'Je boude, tu n’as pas remarqué ?'], mood: 'sulky' },
  { id: 'non', words: [], families: ['non'], say: 'no' },
];
