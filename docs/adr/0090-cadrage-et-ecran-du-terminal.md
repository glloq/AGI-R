# ADR 0090 — La session de terminal est cadrée par un calcul, le robot regarde l'écran, le texte est un écran stylisé

Date : 2026-12-05. Statut : accepté, implémenté et testé (unitaire, navigateur en rendu logiciel). Non qualifié sur matériel. Détail : [docs/47 § 13](../47-terminaux-programmables.md).

## Contexte

L'écran partagé de l'ADR 0088 plaçait la caméra à 0,35 m de la face de la boîte tournée vers le robot, à une hauteur fixe : l'écran de la console sortait du cadre, coupé et déformé ; le robot n'était jamais visible ; le robot pouvait se placer sur le côté d'un terminal et regarder son flanc ; sa tête prenait le lacet absolu de la caméra pour un lacet relatif. La zone de texte était un panneau vert uni. Un niveau n'aura qu'un terminal programmé : le rendu de la session mérite d'être soigné et réglable par niveau.

## Décision

1. **La géométrie de l'écran est une donnée pure** (`src/content/terminal-screen.ts`), partagée par les constructeurs du kit, l'approche du robot et la caméra.
2. **Le cadrage est calculé** (`src/runtime/terminal-framing.ts`, pur, testé) : recherche bornée de candidats autour de l'écran ; contraintes dures — l'écran entier dans la partie de l'image laissée libre par le texte, rien entre la caméra et l'écran (robot modélisé en deux cylindres, salle par `world.obstruction`) ; score — robot lisible et à côté du texte, écran jusqu'à la moitié de la partie libre, trois quarts. Calculé à l'ouverture, au changement de vue, à l'apparition d'une image et au redimensionnement de la fenêtre, jamais par image. La caméra orbitale existante reçoit le résultat (point visé hors de la boîte, sur la même ligne de visée).
3. **Trois vues, en données** (v43, `approach.camera.view`) : `shoulder` (défaut), `screen`, `manual` (l'ancien réglage). Une image à l'écran fait passer la vue face à l'écran, puis la rend : un indice en image reste lisible. Le joueur bascule avec « Vue » ou V.
4. **Le robot se place devant l'écran** (le côté vers lequel l'écran regarde d'abord ; détour en L si la ligne droite frôle le meuble) et **le regarde** pendant la session, par les actions `aim` déjà rejouables.
5. **Le texte est un écran stylisé en CSS seulement** : cadre, verre, lignes de balayage et vignette statiques, légère lueur, curseur pendant l'écriture, barre d'état, touches ; quatre thèmes en données (v43, `theme`). Le côté 3D reçoit des coins et une étiquette en DOM.
6. **Migration v42 → v43 explicite** : un cadrage réglé à la main (distance ou hauteur différentes des anciennes valeurs par défaut) devient `manual` ; les autres prennent le cadrage calculé.

## Options écartées

- **Seconde caméra ou rendu dans une texture** pour l'écran : coût direct sur les anciens PC, contraire au contrat de rendu.
- **Cadrage réglé à la main par niveau** seulement : chaque console et chaque place différente aurait demandé un réglage ; le calcul garde l'écran entier quelle que soit la fenêtre.
- **Effets CSS animés ou filtres** (flou, `filter`, scintillement continu) : repeints permanents sur les anciens PC ; seuls des dégradés statiques et deux animations courtes et coupables sont gardés.
- **Placer le robot pour la caméra** : la place du robot reste celle de l'approche (jouable, rejouable) ; la caméra s'adapte.

## Conséquences

- Coût mesuré (Node 22, machine de développement, non qualifiant) : vue « épaule » 3,1–3,5 ms par calcul, vue « écran » 0,02 ms, hors boucle de rendu. Module joueur `terminal-ui` 7,93 → 14,41 kB ; feuille de style principale 47,87 → 52,52 kB. Aucun rendu supplémentaire.
- Le robot vu de dos est le modèle bas-poly existant ; aucune animation de frappe.
- Prochain ADR libre : 0091.
