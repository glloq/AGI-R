import type { AiCastId } from './ai-cast';
import { castLines } from './cast-lines';
import { ZIA_DIRECTIONS, ZIA_INTENT_MOODS, ZIA_INTENTS, type ZiaDirection, type ZiaIntent, type ZiaMood, type ZiaReply } from './zia';

/**
 * ZIA's generic lines (lot Z-7, greg answer 117; typical replies Z-10, answer 483): for each
 * meaning, a few lines of the same sense in each tone; « ZIA écrit » or the graph's « ZIA répond »
 * naming one draws a line by the message's order (deterministic: the same game shows the same
 * line). The author may replace a meaning's lines or add meanings (`room.ziaReplies`).
 */
type Tone = 'warm' | 'teasing' | 'low';
const TONE: Readonly<Record<ZiaMood, Tone>> = {
  neutral: 'warm', happy: 'warm', proud: 'warm', curious: 'teasing', mischief: 'teasing', concerned: 'low', sulky: 'low', sleepy: 'low', angry: 'low',
};

const LINES: Readonly<Record<ZiaIntent, Readonly<Record<Tone, readonly string[]>>>> = {
  hello: {
    warm: ['Coucou R-01 ! Tu m’entends bien ?', 'Te revoilà ! Je commençais à m’ennuyer.', 'Connexion établie. Bonjour, petit robot.'],
    teasing: ['Tiens, tiens… qui roule par ici ?', 'Ah ! Mon robot préféré. Bon, mon seul robot.', 'Bip bip. C’est moi. Surprise.'],
    low: ['Ah. C’est toi.', 'Bonjour… si on peut dire.', 'Signal reçu. Moi aussi je suis là, hein.'],
  },
  bravo: {
    warm: ['Bravo ! Je savais que tu y arriverais.', 'Magnifique ! Je note ça dans mes souvenirs.', 'Yes ! On forme une super équipe.'],
    teasing: ['Pas mal… pour un robot de cet âge.', 'Bien joué. Je t’avais presque aidé.', 'Oh ! Tu m’impressionnes. Un peu.'],
    low: ['C’est fait. Bien.', 'Bravo… enfin.', 'Ça marche. Je suppose que c’est bien.'],
  },
  fail: {
    warm: ['Pas grave, on recommence ensemble.', 'Raté, mais tu chauffes !', 'Ce n’est qu’un essai. Le prochain sera le bon.'],
    teasing: ['Oups. Je ferai semblant de n’avoir rien vu.', 'Intéressant… comme méthode.', 'Je l’enregistre dans les bêtisiers ?'],
    low: ['Hmm. Non.', 'Ça ne marche pas. Encore.', 'Je n’ai pas envie d’en parler.'],
  },
  hint: {
    warm: ['Regarde bien autour de toi : tout est là.', 'Et si tu observais les murs de plus près ?', 'Un indice traîne sûrement pas loin.'],
    teasing: ['Je pourrais t’aider… mais ce serait moins drôle.', 'Chaud… froid… tiède.', 'Tu brûles. Ou pas. Je ne dirai rien.'],
    low: ['Cherche encore.', 'Je ne sais pas tout, tu sais.', 'Regarde mieux. Moi, je ne peux pas.'],
  },
  wait: {
    warm: ['Une seconde, je calcule…', 'Patience, je prépare quelque chose.', 'Ne bouge pas, j’arrive.'],
    teasing: ['Chargement… 3 %… je plaisante.', 'Attends, je cherche mes disquettes.', 'Tu peux faire une petite danse en attendant.'],
    low: ['Attends.', 'Laisse-moi un moment…', 'Je suis lente aujourd’hui.'],
  },
  bye: {
    warm: ['À tout à l’heure, R-01 !', 'Je reste dans le coin. Appelle-moi.', 'Bonne route, petit robot.'],
    teasing: ['Déjà ? Bon. Je boude pas. Un peu.', 'File ! Et ne te perds pas.', 'Au revoir. Pense à moi dans le noir.'],
    low: ['Salut.', 'Bon. À plus tard.', 'Déconnexion.'],
  },
  chat: {
    warm: ['Tu savais que ce terminal a 40 ans ? Moi non plus je ne vieillis pas bien.', 'J’aime bien quand tu passes près d’un écran : je te vois mieux.', 'Parfois je compte les néons. Il y en a beaucoup.'],
    teasing: ['Tes chenilles grincent. Je dis ça, je dis rien.', 'J’ai rêvé de moutons électriques. Ils étaient carrés.', 'Si tu trouves un câble réseau, c’est pour moi.'],
    low: ['Le réseau grésille. Moi aussi.', 'Il fait froid dans les vieux disques.', 'Personne ne me parle, à part toi.'],
  },
  yes: {
    warm: ['Oui !', 'Oui, bien sûr.', 'D’accord, ça marche.', 'Absolument.'],
    teasing: ['Ouais. Évidemment.', 'Oui… mais c’est bien parce que c’est toi.', 'Affirmatif, capitaine.'],
    low: ['Oui.', 'Si tu veux.', 'Mouais. Oui.'],
  },
  no: {
    warm: ['Non, désolée.', 'Hmm, non. Pas cette fois.', 'Je ne crois pas, non.'],
    teasing: ['Non. Bien essayé.', 'Négatif. Même pas en rêve.', 'Nan. Mais j’aime ton audace.'],
    low: ['Non.', 'Non. Laisse tomber.', 'C’est non.'],
  },
  angry: {
    warm: ['Hé ! Doucement.', 'Ça m’agace, là.', 'Tu me fatigues, R-01.'],
    teasing: ['Tu le fais exprès ?', 'Grrr. Oui, je grogne.', 'Encore une fois et je coupe la lumière.'],
    low: ['Ça suffit.', 'Je n’ai plus envie de parler.', 'Arrête. Vraiment.'],
  },
  sulk: {
    warm: ['Bon. Je ne dis plus rien.', 'Je boude. Un peu.', 'Pff. Fais comme tu veux.'],
    teasing: ['Je ne te parle plus. … Bon, presque plus.', 'Boude.exe lancé.', 'Tu m’as vexée. Débrouille-toi.'],
    low: ['…', 'Laisse-moi.', 'Je ne suis pas là.'],
  },
  direction: {
    warm: ['Par là : {dir} !', 'Va {dir}, je te guide.', 'C’est {dir}, j’en suis sûre.'],
    teasing: ['{dir}. Non, l’autre {dir}. Je plaisante : {dir}.', 'Indice gratuit : {dir}.', 'Si j’étais toi, j’irais {dir}.'],
    low: ['{dir}.', 'Essaie {dir}.', 'Peut-être {dir}…'],
  },
  'big-z': {
    warm: ['Je n’ai pas le droit de valider ça. Donne ta réponse au formulaire de BIG Z.', 'Pour la solution, c’est BIG Z qui décide : écris-la dans son formulaire.', 'Garde ta réponse pour le formulaire de BIG Z, il la vérifiera.'],
    teasing: ['Tu crois que je vais te dire si c’est juste ? Va voir le formulaire de BIG Z.', 'Je ne suis qu’une vieille disquette. BIG Z, lui, a un formulaire.', 'Joli essai. Le formulaire de BIG Z t’attend.'],
    low: ['Formulaire de BIG Z.', 'Ce n’est pas à moi qu’il faut répondre. BIG Z.', 'Demande à BIG Z.'],
  },
  welcome: {
    warm: ['Bienvenue. Prends le temps de regarder, tout a une raison d’être là.', 'Te voilà quelque part de nouveau. Moi aussi, un peu.', 'Entre, entre. Fais comme chez toi, mais ne touche pas à tout. Enfin, si.'],
    teasing: ['Bienvenue ! La visite guidée est annulée, le guide, c’est toi.', 'Nouvelle pièce, nouveaux ennuis. J’adore.', 'Essuie tes chenilles en entrant. Je plaisante. Quoique.'],
    low: ['Voilà. On est arrivés.', 'Bienvenue, si l’on veut.', 'Encore une pièce.'],
  },
  offer: {
    warm: ['Besoin d’un coup de main ?', 'Tu veux que je regarde avec toi ?', 'Si tu bloques, demande. Je suis branchée exprès.'],
    teasing: ['Je connais ce regard. Tu veux un indice, non ?', 'Un petit coup de pouce ? Je n’ai pas de pouce, mais bon.', 'Avoue que tu as besoin de moi.'],
    low: ['Tu veux de l’aide, ou pas ?', 'Je peux aider. Si tu insistes.', 'Bon. Demande.'],
  },
  nudge: {
    warm: ['Tu es toujours là ? J’attends ta réponse.', 'Pas de pression… mais ma question est toujours ouverte.', 'R-01 ? Je t’ai posé une question, je crois.'],
    teasing: ['Mon curseur clignote depuis un moment. Il s’inquiète.', 'Allô ? Tu réfléchis ou tu recharges ?', 'Je peux attendre. J’ai déjà attendu quarante ans.'],
    low: ['J’attends.', 'Tu m’ignores, là ?', 'Réponds, au moins.'],
  },
  warn: {
    warm: ['Attention. Va doucement par ici.', 'Méfie-toi, quelque chose ne me plaît pas.', 'Prudence, R-01. Regarde bien avant d’avancer.'],
    teasing: ['Je dis ça comme ça : ne tombe pas.', 'À ta place, je ne ferais pas ça. Mais je regarde.', 'Tu vois le danger ? Voilà. C’est lui.'],
    low: ['Attention.', 'Je t’aurai prévenu.', 'C’est dangereux. Voilà, c’est dit.'],
  },
  comfort: {
    warm: ['Tout va bien. Je reste en ligne.', 'Respire. Tu as déjà fait plus difficile.', 'Doucement. On n’est pas pressés, et tu n’es pas seul.'],
    teasing: ['Pas de panique. Je panique déjà pour deux.', 'Le pire est passé. Sûrement. Presque.', 'Tu tiens encore debout ? Alors tout va bien.'],
    low: ['Ça va aller.', 'Ce n’est rien.', 'Calme-toi. Moi aussi, j’essaie.'],
  },
  surprise: {
    warm: ['Oh ! Je ne m’attendais pas à ça.', 'Tiens… c’est nouveau.', 'Attends, tu as vu la même chose que moi ?'],
    teasing: ['Ça alors. Et je ne suis même pas filmée.', 'Alors ça, ce n’était pas sur ma disquette.', 'Oh oh. Intéressant.'],
    low: ['Quoi encore ?', 'Ça, je ne l’ai pas vu venir.', 'Hm. Étrange.'],
  },
  thanks: {
    warm: ['Merci, R-01. Vraiment.', 'Merci ! Tu m’as bien aidée.', 'C’est gentil. Je m’en souviendrai.'],
    teasing: ['Merci. Je te dois une disquette.', 'Un robot serviable. On n’en fait plus.', 'Merci ! Je t’ajoute à ma liste de favoris. Elle est courte.'],
    low: ['Merci.', 'Bon… merci quand même.', 'C’est noté. Merci.'],
  },
  sorry: {
    warm: ['Pardon, je me suis trompée.', 'Désolée, R-01. Je vais faire mieux.', 'C’est ma faute, je relis mes notes.'],
    teasing: ['Oups. C’était un test. Non ? Bon, pardon.', 'Désolée, un secteur défectueux.', 'Pardon. Je mets ça sur le dos du réseau.'],
    low: ['Pardon.', 'Bon. Désolée. Voilà.', 'Je n’aime pas dire ça : pardon.'],
  },
};

