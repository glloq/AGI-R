# ADR 0071 — Atelier « Automatiser » : le graphe est une vue du câblage

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

Le câblage d'une salle (ce qui déclenche quoi) existe depuis le lot des mécanismes : des `links` entre les ports des entités ([docs/10](../10-mecanismes.md), [docs/35](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/35-signaux-crans-et-nombres.md)). Il s'écrit objet par objet, dans l'inspecteur (section « Fonctionnement »), et se relit en liste dans « Câblage de la salle ». Rien ne le montre **en entier** : pour comprendre pourquoi une porte s'ouvre, il faut sélectionner la porte, lire sa source, sélectionner la source, et ainsi de suite.

Le concepteur a demandé un espace pour « la logique de déclenchement des actionneurs », dans le style de Node-RED. L'étude [docs/41](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/41-etude-ateliers-du-studio.md) propose un atelier à part, « Automatiser », et pose la question du risque principal : un éditeur de graphe devient vite un second système de câblage, avec ses propres données, à garder d'accord avec le premier.

## Décision

1. **Le graphe est une vue, pas une donnée.** Un nœud par entité qui a un port, un fil par entrée de `links`. L'atelier n'écrit que ce que l'inspecteur écrivait déjà : `links`, et des entités de logique. Aucun champ nouveau, **schéma v26 inchangé, aucune migration**. Une salle câblée à la main avant cet atelier s'y ouvre telle quelle ; une salle câblée dans l'atelier se relit dans l'inspecteur.
2. **La disposition est calculée**, par une fonction pure (`content/wiring-graph.ts`) : colonnes par plus long chemin depuis les sources, lignes par barycentre (deux passes), un bandeau par **énigme** (groupe de nœuds reliés entre eux), un bandeau « Non reliés ». Un fil qui revient vers un bloc à mémoire ou à délai est dessiné en pointillé et ne compte pas dans les colonnes. Rien n'est mémorisé : pas de position à sauver, pas de disposition périmée.
3. **Deux façons d'écrire, un seul résultat.** La *règle en phrase* (« Quand [source] alors [cible] ») pour le cas courant ; le *fil tiré* d'une sortie à une entrée pour le reste. Si l'entrée oui/non visée a déjà une source, la règle propose « ET », « OU » ou « à la place » : la porte logique est créée en coulisses (ADR [0063](0063-blocs-logiques-en-coulisses.md)) et reliée du même geste, en **une** étape d'historique.
4. **Les refus sont dits avant le geste, avec les mots de l'auteur.** Type incompatible, boucle sans mémoire ni délai, objet qui se commande lui-même : la même fonction (`refusal`) grise les entrées pendant qu'on tire le fil, écrit la raison dans la barre d'état, et protège l'écriture. La validation de la salle reste le dernier rempart.
5. **Un atelier, pas un onglet ni une fenêtre modale.** Même page, même document, même historique, même vue 3D que « Construire » et « Animer » (ADR [0070](0070-espace-de-travail-animer.md)). Un seul atelier ouvert à la fois ; son code est chargé à la première ouverture.
6. **En test, le graphe montre les valeurs** : fils allumés ou éteints, valeur à droite du titre de chaque nœud. Un clic sur un capteur oui/non le force dans l'autre sens, un second le relâche (`world.force`, déjà utilisé par « Animer ») ; rien n'est écrit dans la salle.
7. **Coût borné.** Un `<canvas>` 2D, redessiné seulement quand quelque chose change (au plus une fois par image d'écran) ; aucune boucle d'animation, aucun second rendu 3D, aucune dépendance. En test, les valeurs sont relues quatre fois par seconde et le dessin n'est refait que si l'une d'elles a changé. La cadence de la vue 3D (20 images/s, 30 au plus) n'est pas touchée.

## Complément : règles en mots d'auteur et commandes du jeu (lot AT-7)

Retour du concepteur après la première version : aller plus loin dans le contrôle du jeu et des actions ou animations à lancer.

8. **Une règle nomme l'action, pas le port.** Après « alors », l'auteur lit « Ouvrir « Porte » », « Lancer « Arrivée » (cinématique) », pas « Porte › in ». Les verbes sont une table par type de mécanisme et par entrée, dans une fonction pure (`content/wiring-rules.ts`) ; un type sans verbe garde une forme générique. Aucune donnée : c'est une lecture des ports existants.
9. **Les animations entrent dans la phrase des deux côtés.** En action (« Lancer », « Arrêter ») et en condition (« est terminée », « est en cours »). Les blocs nécessaires — contrôleur, lecteur d'état — sont ceux de l'atelier « Animer », créés en coulisses à la demande, dans la même étape d'historique que le fil. Le contrôleur a l'identifiant et le nom que lui donne « Animer » (`controle-…`, « Contrôle · nom ») : les deux ateliers produisent le même bloc. Le lecteur d'état est nommé d'après ce qu'il lit (« Fin · nom », « En cours · nom »). Lancer par une règle une animation qui démarrait seule décoche « Démarre avec le niveau », comme le fait l'onglet « Logique ».
10. **« est inactif » est un inverseur, créé une fois par source et réutilisé.** La règle se relit à travers lui : le fil qui sort de l'inverseur se lit « Quand … est inactif ».
11. **Un contrôleur d'animation est replié dans le graphe** : « démarrer », « arrêter », et ce qui est relié. Les six autres commandes restent accessibles par la phrase et par « Toutes les entrées ». Choix de lisibilité, calculé comme le reste : rien n'est mémorisé dans la salle.
12. **Pendant le test, l'atelier commande le jeu par les outils de test existants** : pause, pas, vitesse (ceux d'« Animer »), signaux tenus (`world.force`, oui/non et nombres), lecture d'une animation (`world.animation`). Rien n'est écrit dans la salle ; tout est relâché en revenant à l'éditeur.
13. **Lancer une animation à la main passe par ce qui la déclenche.** Un contrôleur dont « démarrer » ou « autoriser » est relié arrêterait au pas suivant une animation partie sans lui. Le Studio tient donc actif le signal qui la commande, et le dit ; « Arrêter » le relâche. Une animation que rien ne retient est lancée directement. Variante écartée : court-circuiter le contrôleur — l'auteur verrait un comportement que le jeu ne peut pas produire.

