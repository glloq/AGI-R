# ADR 0065 — Atelier « Automatiser » : le graphe est une vue du câblage

Date : 2026-12-04. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel) ; non qualifié matériel ; aucun auteur humain ne l'a encore essayé.

## Contexte

Le câblage d'une salle (ce qui déclenche quoi) existe depuis le lot des mécanismes : des `links` entre les ports des entités ([docs/10](../10-mecanismes.md), [docs/35](../35-signaux-crans-et-nombres.md)). Il s'écrit objet par objet, dans l'inspecteur (section « Fonctionnement »), et se relit en liste dans « Câblage de la salle ». Rien ne le montre **en entier** : pour comprendre pourquoi une porte s'ouvre, il faut sélectionner la porte, lire sa source, sélectionner la source, et ainsi de suite.

Le concepteur a demandé un espace pour « la logique de déclenchement des actionneurs », dans le style de Node-RED. L'étude [docs/41](../41-etude-ateliers-du-studio.md) propose un atelier à part, « Automatiser », et pose la question du risque principal : un éditeur de graphe devient vite un second système de câblage, avec ses propres données, à garder d'accord avec le premier.

## Décision

1. **Le graphe est une vue, pas une donnée.** Un nœud par entité qui a un port, un fil par entrée de `links`. L'atelier n'écrit que ce que l'inspecteur écrivait déjà : `links`, et des entités de logique. Aucun champ nouveau, **schéma v26 inchangé, aucune migration**. Une salle câblée à la main avant cet atelier s'y ouvre telle quelle ; une salle câblée dans l'atelier se relit dans l'inspecteur.
2. **La disposition est calculée**, par une fonction pure (`content/wiring-graph.ts`) : colonnes par plus long chemin depuis les sources, lignes par barycentre (deux passes), un bandeau par **énigme** (groupe de nœuds reliés entre eux), un bandeau « Non reliés ». Un fil qui revient vers un bloc à mémoire ou à délai est dessiné en pointillé et ne compte pas dans les colonnes. Rien n'est mémorisé : pas de position à sauver, pas de disposition périmée.
3. **Deux façons d'écrire, un seul résultat.** La *règle en phrase* (« Quand [source] alors [cible] ») pour le cas courant ; le *fil tiré* d'une sortie à une entrée pour le reste. Si l'entrée oui/non visée a déjà une source, la règle propose « ET », « OU » ou « à la place » : la porte logique est créée en coulisses (ADR [0063](0063-blocs-logiques-en-coulisses.md)) et reliée du même geste, en **une** étape d'historique.
4. **Les refus sont dits avant le geste, avec les mots de l'auteur.** Type incompatible, boucle sans mémoire ni délai, objet qui se commande lui-même : la même fonction (`refusal`) grise les entrées pendant qu'on tire le fil, écrit la raison dans la barre d'état, et protège l'écriture. La validation de la salle reste le dernier rempart.
5. **Un atelier, pas un onglet ni une fenêtre modale.** Même page, même document, même historique, même vue 3D que « Construire » et « Animer » (ADR [0064](0064-espace-de-travail-animer.md)). Un seul atelier ouvert à la fois ; son code est chargé à la première ouverture.
6. **En test, le graphe montre les valeurs** : fils allumés ou éteints, valeur à droite du titre de chaque nœud. Un clic sur un capteur oui/non le force dans l'autre sens, un second le relâche (`world.force`, déjà utilisé par « Animer ») ; rien n'est écrit dans la salle.
7. **Coût borné.** Un `<canvas>` 2D, redessiné seulement quand quelque chose change (au plus une fois par image d'écran) ; aucune boucle d'animation, aucun second rendu 3D, aucune dépendance. En test, les valeurs sont relues quatre fois par seconde et le dessin n'est refait que si l'une d'elles a changé. La cadence de la vue 3D (20 images/s, 30 au plus) n'est pas touchée.

## Variantes écartées

| Variante | Pourquoi non |
|---|---|
| Graphe enregistré dans la salle (nœuds, positions, fils) | Deux descriptions du même câblage à garder d'accord ; migration ; une salle ancienne ne s'ouvrirait pas dans le graphe sans conversion |
| Positions choisies à la main et mémorisées | Demande un champ d'éditeur dans la salle (schéma v27) ; à décider après usage, si la disposition calculée gêne |
| Bibliothèque de graphes (React Flow, Rete, LiteGraph) | Dépendance lourde pour 35 nœuds ; le dessin fait ici tient en 27 ko (10 ko compressés) |
| Nœuds en éléments HTML/SVG | Mise en page et repeinture du navigateur à chaque déplacement ; le Canvas ne coûte qu'au changement |
| Modèle « messages » de Node-RED | Nos signaux sont des niveaux réévalués à chaque pas, pas des événements ; un fil affiche une valeur |
| Nœuds à code libre | Interdit par les règles du dépôt (pas de code arbitraire dans les contenus) |

## Conséquences

- L'inspecteur (« Fonctionnement », « Câblage de la salle ») et l'onglet « Logique » d'« Animer » continuent d'écrire les mêmes liens : plusieurs entrées vers une même donnée. L'onglet « Logique » n'a pas été réduit à un résumé ; ce reste du lot AT-4 est à décider après essai.
- Le graphe ne montre que les liens tirés par l'auteur. Les dépendances optiques (un laser qui atteint un capteur) et les zones n'y figurent pas.
- La disposition peut changer quand on ajoute un fil : un nœud peut passer d'une colonne à l'autre. C'est le prix de l'absence de positions mémorisées.
- Mesuré en Chromium, rendu logiciel : voir [STATUS](../STATUS.md). Rien n'est mesuré sur un ancien PC réel.
