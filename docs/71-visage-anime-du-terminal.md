# 71 — Visage animé du terminal (reprise du prototype V9D)

Date : 2026-12-09. Demande de greg : comparer le prototype `prototype/terminal-face-v9d` au visage de la console sur `main` (taille, mémoire, calcul, modularité, expressivité) et l'intégrer si le bilan est positif, réglable depuis l'atelier Terminal. Choix de greg : **A, porter le moteur V9D** (réécriture modulaire et déterministe). ADR [0155](adr/0155-visage-anime-de-la-console.md).

## 1. Ce qui existait

- `src/content/console-faces.ts` : 41 visages discrets (yeux, bouche, marque), `src/rendering/console/face-painter.ts` les dessine.
- `consoleScreen()` (runtime) : fonction pure de l'état du monde et du temps ; l'écran (256 × 176) n'est repeint que si sa clé change (allumage, clignement toutes les 4 s si la salle charge `blink`, bouche qui parle toutes les 0,12 s, disquette).
- Pas de transition, pas de regard, pas de séquence : un visage remplace l'autre d'un coup.

## 2. Le prototype V9D

Un fichier unique (`createTerminalFace(canvas)`, 54 Kio) : pose continue de 13 nombres interpolée entre 40 expressions, clignement, regard qui suit le pointeur, bouche parlante, 24 séquences (« réussite », « échec », « approche », éternuer, bâiller…), 10 pannes comiques, symboles et effets CRT, démarrage et extinction animés, cadence 4 images/s sur ses propres minuteurs.

## 3. Mesures (2026-12-09, Chromium sans tête, même machine)

| | Existant | V9D |
|---|---|---|
| Poids minifié + gzip | 2,3 ko | 16,1 ko |
| Coût d'une image | 0,04 ms | 0,17 (256 px) à 0,24 ms (128 px) |
| 1 écran au repos | ~0,5 image/s (clignement) | ~2 images/s, ~1 ms/s de CPU |
| 20 écrans | 1,5 ms/s | 6,2 ms/s |
| 100 écrans | 3,7 ms/s | 15,5 ms/s |
| Tas JS par écran | ~0 | ~17 Kio (90 Kio pour le premier) |
| Canvas | 256 × 176 (176 Kio) | 128 × 96 (48 Kio) |

Banc : `/mnt/project-files/terminal-smiley/bench-run.mjs` (copie du script). Planche : `docs/assets/71-comparaison-visages.png`.

## 4. Bilan

- **Expressivité** : nettement meilleure en mouvement (transitions, clignement, bouche, séquences). En image fixe, l'existant restait plus lisible : le V9D masque les sourcils en mode « rond », « fâché » y ressemble à « triste ».
- **Coût** : acceptable pour un terminal par niveau ; le poids impose le chargement à la demande (le jeu avait 0,9 ko de marge).
- **Code** : non intégrable tel quel. Monolithe (contre AGENTS.md), temps réel et `Math.random` (le simulateur du Lab et les rejeux ne verraient pas les mêmes images), minuteurs hors de la boucle de rendu du jeu.

Décision : reprendre le **moteur de mouvement** et le **vocabulaire** du V9D, réécrits en modules, pilotés par le temps du monde, dessinés dans la boucle du jeu.

## 5. Lots