## Complément : la palette des blocs (lot AT-8)

Étude du besoin : [docs/43](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/43-etude-blocs-et-palette.md).

14. **La palette est une présentation, pas une donnée.** Les blocs logiques sont rangés par ce qu'ils servent à dire (Conditions, Mémoire, Temps, Nombres), nommés en mots d'auteur avec le nom usuel entre parenthèses. La table (`content/wiring-palette.ts`) est pure ; un test vérifie que chaque type de bloc logique y figure une fois. Les blocs d'une animation n'y sont pas : la phrase les pose.
15. **Un bloc se place d'après la sélection** : sur un fil, il s'y insère s'il accepte la source et rend ce que l'entrée attend ; sur un nœud qui émet, il est branché à sa sortie ; sinon il attend dans « Non reliés ». Le menu dit le résultat pour chaque bloc avant le choix. Une seule étape d'historique. Variante écartée : glisser le bloc de la palette sur le graphe — un geste de plus à coder et à apprendre pour le même résultat.

Limite assumée (lot AT-7) : les commandes du test ne sont ni enregistrées ni rejouées ; un enregistrement de test fait pendant qu'on force des signaux ne se rejoue pas à l'identique.

## Variantes écartées

| Variante | Pourquoi non |
|---|---|
| Graphe enregistré dans la salle (nœuds, positions, fils) | Deux descriptions du même câblage à garder d'accord ; migration ; une salle ancienne ne s'ouvrirait pas dans le graphe sans conversion |
| Positions choisies à la main et mémorisées | Demande un champ d'éditeur dans la salle (schéma v31) ; à décider après usage, si la disposition calculée gêne |
| Bibliothèque de graphes (React Flow, Rete, LiteGraph) | Dépendance lourde pour 35 nœuds ; l'atelier entier (graphe, règles, commandes de test) tient en 43 ko (16 ko compressés) |
| Nœuds en éléments HTML/SVG | Mise en page et repeinture du navigateur à chaque déplacement ; le Canvas ne coûte qu'au changement |
| Modèle « messages » de Node-RED | Nos signaux sont des niveaux réévalués à chaque pas, pas des événements ; un fil affiche une valeur |
| Nœuds à code libre | Interdit par les règles du dépôt (pas de code arbitraire dans les contenus) |

## Conséquences

- L'inspecteur (« Fonctionnement », « Câblage de la salle ») et l'onglet « Logique » d'« Animer » continuent d'écrire les mêmes liens : plusieurs entrées vers une même donnée. L'onglet « Logique » n'a pas été réduit à un résumé ; ce reste du lot AT-4 est à décider après essai. Depuis AT-7, la phrase d'« Automatiser » fait ce que fait « Ajouter un contrôleur » : le recouvrement est plus grand, la question plus pressante.
- Le graphe ne montre que les liens tirés par l'auteur. Les dépendances optiques (un laser qui atteint un capteur) et les zones n'y figurent pas.
- La disposition peut changer quand on ajoute un fil : un nœud peut passer d'une colonne à l'autre. C'est le prix de l'absence de positions mémorisées.
- Mesuré en Chromium, rendu logiciel : voir [STATUS](https://github.com/glloq/AGI-R/blob/f1f27e3768e99c5f818cb8f292afaa1988b5e199/docs/STATUS.md). Rien n'est mesuré sur un ancien PC réel.
