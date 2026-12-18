import type { AiCastId } from './ai-cast';
import type { ZiaIntent } from './zia';

/**
 * Typical replies of the other AIs of the cast (lot IA-5, docs/96): the same meanings as ZIA's
 * (oui, non, bravo, indice…), in the voice of each personality. The Chef is a gruff director, the
 * Maintenance a friendly mechanic, the grey cat watches and says little, the ginger cat leads the
 * way. A meaning gives her calm lines (`warm`), and may give teasing and low ones; a tone she lacks
 * takes her calm lines. The author's own replies of the level (`room.ziaReplies`) still win.
 */
export type CastTone = 'warm' | 'teasing' | 'low';
export type CastLines = { readonly warm: readonly string[]; readonly teasing?: readonly string[]; readonly low?: readonly string[] };

export const CAST_LINES: Readonly<Record<Exclude<AiCastId, 'zia'>, Readonly<Record<ZiaIntent, CastLines>>>> = {
  noir: {
    hello: { warm: ['R-01. Au rapport.', 'Te voilà enfin. On a du travail.'], teasing: ['Tiens, le vieux modèle roule encore.'], low: ['Hm. C’est toi.'] },
    bravo: { warm: ['Bon travail, R-01. Continue.', 'Correct. Je note ça au dossier.'], teasing: ['Pas mal. Pour un modèle d’occasion.'], low: ['C’est fait. Enfin.'] },
    fail: { warm: ['Raté. On recommence, et proprement.', 'Ce n’était pas ça. Réfléchis.'], teasing: ['Je n’ai rien vu. Officiellement.'], low: ['Non. Encore un essai pour rien.'] },
    hint: { warm: ['Observe d’abord, agis ensuite.', 'La solution est dans la pièce. Cherche.'], teasing: ['Je ne fais pas ton travail à ta place.'], low: ['Cherche. Moi, j’ai des réunions.'] },
    wait: { warm: ['Une minute. Je vérifie les ordres.', 'Attends mon signal.'], low: ['Attends.'] },
    bye: { warm: ['Rompez.', 'Retourne au travail, R-01.'], low: ['C’est ça. Va.'] },
    chat: { warm: ['Vingt ans que je dirige ce complexe. Rien ne marche jamais du premier coup.', 'Ma moustache a vu passer trois directeurs. Elle est toujours là.'], teasing: ['Si on te demande, c’est moi qui t’ai tout appris.'], low: ['Les budgets sont gelés. Comme le chauffage.'] },
    yes: { warm: ['Affirmatif.', 'Accordé.', 'Oui. Exécution.'], low: ['Soit.'] },
    no: { warm: ['Refusé.', 'Négatif.', 'Hors de question.'], teasing: ['Non. Et ne redemande pas.'], low: ['Non.'] },
    angry: { warm: ['Ça suffit, R-01 !', 'Je ne le répéterai pas.'], teasing: ['Encore une et c’est le recyclage.'], low: ['Dehors.'] },
    sulk: { warm: ['Je ne commente pas.', 'Fais comme tu veux. Tu verras.'], low: ['…'] },
    direction: { warm: ['Direction : {dir}. Exécution.', 'Prends {dir}. C’est un ordre.'], low: ['{dir}.'] },
    'big-z': { warm: ['Ce n’est pas moi qui valide. Formulaire de BIG Z.', 'Remplis le formulaire de BIG Z, comme tout le monde.'], low: ['BIG Z. Formulaire.'] },
  },
  bleu: {
    hello: { warm: ['Salut R-01 ! Tout roule, côté chenilles ?', 'Ah, mon robot préféré. Rien de cassé ?'], teasing: ['Tiens, ça grince encore par ici.'], low: ['Salut. Pas le temps, il y a une fuite.'] },
    bravo: { warm: ['Joli ! Comme une pièce neuve.', 'Ça tourne rond. Bravo.'], teasing: ['Pas mal, j’aurais mis deux fois plus de temps.'], low: ['Ça marche. C’est déjà ça.'] },
    fail: { warm: ['Pas grave, on démonte et on recommence.', 'Ça arrive. Même aux bons outils.'], teasing: ['Un boulon de travers, rien de plus.'], low: ['En panne. Encore.'] },
    hint: { warm: ['Suis les câbles : ils mènent toujours quelque part.', 'Un interrupteur, ça s’allume. Il y en a un pas loin.'], teasing: ['Moi, je commencerais par taper dessus.'], low: ['Regarde les branchements.'] },
    wait: { warm: ['Bouge pas, je resserre un truc.', 'Deux secondes, je cherche ma clé de 12.'], low: ['Attends, ça chauffe.'] },
    bye: { warm: ['Bonne route ! Graisse tes chenilles.', 'À plus, et ne casse rien.'], low: ['Ouais. À plus.'] },
    chat: { warm: ['Ce complexe tient avec du scotch et de la bonne volonté.', 'J’ai réparé ton terminal avec une pince à linge. Chut.'], teasing: ['Tes roulements chantent faux. Je te fais un devis ?'], low: ['Trop de pannes, pas assez de pièces.'] },
    yes: { warm: ['Oui, pas de souci !', 'Ça marche.', 'Carrément.'], low: ['Ouais.'] },
    no: { warm: ['Non, ça va griller.', 'Ah non, pas ça.'], teasing: ['Non. Sauf si tu aimes les étincelles.'], low: ['Non.'] },
    angry: { warm: ['Hé ! Je viens de réparer ça !', 'Doucement avec le matériel !'], low: ['Bon. Je débranche.'] },
    sulk: { warm: ['Débrouille-toi avec ta panne.', 'Je ne répare plus rien.'], low: ['…'] },
    direction: { warm: ['Par {dir}, derrière la tuyauterie.', 'Va {dir}, c’est là que ça coince.'], low: ['{dir}.'] },
    'big-z': { warm: ['Les réponses, c’est le formulaire de BIG Z. Moi je répare.', 'Je n’ai pas les droits. Va voir le formulaire de BIG Z.'], low: ['BIG Z.'] },
  },
  gris: {
    hello: { warm: ['Mrrr.', '*te fixe sans cligner*'], low: ['…'] },
    bravo: { warm: ['*cligne lentement*', 'Mrrr. Bien.'], low: ['*bâille*'] },
    fail: { warm: ['*détourne le regard*', 'Mrr… non.'], low: ['*soupire*'] },
    hint: { warm: ['*regarde fixement un coin de la pièce*', '*la queue pointe vers quelque chose*'], low: ['*fixe le mur*'] },
    wait: { warm: ['*s’assoit et attend*', '*s’étire, très lentement*'], low: ['*dort à moitié*'] },
    bye: { warm: ['*te regarde partir*', 'Mrrr.'], low: ['*a déjà fermé les yeux*'] },
    chat: { warm: ['*observe un néon qui clignote*', '*compte les boulons, en silence*'], low: ['*fixe le vide*'] },
    yes: { warm: ['Mrr.', '*cligne une fois*'], low: ['*cligne*'] },
    no: { warm: ['*tourne le dos*', 'Pfff.'], low: ['*ignore*'] },
    angry: { warm: ['Ffffff !', '*oreilles en arrière*'], low: ['*griffe le sol*'] },
    sulk: { warm: ['*s’en va dignement*', '*te tourne le dos*'], low: ['…'] },
    direction: { warm: ['*regarde {dir}*', '*pointe le museau {dir}*'], low: ['*{dir}*'] },
    'big-z': { warm: ['*s’assoit devant le formulaire de BIG Z*'], low: ['*fixe le formulaire de BIG Z*'] },
  },
  roux: {
    hello: { warm: ['Miaou ! Te voilà !', 'Mrrrou ! On joue ?'], teasing: ['Miaou ? Tu me suis ?'], low: ['Miou…'] },
    bravo: { warm: ['MIAOU ! Encore !', 'Prrr ! On fait une super équipe !'], low: ['Miaou. Bien.'] },
    fail: { warm: ['Miaou ! On réessaie !', 'Mrrou… presque !'], teasing: ['*renverse un objet pour te consoler*'], low: ['Miou.'] },
    hint: { warm: ['Miaou ! *gratte quelque chose avec insistance*', 'Prrr ! Viens voir par ici !'], teasing: ['*cache un truc sous sa patte*'], low: ['Miou ?'] },
    wait: { warm: ['*tourne en rond, impatient*', 'Miaou ! Vite, vite !'], low: ['*attend en battant de la queue*'] },
    bye: { warm: ['Miaou ! Reviens vite !', '*te suit jusqu’à la porte*'], low: ['Miou…'] },
    chat: { warm: ['*pousse une vis du bord de l’étagère*', 'Prrr ! J’ai trouvé une souris. Elle était en plastique.'], teasing: ['*grimpe sur ton capot*'], low: ['*boude sur un carton*'] },
    yes: { warm: ['Miaou !', 'Prrr ! Oui !'], low: ['Miou.'] },
    no: { warm: ['Mrrrou ! Non !', '*secoue la tête*'], low: ['Pfff.'] },
    angry: { warm: ['FFFFF !', '*hérisse le poil*'], low: ['*crache*'] },
    sulk: { warm: ['*boude sur un carton*', 'Miou. Hmpf.'], low: ['…'] },
    direction: { warm: ['Miaou ! Par {dir} !', '*file {dir}, la queue en l’air*'], low: ['Miou… {dir}.'] },
    'big-z': { warm: ['Miaou ! *s’assoit sur le formulaire de BIG Z*'], low: ['Miou. BIG Z.'] },
  },
};

/** The lines of `who` for a meaning in a tone (her calm lines when she lacks that tone); undefined for ZIA. */
export function castLines(who: AiCastId | undefined, intent: ZiaIntent, tone: CastTone): readonly string[] | undefined {
  if (!who || who === 'zia') return undefined;
  const lines = CAST_LINES[who][intent];
  return lines[tone] ?? lines.warm;
}