- **TF-1 (fait)** : poses continues pour les 41 visages existants (`content/face-poses.ts`), mouvement pur (`runtime/face-motion.ts` : glissement 0,45 s, clignement sur le visage courant, bouche de parole qui garde les yeux de l'expression, symboles système en fondu), peintre (`rendering/console/motion-painter.ts`, yeux capsule/arc, sourcils, bouche, joues). Chargé à la demande par le premier écran de console (`rendering/console/motion.ts`, 2,0 ko gz). Cadence 5 images/s (choix de greg) comptée depuis le début de chaque mouvement ; aucune image au repos. Aucun changement de schéma.
- **TF-2 (fait)**, schéma v82 :
  - 10 expressions du V9D ajoutées (malicieux, rire, bâillement, vertige, dégoûté, ennuyé, furieux, méfiant, parasite, panique), chacune avec son dessin fixe de repli et sa pose.
  - 35 **gestes** (`content/face-gestures.ts`) : les 25 séquences du V9D (accueillir, réussite, échec, s'ennuyer, analyser, au revoir, regarder autour, fou rire, éternuer…) et ses 10 pannes comiques, réécrits sur les visages du jeu, avec où regardent les yeux. Un geste se choisit partout où l'on choisit une expression (réponses, nœuds, indices, effet « Changer d'expression »). Seuls leurs noms entrent dans le schéma (`content/gesture-ids.ts`) ; leurs étapes se chargent avec le visage.
  - Programme : `faceReactions` (connexion, message reçu, commande inconnue, indice, départ : une expression ou un geste quand la réponse n'en donne pas) et `spontaneous` (gestes tirés au hasard dans la liste de l'auteur, environ toutes les N secondes, jamais dans les 3 s qui suivent une demande du programme). Le tirage dépend seulement du temps du monde (`runtime/face-track.ts`) : le simulateur du Lab, les rejeux et le jeu voient les mêmes gestes, sans état à sauvegarder.
  - Moteur : l'instant de chaque demande de visage est gardé (`faceAt`, instantané rétrocompatible).
  - Atelier « Terminaux », section **Apparence**, pli « Visage : réactions et gestes spontanés » : aperçu animé (même mouvement et même peintre que l'écran du jeu, ne dessine que pendant un mouvement), « Essayer » et « Rejouer », une réaction par événement, cases des gestes spontanés et intervalle. Chaque choix se joue dans l'aperçu.
  - Poids : jeu 390,5 → 391,8 ko gz mesurés sur main (OP-7) au moment de la fusion (noms des gestes et des expressions dans le schéma, +1,3) ; sous le plafond 392, pas de relèvement ; à la demande : visage 2,7 ko, gestes 1,8 ko.
- **TF-3** : regard vers le robot, pannes avec leurs effets CRT (textes « ERR », bandes, sous-tension), démarrage et extinction animés, tri des expressions avec greg.

## 6. Questions ouvertes (posées à greg)

1. Cadence du visage : **5 images/s** (réponse de greg).
2. Animations spontanées : **tirées au hasard (déterministe) dans une liste définie par l’auteur dans l’atelier Terminaux** (réponse de greg).
3. Toutes les expressions sont gardées pour l’instant ; un tri viendra plus tard (réponse de greg).

## 7. Tri des expressions (lot TF-4, 2026-12-10)

greg a validé les 5 points du tri (questions 59 à 63) : 52 → **41 visages**, 35 → **27 gestes**. Chaque expression retirée devient celle qui l'absorbe (`content/retired-expressions.ts`) :

| Retiré | Devient |
|---|---|
| inquiet (`worried`), déçu, détendu, confiant, contrarié, enthousiaste | préoccupé, triste, content, fier, fâché, rire |
| parole E, parole M/B/P | parole A, bouche fermée (A et O suffisent à 5 images/s) |
| traitement, calcul, synchronisation | chargement, analyse, connexion |
| double clignement, s'impatienter, lutter contre le sommeil, frimer | regarder autour, s'ennuyer, bâiller, faire le charmeur |
| pannes : désynchronisation, perte de signal, crash, mémoire saturée | corruption, bug / redémarrage (×2), boucle infinie |

- Schéma **v85** (`toV85`) : les noms retirés sont remplacés partout où un visage se choisit (visages et repos d'une console, `idleFace`, réponses, réactions, gestes spontanés sans doublon, étapes `face` des réactions, tests de programme). Une sauvegarde d'un terminal qui montre un nom retiré se recharge avec son remplaçant.
- Poids : jeu 394,1 → 393,9 ko gz ; étapes des gestes à la demande 1,8 → 1,5 ko.
