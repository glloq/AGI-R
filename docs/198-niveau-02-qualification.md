# 198. Niveau 02 « Qualification sensorielle et sportive »

Dossier de greg du 26 décembre 2026 (v0.1). Première version jouable : volumes simples, logique complète, décor léger.
Carte à part, `niveau-2` (« Charger », `/AGI-R/Lab/niveau-2`). Rien n'y mène depuis le jeu, et la branche n'est pas fusionnée avant l'accord de greg.

Code : `src/content/maps/niveau-2.ts` et `niveau-2/` (un fichier par pièce, comme le niveau 01). Tests : `tests/niveau-2.test.ts`.

## Parcours

| Pièce | Ce qu'on y fait | Ce qui ouvre la suite |
| --- | --- | --- |
| Sas | Sortie de capsule, ZIA confirme l'embauche provisoire | Quelques secondes devant la capsule |
| Test 04, acuité visuelle | Trois planches, un mot chacune, écrits au téléphone | Les trois mots |
| Test 05, mémoire | Appareil photo donné ; A : cinq symboles ; B : une pièce changée ; borne : 3, 4 puis 5 signaux | Les trois exercices |
| Test 06, sport | Boost donné ; sprint en chicane contre la montre, arrêt, demi-tour, slalom contre la montre | L'arrivée |
| Résultats | Trois tests affichés comme réussis ; CLERK, occupé, tamponne puis ouvre la trappe d'un conduit | Le bout du conduit : fin, et solution du niveau 03 |

Test 04 : la planche 1 se lit au zoom depuis une barrière à 3,5 m, que R-01 ne passe ni dessous ni dessus (greg, 26 décembre) et qui laisse voir ; son mot, noir sur bande jaune, se lit au zoom sur un téléphone et y est flou sans zoom (agrandi trois fois le 26 décembre au soir ; sur un grand écran de PC, on le devine en plissant les yeux). La planche 2 tête relevée, la planche 3 replié. Le test vérifie les hauteurs d'œil.

Test 06 (greg, 26 décembre au soir : « beaucoup trop facile ») : deux comptes à rebours à l'écran. Le premier va du feu vert à l'arrêt, autour de trois haies ; sans le boost, un trajet parfait échoue (testé). Le second va de l'arrêt à la porte. Les trois dernières secondes virent au rouge et bipent.

Fin (greg, 2026-12-26) : la même que celle du niveau 01, par `src/content/maps/clerk-way-out.ts` (docs/183, docs/197). La trappe s'ouvre quelques secondes après l'arrivée au guichet. La solution n'est donnée que par l'écran de fin.

## L'habillage

Demande de greg (26 décembre) : « un effort pour l'habillage du niveau 2 ». Une identité par pièce, dans `25-habillage.ts` (décor seul, aucune logique), avec les aides du niveau 01 (`surfaces.ts`).

| Pièce | Identité |
| --- | --- |
| Sas | Tôle bleue, sol à pastilles, bandes de sécurité, tickets d'attente, porte cernée de vert |
| Test 04 | Clinique : carrelage menthe, mur de lecture bleu, planche encadrée de lumière, yeux peints, lunettes en néon |
| Test 05 | Archives : moquette et papier peint violets, boiseries, bandes magnétiques, fichier, rappels qui ne rappellent rien |
| Réserve | Pièce facultative à l'ouest du test 05 : souvenirs des anciens stagiaires. Rien à y faire |
| Test 06 | Stade : piste rouge, pelouse, calicots, sponsors, record, tribune en carton, podium |
| Résultats | Cérémonie : tapis rouge, cordons, marbre, dorures |

## Aucune impasse

- Une erreur ne fait rien perdre : le mot est redemandé, le pupitre repart du premier symbole, la borne montre à nouveau la séquence.
- Course ratée : un portillon ramène au départ. Le temps augmente après 3 puis 6 échecs. Un faux départ rouvre le portillon. R-01 sous la porte ou derrière elle à la fin du temps : passage accordé, rien ne se ferme derrière lui (greg, 27 décembre).
- Revenir au pupitre sans photo : ZIA le dit, l'exercice B attend.
- Portes, exercices, chronomètre et pièce remplacée sont gardés par la sauvegarde.

## Valeurs provisoires, à régler après essai

| Réglage | Valeur | Où |
| --- | --- | --- |
| Temps de la course | sprint 10,5 s, puis 12 et 14,5 ; slalom 16,5 s, puis 19 et 23 | `COURSE_LIMITS`, `commun.ts` |
| Mots des planches | OBÉIR, PRODUIRE, SOURIRE | `WORDS`, `commun.ts` |
| Combinaison A | étoile, croix, rond, éclair, triangle | `MOTIF`, `22-memoire.ts` |
| Pièce remplacée (B) | place 4 | `CHANGED`, `22-memoire.ts` |
| Borne | de 3 à 5 signaux, 0,8 s, 9 erreurs | `SIMON`, `22-memoire.ts` |
| Code du niveau 03 | « À DÉFINIR », en grand sur l'écran de fin | `LEVEL_3_CODE`, `commun.ts` |

L'exercice B est la « variante à valider » du dossier : `INSPECTION = false` l'enlève sans autre changement.

## Écarts avec le dossier

- Un portillon de retour a été ajouté au test 06, pour recommencer sans refaire le tour.
- Les sons sont ceux que le jeu possède déjà.
- Le tableau des résultats n'affiche que des valeurs mesurées par le jeu.

## Ajouts au moteur

- Mini-jeu Séquence sur une borne G0, avec une « longueur au départ » (`grid.from`, réglable dans la fiche du mini-jeu).
- Sans projecteur, un clic sur la dernière photo l'agrandit. Deux doigts, la molette ou les boutons − et + la zooment, un glissé la déplace dans son cadre : ni la page ni la vue de R-01 ne bougent. « Fermer », Échap ou la vignette la rangent. Voir ADR 0270.

- Un compteur peut s'afficher au joueur comme un compte à rebours (`hud` : secondes ou dixièmes), tant qu'il est au-dessus de zéro. Réglage « à l'écran du joueur » dans la fiche de la mémoire (Orchestrer).

## Limites connues

- environ 455 objets sur 800, 141 sur 250 par vue au plus : à six pièces, le jeu ne dessine que celles qui sont en vue (docs/162).
- Fluidité à 20 images par seconde non mesurée sur le PC de greg. Le chronomètre, lui, donne le même temps à 20 et 60 images par seconde (testé).
- Le tactile n'a pas été essayé sur un vrai téléphone.
