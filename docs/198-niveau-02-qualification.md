# 198. Niveau 02 « Qualification sensorielle et sportive »

Dossier de greg du 26 décembre 2026 (v0.1). Première version jouable : volumes simples, logique complète, décor léger.
Carte à part, `niveau-2` (« Charger », `/AGI-R/Lab/niveau-2`). Validé par greg le 2026-12-27 et publié : le README y mène. Rien n'y mène encore depuis la fin du niveau 01.

Code : `src/content/maps/niveau-2.ts` et `niveau-2/` (un fichier par pièce, comme le niveau 01). Tests : `tests/niveau-2.test.ts`.

## Parcours

| Pièce | Ce qu'on y fait | Ce qui ouvre la suite |
| --- | --- | --- |
| Sas | Sortie de capsule, ZIA confirme l'embauche provisoire | Quelques secondes devant la capsule |
| Test 04, acuité visuelle | Trois planches, un mot chacune, écrits au téléphone | Les trois mots |
| Test 05, mémoire | Appareil photo donné ; A : cinq symboles ; B : une pièce changée | Les deux exercices |
| Test 06, sport | Boost donné ; circuit de 77 m en deux temps contre la montre, arrêt à mi-parcours, porte temporisée, passage bas | L'arrivée |
| Résultats | Trois tests affichés comme réussis ; CLERK, occupé, tamponne puis ouvre la trappe d'un conduit | Le bout du conduit : fin, et solution du niveau 03 |

Test 04 : la planche 1 se lit au zoom depuis une barrière à 3,5 m, que R-01 ne passe ni dessous ni dessus (greg, 26 décembre) et qui laisse voir ; son mot, noir sur bande jaune, se lit au zoom sur un téléphone et y est flou sans zoom (agrandi trois fois le 26 décembre au soir ; sur un grand écran de PC, on le devine en plissant les yeux). La planche 2 se lit cou sorti, la planche 3 replié. Planche 2, cou télescopique (greg, 27 décembre) : la fente passe au-dessus de l'œil de R-01 debout, le mot est plus bas qu'elle, donc visible seulement cou sorti et de près ; le saut est coupé dans la salle. Au téléphone, les boutons « tête et flèche » sont en haut à gauche. Les trois sont côte à côte au fond de la salle, l'écran de ZIA à gauche juste avant (greg, 27 décembre) : les réponses se donnent à deux mètres des planches.

Réserve, à l'ouest du test 05, facultative (greg, 27 décembre) : SIMONE, un vrai Simon à la taille de R-01 (`26-simone.ts`). Elle allume et chante une séquence de 2 à 5 touches, que R-01 rejoue en poussant les touches avec la tête. Une erreur la fait recommencer, partir l'endort. Rien n'en dépend.

Test 06 (greg, 26 et 27 décembre : plus difficile, puis « beaucoup plus grande […] avec plus de virages à 90° ») : un circuit de 77 m et 20 virages entre des murets, sur une grille de 12 × 5 cases (`LEG_1` et `LEG_2`, `23-sport.ts`). Les murets sont calculés : il y en a un partout où le circuit ne passe pas, donc aucun raccourci. Une ligne blanche mène au STOP, une ligne jaune du STOP à la porte ; chaque virage a sa flèche au mur. Deux comptes à rebours à l'écran ; sans le boost, en suivant la ligne, le premier échoue (testé). Les trois dernières secondes virent au rouge et bipent.

**Plots à dégager** (greg, 27 décembre : « rendre les plots déplaçables […] obliger à dégager le passage en premier avant de réussir »). Deux rangées de trois plots (`ROWS`, `23-sport.ts`) barrent les deux premières lignes droites du retour, trop serrées pour R-01 : un gros plot de 80 cm entre deux petits contre les murs. Avec trois petits plots, il se glissait entre eux en 16 s. Le gros plot, poussé tout droit, finit dans la « réserve de plots », un renfoncement au bout de la ligne (`RECESSES`). Mesures au pilote simulé : 48 s pour tout dégager, course en 13,5 s au mieux et 17 à 18 s pour un pilote moyen ensuite, 19,1 s au mieux quand il faut pousser pendant la course (72 pilotes par posture, clavier et doigt). Les plots restent où ils sont d'un essai à l'autre. Le saut est coupé entre le STOP et la porte. Après un premier puis un deuxième échec entre les plots, ZIA parle d'eux sans donner la solution. Un slalom plus dense (12 à 24 plots) a été essayé et écarté : trop de poussées, et des plots coincés.

**Départ et arrêt** (greg, 27 décembre) : « 3, 2, 1, GO ! » en très grand à l'écran (nouveau style `big` du message, « en très grand » dans Automatiser). À mi-parcours, un portique STOP, un sol rouge et deux feux ; « FREINEZ » s'affiche à l'entrée de la dernière ligne droite, « STOP » sur la zone, et un message rappelle R-01 s'il la traverse sans s'arrêter.

Départ : batterie à 50 % (greg, 27 décembre). Dix essais complets n'en usent pas la moitié (testé), et une station de recharge est à côté de la case départ.

Portes de décor : jamais devant une pièce du plan, seulement vers l'extérieur (greg, 27 décembre ; testé).

Fin (greg, 2026-12-26) : la même que celle du niveau 01, par `src/content/maps/clerk-way-out.ts` (docs/183, docs/197). La trappe s'ouvre quelques secondes après l'arrivée au guichet. La solution n'est donnée que par l'écran de fin.