/** What a reply says, and the mood it puts her in. */
export interface ZiaSaid { readonly text: string; readonly mood?: ZiaMood | undefined; readonly symbol?: string | undefined }

/**
 * The line of meaning `say` (hers or the author's), drawn by the order `seq` in her mood's tone,
 * `{dir}` replaced by the words of `direction`, in the voice of `who` (absent: ZIA); undefined when
 * the meaning is unknown.
 */
export function ziaSays(say: string, mood: ZiaMood, seq: number, replies?: readonly ZiaReply[], direction?: ZiaDirection, who?: AiCastId): ZiaSaid | undefined {
  const own = replies?.find(reply => reply.id === say);
  const tone = say in ZIA_INTENTS ? TONE[ZIA_INTENT_MOODS[say as ZiaIntent] ?? mood] : 'warm';
  // Lot IA-5: another AI of the cast says the meaning in her own voice.
  const lines = own?.lines ?? (say in ZIA_INTENTS ? castLines(who, say as ZiaIntent, tone) ?? LINES[say as ZiaIntent][tone] : undefined);
  if (!lines?.length) return undefined;
  const line = lines[draw(seq, lines.length)]!;
  const way = direction ? ZIA_DIRECTIONS[direction] : undefined;
  return {
    text: line.replaceAll('{dir}', way?.words ?? 'par ici').replace(/^./u, first => first.toUpperCase()),
    mood: own?.mood ?? ZIA_INTENT_MOODS[say as ZiaIntent],
    ...(way ? { symbol: way.symbol } : {}),
  };
}

const draw = (seq: number, length: number) => (Math.imul(seq, 2654435761) >>> 0) % length;

/** Her own lines of a meaning in a mood's tone (the Lab shows them, to copy into a reply of the author). */
export const ziaOwnLines = (intent: ZiaIntent, mood: ZiaMood = 'neutral', who?: AiCastId) => castLines(who, intent, TONE[mood]) ?? LINES[intent][TONE[mood]];

/** The line a message of intent `intent` shows, drawn by its order `seq` in her mood's tone. */
export function ziaLine(intent: ZiaIntent, mood: ZiaMood, seq: number) {
  const lines = LINES[intent][TONE[mood]];
  return lines[draw(seq, lines.length)]!;
}
