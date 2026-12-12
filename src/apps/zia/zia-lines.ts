import type { ZiaIntent, ZiaMood } from '../../content/zia';

/**
 * ZIA's generic lines (lot Z-7, greg answer 117): for each intent, a few lines of the same meaning
 * in each tone; « ZIA écrit » naming an intent draws one, by the message's order (deterministic:
 * the same game shows the same line). Loaded with her interface, never at the game's start.
 */
type Tone = 'warm' | 'teasing' | 'low';
const TONE: Readonly<Record<ZiaMood, Tone>> = {
  neutral: 'warm', happy: 'warm', proud: 'warm', curious: 'teasing', mischief: 'teasing', concerned: 'low', sulky: 'low', sleepy: 'low',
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
};

/** The line a message of intent `intent` shows, drawn by its order `seq` in her mood's tone. */
export function ziaLine(intent: ZiaIntent, mood: ZiaMood, seq: number) {
  const lines = LINES[intent][TONE[mood]];
  return lines[(Math.imul(seq, 2654435761) >>> 0) % lines.length]!;
}