## L'habillage

Demande de greg (26 décembre) : « un effort pour l'habillage du niveau 2 ». Une identité par pièce, dans `25-habillage.ts` (décor seul, aucune logique), avec les aides du niveau 01 (`surfaces.ts`).

| Pièce | Identité |
| --- | --- |
| Sas | Tôle bleue, sol à pastilles, bandes de sécurité, tickets d'attente, porte cernée de vert |
| Test 04 | Clinique : carrelage menthe, mur de lecture bleu, planche encadrée de lumière, yeux peints, lunettes en néon |
| Test 05 | Archives : moquette et papier peint violets, boiseries, bandes magnétiques, fichier, rappels qui ne rappellent rien |
| Réserve | Pièce facultative à l'ouest du test 05 : souvenirs des anciens stagiaires, SIMONE, le Z-PET (docs/199) sur son socle : il salue, répond à E, se tait pendant SIMONE et danse quand elle est satisfaite |
| Test 06 | Stade : piste rouge, pelouse, calicots, sponsors, record, tribune en carton, podium |
| Résultats | Cérémonie : tapis rouge, cordons, marbre, dorures |

## Aucune impasse

- Une erreur ne fait rien perdre : le mot est redemandé, le pupitre repart du premier symbole.
- Course ratée : les portillons rayés s'enfoncent dans le sol et rendent le retour au départ direct, d'où que l'on soit. Le temps augmente après 3 puis 6 échecs. Un faux départ les rouvre. R-01 sous la porte ou derrière elle à la fin du temps : passage accordé, rien ne se ferme derrière lui (greg, 27 décembre).
- Revenir au pupitre sans photo : ZIA le dit, l'exercice B attend.
- Portes, exercices, chronomètre et pièce remplacée sont gardés par la sauvegarde.

## Valeurs provisoires, à régler après essai

| Réglage | Valeur | Où |
| --- | --- | --- |
| Temps de la course | jusqu'au STOP 28,5 s, puis 33 et 40 ; jusqu'à la porte 18,5 s, puis 19 et 20 (4 s de moins, greg, 27 décembre) | `COURSE_LIMITS`, `commun.ts` |
| Mots des planches | OBÉIR, PRODUIRE, SOURIRE | `WORDS`, `commun.ts` |
| Combinaison A | étoile, croix, rond, éclair, triangle | `MOTIF`, `22-memoire.ts` |
| Pièce remplacée (B) | place 4 | `CHANGED`, `22-memoire.ts` |
| SIMONE | de 2 à 5 touches | `SIMONE`, `26-simone.ts` |
| Code du niveau 03 | « DÉPANNER » (greg, 28 décembre), en grand sur l'écran de fin | `LEVEL_3_CODE`, `commun.ts` |

L'exercice B est la « variante à valider » du dossier : `INSPECTION = false` l'enlève sans autre changement.

## Écarts avec le dossier

- Des portillons de retour ont été ajoutés au test 06, pour recommencer sans refaire le tour.
- Les sons sont ceux que le jeu possède déjà.
- Le tableau des résultats n'affiche que des valeurs mesurées par le jeu.

## Ajouts au moteur

- Mini-jeu Séquence sur une borne G0, avec une « longueur au départ » (`grid.from`, réglable dans la fiche du mini-jeu). Le niveau ne s'en sert plus.
- Un objet de décor qu'une réaction anime n'est plus fondu dans le décor fixe : son mouvement et sa lumière se voient.
- Sans projecteur, un clic sur la dernière photo l'agrandit. Deux doigts, la molette ou les boutons − et + la zooment, un glissé la déplace dans son cadre : ni la page ni la vue de R-01 ne bougent. « Fermer », Échap ou la vignette la rangent. Voir ADR 0270.

- Un compteur peut s'afficher au joueur comme un compte à rebours (`hud` : secondes ou dixièmes), tant qu'il est au-dessus de zéro. Réglage « à l'écran du joueur » dans la fiche de la mémoire (Orchestrer).

## Limites connues

- environ 500 objets sur 800, 180 sur 250 par vue au plus (test 06) : à six pièces, le jeu ne dessine que celles qui sont en vue (docs/162).
- Fluidité à 20 images par seconde non mesurée sur le PC de greg. Le chronomètre, lui, donne le même temps à 20 et 60 images par seconde (testé).
- Le tactile n'a pas été essayé sur un vrai téléphone.

## Leçon de photo (greg, 2026-12-27)

« Il va falloir expliquer mieux comment prendre des photos en passant par la première personne pour cibler. » Une phrase suit ce que fait le joueur, devant les symboles, jusqu'à sa première photo : déplier R-01 (replié, sa tête ne vise pas), passer par ses yeux, viser et photographier, retrouver la photo. Au clavier elle cite les touches ; au doigt elle allume le bouton à toucher.

- Moteur : action « Montrer comment utiliser » de la capacité « Appareil photo » (Orchestrer, `op: 'teach'`), réutilisable dans tout niveau. `runtime/photo-lesson.ts` choisit la phrase ; l'état est gardé dans la partie sauvée.
- Niveau : réaction `photo-lecon`, relancée après trois erreurs au pupitre si aucune photo n'a été prise. Les cinq symboles sont resserrés pour tenir dans une seule photo.
