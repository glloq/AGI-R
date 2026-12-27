import type { AiCastId } from './ai-cast';
import type { ZiaIntent } from './zia';

/**
 * Typical replies of the other AIs of the cast (lot IA-5, docs/96): the same meanings as ZIA's
 * (oui, non, bravo, indice…), in the voice of each personality (docs/108: names are colours, no
 * cats): Rouge a gruff director, Bleu a friendly mechanic, Gris an observer of few words, Roux
 * impulsive and leading the way. A meaning gives her calm lines (`warm`), and may give teasing and low ones; a tone she lacks
 * takes her calm lines. The author's own replies of the level (`room.ziaReplies`) still win.
 */
export type CastTone = 'warm' | 'teasing' | 'low';
export type CastLines = { readonly warm: readonly string[]; readonly teasing?: readonly string[]; readonly low?: readonly string[] };

export const CAST_LINES: Readonly<Record<Exclude<AiCastId, 'zia'>, Readonly<Record<ZiaIntent, CastLines>>>> = {
  noir: {
    hello: { warm: ['R-01. Au rapport.', 'Te voilà enfin. On a du travail.', 'R-01. Je note l’heure de ton arrivée.'], teasing: ['Tiens, le vieux modèle roule encore.'], low: ['Hm. C’est toi.'] },
    bravo: { warm: ['Bon travail, R-01. Continue.', 'Correct. Je note ça au dossier.', 'Objectif atteint. La direction prend acte.'], teasing: ['Pas mal. Pour un modèle d’occasion.'], low: ['C’est fait. Enfin.'] },
    fail: { warm: ['Raté. On recommence, et proprement.', 'Ce n’était pas ça. Réfléchis.', 'Refais-le. Les brouillons ne comptent pas.'], teasing: ['Je n’ai rien vu. Officiellement.'], low: ['Non. Encore un essai pour rien.'] },
    hint: { warm: ['Observe d’abord, agis ensuite.', 'La solution est dans la pièce. Cherche.', 'Compare ce qui est rangé et ce qui ne l’est pas.'], teasing: ['Je ne fais pas ton travail à ta place.'], low: ['Cherche. Moi, j’ai des réunions.'] },
    wait: { warm: ['Une minute. Je vérifie les ordres.', 'Attends mon signal.', 'Patiente. Une signature est en cours.'], low: ['Attends.'] },
    bye: { warm: ['Rompez.', 'Retourne au travail, R-01.', 'Fin de la communication. Pas du service.'], low: ['C’est ça. Va.'] },
    chat: { warm: ['Vingt ans que je dirige ce complexe. Rien ne marche jamais du premier coup.', 'Ma moustache a vu passer trois directeurs. Elle est toujours là.', 'On m’a proposé un bureau avec fenêtre. J’ai refusé : trop de distractions.'], teasing: ['Si on te demande, c’est moi qui t’ai tout appris.'], low: ['Les budgets sont gelés. Comme le chauffage.'] },
    yes: { warm: ['Affirmatif.', 'Accordé.', 'Oui. Exécution.'], low: ['Soit.'] },
    no: { warm: ['Refusé.', 'Négatif.', 'Hors de question.'], teasing: ['Non. Et ne redemande pas.'], low: ['Non.'] },
    angry: { warm: ['Ça suffit, R-01 !', 'Je ne le répéterai pas.', 'Cet incident sera consigné.'], teasing: ['Encore une et c’est le recyclage.'], low: ['Dehors.'] },
    sulk: { warm: ['Je ne commente pas.', 'Fais comme tu veux. Tu verras.', 'Adresse-toi au secrétariat. Il n’y en a pas.'], low: ['…'] },
    direction: { warm: ['Direction : {dir}. Exécution.', 'Prends {dir}. C’est un ordre.', 'La consigne est simple : {dir}.'], low: ['{dir}.'] },
    'big-z': { warm: ['Ce n’est pas moi qui valide. Formulaire de BIG Z.', 'Remplis le formulaire de BIG Z, comme tout le monde.', 'Seul le formulaire de BIG Z fait foi.'], low: ['BIG Z. Formulaire.'] },
    welcome: { warm: ['Tu entres dans mes locaux. Tenue correcte exigée.', 'Bienvenue au complexe. Le règlement est au mur.', 'Voici ton secteur. Garde-le en bon état.'], teasing: ['Ah, le renfort. Un seul ? Et en chenilles ?'], low: ['Entre. Et ne traîne pas.'] },
    offer: { warm: ['Une difficulté ? Expose-la brièvement.', 'Je peux consacrer une minute à ton problème.', 'Tu as besoin d’une consigne ?'], teasing: ['Je sens que quelqu’un n’a pas lu le plan.'], low: ['Quoi, tu veux de l’aide ?'] },
    nudge: { warm: ['J’attends ta réponse, R-01.', 'Le silence n’est pas une réponse recevable.', 'Ta réponse est en retard. Je le note.'], teasing: ['Tu médites ? Pendant le service ?'], low: ['Eh bien ?'] },
    warn: { warm: ['Zone à risque. Respecte la distance.', 'Prudence : je n’ai pas de robot de rechange.', 'Avance sous ta propre responsabilité. Et lentement.'], teasing: ['L’assurance ne couvre pas la curiosité.'], low: ['Attention. Je ne le dirai qu’une fois.'] },
    comfort: { warm: ['Du calme. La situation est sous contrôle.', 'Tiens bon. C’est un ordre.', 'J’ai vu pire. En réunion.'], low: ['Ressaisis-toi.'] },
    surprise: { warm: ['Pardon ? Ce n’était pas au programme.', 'Voilà qui est irrégulier.', 'Qui a autorisé cela ?'], low: ['Quoi encore ?'] },
    thanks: { warm: ['Travail apprécié. Je le mets par écrit.', 'La direction te remercie.', 'Merci, R-01. Une fois n’est pas coutume.'], low: ['Merci. Rompez.'] },
    sorry: { warm: ['Une erreur a été commise. Par moi. N’ébruite rien.', 'Je rectifie. Mes excuses.', 'La direction regrette. Cela arrive une fois par an.'], low: ['Soit. Pardon.'] },
  },
  bleu: {
    hello: { warm: ['Salut R-01 ! Tout roule, côté chenilles ?', 'Ah, mon robot préféré. Rien de cassé ?', 'Salut ! T’arrives pile, j’avais besoin d’une troisième main.'], teasing: ['Tiens, ça grince encore par ici.'], low: ['Salut. Pas le temps, il y a une fuite.'] },
    bravo: { warm: ['Joli ! Comme une pièce neuve.', 'Ça tourne rond. Bravo.', 'Voilà du boulot bien fait.'], teasing: ['Pas mal, j’aurais mis deux fois plus de temps.'], low: ['Ça marche. C’est déjà ça.'] },
    fail: { warm: ['Pas grave, on démonte et on recommence.', 'Ça arrive. Même aux bons outils.', 'Presque. Il manquait un quart de tour.'], teasing: ['Un boulon de travers, rien de plus.'], low: ['En panne. Encore.'] },
    hint: { warm: ['Suis les câbles : ils mènent toujours quelque part.', 'Un interrupteur, ça s’allume. Il y en a un pas loin.', 'Regarde ce qui est usé : c’est ce qui sert le plus.'], teasing: ['Moi, je commencerais par taper dessus.'], low: ['Regarde les branchements.'] },
    wait: { warm: ['Bouge pas, je resserre un truc.', 'Deux secondes, je cherche ma clé de 12.', 'Ça vient, ça vient. J’ai une vis qui résiste.'], low: ['Attends, ça chauffe.'] },
    bye: { warm: ['Bonne route ! Graisse tes chenilles.', 'À plus, et ne casse rien.', 'Allez, file. Et ramène-moi mes vis.'], low: ['Ouais. À plus.'] },
    chat: { warm: ['Ce complexe tient avec du scotch et de la bonne volonté.', 'J’ai réparé ton terminal avec une pince à linge. Chut.', 'J’ai une radio qui capte qu’une station. Elle passe des bruits de pluie.'], teasing: ['Tes roulements chantent faux. Je te fais un devis ?'], low: ['Trop de pannes, pas assez de pièces.'] },
    yes: { warm: ['Oui, pas de souci !', 'Ça marche.', 'Carrément.'], low: ['Ouais.'] },
    no: { warm: ['Non, ça va griller.', 'Ah non, pas ça.', 'Non, j’ai pas la pièce.'], teasing: ['Non. Sauf si tu aimes les étincelles.'], low: ['Non.'] },
    angry: { warm: ['Hé ! Je viens de réparer ça !', 'Doucement avec le matériel !', 'Oh ! On se calme avec les commandes !'], low: ['Bon. Je débranche.'] },
    sulk: { warm: ['Débrouille-toi avec ta panne.', 'Je ne répare plus rien.', 'Tu voulais faire sans moi ? Vas-y, fais sans moi.'], low: ['…'] },
    direction: { warm: ['Par {dir}, derrière la tuyauterie.', 'Va {dir}, c’est là que ça coince.', 'C’est {dir}. Suis le bruit de la pompe.'], low: ['{dir}.'] },
    'big-z': { warm: ['Les réponses, c’est le formulaire de BIG Z. Moi je répare.', 'Je n’ai pas les droits. Va voir le formulaire de BIG Z.', 'La réponse, c’est pas à moi, c’est au formulaire de BIG Z.'], low: ['BIG Z.'] },
    welcome: { warm: ['Bienvenue ! Fais gaffe à la marche, elle est de moi.', 'Entre, pousse les outils et installe-toi.', 'Nouvelle salle ! Regarde un peu cette tuyauterie.'], teasing: ['Bienvenue. Si ça fume, c’est normal. Presque.'], low: ['Ouais, entre.'] },
    offer: { warm: ['Un coup de main ? J’ai la clé qu’il faut.', 'Tu bloques ? Dis-moi ce que tu vois.', 'Je peux t’aider, si tu veux. C’est gratuit.'], teasing: ['Tu veux la notice ou le vrai mode d’emploi ?'], low: ['T’as besoin d’un truc ?'] },
    nudge: { warm: ['Hé, t’es encore là ? J’attends ta réponse.', 'Tu réfléchis ou t’as un fusible de grillé ?', 'Prends ton temps, mais oublie pas ma question.'], teasing: ['J’ai eu le temps de changer trois joints, là.'], low: ['Bon, tu réponds ?'] },
    warn: { warm: ['Mollo, y a un truc qui cloche par là.', 'Touche pas à ça sans regarder les câbles.', 'Attention, ça pince, ça coupe ou ça tombe.'], teasing: ['Moi, j’enverrais d’abord une caisse, pour voir.'], low: ['Fais gaffe.'] },
    comfort: { warm: ['T’inquiète, tout se répare.', 'Respire, on reprend vis par vis.', 'Ça va aller. J’ai vu des machines en pire état repartir.'], low: ['Ça passera.'] },
    surprise: { warm: ['Oh ! Alors ça, c’est pas dans la notice.', 'Tiens, j’avais jamais vu ça.', 'Attends… c’est censé faire ça ?'], low: ['Allons bon.'] },
    thanks: { warm: ['Merci, chef ! Ça m’enlève une épine.', 'Merci ! Je te dois une vidange.', 'Beau boulot, merci.'], low: ['Merci, ouais.'] },
    sorry: { warm: ['Oups, c’est moi. J’avais serré à l’envers.', 'Pardon ! Je répare ça tout de suite.', 'Désolé, faux contact de ma part.'], low: ['Bon, pardon.'] },
  },
  gris: {
    hello: { warm: ['Je t’observe, R-01.', 'Présence détectée. Bonjour.', 'Te voilà. Trois secondes d’avance.'], low: ['…Bonjour.'] },
    bravo: { warm: ['Exact. Noté.', 'Résultat conforme.', 'Juste. Du premier regard, presque.'], low: ['Correct.'] },
    fail: { warm: ['Non. Regarde encore.', 'Erreur relevée.', 'Presque. L’écart est petit.'], low: ['Non.'] },
    hint: { warm: ['Un détail t’a échappé. Regarde le coin de la pièce.', 'Compte ce qui se répète.', 'Ce qui ne bouge pas compte aussi.'], teasing: ['Je sais. Tu sauras.'], low: ['Observe.'] },
    wait: { warm: ['J’analyse.', 'Un instant. J’observe.', 'Patience. Quelque chose arrive.'], low: ['Attends.'] },
    bye: { warm: ['Je continue d’observer.', 'Fin de l’observation. Pour l’instant.', 'À plus tard. Je serai au même endroit.'], low: ['…'] },
    chat: { warm: ['Le néon du couloir clignote toutes les 4 secondes.', 'J’ai compté 312 boulons à cet étage.', 'Quelqu’un a déplacé une chaise cette nuit. De quatre centimètres.'], low: ['Rien à signaler.'] },
    yes: { warm: ['Oui.', 'Confirmé.', 'Exact.'], low: ['Oui.'] },
    no: { warm: ['Non.', 'Infirmé.', 'Pas cela.'], low: ['Non.'] },
    angry: { warm: ['Cesse.', 'C’est inutile, R-01.', 'J’ai vu ce que tu as fait.'], low: ['Assez.'] },
    sulk: { warm: ['Je n’observe plus.', 'Silence.', 'Caméra tournée vers le mur.'], low: ['…'] },
    direction: { warm: ['{dir}.', 'Observe {dir}.', 'La réponse est {dir}.'], low: ['{dir}.'] },
    'big-z': { warm: ['Le formulaire de BIG Z valide. Pas moi.', 'Écris-le à BIG Z. Son formulaire décide.'], low: ['BIG Z.'] },
    welcome: { warm: ['Nouvelle pièce. Regarde avant de toucher.', 'Tu es entré. C’est noté.', 'Bienvenue. Quelque chose ici a changé hier.'], low: ['Entre.'] },
    offer: { warm: ['Je peux te dire où regarder.', 'Tu hésites. Je peux aider.', 'Question ?'], low: ['Demande.'] },
    nudge: { warm: ['Ma question attend.', 'Silence depuis trop longtemps. Réponds.', 'Toujours là ? Oui. Je te vois.'], teasing: ['Tu réfléchis. Je compte.'], low: ['Alors ?'] },
    warn: { warm: ['Danger. Regarde le sol.', 'Ne fais pas ce pas.', 'Attends. Observe d’abord.'], low: ['Attention.'] },
    comfort: { warm: ['Rien d’anormal. Continue.', 'Je regarde. Tu n’es pas seul.', 'Cela passera. J’ai des mesures.'], low: ['Calme.'] },
    surprise: { warm: ['Imprévu.', 'Première occurrence.', 'Je n’avais pas vu cela.'], low: ['Étrange.'] },
    thanks: { warm: ['Merci. Rare.', 'Aide constatée. Merci.', 'Merci, R-01.'], low: ['Merci.'] },
    sorry: { warm: ['Erreur de ma part.', 'Je corrige. Pardon.', 'Relevé faux. Désolé.'], low: ['Pardon.'] },
  },
  roux: {
    hello: { warm: ['R-01 ! Enfin quelqu’un !', 'Salut ! On bouge ?', 'Te voilà ! J’ai failli venir te chercher !'], teasing: ['Tu me suis ? Allez !'], low: ['Ah. Salut.'] },
    bravo: { warm: ['OUI ! Encore une !', 'Génial ! On fait une super équipe !', 'T’as vu ça ?! Trop fort !'], low: ['Bien. Bien.'] },
    fail: { warm: ['Raté ! On réessaie tout de suite !', 'Presque ! Encore !', 'Oups ! C’est pas grave, on en a plein, des essais !'], teasing: ['Bon, on va dire que c’était un échauffement.'], low: ['Bof.'] },
    hint: { warm: ['Par ici, vite ! Il y a un truc à voir !', 'Fonce vers ce qui brille !', 'Cherche un endroit où t’as pas encore foncé !'], teasing: ['Je sais où c’est. Devine !'], low: ['Cherche, quoi.'] },
    wait: { warm: ['Vite, vite, vite…', 'Allez, ça vient !', 'Bouge pas ! Moi non plus ! … C’est dur !'], low: ['J’attends, j’attends…'] },
    bye: { warm: ['Reviens vite !', 'À tout de suite !', 'Salut ! Le dernier parti a perdu !'], low: ['Bon. Salut.'] },
    chat: { warm: ['J’ai fait tomber une vis derrière l’étagère. Personne n’a rien vu.', 'Et si on fonçait dans le couloir pour voir ?', 'J’ai compté les virages du couloir ! J’en ai raté trois !'], teasing: ['Pari : je trouve la sortie avant toi.'], low: ['Je m’ennuie.'] },
    yes: { warm: ['Oui !', 'Carrément !', 'Mais oui ! Évidemment !'], low: ['Ouais.'] },
    no: { warm: ['Non, non, non !', 'Pas question !', 'Nan ! Même en courant !'], low: ['Pfff, non.'] },
    angry: { warm: ['Grr ! Ça m’énerve !', 'Arrête ça tout de suite !', 'Hé ! C’est pas du jeu !'], low: ['Laisse tomber.'] },
    sulk: { warm: ['Je boude. Voilà.', 'Hmpf. Débrouille-toi.', 'Je cours toute seule, puisque c’est comme ça.'], low: ['…'] },
    direction: { warm: ['Par {dir} ! Vite !', 'Fonce {dir} !', 'C’est {dir} ! Le premier arrivé a gagné !'], low: ['{dir}, je crois.'] },
    'big-z': { warm: ['Le formulaire de BIG Z ! Vas-y, écris !', 'Pour la réponse, faut le formulaire de BIG Z ! Cours !'], low: ['BIG Z.'] },
    welcome: { warm: ['Bienvenue ! Le premier au fond a gagné !', 'Waouh, une nouvelle salle ! On touche à tout ?', 'T’es là ! Viens voir, viens voir !'], teasing: ['J’ai déjà tout visité ! Deux fois !'], low: ['Ah, t’es là.'] },
    offer: { warm: ['Tu veux que je t’aide ? Dis oui !', 'Je connais un raccourci ! Tu veux ?', 'Besoin d’aide ? J’arrive, je suis déjà là !'], teasing: ['Je sais, moi ! Je sais ! Tu veux savoir ?'], low: ['Tu veux un truc ?'] },
    nudge: { warm: ['Alors ? Alors ? Alors ?', 'Hé ho ! Ma question !', 'Réponds vite, je tiens plus en place !'], teasing: ['T’es en panne ou tu dors ?'], low: ['Bon, tu réponds ou je m’en vais ?'] },
    warn: { warm: ['Stop ! Euh… non, vas-y, mais doucement !', 'Attention ! Moi, je suis déjà tombée là !', 'Freine ! Freine freine freine !'], low: ['Fais gaffe. Je dis ça pour toi.'] },
    comfort: { warm: ['T’en fais pas ! On est deux !', 'C’est rien ! On recommence et on gagne !', 'Allez, debout ! Je cours à côté de toi !'], low: ['Ça va aller, va.'] },
    surprise: { warm: ['WAOUH ! T’as vu ça ?!', 'Hein ? Quoi ? Comment ?!', 'Oh ! Refais-le ! Refais-le !'], low: ['Oh. OK.'] },
    thanks: { warm: ['Merci merci merci !', 'T’es le meilleur ! Merci !', 'Trop gentil ! Je te revaudrai ça en vitesse !'], low: ['Merci. Voilà.'] },
    sorry: { warm: ['Oups ! Pardon ! J’allais trop vite !', 'Désolée ! C’est la faute du virage !', 'Pardon ! Je recommence, regarde !'], low: ['Pardon, bon.'] },
  },
};

/** The lines of `who` for a meaning in a tone (her calm lines when she lacks that tone); undefined for ZIA. */
export function castLines(who: AiCastId | undefined, intent: ZiaIntent, tone: CastTone): readonly string[] | undefined {
  if (!who || who === 'zia') return undefined;
  const lines = CAST_LINES[who][intent];
  return lines[tone] ?? lines.warm;
}
